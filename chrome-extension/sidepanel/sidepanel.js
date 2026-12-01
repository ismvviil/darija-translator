import { getSettings, saveSettings } from '../lib/settings.js';

const $ = (id) => document.getElementById(id);
const els = {
  sourceLang: $('sourceLang'),
  sourceText: $('sourceText'),
  charCount: $('charCount'),
  translateBtn: $('translateBtn'),
  clearBtn: $('clearBtn'),
  autoTranslate: $('autoTranslate'),
  resultCard: $('resultCard'),
  resultMeta: $('resultMeta'),
  loading: $('loading'),
  translation: $('translation'),
  transliteration: $('transliteration'),
  copyBtn: $('copyBtn'),
  error: $('error'),
  historyList: $('historyList'),
  historyEmpty: $('historyEmpty'),
  clearHistoryBtn: $('clearHistoryBtn'),
  settingsBtn: $('settingsBtn'),
};

/** Hooks other modules (voice features) can subscribe to. */
export const panel = {
  els,
  onResult: [], // (result, origin) => void
  translateNow,
  getText: () => els.sourceText.value,
  setText,
};

/** Id of the latest request: older answers arriving late are ignored. */
let currentRequest = 0;
let lastResult = null;

// ---------- rendering ----------

function setText(text) {
  els.sourceText.value = text;
  updateCount();
}

function updateCount() {
  els.charCount.textContent = `${els.sourceText.value.length} / 5000`;
}

function showLoading() {
  els.error.hidden = true;
  els.resultCard.hidden = false;
  els.loading.hidden = false;
  els.translation.textContent = '';
  els.transliteration.textContent = '';
  els.translateBtn.disabled = true;
}

function showResult(result, origin) {
  lastResult = result;
  els.translateBtn.disabled = false;
  els.loading.hidden = true;
  els.error.hidden = true;
  els.resultCard.hidden = false;
  els.translation.textContent = result.translation;
  els.transliteration.textContent = result.transliteration ?? '';
  els.resultMeta.textContent = `${(result.sourceLang || 'auto').toUpperCase()} → Darija`;
  panel.onResult.forEach((fn) => fn(result, origin));
}

function showError(message) {
  els.translateBtn.disabled = false;
  els.loading.hidden = true;
  if (!lastResult) els.resultCard.hidden = true;
  els.error.textContent = message;
  els.error.hidden = false;
}

// ---------- translation ----------

async function translateNow(origin = 'manual') {
  const text = els.sourceText.value.trim();
  if (!text) {
    els.sourceText.focus();
    return;
  }
  const id = ++currentRequest;
  showLoading();
  const res = await chrome.runtime.sendMessage({
    type: 'translate',
    text,
    sourceLang: els.sourceLang.value,
    saveHistory: true,
  });
  if (id !== currentRequest) return;
  if (res?.ok) {
    showResult(res.data, origin);
    renderHistory();
  } else {
    showError(res?.error ?? 'Unknown error');
  }
}

/** Renders a translation pushed by the background (context menu or live selection). */
function renderPanelEvent(evt) {
  if (!evt) return;
  // Ignore stale events when the panel is (re)opened later.
  if (Date.now() - evt.ts > 5 * 60_000) return;
  if (evt.kind === 'selection' && !els.autoTranslate.checked) return;

  const id = ++currentRequest;
  setText(evt.text);
  if (evt.status === 'loading') showLoading();
  else if (evt.status === 'done' && id === currentRequest) {
    showResult(evt.result, evt.kind);
    renderHistory();
  } else if (evt.status === 'error') showError(evt.error);
}

// ---------- history ----------

async function renderHistory() {
  const { history = [] } = await chrome.storage.local.get('history');
  els.historyList.replaceChildren(
    ...history.map((h) => {
      const li = document.createElement('li');
      li.title = 'Show this translation';
      const src = document.createElement('div');
      src.className = 'h-src';
      src.textContent = h.text;
      const dst = document.createElement('div');
      dst.className = 'h-dst';
      dst.textContent = h.translation;
      li.append(src, dst);
      li.addEventListener('click', () => {
        setText(h.text);
        showResult({ ...h, originalText: h.text }, 'history');
      });
      return li;
    }),
  );
  els.historyEmpty.hidden = history.length > 0;
}

// ---------- wiring ----------

els.sourceText.addEventListener('input', updateCount);
els.sourceText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) translateNow();
});
els.translateBtn.addEventListener('click', () => translateNow());
els.clearBtn.addEventListener('click', () => {
  setText('');
  els.resultCard.hidden = true;
  els.error.hidden = true;
  lastResult = null;
  els.sourceText.focus();
});
els.copyBtn.addEventListener('click', async () => {
  if (!lastResult) return;
  await navigator.clipboard.writeText(lastResult.translation);
  els.copyBtn.textContent = '✅';
  setTimeout(() => (els.copyBtn.textContent = '📋'), 1200);
});
els.clearHistoryBtn.addEventListener('click', async () => {
  await chrome.storage.local.set({ history: [] });
  renderHistory();
});
els.settingsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
els.autoTranslate.addEventListener('change', () =>
  saveSettings({ autoTranslate: els.autoTranslate.checked }),
);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.panelEvent) renderPanelEvent(changes.panelEvent.newValue);
  if (area === 'local' && changes.autoTranslate) els.autoTranslate.checked = changes.autoTranslate.newValue;
});

(async function init() {
  const settings = await getSettings();
  els.autoTranslate.checked = settings.autoTranslate;
  renderHistory();
  const { panelEvent } = await chrome.storage.session.get('panelEvent');
  renderPanelEvent(panelEvent);
  els.sourceText.focus();
})();
