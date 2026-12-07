import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const manifest = JSON.parse(read('manifest.json'));
const worker = read('sw.js');
const iconPath = './app/assets/pwa/';

function checkPNG(source, width, height = width) {
  const png = readFileSync(new URL('../' + source, import.meta.url));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
}

test('installable identity uses the same original raster artwork', () => {
  assert.deepEqual(manifest.icons.map(i => [i.src, i.sizes, i.type, i.purpose]), [
    [iconPath + 'icon-192.png', '192x192', 'image/png', 'any'],
    [iconPath + 'icon-512.png', '512x512', 'image/png', 'any'],
    [iconPath + 'icon-maskable-512.png', '512x512', 'image/png', 'maskable'],
  ]);
  assert.equal(manifest.theme_color, '#080d19');
  assert.ok(html.includes('rel="icon" type="image/png" sizes="48x48" href="' + iconPath + 'favicon.png"'));
  assert.ok(html.includes('rel="apple-touch-icon" href="' + iconPath + 'icon-192.png"'));
  assert.ok(html.includes('class="splash-logo" src="' + iconPath + 'icon-192.png"'));
  assert.doesNotMatch(html, /class="splash-logo"[^>]*>🧠/);
});

test('favicon, standard and maskable images are PNGs at their advertised sizes', () => {
  checkPNG(iconPath + 'favicon.png', 48);
  for (const { src, sizes } of manifest.icons) checkPNG(src, ...sizes.split('x').map(Number));
});

test('offline app shell refreshes the icon family and Midnight Arcade stylesheet', () => {
  assert.match(worker, /quizhub-v11/);
  assert.match(worker, /new Request\(url, \{ cache: 'reload' \}\)/);
  assert.match(worker, /app\/styles\/midnight-arcade\.css/);
  assert.ok(worker.includes((iconPath + 'favicon.png').slice(2)));
  for (const { src } of manifest.icons) assert.ok(worker.includes(src.slice(2)));
});

test('guest authentication screen uses the QuizHub brand in both languages', () => {
  const auth = read('app/modules/auth/auth.js');
  const russian = JSON.parse(read('app/locales/ru.json'));
  const english = JSON.parse(read('app/locales/en.json'));

  assert.ok(auth.includes('class="auth-logo-image" src="' + iconPath + 'icon-192.png"'));
  assert.equal(russian.auth.title, 'QuizHub');
  assert.equal(english.auth.title, 'QuizHub');
  assert.doesNotMatch(russian.auth.subtitle, /Quiz Empire/i);
  assert.doesNotMatch(english.auth.subtitle, /Quiz Empire/i);
});
