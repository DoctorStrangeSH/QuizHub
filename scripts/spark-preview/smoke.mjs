import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:8765/artifacts/QuizHub-Spark-Preview.html';
const executablePath = process.env.QUIZHUB_CHROMIUM_PATH;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const email = `test-${randomUUID()}@example.invalid`, password = 'Synthetic-password-42';
const errors = [], remote = [];
async function newPlayer(width) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.route(/^https?:/, route => {
        if (['http://127.0.0.1:8765', 'http://127.0.0.1:9099', 'http://127.0.0.1:8080'].includes(new URL(route.request().url()).origin)) return route.continue();
        remote.push(route.request().url());
        return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.goto(url);
    return page;
}
const status = page => page.locator('#spark-account [role=status]');
async function expectStatus(page, pattern) {
    await status(page).filter({ hasText: pattern }).waitFor();
}
async function auth(page, action, account = email) {
    await page.locator('#spark-email').fill(account);
    await page.locator('#spark-password').fill(password);
    await page.locator(`#spark-account button[value=${action}]`).click();
    await page.locator('#spark-sign-out').waitFor();
}
async function classic(page) {
    await page.locator('#offline-options button').click();
    for (let i = 0; i < 10; i++) {
        await page.locator('.answer-card[data-correct=true]:not(.answered)').first().click();
        await page.locator('#next-btn-container button').click();
    }
    await page.locator('.quiz-result').waitFor();
}
try {
    const first = await newPlayer(1280);
    await classic(first);
    await expectStatus(first, /Войди/);
    await first.locator('#offline-home').click();
    await auth(first, 'register');
    await expectStatus(first, /Рекорда/);
    await classic(first);
    await expectStatus(first, /Личный рекорд: [1-9]\d*/);
    const record = (await status(first).textContent()).match(/\d+/)[0];
    const second = await newPlayer(320);
    await second.locator('#offline-language').selectOption('en');
    await auth(second, 'login');
    await expectStatus(second, new RegExp('Personal best: ' + record + '$'));
    assert.equal(await second.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
    await second.locator('#spark-sign-out').click();
    await expectStatus(second, /Sign in to sync/);
    await auth(second, 'register', `other-${randomUUID()}@example.invalid`);
    await expectStatus(second, /No record for this mode/);
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
    console.log('Passed: completed Classic, synced the same record in a fresh mobile browser, isolated another account.');
} finally { await browser.close(); }
