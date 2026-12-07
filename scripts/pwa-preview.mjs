import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.css': 'text/css', '.webp': 'image/webp' };
let disconnected = false;
const fixture = createServer(async (request, response) => {
  if (disconnected) return request.socket.destroy();
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (!path.startsWith('/QuizHub/')) throw new Error('Outside preview scope');
    const relative = path.slice('/QuizHub/'.length) || 'index.html';
    if (!/^(?:app\/|previews\/|(?:index|offline)\.html$|manifest\.json$|sw\.js$)/.test(relative)) {
      throw new Error('Not a public preview path');
    }
    const asset = resolve(root, relative);
    if (!asset.startsWith(resolve(root) + sep)) throw new Error('Outside preview scope');
    response.setHeader('Content-Type', mime[extname(asset)] || 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-cache');
    response.end(await readFile(asset));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  fixture.once('error', reject);
  fixture.listen(0, '127.0.0.1', resolve);
});
const start = new URL('http://127.0.0.1:' + fixture.address().port + '/QuizHub/');
const output = 'artifacts/quizhub-preview';
await mkdir(output, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.QUIZHUB_CHROMIUM_PATH || undefined });
  for (const language of ['ru', 'en']) {
    const isEN = language === 'en';
    const context = await browser.newContext(isEN
      ? { ...devices['Pixel 7'], viewport: { width: 320, height: 700 } }
      : { viewport: { width: 1440, height: 900 } });
    try {
      // Simulate the external SDK failing, independently of the local web server.
      await context.route('**/*', route =>
        new URL(route.request().url()).origin === start.origin ? route.continue() : route.abort()
      );
      await context.addInitScript(lang => {
        try { localStorage.setItem('lang', lang); } catch {}
      }, language);
      const page = await context.newPage();
      await page.goto(new URL('offline.html', start).href);
      await page.evaluate(async () => {
        const previous = await caches.open('quizhub-v10');
        await previous.put(new URL('index.html', location.href), new Response('old shell'));
        await caches.open('other-app-cache');
      });
      const online = await page.goto(start.href, { waitUntil: 'domcontentloaded' });
      assert.equal(online.status(), 200);
      await page.locator('.splash-retry:not([hidden])').waitFor({ timeout: 15000 });
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 15000 });

      assert.deepEqual((await page.evaluate(() => caches.keys())).sort(), ['other-app-cache', 'quizhub-v11']);

      const cdp = await context.newCDPSession(page);
      const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
      assert.deepEqual(installabilityErrors, [], 'Chromium installability');
      const { data } = await cdp.send('Page.getAppManifest');
      const manifest = JSON.parse(data);
      assert.equal(new URL(manifest.start_url, start).href, start.href);
      assert.equal(manifest.display, 'standalone');
      for (const icon of manifest.icons.filter(item => item.type === 'image/png')) {
        const size = await page.evaluate(async url => {
          const image = new Image();
          image.src = url;
          await image.decode();
          return image.naturalWidth + 'x' + image.naturalHeight;
        }, new URL(icon.src, start).href);
        assert.equal(size, icon.sizes);
      }
      await cdp.detach();

      // Browsing the separate media demo must not contaminate the offline start URL.
      const preview = await context.newPage();
      assert.equal((await preview.goto(new URL('previews/media-round.html', start).href)).status(), 200);
      await preview.close();
      disconnected = true;
      await context.setOffline(true);
      const response = await page.reload({ waitUntil: 'domcontentloaded' });
      assert.equal(response.fromServiceWorker(), true);
      await page.locator('[data-quizhub-offline]').waitFor({ timeout: 8000 });
      assert.equal(await page.locator('h1').innerText(), isEN ? 'No connection' : 'Нет подключения');
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.equal(await page.locator('#initial-splash').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
      assert.equal(await page.evaluate(async () => {
        const cache = await caches.open('quizhub-v11');
        return (await cache.keys()).some(request => new URL(request.url).pathname.endsWith('index.html'));
      }), false, 'no cached startup shell');

      await page.screenshot({ path: output + '/pwa-offline-' + language + '.png', fullPage: true });
      disconnected = false;
      await context.setOffline(false);
      await page.locator('#retry').click();
      await page.locator('.splash-retry:not([hidden])').waitFor({ timeout: 15000 });
      assert.equal(await page.locator('[data-quizhub-offline]').count(), 0);
      console.log('PWA ' + language + ': installability, offline reboot and online retry — PASS');
    } finally {
      disconnected = false;
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise(resolve => fixture.close(resolve));
}
