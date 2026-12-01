// Read-aloud helpers for extension pages.
// Primary: Gemini TTS via the backend (played by the offscreen document).
// Fallback: the browser's speechSynthesis, if an Arabic voice is installed.

/** Speaks the text; resolves when playback ends. Throws if no method works. */
export async function speak(text) {
  const res = await chrome.runtime.sendMessage({ type: 'speak', text });
  if (res?.ok) return;
  if (await browserSpeak(text)) return;
  throw new Error(res?.error ?? 'Read aloud failed.');
}

export function stopSpeaking() {
  chrome.runtime.sendMessage({ type: 'stop-speaking' });
  globalThis.speechSynthesis?.cancel();
}

function loadVoices() {
  const synth = globalThis.speechSynthesis;
  if (!synth) return Promise.resolve([]);
  const voices = synth.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise((resolve) => {
    synth.addEventListener('voiceschanged', () => resolve(synth.getVoices()), { once: true });
    setTimeout(() => resolve(synth.getVoices()), 1000);
  });
}

/** @returns {Promise<boolean>} false if no Arabic voice is available */
async function browserSpeak(text) {
  const voices = await loadVoices();
  const voice = voices.find((v) => /^ar[-_]MA/i.test(v.lang)) || voices.find((v) => /^ar/i.test(v.lang));
  if (!voice) return false;
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.95;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}
