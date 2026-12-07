import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:8765/artifacts/spark-hosted/';
const browser = await chromium.launch({ headless: true, ...(process.env.QUIZHUB_CHROMIUM_PATH && { executablePath: process.env.QUIZHUB_CHROMIUM_PATH }) });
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
    const search = page.getByRole('searchbox', { name: 'Быстрый поиск темы' });
    await search.fill('неизвестная тема');
    await page.getByRole('status').filter({ hasText: 'Темы не найдены' }).waitFor();
    await search.press('Enter');
    assert.equal(await page.locator('.quiz-container').count(), 0);
    await search.fill('myth');
    await page.getByRole('button', { name: 'Мифология', exact: true }).click();
    assert.equal(await page.locator('[name=category]').inputValue(), 'mythology');
    await page.locator('#offline-options button[type=submit]').click();
    assert.match(await page.locator('[data-question-category]').innerText(), /Мифология/);
    for (let i = 0; i < 10; i++) {
        await page.locator('.answer-card[data-correct=true]:not(.answered)').first().click();
        await page.locator('#next-btn-container button').click();
    }
    await page.locator('.quiz-result').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
    await page.locator('#offline-home').click();
    await page.locator('#offline-language').selectOption('en');
    const englishSearch = page.getByRole('searchbox', { name: 'Quick topic search' });
    await englishSearch.fill('логика');
    await englishSearch.press('Enter');
    assert.equal(await page.locator('[name=category]').inputValue(), 'logic');
    await page.locator('label[data-mode=daily]').click();
    assert.equal(await englishSearch.isVisible(), false);
    await page.locator('label[data-mode=classic]').click();
    assert.equal(await page.locator('[name=category]').inputValue(), 'logic');
    await page.locator('#offline-options button[type=submit]').click();
    assert.match(await page.locator('[data-question-category]').innerText(), /Logic/);
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    console.log('Wrong-origin hosted build stays guest-only; a mobile Classic round completes without network access.');
} finally { await browser.close(); }
