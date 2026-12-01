// REST client for the Darija Translator API (HTTP Basic auth).
// Pure TypeScript with no native imports, so it can be tested with Node (npm test).

export type Settings = {
  apiUrl: string;
  username: string;
  password: string;
};

export type Translation = {
  originalText: string;
  translation: string;
  transliteration?: string | null;
  sourceLang: string;
  targetLang: string;
  model: string;
};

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
 * Builds the backend URL from the address Expo Go used to reach the PC
 * (Metro's "hostUri", e.g. "192.168.1.20:8081"). Only a private LAN IPv4 address
 * is accepted: localhost would point at the phone itself, and tunnel host names
 * don't forward port 8080.
 */
export function apiUrlFromHostUri(hostUri: string | null | undefined, port = 8080): string {
  const host = hostUri?.split('/')[0]?.split(':')[0] ?? '';
  const isPrivateIp = /^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(host);
  return isPrivateIp ? `http://${host}:${port}` : '';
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
      return 'Translation quota exceeded. Please wait and retry.';
    case 502:
      return 'The translation engine (Gemini) failed. Please retry.';
    case 503:
      return 'The server has no Gemini API key configured.';
    default:
      return body?.message || `Server error (HTTP ${status}).`;
  }
}

async function send(settings: Settings, path: string, payload: object, accept: string): Promise<Response> {
  const base = settings.apiUrl.trim().replace(/\/+$/, '');
  if (!base) throw new ApiError('Set the API address in the settings.');
  if (!settings.password) throw new ApiError('Set your API username and password in the settings.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: accept,
        Authorization: basicAuth(settings.username, settings.password),
        // Asks the server not to send a Basic-auth challenge (no native login prompt)
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      controller.signal.aborted
        ? 'The server took too long to answer.'
        : `Cannot reach ${base}. Check that the backend is running, the phone is on the same Wi-Fi as the PC, and the firewall allows port 8080.`,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function failure(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  return new ApiError(errorMessage(res.status, body), res.status);
}

/** POST /api/translator/translate */
export async function translate(settings: Settings, text: string, sourceLang = 'auto'): Promise<Translation> {
  const res = await send(settings, '/api/translator/translate', { text, sourceLang }, 'application/json');
  if (!res.ok) throw await failure(res);
  const data = await res.json().catch(() => null);
  if (typeof data?.translation !== 'string') throw new ApiError('The server sent an unexpected answer.');
  return data;
}

/** POST /api/translator/speech: returns WAV audio. */
export async function speech(settings: Settings, text: string): Promise<ArrayBuffer> {
  const res = await send(settings, '/api/translator/speech', { text }, 'audio/wav, application/json');
  if (!res.ok) throw await failure(res);
  return res.arrayBuffer();
}

/**
 * Checks the address and credentials without using any Gemini quota: blank text is
 * rejected by validation (400) only after authentication has succeeded.
 */
export async function testConnection(settings: Settings): Promise<void> {
  const res = await send(settings, '/api/translator/translate', { text: '' }, 'application/json');
  if (res.status !== 400) throw await failure(res);
}
