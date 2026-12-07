import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:8765/artifacts/spark-hosted/';
const browser = await chromium.launch({ headless: true });
try {
    const page = await browser.newPage({ viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
    const outside = [], errors = [];
    await page.route(/^https?:/, route => {
        if (new URL(route.request().url()).origin === new URL(url).origin) return route.continue();
        outside.push(route.request().url());
        return route.abort();
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.locator('#spark-account summary').click();
    await page.locator('#spark-account [role=status]').filter({ hasText: /Тестовый вход недоступен/ }).waitFor();
    assert.equal(await page.locator('#spark-account form').isVisible(), false);
    assert.equal(await page.locator('#spark-account [value=register]').count(), 0);
    await page.locator('#offline-options button').click();
    for (let i = 0; i < 10; i++) {
        await page.locator('.answer-card[data-correct=true]:not(.answered)').first().click();
        await page.locator('#next-btn-container button').click();
    }
    await page.locator('.quiz-result').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    console.log('Wrong-origin hosted build stays guest-only; a mobile Classic round completes without network access.');
} finally { await browser.close(); }
