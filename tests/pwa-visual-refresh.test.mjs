import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/styles/midnight-arcade.css', import.meta.url), 'utf8');

function setupWorker(fetchFn) {
  const handlers = new Map();
  const stored = new Map();
  const cache = {
    match: async request => stored.get(typeof request === 'string' ? request : request.url),
    put: async (request, response) => { stored.set(typeof request === 'string' ? request : request.url, response); },
    add: async () => {}
  };
  const context = {
    self: {
      registration: { scope: 'https://example.test/QuizHub/' },
      addEventListener: (type, handler) => handlers.set(type, handler),
      skipWaiting: () => {},
      clients: { claim: async () => {} }
    },
    caches: {
      open: async () => cache,
      match: cache.match,
      keys: async () => []
    },
    fetch: fetchFn,
    URL,
    Response,
    Promise
  };
  vm.runInNewContext(source, context);
  return { handlers, stored };
}

test('PWA activates a fresh cache revision', () => {
  assert.match(source, /CACHE_NAME = 'quizhub-v11'/);
});

test('application styles fetch fresh content, with offline fallback', async () => {
  let calls = 0;
  let offline = false;
  const worker = setupWorker(async () => {
    calls++;
    if (offline) throw new Error('offline');
    return { ok: true, type: 'basic', headers: new Headers(), clone() { return this; }, async text() { return 'new theme'; } };
  });
  const request = { method: 'GET', url: 'https://example.test/QuizHub/app/styles/midnight-arcade.css', mode: 'cors', headers: new Headers() };
  const runFetch = async () => {
    let responsePromise;
    const pending = [];
    worker.handlers.get('fetch')({
      request,
      respondWith: result => { responsePromise = result; },
      waitUntil: result => pending.push(result)
    });
    const response = await responsePromise;
    await Promise.all(pending);
    return response.text();
  };
  assert.equal(await runFetch(), 'new theme');
  assert.equal(calls, 1);
  offline = true;
  assert.equal(await runFetch(), 'new theme');
  assert.equal(calls, 2);
});

test('mobile chat and event modules override legacy sizing', () => {
  assert.match(css, /\.chat-layout \{ height: auto; max-height: none; \}/);
  assert.match(css, /\.chat-list-panel \{ width: auto; min-width: 0; flex-shrink: 1; \}/);
  assert.match(css, /\.events-section \.event-card \{ flex-direction: row; text-align: left; \}/);
  assert.match(css, /@media \(max-width: 480px\)/);
});

test('offline navigation shows the fallback instead of stale or preview HTML', async () => {
  let offline = false;
  const root = 'https://example.test/QuizHub/';
  const worker = setupWorker(async request => {
    if (offline) throw new Error('offline');
    const body = new URL(request.url).pathname.endsWith('media-round.html') ? 'preview' : 'QuizHub home';
    return { ok: true, type: 'basic', headers: new Headers(), clone() { return this; }, async text() { return body; } };
  });
  worker.stored.set(root + 'offline.html', { text: async () => 'offline notice' });
  const visit = async path => {
    let response;
    const pending = [];
    worker.handlers.get('fetch')({
      request: { method: 'GET', url: root + path, mode: 'navigate' },
      respondWith: promise => { response = promise; },
      waitUntil: promise => pending.push(promise)
    });
    const result = await response;
    await Promise.all(pending);
    return result.text();
  };
  assert.equal(await visit('?lang=en'), 'QuizHub home');
  assert.equal(await visit('previews/media-round.html'), 'preview');
  offline = true;
  assert.equal(await visit(''), 'offline notice');
  assert.equal(worker.stored.has(root + 'index.html'), false);
  assert.equal(await visit('previews/media-round.html'), 'offline notice');
});

test('service worker ignores API requests, query parameters and authenticated asset requests', () => {
  const root = 'https://example.test/QuizHub/';
  const worker = setupWorker(async () => { throw new Error('should not see request'); });
  for (const request of [
    { url: root + 'api/profile.json' },
    { url: root + 'app/locales/en.json?session=123' },
    { url: root + 'app/data/profile.json', headers: new Headers({ authorization: 'test-only' }) },
    { url: 'https://example.test/other/app/locales/en.json' },
    { url: 'https://firebase.example.test/app/locales/en.json' },
    { url: root + 'app/locales/en.json', method: 'POST' }
  ]) {
    worker.handlers.get('fetch')({
      request: { method: 'GET', mode: 'cors', headers: new Headers(), ...request },
      respondWith: () => assert.fail('unexpected interception: ' + request.url)
    });
  }
});

test('private Cache-Control prevents storage even on a static-looking path', async () => {
  const worker = setupWorker(async () => ({
    ok: true, type: 'basic', headers: new Headers({ 'cache-control': 'private, no-store' }),
    clone() { assert.fail('must not make a cache copy'); }
  }));
  let response;
  worker.handlers.get('fetch')({
    request: { method: 'GET', url: 'https://example.test/QuizHub/app/assets/private.json', mode: 'cors', headers: new Headers() },
    respondWith: result => { response = result; }
  });
  assert.equal((await response).ok, true);
  assert.equal(worker.stored.size, 0);
});
