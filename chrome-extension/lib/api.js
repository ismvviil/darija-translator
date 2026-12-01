// Client for the Darija Translator REST API (HTTP Basic auth).
import { getSettings } from './settings.js';

const TIMEOUT_MS = 35_000;

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function base64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function messageFor(status, body) {
  switch (status) {
    case 400:
      return body?.details?.join(', ') || body?.message || 'Invalid text.';
    case 401:
      return 'Wrong username or password. Check the extension options.';
    case 429:
      return 'Translation quota exceeded. Please wait a moment and retry.';
    case 502:
      return 'The translation engine (Gemini) failed. Please retry.';
    case 503:
      return 'The server has no Gemini API key configured.';
    default:
      return body?.message || `Server error (HTTP ${status}).`;
  }
}

/** POSTs JSON to the API with Basic auth; returns the raw Response (throws ApiError on failure). */
async function post(path, payload, accept) {
  const settings = await getSettings();
  if (!settings.password) {
    throw new ApiError('Set your API username and password in the extension options first.', 0);
  }
  const base = settings.apiUrl.replace(/\/+$/, '');

  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: accept,
        Authorization: `Basic ${base64Utf8(`${settings.username}:${settings.password}`)}`,
        // Prevents the browser's native Basic-auth pop-up on 401
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError') {
      throw new ApiError('The server took too long to answer.', 0);
    }
    throw new ApiError(`Cannot reach the API at ${base}. Is the backend running?`, 0);
  }

  if (!res.ok) {
    let body = null;
    try {
      body = await res.json();
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(messageFor(res.status, body), res.status);
  }
  return res;
}

/**
 * Calls POST /api/translator/translate.
 * @returns {Promise<{originalText:string, translation:string, transliteration?:string,
 *                    sourceLang:string, targetLang:string, model:string}>}
 */
export async function translate(text, sourceLang = 'auto') {
  const res = await post('/api/translator/translate', { text, sourceLang }, 'application/json');
  return res.json();
}

/**
 * Calls POST /api/translator/speech (Gemini text-to-speech).
 * @returns {Promise<ArrayBuffer>} WAV audio
 */
export async function speech(text) {
  const res = await post('/api/translator/speech', { text }, 'audio/wav, application/json');
  return res.arrayBuffer();
}
