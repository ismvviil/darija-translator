// Service worker: context menu, side panel wiring, and the single place where the REST API is called.
import { translate } from './lib/api.js';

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
