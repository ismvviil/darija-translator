// User settings stored in chrome.storage.local (never synced: it contains the password).
export const DEFAULT_SETTINGS = Object.freeze({
  apiUrl: 'http://localhost:8080',
  username: 'admin',
  password: '',
  autoTranslate: true, // translate any text selected on a page
  showBubble: true, // show the floating bubble next to the selection
  autoSpeak: false, // read the translation aloud automatically (voice-to-voice)
});

export async function getSettings() {
  return chrome.storage.local.get({ ...DEFAULT_SETTINGS });
}

export async function saveSettings(patch) {
  await chrome.storage.local.set(patch);
}
