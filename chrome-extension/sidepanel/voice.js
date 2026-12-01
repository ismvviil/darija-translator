// Voice features of the side panel:
//  - 🎤 speech-to-text input (Web Speech API) → voice-to-voice translation
//  - 🔊 read the translation aloud (Gemini TTS)
//  - "read aloud automatically" toggle
import { panel } from './sidepanel.js';
import { getSettings, saveSettings } from '../lib/settings.js';
import { speak, stopSpeaking } from '../lib/speech.js';

const { els } = panel;

// ---------- buttons ----------

const micBtn = document.createElement('button');
micBtn.className = 'icon';
micBtn.title = 'Speak (voice input)';
micBtn.setAttribute('aria-label', 'Voice input');
micBtn.textContent = '🎤';
document.getElementById('voiceTools').append(micBtn);

const speakBtn = document.createElement('button');
speakBtn.className = 'icon';
speakBtn.title = 'Read aloud';
speakBtn.setAttribute('aria-label', 'Read aloud');
speakBtn.textContent = '🔊';
document.getElementById('resultTools').append(speakBtn);

const autoSpeakToggle = document.createElement('label');
autoSpeakToggle.className = 'switch live';
autoSpeakToggle.innerHTML = '<input type="checkbox" id="autoSpeak"><span>Read translations aloud automatically</span>';
document.querySelector('.live').after(autoSpeakToggle);
const autoSpeakInput = autoSpeakToggle.querySelector('input');

getSettings().then((s) => (autoSpeakInput.checked = s.autoSpeak));
autoSpeakInput.addEventListener('change', () => saveSettings({ autoSpeak: autoSpeakInput.checked }));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.autoSpeak) autoSpeakInput.checked = changes.autoSpeak.newValue;
});

// ---------- read aloud ----------

let speaking = false;

async function readAloud(text) {
  if (!text) return;
  speaking = true;
  speakBtn.textContent = '⏳';
  speakBtn.title = 'Generating audio…';
  const started = setTimeout(() => {
    speakBtn.textContent = '⏹';
    speakBtn.title = 'Stop';
  }, 300);
  try {
    await speak(text);
  } catch (err) {
    els.error.textContent = `${err.message} (read aloud)`;
    els.error.hidden = false;
  } finally {
    clearTimeout(started);
    speaking = false;
    speakBtn.textContent = '🔊';
    speakBtn.title = 'Read aloud';
  }
}

speakBtn.addEventListener('click', () => {
  if (speaking) {
    stopSpeaking();
    return;
  }
  readAloud(els.translation.textContent);
});

// Voice input always answers by voice (voice-to-voice); other translations only if the toggle is on.
// Live selections are read by the page bubble, not here, to avoid double playback.
panel.onResult.push((result, origin) => {
  if (origin === 'history' || origin === 'selection') return;
  if (origin === 'voice' || autoSpeakInput.checked) readAloud(result.translation);
});

// ---------- voice input ----------

const SpeechRecognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
let recognition = null;

if (!SpeechRecognition) {
  micBtn.disabled = true;
  micBtn.title = 'Speech recognition is not supported in this browser';
}

async function hasMicPermission() {
  try {
    const status = await navigator.permissions.query({ name: 'microphone' });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

function openPermissionPage() {
  chrome.tabs.create({ url: chrome.runtime.getURL('permission/mic.html') });
}

function setListening(on) {
  micBtn.classList.toggle('active', on);
  micBtn.textContent = on ? '⏺' : '🎤';
  micBtn.title = on ? 'Stop listening' : 'Speak (voice input)';
  els.sourceText.placeholder = on ? 'Listening… speak now' : 'Type, paste, or select text on any page…';
}

async function startListening() {
  // The side panel cannot show the permission prompt itself: grant it once in a tab.
  if (!(await hasMicPermission())) {
    openPermissionPage();
    return;
  }
  const option = els.sourceLang.selectedOptions[0];
  recognition = new SpeechRecognition();
  recognition.lang = option?.dataset.speech ?? 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  let finalText = '';
  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    panel.setText((finalText + interim).trim());
  };
  recognition.onerror = (event) => {
    if (event.error === 'not-allowed') openPermissionPage();
    else if (event.error !== 'no-speech' && event.error !== 'aborted') {
      els.error.textContent = `Voice input error: ${event.error}`;
      els.error.hidden = false;
    }
  };
  recognition.onend = () => {
    setListening(false);
    recognition = null;
    if (finalText.trim()) {
      panel.setText(finalText.trim());
      panel.translateNow('voice');
    }
  };

  stopSpeaking();
  setListening(true);
  recognition.start();
}

micBtn.addEventListener('click', () => {
  if (recognition) recognition.stop();
  else startListening();
});
