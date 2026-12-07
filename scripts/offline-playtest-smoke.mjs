import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const url = pathToFileURL(resolve(process.argv[2] || 'artifacts/QuizHub-Offline-Playtest.html')).href;
const rounds = { classic: 10, duel: 7, survival: 3, time: 10, daily: 10 };
const engine = process.env.QUIZHUB_PLAYTEST_ENGINE || 'chromium';
const launchers = { chromium, firefox, webkit };
if (!Object.hasOwn(launchers, engine)) throw new Error('Unsupported playtest browser: ' + engine);
const browser = await launchers[engine].launch({ headless: true, timeout: 15000 });
try {
    for (const [locale, viewport] of [
        ['ru', { width: 1440, height: 900 }], ['en', { width: 320, height: 700 }]
    ]) {
        // WebKit's offline emulation also denies file: navigation. Keep the
        // local file accessible, but explicitly block every HTTP(S) request.
        const context = await browser.newContext({ viewport, offline: engine !== 'webkit',
            reducedMotion: 'reduce', serviceWorkers: 'block',
            ...(engine === 'webkit' && viewport.width === 320 ? { isMobile: true, hasTouch: true } : {}) });
        try {
            await context.route(/^https?:/, route => route.abort());
            for (const [mode, count] of Object.entries(rounds)) {
                const page = await context.newPage();
                page.setDefaultTimeout(8000);
                console.log(locale + ' ' + mode + ': starting');
                const remote = [], errors = [];
                page.on('pageerror', e => errors.push(e.message));
                page.on('request', request => {
                    if (/^https?:/i.test(request.url())) remote.push(request.url());
                });
                await page.goto(url);
                assert.ok(await page.locator(".offline-brand img").evaluate(img => img.decode().then(() => img.naturalWidth === 192)));
                if (locale === 'en') await page.locator('#offline-language').selectOption('en');
                assert.equal(await page.locator('html').getAttribute('lang'), locale);
                const card = page.locator(`[name=mode][value="${mode}"]`);
                await card.check();
                const icon = page.locator(`.arcade-mode[data-mode="${mode}"] img`);
                assert.ok(await icon.evaluate(img => img.complete && img.naturalWidth === 144 && img.src.startsWith('data:image/png;base64,')));
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
                await page.locator('#offline-options button').click();
                const title = page.locator('.question-text');
                const next = page.locator('#next-btn-container button');
                for (let n = 0; n < count; n++) {
                    const answer = page.locator(`.answer-card[data-correct="${mode !== 'survival'}"]:not(.answered)`).first();
                    await answer.waitFor();
                    assert.ok((await title.innerText()).length > 8);
                    if (n === 0 && mode === 'classic') {
                        await answer.focus();
                        await page.keyboard.press('Enter');
                    } else await answer.click();
                    await next.waitFor();
                    if (mode !== 'duel') await page.locator('#answer-explanation').waitFor();
                    await next.click();
                }
                const result = page.locator('.quiz-result');
                await result.waitFor();
                assert.equal(await result.locator('.arcade-result-mode').count(), 1);
                assert.ok((await result.locator('h2').innerText()).trim().length > 0);
                assert.doesNotMatch(await result.innerText(), /Rewards saved|Награды сохранены/);
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
                if (mode === 'daily') assert.match(await result.innerText(), /Practice result only|Только тренировочный результат/);
                await page.locator('#offline-home').click();
                await page.locator('#offline-options button').waitFor();
                assert.equal(await page.locator('#offline-options [name=mode]:checked').inputValue(), mode);
                assert.deepEqual(errors, []);
                assert.deepEqual(remote, []);
                await page.close();
                console.log(engine + ' ' + locale + ' ' + viewport.width + ' ' + mode + ': offline PASS');
            }
        } finally { await context.close(); }
    }
} finally { await browser.close(); }
