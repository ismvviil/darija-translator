// Tests the API client with a fake fetch (no server, no Gemini quota): npm test
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { ApiError, apiUrlFromHostUri, basicAuth, speech, testConnection, translate } from '../src/api.ts';

const settings = { apiUrl: 'http://192.168.1.20:8080/', username: 'admin', password: 'secret' };
const realFetch = globalThis.fetch;
let calls = [];

function fakeFetch(status, body) {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
}

afterEach(() => (globalThis.fetch = realFetch));

test('derives the API address from the LAN address of the Expo dev server', () => {
  assert.equal(apiUrlFromHostUri('192.168.1.20:8081'), 'http://192.168.1.20:8080');
  assert.equal(apiUrlFromHostUri('10.0.0.5:8081/path'), 'http://10.0.0.5:8080');
  assert.equal(apiUrlFromHostUri('172.20.10.2:8081'), 'http://172.20.10.2:8080');
});

test('never derives localhost, public or tunnel addresses', () => {
  for (const host of ['localhost:8081', '127.0.0.1:8081', 'abc-8081.exp.direct', '8.8.8.8:8081', undefined]) {
    assert.equal(apiUrlFromHostUri(host), '', String(host));
  }
});

test('encodes Basic auth as UTF-8', () => {
  assert.equal(basicAuth('admin', 'pässword'), `Basic ${Buffer.from('admin:pässword').toString('base64')}`);
});

test('translate sends the expected request and returns the answer', async () => {
  fakeFetch(200, { translation: 'سلام', sourceLang: 'en' });
  const result = await translate(settings, 'Hi', 'en');

  assert.equal(result.translation, 'سلام');
  assert.equal(calls[0].url, 'http://192.168.1.20:8080/api/translator/translate');
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { text: 'Hi', sourceLang: 'en' });
  assert.equal(calls[0].init.headers.Authorization, basicAuth('admin', 'secret'));
  assert.equal(calls[0].init.headers['X-Requested-With'], 'XMLHttpRequest');
});

test('maps HTTP errors to friendly messages', async () => {
  for (const [status, expected] of [[401, /username or password/], [429, /quota/], [502, /Gemini/], [503, /API key/]]) {
    fakeFetch(status, {});
    await assert.rejects(translate(settings, 'x'), (e) => e instanceof ApiError && e.status === status && expected.test(e.message));
  }
});

test('reports an unreachable server', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  await assert.rejects(translate(settings, 'x'), /Cannot reach http:\/\/192\.168\.1\.20:8080\./);
});

test('rejects unexpected answers and missing settings', async () => {
  fakeFetch(200, 'not json');
  await assert.rejects(translate(settings, 'x'), /unexpected answer/);
  await assert.rejects(translate({ ...settings, apiUrl: '' }, 'x'), /API address/);
  await assert.rejects(translate({ ...settings, password: '' }, 'x'), /password/);
});

test('speech returns the audio bytes', async () => {
  fakeFetch(200, 'RIFF');
  const audio = await speech(settings, 'سلام');
  assert.equal(Buffer.from(audio).toString(), 'RIFF');
  assert.match(calls[0].url, /\/api\/translator\/speech$/);
});

test('testConnection sends blank text, so it never reaches Gemini', async () => {
  fakeFetch(400, {});
  await testConnection(settings);
  assert.equal(JSON.parse(calls[0].init.body).text, '');

  fakeFetch(401, {});
  await assert.rejects(testConnection(settings), /username or password/);
});
