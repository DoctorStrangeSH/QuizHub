import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestionCatalog } from '../server/question-delivery.mjs';
import { createQuizService } from '../server/quiz-service.mjs';

const catalog = buildQuestionCatalog({
    science: {
        easy: [
            { questionRU: 'Два плюс два?', questionEN: 'Two plus two?',
              optionsRU: ['3', '4'], optionsEN: ['3', '4'],
              correctIndex: 1, points: 10 },
            { questionRU: 'Один плюс один?', questionEN: 'One plus one?',
              optionsRU: ['2', '3'], optionsEN: ['2', '3'],
              correctIndex: 0, points: 10 }
        ]
    }
});

function makeStore() {
    const sessions = new Map();
    const facts = new Map();
    const receipts = new Set();
    const ledgerEntries = new Map();
    const users = new Map([['user-1', {
        experience: 0, weeklyExperience: 0, coins: 0,
        quizzesCompleted: 0, stats: {}
    }]]);
    let queue = Promise.resolve();
    return {
        sessions, users, ledgerEntries,
        runTransaction(callback) {
            const task = queue.then(async () => {
                const staged = new Map();
                const tx = {
                    getSession: async id => structuredClone(staged.get(`s:${id}`) ?? sessions.get(id)),
                    getUser: async id => structuredClone(staged.get(`u:${id}`) ?? users.get(id)),
                    getAchievementFacts: async id => structuredClone(staged.get(`f:${id}`) ?? facts.get(id) ?? null),
                    setAchievementFacts: async (id, value) => { staged.set(`f:${id}`, structuredClone(value)); },
                    createAchievementReceipts: async (id, ids) => { for (const achievementId of ids) staged.set(`r:${id}:${achievementId}`, true); },
                    setSession: async (id, value) => { staged.set(`s:${id}`, structuredClone(value)); },
                    setUser: async (id, value) => { staged.set(`u:${id}`, structuredClone(value)); },
                    setShopInventory: async (id, shopInventory) => {
                        const user = structuredClone(staged.get(`u:${id}`) ?? users.get(id));
                        if (!user) throw new Error('USER_NOT_FOUND');
                        user.shopInventory = structuredClone(shopInventory);
                        staged.set(`u:${id}`, user);
                    },
                    createLedgerEntry: async entry => {
                        const key = `l:${entry.uid}:${entry.entryId}`;
                        if (ledgerEntries.has(key) || staged.has(key)) throw new Error('LEDGER_ENTRY_EXISTS');
                        staged.set(key, structuredClone(entry));
                    }
                };
                const result = await callback(tx);
                for (const [key, value] of staged) {
                    if (key.startsWith('s:')) sessions.set(key.slice(2), value);
                    else if (key.startsWith('u:')) users.set(key.slice(2), value);
                    else if (key.startsWith('f:')) facts.set(key.slice(2), value);
                    else if (key.startsWith('r:')) receipts.add(key.slice(2));
                    else if (key.startsWith('l:')) ledgerEntries.set(key, value);
                }
                return result;
            });
            queue = task.catch(() => {});
            return task;
        }
    };
}

test('complete backend quiz flow hides answers and grants once', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, language: 'en', now: 1000
    });
    assert.equal(started.totalQuestions, 2);
    assert.equal(started.deadlineAt, 6000);
    assert.equal(started.question.question, started.question.question.trim());
    assert.equal('correctIndex' in started.question, false);
    assert.equal('points' in started.question, false);

    const firstCorrect = catalog.get(started.question.id).correctIndex;
    const first = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: firstCorrect,
        now: 2000, language: 'en'
    });
    assert.equal(first.correct, true);
    assert.equal(first.finished, false);
    assert.ok(first.nextQuestion?.id);
    assert.equal('correctIndex' in first.nextQuestion, false);

    const secondCorrect = catalog.get(first.nextQuestion.id).correctIndex;
    const second = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: first.nextQuestion.id, answerIndex: secondCorrect, now: 3000
    });
    assert.equal(second.finished, true);
    assert.equal(second.nextQuestion, null);

    const [one, two] = await Promise.all([
        quiz.complete({ uid: 'user-1', sessionId: started.sessionId, now: 4000 }),
        quiz.complete({ uid: 'user-1', sessionId: started.sessionId, now: 4000 })
    ]);
    assert.equal(one.score, 20);
    assert.equal(one.coins, 10);
    assert.equal(two.alreadyClaimed, true);
    assert.equal(store.users.get('user-1').coins, 10);
    assert.equal(store.users.get('user-1').quizzesCompleted, 1);
    assert.equal(store.users.get('user-1').wins, 1);
    assert.equal(store.users.get('user-1').stats.totalWins, 1);
    assert.equal(store.ledgerEntries.size, 1, 'a completed quiz appends one account ledger event');
    assert.deepEqual(store.users.get('user-1').achievements, ['first_quiz', 'first_win']);
});

test('foreign caller cannot answer or claim another player session', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await assert.rejects(quiz.answer({
        uid: 'intruder', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    }), /NOT_SESSION_OWNER/);
    await assert.rejects(quiz.complete({
        uid: 'intruder', sessionId: started.sessionId, now: 2000
    }), /NOT_SESSION_OWNER/);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 0);
});

test('duplicate and out-of-order answers do not change stored session', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const first = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    });
    const replay = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2200
    });
    assert.equal(replay.replayed, true);
    assert.equal(replay.nextQuestion.id, first.nextQuestion.id);
    await assert.rejects(quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 2300
    }), /ANSWER_ALREADY_LOCKED/);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 1);
    assert.notEqual(first.nextQuestion.id, started.question.id);
});

test('resume returns the next unanswered question without exposing its answer', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const initial = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 1500, language: 'en'
    });
    assert.equal(initial.status, 'in_progress');
    assert.equal(initial.question.id, started.question.id);
    assert.equal(initial.answeredQuestions, 0);
    assert.equal('correctIndex' in initial.question, false);

    const first = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    });
    const resumed = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 2500
    });
    assert.equal(resumed.answeredQuestions, 1);
    assert.equal(resumed.question.id, first.nextQuestion.id);
    assert.equal('points' in resumed.question, false);
});

test('resume enforces ownership and reveals only final receipt after completion', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await assert.rejects(quiz.resume({
        uid: 'intruder', sessionId: started.sessionId, now: 2000
    }), /NOT_SESSION_OWNER/);
    await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    });
    assert.equal((await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 2200
    })).status, 'ready_to_complete');
    await quiz.complete({ uid: 'user-1', sessionId: started.sessionId, now: 2300 });
    const final = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 2400
    });
    assert.equal(final.status, 'completed');
    assert.equal(final.receipt.alreadyClaimed, true);
});

test('expired sessions do not disclose unanswered questions', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const result = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 6001
    });
    assert.equal(result.status, 'expired');
    assert.equal(result.question, null);
    assert.equal(result.totalQuestions, 2);
});

test('simultaneous identical answer submissions advance only once', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const request = {
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    };
    const [first, retry] = await Promise.all([quiz.answer(request), quiz.answer(request)]);
    assert.equal(first.replayed, false);
    assert.equal(retry.replayed, true);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 1);
});

test('fully answered session remains ready to complete after its deadline', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 2000
    });
    const resumed = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, now: 7000
    });
    assert.equal(resumed.status, 'ready_to_complete');
    assert.equal(resumed.question, null);
    const receipt = await quiz.complete({
        uid: 'user-1', sessionId: started.sessionId, now: 7000
    });
    assert.equal(receipt.answeredQuestions, 1);
});

test('start and answer reject invalid or forged timestamps even on retries', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store, sessionDurationMs: 5000 });
    await assert.rejects(quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: Number.MAX_SAFE_INTEGER
    }), /INVALID_TIME/);
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    const request = {
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0
    };
    await assert.rejects(quiz.answer({ ...request, now: NaN }), /INVALID_TIME/);
    await assert.rejects(quiz.answer({ ...request, now: 999 }), /INVALID_TIME/);
    await quiz.answer({ ...request, now: 2000 });
    await assert.rejects(quiz.answer({ ...request, now: 999 }), /INVALID_TIME/);
    await assert.rejects(quiz.answer({ ...request }), /INVALID_TIME/);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 1);
});

test('unverified game modes cannot create reward-bearing server sessions', async () => {
    const store = makeStore();
    const quiz = createQuizService({ catalog, store });
    for (const mode of ['survival', 'timetrial', 'duel', 'admin', '', null]) {
        await assert.rejects(quiz.start({
            uid: 'user-1', mode, category: 'science',
            difficulty: 'easy', count: 1, now: 1000
        }), /UNSUPPORTED_QUIZ_MODE/);
    }
    assert.equal(store.sessions.size, 0);
    assert.equal(store.users.get('user-1').coins, 0);
});


test('Classic Skip consumes inventory once, advances without credit and remains claimable', async () => {
    const store = makeStore();
    store.users.get('user-1').shopInventory = { skip: 1, fifty: 0 };
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    assert.equal(started.consumables.skip, 1);
    const request = {
        uid: 'user-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'skip', operationId: 'classic-skip-operation-01', now: 1500
    };
    const skipped = await quiz.useBonus(request);
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.correct, false);
    assert.equal(skipped.points, 0);
    assert.equal(skipped.finished, false);
    assert.equal(store.users.get('user-1').shopInventory.skip, 0);
    const resumedAfterSkip = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, language: 'en', now: 1600
    });
    assert.equal(resumedAfterSkip.status, 'in_progress');
    assert.equal(resumedAfterSkip.answeredQuestions, 1);
    assert.equal(resumedAfterSkip.question.id, skipped.nextQuestion.id);
    assert.equal(resumedAfterSkip.consumables.skip, 0);
    const replay = await quiz.useBonus(request);
    assert.equal(replay.replayed, true);
    assert.equal(store.users.get('user-1').shopInventory.skip, 0);
    const answer = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: skipped.nextQuestion.id,
        answerIndex: catalog.get(skipped.nextQuestion.id).correctIndex, now: 2000
    });
    assert.equal(answer.finished, true);
    const receipt = await quiz.complete({ uid: 'user-1', sessionId: started.sessionId, now: 2500 });
    assert.equal(receipt.answeredQuestions, 2);
    assert.equal(receipt.correctAnswers, 1);
    assert.equal(store.users.get('user-1').quizzesCompleted, 1);
});

test('Classic 50/50 filters options on the server and rejects eliminated indexes', async () => {
    const fourOptionCatalog = buildQuestionCatalog({
        science: { easy: [{
            questionRU: 'Четыре варианта?', questionEN: 'Four options?',
            optionsRU: ['А', 'Б', 'В', 'Г'], optionsEN: ['A', 'B', 'C', 'D'],
            correctIndex: 2, points: 10
        }] }
    });
    const store = makeStore();
    store.users.get('user-1').shopInventory = { fifty: 1 };
    const quiz = createQuizService({ catalog: fourOptionCatalog, store, random: () => 0.99 });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, language: 'en', now: 1000
    });
    const filtered = await quiz.useBonus({
        uid: 'user-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'fifty', operationId: 'classic-fifty-operation-01', now: 1500
    });
    assert.deepEqual(filtered.question.answerIndexes, [2, 3]);
    assert.deepEqual(filtered.question.options, ['C', 'D']);
    assert.equal(store.users.get('user-1').shopInventory.fifty, 0);
    const resumedAfterFifty = await quiz.resume({
        uid: 'user-1', sessionId: started.sessionId, language: 'en', now: 1550
    });
    assert.equal(resumedAfterFifty.question.id, started.question.id);
    assert.deepEqual(resumedAfterFifty.question.options, ['C', 'D']);
    assert.deepEqual(resumedAfterFifty.question.answerIndexes, [2, 3]);
    assert.equal(resumedAfterFifty.consumables.fifty, 0);
    await assert.rejects(quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 1600
    }), /INVALID_ANSWER/);
    const answered = await quiz.answer({
        uid: 'user-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 2, now: 1700
    });
    assert.equal(answered.correct, true);
    assert.equal(answered.finished, true);
});

test('Classic bonus rejects empty inventory and conflicting operation replay', async () => {
    const store = makeStore();
    store.users.get('user-1').shopInventory = { skip: 1 };
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const request = {
        uid: 'user-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'skip', operationId: 'classic-skip-operation-02', now: 1500
    };
    const skipped = await quiz.useBonus(request);
    await assert.rejects(quiz.useBonus({
        ...request, effect: 'fifty'
    }), /BONUS_OPERATION_CONFLICT/);
    await assert.rejects(quiz.useBonus({
        ...request,
        questionId: skipped.nextQuestion.id,
        operationId: 'classic-skip-operation-03'
    }), /BONUS_NOT_OWNED/);
    assert.equal(store.users.get('user-1').shopInventory.skip, 0);
});


test('simultaneous identical Classic bonus requests deduct inventory exactly once', async () => {
    const store = makeStore();
    store.users.get('user-1').shopInventory = { skip: 1 };
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const request = {
        uid: 'user-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'skip', operationId: 'classic-parallel-skip-01', now: 1500
    };
    const [first, retry] = await Promise.all([
        quiz.useBonus(request), quiz.useBonus(request)
    ]);
    assert.deepEqual([first.replayed, retry.replayed].sort(), [false, true]);
    assert.equal(first.inventoryCount, 0);
    assert.equal(retry.inventoryCount, 0);
    assert.equal(store.users.get('user-1').shopInventory.skip, 0);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 1);
});


test('Classic bonus rejects malformed operation identifiers before touching inventory', async () => {
    const store = makeStore();
    store.users.get('user-1').shopInventory = { skip: 1 };
    const quiz = createQuizService({ catalog, store });
    const started = await quiz.start({
        uid: 'user-1', mode: 'classic', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    for (const operationId of ['', 'short', 'bad operation id', 'x'.repeat(129)]) {
        await assert.rejects(quiz.useBonus({
            uid: 'user-1', sessionId: started.sessionId,
            questionId: started.question.id, effect: 'skip',
            operationId, now: 1500
        }), /INVALID_BONUS_OPERATION_ID/);
    }
    assert.equal(store.users.get('user-1').shopInventory.skip, 1);
    assert.equal(store.sessions.get(started.sessionId).answers.length, 0);
});
