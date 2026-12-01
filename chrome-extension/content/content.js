// Content script: watches text selection on web pages and shows the Darija translation
// in a floating bubble (rendered in a Shadow DOM so page styles can't interfere).
// The same translation is pushed to the side panel by the background worker.
(() => {
  if (window.__darijaTranslatorLoaded) return; // guard against double injection
  window.__darijaTranslatorLoaded = true;

  const MIN_LEN = 2;
  const MAX_LEN = 5000;
  const DEBOUNCE_MS = 450;

  let settings = { autoTranslate: true, showBubble: true, autoSpeak: false };
  chrome.storage.local.get(settings).then((s) => (settings = s));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of Object.keys(settings)) {
      if (changes[key]) settings[key] = changes[key].newValue;
    }
    if (!settings.autoTranslate || !settings.showBubble) hideBubble();
  });

  let debounceTimer = null;
  let lastText = '';
  let requestId = 0;
  let host = null; // bubble host element
  let ui = null; // references inside the shadow root

  const isInsideBubble = (e) => host && e.composedPath().includes(host);

  document.addEventListener('mouseup', (e) => {
    if (isInsideBubble(e)) return;
    scheduleCheck();
  }, true);
  document.addEventListener('keyup', (e) => {
    if (e.shiftKey || e.key === 'Shift' || (e.key === 'a' && (e.ctrlKey || e.metaKey))) scheduleCheck();
  }, true);
  document.addEventListener('mousedown', (e) => {
    if (host && !isInsideBubble(e)) hideBubble();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideBubble();
  }, true);

  function scheduleCheck() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(checkSelection, DEBOUNCE_MS);
  }

  function checkSelection() {
    if (!settings.autoTranslate) return;
    const selection = window.getSelection();
    const text = selection?.toString().trim() ?? '';
    if (!selection?.rangeCount || text.length < MIN_LEN || text.length > MAX_LEN) return;
    if (text === lastText && host?.isConnected) return;
    lastText = text;

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const id = ++requestId;
    if (settings.showBubble) showBubble(rect);

    let pending;
    try {
      pending = chrome.runtime.sendMessage({ type: 'translate-selection', text });
    } catch {
      // Extension was reloaded/updated: this old content script is orphaned.
      return showError('The extension was updated — please reload this page.');
    }
    pending
      .then((res) => {
        if (id !== requestId) return; // a newer selection superseded this one
        if (res?.ok) {
          showResult(res.data);
          if (settings.autoSpeak) speak(res.data.translation);
        } else {
          showError(res?.error ?? 'Translation failed.');
        }
      })
      .catch(() => id === requestId && showError('The extension was updated — please reload this page.'));
  }

  // ---------- bubble UI ----------

  const STYLE = `
    .bubble {
      position: absolute; width: max-content; max-width: 360px; min-width: 180px;
      font: 14px/1.45 'Segoe UI', system-ui, sans-serif; color: #1f1f1f;
      background: #fff; border: 1px solid #e3ded7; border-top: 3px solid #c1272d;
      border-radius: 10px; box-shadow: 0 6px 24px rgb(0 0 0 / .18);
      padding: 8px 10px; animation: pop .12s ease-out;
    }
    @keyframes pop { from { opacity: 0; transform: translateY(4px); } }
    .head { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #6b6b6b;
            text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4px; }
    .head .sp { flex: 1; }
    .tr { font: 19px/1.6 'Segoe UI', 'Noto Naskh Arabic', Tahoma, sans-serif; direction: rtl;
          text-align: right; white-space: pre-wrap; word-break: break-word; }
    .tl { font-style: italic; color: #6b6b6b; margin-top: 2px; white-space: pre-wrap; }
    .err { color: #8a1c1c; }
    .tools { display: flex; gap: 4px; justify-content: flex-end; margin-top: 6px; }
    button { all: unset; cursor: pointer; padding: 2px 6px; border-radius: 6px; font-size: 14px; }
    button:hover { background: #f1ede8; }
    .spin { width: 14px; height: 14px; border: 2px solid #e3ded7; border-top-color: #c1272d;
            border-radius: 50%; display: inline-block; animation: s .8s linear infinite; vertical-align: middle; }
    @keyframes s { to { transform: rotate(360deg); } }
    @media (prefers-color-scheme: dark) {
      .bubble { background: #222227; color: #ececec; border-color: #34343b; border-top-color: #c1272d; }
      .head, .tl { color: #a0a0a8; } button:hover { background: #34343b; } .err { color: #ffb4b4; }
    }`;

  function ensureHost() {
    if (host?.isConnected) return;
    host = document.createElement('darija-translator-bubble');
    // Anchor the host at the document origin, above everything on the page.
    for (const [prop, value] of Object.entries({
      position: 'absolute', top: '0', left: '0', width: '0', height: '0',
      'z-index': '2147483647', display: 'block',
    })) {
      host.style.setProperty(prop, value, 'important');
    }
    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `
      <style>${STYLE}</style>
      <div class="bubble" role="dialog" aria-label="Darija translation">
        <div class="head"><span>🇲🇦 Darija</span><span class="sp"></span>
          <button class="close" title="Close" aria-label="Close">✕</button></div>
        <div class="body"></div>
        <div class="tools" hidden>
          <button class="speak" title="Read aloud" aria-label="Read aloud">🔊</button>
          <button class="copy" title="Copy translation" aria-label="Copy translation">📋</button>
        </div>
      </div>`;
    ui = {
      bubble: shadow.querySelector('.bubble'),
      body: shadow.querySelector('.body'),
      tools: shadow.querySelector('.tools'),
      speak: shadow.querySelector('.speak'),
      copy: shadow.querySelector('.copy'),
      text: '',
    };
    shadow.querySelector('.close').addEventListener('click', hideBubble);
    ui.speak.addEventListener('click', () => speak(ui.text));
    ui.copy.addEventListener('click', async () => {
      await navigator.clipboard.writeText(ui.text);
      ui.copy.textContent = '✅';
      setTimeout(() => (ui.copy.textContent = '📋'), 1200);
    });
    document.documentElement.appendChild(host);
  }

  function position(rect) {
    const margin = 8;
    const width = Math.min(360, window.innerWidth - 2 * margin);
    let left = rect.left + window.scrollX;
    left = Math.max(window.scrollX + margin, Math.min(left, window.scrollX + window.innerWidth - width - margin));
    const below = rect.bottom + margin;
    // Place above the selection if there's no room below.
    const top = below + 120 > window.innerHeight && rect.top > 140
      ? rect.top + window.scrollY - margin - 110
      : below + window.scrollY;
    Object.assign(ui.bubble.style, { left: `${left}px`, top: `${top}px` });
  }

  function showBubble(rect) {
    ensureHost();
    position(rect);
    ui.tools.hidden = true;
    ui.body.innerHTML = '<span class="spin"></span>';
  }

  function showResult(data) {
    if (!settings.showBubble) return;
    ensureHost();
    ui.text = data.translation;
    const tr = document.createElement('div');
    tr.className = 'tr';
    tr.lang = 'ar';
    tr.textContent = data.translation;
    const nodes = [tr];
    if (data.transliteration) {
      const tl = document.createElement('div');
      tl.className = 'tl';
      tl.textContent = data.transliteration;
      nodes.push(tl);
    }
    ui.body.replaceChildren(...nodes);
    ui.tools.hidden = false;
  }

  function showError(message) {
    if (!settings.showBubble) return;
    ensureHost();
    const div = document.createElement('div');
    div.className = 'err';
    div.textContent = message;
    ui.body.replaceChildren(div);
    ui.tools.hidden = true;
  }

  function hideBubble() {
    requestId++; // drop any in-flight answer
    lastText = '';
    host?.remove();
    host = null;
  }

  // ---------- read aloud ----------

  // Primary: Gemini TTS played by the extension's offscreen document (not subject to page CSP).
  async function speak(text) {
    if (!text) return;
    ui && (ui.speak.textContent = '⏳');
    try {
      const res = await chrome.runtime.sendMessage({ type: 'speak', text });
      if (!res?.ok) browserSpeak(text);
    } catch {
      browserSpeak(text);
    } finally {
      ui && (ui.speak.textContent = '🔊');
    }
  }

  // Fallback: the browser's own voices (needs an Arabic voice installed).
  function browserSpeak(text) {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const go = () => {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const voice = voices.find((v) => /^ar[-_]MA/i.test(v.lang)) || voices.find((v) => /^ar/i.test(v.lang));
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? 'ar';
      u.rate = 0.95;
      synth.speak(u);
    };
    if (synth.getVoices().length) go();
    else synth.addEventListener('voiceschanged', go, { once: true });
  }
})();
