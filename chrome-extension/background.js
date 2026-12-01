// Service worker: context menu, side panel wiring, and the single place where the REST API is called.
import { speech, translate } from './lib/api.js';

const MENU_ID = 'translate-to-darija';
const HISTORY_SIZE = 10;
const CACHE_SIZE = 50;

/** Small in-memory LRU cache (lives as long as the service worker). */
const cache = new Map();

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Translate “%s” to Darija',
    contexts: ['selection'],
  });

  // Clicking the toolbar icon opens the side panel.
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  if (reason === 'install') {
    chrome.runtime.openOptionsPage();
  }

  // Content scripts only load on new page loads: inject into tabs that are already open.
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  for (const tab of tabs) {
    chrome.scripting
      .executeScript({ target: { tabId: tab.id }, files: ['content/content.js'] })
      .catch(() => {}); // e.g. chrome:// or Web Store pages
  }
});

// Right-click → "Translate to Darija": open the side panel and translate the selection there.
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return;
  // sidePanel.open() must be called synchronously inside the user gesture.
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(console.error);
  translateForPanel('context-menu', info.selectionText.trim());
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg?.type) {
    case 'translate': // manual translation from the side panel / options "test"
      translateCached(msg.text, msg.sourceLang)
        .then(async (data) => {
          if (msg.saveHistory) await addToHistory(data);
          sendResponse({ ok: true, data });
        })
        .catch((err) => sendResponse({ ok: false, error: err.message, status: err.status ?? 0 }));
      return true; // async response
    case 'translate-selection': // live mode: text selected on a web page (content script)
      translateForPanel('selection', msg.text).then(sendResponse);
      return true;
    case 'speak': // read aloud with Gemini TTS; resolves when playback ends
      speak(msg.text)
        .then(sendResponse)
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true;
    case 'stop-speaking':
      chrome.runtime.sendMessage({ target: 'offscreen', type: 'stop' }).catch(() => {});
      return false;
    default:
      return false;
  }
});

/**
 * Translates text and publishes progress to the side panel through chrome.storage.session
 * (the panel renders whatever "panelEvent" contains, whether it is open now or opened later).
 */
async function translateForPanel(kind, text, sourceLang = 'auto') {
  const event = { id: crypto.randomUUID(), kind, text, ts: Date.now() };
  await chrome.storage.session.set({ panelEvent: { ...event, status: 'loading' } });
  try {
    const data = await translateCached(text, sourceLang);
    await chrome.storage.session.set({ panelEvent: { ...event, status: 'done', result: data } });
    if (kind !== 'selection') await addToHistory(data);
    return { ok: true, data };
  } catch (err) {
    await chrome.storage.session.set({ panelEvent: { ...event, status: 'error', error: err.message } });
    return { ok: false, error: err.message, status: err.status ?? 0 };
  }
}

async function translateCached(text, sourceLang = 'auto') {
  const key = `${sourceLang}\u0000${text}`;
  if (cache.has(key)) {
    const hit = cache.get(key);
    cache.delete(key);
    cache.set(key, hit); // refresh LRU position
    return hit;
  }
  const data = await translate(text, sourceLang);
  cache.set(key, data);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return data;
}

// ---------- text-to-speech ----------

const audioCache = new Map(); // text -> data: URL (small LRU)
const AUDIO_CACHE_SIZE = 10;

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function audioFor(text) {
  if (audioCache.has(text)) return audioCache.get(text);
  const wav = await speech(text);
  const src = `data:audio/wav;base64,${arrayBufferToBase64(wav)}`;
  audioCache.set(text, src);
  if (audioCache.size > AUDIO_CACHE_SIZE) audioCache.delete(audioCache.keys().next().value);
  return src;
}

let creatingOffscreen = null;
async function ensureOffscreenDocument() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (contexts.length > 0) return;
  creatingOffscreen ??= chrome.offscreen
    .createDocument({
      url: 'offscreen/offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play Darija text-to-speech audio',
    })
    .finally(() => (creatingOffscreen = null));
  await creatingOffscreen;
}

async function speak(text) {
  const src = await audioFor(text.trim());
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage({ target: 'offscreen', type: 'play', src });
}

// ---------- history ----------

async function addToHistory(data) {
  const { history = [] } = await chrome.storage.local.get('history');
  const entry = {
    text: data.originalText,
    translation: data.translation,
    transliteration: data.transliteration ?? null,
    sourceLang: data.sourceLang,
    ts: Date.now(),
  };
  const next = [entry, ...history.filter((h) => h.text !== entry.text)].slice(0, HISTORY_SIZE);
  await chrome.storage.local.set({ history: next });
}
