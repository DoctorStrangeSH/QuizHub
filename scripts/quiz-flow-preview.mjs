import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import questionBank from '../app/data/questions/index.js';

const baseUrl = process.env.QUIZHUB_PREVIEW_URL || 'http://127.0.0.1:8765/';
const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const quizModules = ['timer','daily-challenge','daily-results','modes/base','modes/classic',
  'modes/duel','modes/survival','modes/timetrial','modes/daily-challenge'];
const modeSource = quizModules.map(name =>
  readFileSync(new URL('../app/modules/quiz/' + name + '.js', import.meta.url), 'utf8')
    .replace(/^import\s+.*;\s*$/gm, '').replace(/^export /gm, '')
).join('\n');
const cases = {
  classic: { progress: [/Вопрос/, /Question/], result: [/Квиз завершён/, /Quiz complete/] },
  duel: { progress: [/Раунд/, /Round/], result: [/Победа|Ничья|ИИ победил/, /Victory|Draw|AI wins/] },
  survival: { progress: [/Жизни/, /Lives/], result: [/Выживание завершено/, /Survival complete/] },
  time: { progress: [/Вопрос/, /Question/], result: [/Квиз завершён/, /Time Trial complete/] },
  daily: { progress: [/Вопрос/, /Question/], result: [/Ежедневное испытание завершено/, /Daily challenge complete/] }
};
const realPrompts = [
  'How many Earth days does a full day–night cycle last on Mercury?',
  'Which method detects exoplanets by the periodic drop in starlight as a planet passes in front of its star?',
  'Which component of the ribosome plays the main catalytic role in peptide bond formation?',
  'What initiates a core-collapse supernova in a massive star?'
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
async function checkRound(context, { viewport, language, modeKey, testCase }) {
  const tag = modeKey + '-' + viewport.name + '-' + language;
  const isEN = language === 'en';
  const locale = isEN ? 1 : 0;
  // Local shell + styles only; Firebase and other non-asset traffic is blocked.
  const assetHosts = new Set(['www.gstatic.com', 'fonts.gstatic.com', 'fonts.googleapis.com',
    'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'cdn.tailwindcss.com']);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === new URL(baseUrl).origin || (url.protocol === 'https:' && assetHosts.has(url.hostname))
      ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  try {
    await page.route(baseUrl, route => route.fulfill({ contentType: 'text/html', body: shell }));
    if (modeKey === 'time') await page.clock.install();
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(async ({ modeSource, questions, language, modeKey }) => {
      const getState = () => ({ language, gameSettings: { difficulty: 'easy' } });
      const escapeHTML = value => String(value).replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
      const getClasses = new Function('getState', 'escapeHTML', 'increment', 'auth',
        modeSource + '\nreturn { classic: ClassicMode, duel: DuelMode, survival: SurvivalMode, time: TimeTrialMode, daily: DailyChallengeMode };');
      const modes = getClasses(getState, escapeHTML, x => x, { currentUser: null });
      const mode = new modes[modeKey]();
      await mode.init(Object.values(questions).slice(0, modeKey === 'survival' ? 4 : 3), {
        mode: modeKey, challengeDate: '2026-12-07'
      });
      window.__saveCalls = 0;
      mode.saveResults = async () => {
        window.__saveCalls++;
        mode.saveStatus = 'saved';
        mode.earnedCoins = 12;
        mode.earnedXP = 25;
      };
      document.documentElement.lang = language;
      document.querySelector('#initial-splash')?.remove();
      document.querySelector('#app-root').innerHTML = mode.renderQuestion(0);
      window.selectAnswer = el => mode.handleAnswer(el);
      window.duelAnswer = el => mode.handlePlayerAnswer(el);
      window.nextQuestion = () => mode.nextQuestion();
      window.__quizSmoke = mode;
      mode.afterQuestionRendered?.();
    }, { modeSource, questions, language, modeKey });

    for (let round = 0; round < 3; round++) {
      await page.locator('.answer-card:not(.answered)').first().waitFor({ timeout: 8000 });
      const question = questions[await page.evaluate(() => window.__quizSmoke.getCurrentQuestion().questionEN)];
      assert.equal(await page.locator('.question-text').innerText(), question[isEN ? 'questionEN' : 'questionRU']);
      assert.match(await page.locator('[data-quiz-progress-label]').innerText(), testCase.progress[locale]);
      const explanation = page.locator('#answer-explanation');
      assert.equal(await explanation.isVisible(), false);
      const timeout = modeKey === 'time' && round === 1;
      const correct = modeKey !== 'survival' && round < 2;
      if (timeout) {
        const timer = page.locator('#timer-display');
        assert.match(await timer.innerText(), isEN ? /\d+ s/ : /\d+ с/);
        const score = await page.evaluate(() => window.__quizSmoke.score);
        await page.clock.fastForward(16000);
        assert.match(await timer.innerText(), /0/);
        await page.locator('.answer-card[data-correct="true"]').first().evaluate(element => element.click());
        assert.equal(await page.evaluate(() => window.__quizSmoke.score), score, 'late answers cannot award points');
      } else {
        const choice = page.locator('.answer-card[data-correct="' + correct + '"]').first();
        if (round < 2) await choice.press(round === 0 ? 'Enter' : 'Space');
        else await choice.click();
        assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      }
      if (modeKey === 'duel') {
        const outcome = page.locator('.duel-round-result[role="status"]');
        await outcome.waitFor();
        assert.match(await outcome.innerText(), isEN ? /Correct|Wrong/ : /Верно|Мимо/);
        assert.equal(await page.locator('.duel-player .duel-score').innerText(),
          String(await page.evaluate(() => window.__quizSmoke.playerScore)));
      } else {
        await page.locator('#answer-feedback:not([hidden])').waitFor();
        const result = await page.locator('#answer-feedback').getAttribute('data-result');
        assert.equal(result, timeout ? 'timeout' : correct ? 'correct' : 'wrong');
      }
      if (modeKey === 'classic' && round === 1) {
        assert.match(await page.locator('.answer-feedback-combo').innerText(), isEN ? /2 in a row/ : /2 подряд/);
      }
      if (modeKey === 'survival') {
        assert.match(await page.locator('[data-quiz-progress-label]').innerText(), new RegExp('(?:Lives|Жизни): ' + (2 - round)));
        assert.equal((await page.locator('.lives-display').innerText()).split('🖤').length - 1, round + 1);
      }
      assert.equal(await explanation.isVisible(), true);
      assert.equal(await explanation.locator('p').last().innerText(), question[isEN ? 'explanationEN' : 'explanationRU']);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false,
        'no horizontal overflow with the explanation open');
      const next = page.locator('#next-btn-container button');
      assert.match(await next.innerText(), round < 2 ? (isEN ? /Next/ : /Далее|Следующий/) : (isEN ? /Finish/ : /Завершить/));
      await next.press('Enter');
    }
    const result = page.locator('.quiz-result');
    await result.waitFor({ timeout: 8000 });
    assert.match(await result.locator('h2').innerText(), testCase.result[locale]);
    assert.equal(await page.evaluate(() => window.__saveCalls), modeKey === 'daily' ? 0 : 1);
    if (modeKey === 'classic') {
      assert.match(await result.locator('.arcade-accuracy-heading strong').innerText(), /67%/);
      assert.match(await result.locator('.arcade-streak-summary').innerText(), /2/);
      assert.match(await result.locator('.arcade-xp-reward').innerText(), /\+25/);
    }
    if (modeKey === 'daily') {
      assert.match(await result.locator('.daily-result-hint').innerText(), isEN ? /Practice result only/ : /Только тренировочный результат/);
      assert.equal(await result.locator('.daily-result-segment').count(), 3);
      assert.equal(await result.locator('.daily-result-segment.is-correct').count(), 2);
    } else {
      assert.match(await result.innerText(), /\+12/);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
    assert.equal(overflow, false, 'no horizontal overflow at results');
    await page.screenshot({ path: outputDir + '/quiz-round-' + tag + '.png', fullPage: true });
    console.log(tag + ': real questions, explanations, keyboard and result — PASS');
  } catch (error) {
    failed = true;
    console.error(tag + ': ' + error.stack);
    await page.screenshot({ path: outputDir + '/quiz-round-' + tag + '-failed.png', fullPage: true }).catch(() => {});
  }
}

try {
  for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 320, height: 700 }]) {
    for (const language of ['ru', 'en']) {
      for (const [modeKey, testCase] of Object.entries(cases)) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce', serviceWorkers: 'block'
        });
        try {
          await checkRound(context, { viewport, language, modeKey, testCase });
        } finally {
          await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
