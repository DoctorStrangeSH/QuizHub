import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import questionBank from '../app/data/questions/index.js';

const baseUrl = process.env.QUIZHUB_PREVIEW_URL || 'http://127.0.0.1:8765/';
const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const baseSource = readFileSync(new URL('../app/modules/quiz/modes/base.js', import.meta.url), 'utf8');
const classicSource = readFileSync(new URL('../app/modules/quiz/modes/classic.js', import.meta.url), 'utf8');
const realPrompts = [
  'How many Earth days does a full day–night cycle last on Mercury?',
  'Which method detects exoplanets by the periodic drop in starlight as a planet passes in front of its star?',
  'Which component of the ribosome plays the main catalytic role in peptide bond formation?'
];
const questions = Object.fromEntries(realPrompts.map(prompt => {
  const question = ['easy', 'medium', 'hard'].flatMap(level => questionBank.science[level])
    .find(item => item.questionEN === prompt);
  assert.ok(question?.explanationRU && question?.explanationEN, prompt);
  return [prompt, { ...question, category: 'science' }];
}));
const outputDir = 'artifacts/quizhub-preview';
mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: process.env.QUIZHUB_CHROMIUM_PATH || undefined });
let failed = false;
try {
  for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 320, height: 700 }]) {
    for (const language of ['ru', 'en']) {
      const tag = viewport.name + '-' + language;
      const isEN = language === 'en';
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      });
      // Allow only the preview host and known static HTTPS asset hosts. This check
      // never sends authentication, Firestore, or Functions requests to production.
      const assetHosts = new Set(['www.gstatic.com', 'fonts.gstatic.com', 'fonts.googleapis.com',
        'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'cdn.tailwindcss.com']);
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        return url.origin === new URL(baseUrl).origin || (url.protocol === 'https:' && assetHosts.has(url.hostname))
          ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      try {
        // Render the real shell and styles without booting authentication.
        await page.route(baseUrl, route => route.fulfill({ contentType: 'text/html', body: shell }));
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.evaluate(async ({ baseSource, classicSource, questions, language }) => {
          // Load the actual UI mode methods with isolated collaborators; no sign-in,
          // writes, real rewards or network-side account operations in this test.
          const source = (baseSource + '\n' + classicSource)
            .replace(/^import\s+.*;\s*$/gm, '')
            .replace(/export class /g, 'class ');
          const getState = () => ({ language });
          const escapeHTML = value => String(value).replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;').replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
          const getClasses = new Function('getState', 'escapeHTML', 'increment',
            source + '\nreturn { ClassicMode };');
          const { ClassicMode } = getClasses(getState, escapeHTML, x => x);
          const mode = new ClassicMode();
          await mode.init(Object.values(questions), { mode: 'classic' });
          mode.saveStatus = 'saved';
          mode.earnedCoins = 12;
          mode.earnedXP = 25;
          mode.finishQuiz = async () => {
            mode.isFinished = true;
            mode.showResults();
          };
          document.documentElement.lang = language;
          document.querySelector('#initial-splash')?.remove();
          const root = document.querySelector('#app-root');
          root.innerHTML = mode.renderQuestion(0);
          window.selectAnswer = el => mode.handleAnswer(el);
          window.nextQuestion = () => mode.nextQuestion();
          window.__quizSmoke = mode;
        }, { baseSource, classicSource, questions, language });

        for (let round = 0; round < 3; round++) {
          await page.locator('.answer-card').first().waitFor();
          const choice = page.locator('.answer-card[data-correct="' + (round < 2 ? 'true' : 'false') + '"]').first();
          const question = questions[await page.evaluate(() => window.__quizSmoke.getCurrentQuestion().questionEN)];
          assert.equal(await page.locator('.question-text').innerText(), question[isEN ? 'questionEN' : 'questionRU']);
          assert.match(await page.locator('.quiz-progress').innerText(), isEN ? /Question/ : /Вопрос/);
          assert.equal(await page.locator('#answer-explanation').isVisible(), false);
          if (round < 2) await choice.press(round === 0 ? 'Enter' : 'Space');
          else await choice.click();
          assert.equal(await choice.getAttribute('aria-pressed'), 'true');
          await page.locator('#answer-feedback:not([hidden])').waitFor();
          const result = await page.locator('#answer-feedback').getAttribute('data-result');
          assert.equal(result, round < 2 ? 'correct' : 'wrong');
          const explanation = page.locator('#answer-explanation');
          assert.equal(await explanation.isVisible(), true);
          assert.equal(await explanation.locator('p').last().innerText(), question[isEN ? 'explanationEN' : 'explanationRU']);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false,
            'no horizontal overflow with the explanation open');
          if (round === 2) await page.screenshot({ path: outputDir + '/quiz-explanation-' + tag + '.png', fullPage: true });
          if (round === 1) {
            assert.match(await page.locator('.answer-feedback-combo').innerText(), isEN ? /2 in a row/ : /2 подряд/);
          }
          const next = page.locator('#next-btn-container button');
          assert.match(await next.innerText(), round < 2 ? (isEN ? /Next/ : /Далее/) : (isEN ? /Finish/ : /Завершить/));
          await next.press('Enter');
          if (round < 2) {
            await page.locator('.answer-card:not(.answered)').first().waitFor({ timeout: 8000 });
          }
        }

        await page.locator('.arcade-result').waitFor({ timeout: 8000 });
        assert.match(await page.locator('.arcade-result h2').innerText(), isEN ? /Quiz complete/ : /Квиз завершён/);
        assert.match(await page.locator('.arcade-accuracy-heading strong').innerText(), /67%/);
        assert.match(await page.locator('.arcade-streak-summary').innerText(), /2/);
        assert.match(await page.locator('.arcade-xp-reward').innerText(), /\+25/);
        assert.match(await page.locator('.result-stats').innerText(), /\+12/);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
        assert.equal(overflow, false, 'no horizontal overflow');

        await page.screenshot({ path: outputDir + '/quiz-round-' + tag + '.png', fullPage: true });
        console.log(tag + ': real questions, explanations, keyboard, result and mock rewards — PASS');
      } catch (error) {
        failed = true;
        console.error(tag + ': ' + error.stack);
        await page.screenshot({ path: outputDir + '/quiz-round-' + tag + '-failed.png', fullPage: true }).catch(() => {});
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
