// REST client for the Darija Translator API (HTTP Basic auth).
// Pure TypeScript with no native imports, so it can be tested with Node (npm test).

export type Settings = {
  apiUrl: string;
  username: string;
  password: string;
};

export type Translation = {
  translation: string;
  transliteration?: string | null;
  sourceLang: string;
};

export const DEFAULT_API_URL = 'http://localhost:8080';
export const MAX_LENGTH = 5000;
export const SPEECH_MAX_LENGTH = 2000;
const TIMEOUT_MS = 70_000;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Default backend address: http://localhost:8080.
 * On a phone (Expo Go), "localhost" would be the phone itself, so the PC's LAN IP is used
 * instead, taken from the address of the Expo dev server ("hostUri", e.g. "192.168.1.20:8081").
 * In the browser, pass no hostUri.
 */
export function defaultApiUrl(hostUri?: string | null): string {
  const host = hostUri?.split('/')[0]?.split(':')[0] ?? '';
  const isLanIp = /^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(host);
  return isLanIp ? `http://${host}:8080` : DEFAULT_API_URL;
}

export function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `Basic ${btoa(binary)}`;
}

function errorMessage(status: number, body: any): string {
  switch (status) {
    case 400:
      return body?.details?.join(', ') || body?.message || 'Invalid text.';
    case 401:
      return 'Wrong API username or password. Check the settings.';
    case 429:
      return 'Gemini quota exceeded. Please wait and retry.';
    case 502:
      return 'Gemini failed. Please retry.';
    case 503:
      return 'The server has no Gemini API key configured.';
    default:
      return body?.message || `Server error (HTTP ${status}).`;
  }
}

async function post(settings: Settings, path: string, payload: object, accept: string): Promise<Response> {
  if (!settings.password) throw new ApiError('Enter your API password in the settings.');
  const base = settings.apiUrl.trim().replace(/\/+$/, '');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: accept,
        Authorization: basicAuth(settings.username, settings.password),
        // Asks the server not to send a Basic-auth challenge (no login pop-up)
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      controller.signal.aborted
        ? 'The server took too long to answer.'
        : `Cannot reach ${base}. Is the backend running?`,
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(errorMessage(res.status, body), res.status);
  }
  return res;
}

/** POST /api/translator/translate (the source language is auto-detected). */
export async function translate(settings: Settings, text: string): Promise<Translation> {
  const res = await post(settings, '/api/translator/translate', { text, sourceLang: 'auto' }, 'application/json');
  const data = await res.json().catch(() => null);
  if (typeof data?.translation !== 'string') throw new ApiError('The server sent an unexpected answer.');
  return data;
}

/** POST /api/translator/speech: returns WAV audio. */
export async function speech(settings: Settings, text: string): Promise<ArrayBuffer> {
  const res = await post(settings, '/api/translator/speech', { text }, 'audio/wav, application/json');
  return res.arrayBuffer();
}
