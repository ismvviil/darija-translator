import { getSettings, saveSettings } from '../lib/settings.js';

const fields = ['apiUrl', 'username', 'password', 'autoTranslate', 'showBubble', 'autoSpeak'];
const $ = (id) => document.getElementById(id);
const status = $('status');

function setStatus(text, kind = '') {
  status.textContent = text;
  status.className = kind;
}

function readForm() {
  const values = {};
  for (const f of fields) {
    const el = $(f);
    values[f] = el.type === 'checkbox' ? el.checked : el.value.trim();
  }
  values.apiUrl = values.apiUrl.replace(/\/+$/, '');
  return values;
}

/**
 * localhost:8080 is granted at install time; any other server needs an optional host permission.
 * Must be called directly from a user gesture (click/submit handler).
 */
async function ensureHostPermission(apiUrl) {
  // request() resolves to true without prompting when the permission is already granted.
  return chrome.permissions.request({ origins: [`${new URL(apiUrl).origin}/*`] });
}

async function save() {
  const values = readForm();
  try {
    new URL(values.apiUrl);
  } catch {
    setStatus('Invalid API URL.', 'err');
    return false;
  }
  if (!(await ensureHostPermission(values.apiUrl))) {
    setStatus(`Permission to access ${values.apiUrl} was denied.`, 'err');
    return false;
  }
  await saveSettings(values);
  return true;
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (await save()) setStatus('Settings saved ✔', 'ok');
});

$('testBtn').addEventListener('click', async () => {
  if (!(await save())) return;
  setStatus('Testing…');
  const res = await chrome.runtime.sendMessage({ type: 'translate', text: 'Hello, how are you?' });
  if (res?.ok) {
    setStatus(`Connected ✔  “Hello, how are you?” → ${res.data.translation}`, 'ok');
  } else {
    setStatus(res?.error ?? 'Unknown error', 'err');
  }
});

(async function init() {
  const s = await getSettings();
  for (const f of fields) {
    const el = $(f);
    if (el.type === 'checkbox') el.checked = s[f];
    else el.value = s[f];
  }
})();
