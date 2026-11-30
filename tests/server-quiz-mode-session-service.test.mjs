import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestionCatalog } from '../server/question-delivery.mjs';
import { createModeSessionService } from '../server/quiz-mode-session-service.mjs';

const catalog = buildQuestionCatalog({
    science: {
        easy: Array.from({ length: 12 }, (_, i) => ({
            questionRU: `Вопрос ${i}?`, questionEN: `Question ${i}?`,
            optionsRU: ['Нет', 'Да'], optionsEN: ['No', 'Yes'],
            correctIndex: 1, points: 10
        })),
        medium: [], hard: []
    }
});

function makeStore(initialUsers = {}) {
    const sessions = new Map();
    const users = new Map(Object.entries(initialUsers).map(([uid, value]) => [uid, structuredClone(value)]));
    let queue = Promise.resolve();
    return {
        sessions, users,
        runTransaction(callback) {
            const task = queue.then(async () => {
                const staged = new Map();
                const stagedUsers = new Map();
                const tx = {
                    getSession: async id => structuredClone(staged.get(id) ?? sessions.get(id) ?? null),
                    setSession: async (id, value) => staged.set(id, structuredClone(value)),
                    getUser: async uid => structuredClone(stagedUsers.get(uid) ?? users.get(uid) ?? null),
                    setShopInventory: async (uid, shopInventory) => {
                        const user = structuredClone(stagedUsers.get(uid) ?? users.get(uid));
                        if (!user) throw new Error('USER_NOT_FOUND');
                        user.shopInventory = structuredClone(shopInventory);
                        stagedUsers.set(uid, user);
                    }
                };
                const result = await callback(tx);
                for (const [id, value] of staged) sessions.set(id, value);
                for (const [uid, value] of stagedUsers) users.set(uid, value);
                return result;
            });
            queue = task.catch(() => {});
            return task;
        }
    };
}

test('Survival server session starts, answers, resumes and finalizes without exposing keys', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 5000 });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 4, now: 1000
    });
    assert.equal('correctIndex' in started.question, false);
    const first = await service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 1, now: 2000
    });
    assert.equal(first.correct, true);
    assert.equal(first.points, 10);
    assert.equal(first.finished, false);
    const resumed = await service.resume({
        uid: 'player-1', sessionId: started.sessionId, now: 2100
    });
    assert.equal(resumed.answeredQuestions, 1);
    assert.equal(resumed.question.id, first.nextQuestion.id);
    let nextQuestion = first.nextQuestion;
    for (const now of [2200, 2300, 2400]) {
        const next = await service.answer({
            uid: 'player-1', sessionId: started.sessionId, questionId: nextQuestion.id,
            answerIndex: 1, now
        });
        nextQuestion = next.nextQuestion;
    }
    assert.equal(nextQuestion, null);
    const completed = await service.complete({
        uid: 'player-1', sessionId: started.sessionId, now: 2500
    });
    assert.equal(completed.answeredQuestions, 4);
    assert.equal(completed.correctAnswers, 4);
});

test('Time Trial server deadlines award speed bonus and record timeout as incorrect', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'time', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    assert.equal(started.mode, 'time');
    assert.equal(started.questionDeadlineAt, 16_000);
    const fast = await service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 1, now: 5_999
    });
    assert.equal(fast.points, 15);
    assert.equal(fast.speedBonus, 5);
    assert.equal(fast.questionDeadlineAt, 20_999);
    const timeout = await service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: fast.nextQuestion.id,
        answerIndex: 999, now: 20_999
    });
    assert.equal(timeout.correct, false);
    assert.equal(timeout.timedOut, true);
    assert.equal(timeout.finished, true);
});

test('Duel persists AI outcome so identical retry does not reroll', async () => {
    const store = makeStore();
    let rolls = 0;
    const service = createModeSessionService({
        catalog, store, random: () => { rolls++; return 0.9; }
    });
    const started = await service.start({
        uid: 'player-1', mode: 'duel', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    const request = {
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 2000
    };
    const first = await service.answer(request);
    const retry = await service.answer(request);
    assert.equal(first.aiCorrect, false);
    assert.equal(retry.replayed, true);
    assert.equal(retry.aiCorrect, false);
    assert.equal(rolls, 1);
});

test('foreign owner, out-of-order and changed retry are rejected', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    await assert.rejects(service.answer({
        uid: 'intruder', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 1, now: 2000
    }), /NOT_SESSION_OWNER/);
    await assert.rejects(service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: 'wrong',
        answerIndex: 1, now: 2000
    }), /OUT_OF_ORDER/);
    const next = await service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 1, now: 2000
    });
    await assert.rejects(service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 0, now: 2100
    }), /ANSWER_ALREADY_LOCKED/);
    assert.ok(next.nextQuestion);
});

test('mode completion is idempotent and does not accept an early finish', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await assert.rejects(service.complete({
        uid: 'player-1', sessionId: started.sessionId, now: 2000
    }), /SESSION_INCOMPLETE/);
    await service.answer({
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        answerIndex: 1, now: 2000
    });
    const first = await service.complete({ uid: 'player-1', sessionId: started.sessionId, now: 2100 });
    const retry = await service.complete({ uid: 'player-1', sessionId: started.sessionId, now: 2200 });
    assert.equal(first.score, 10);
    assert.equal(retry.alreadyFinalized, true);
});


test('server responses expose safe mode progress without canonical answer data', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    assert.deepEqual(started.progress, {
        answeredQuestions: 0, totalQuestions: 2, score: 0,
        lives: 3, currentStreak: 0, bestStreak: 0
    });
    const answered = await service.answer({
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 2000
    });
    assert.deepEqual(answered.progress, {
        answeredQuestions: 1, totalQuestions: 2, score: 10,
        lives: 3, currentStreak: 1, bestStreak: 1
    });
    const resumed = await service.resume({
        uid: 'player-1', sessionId: started.sessionId, now: 2100
    });
    assert.deepEqual(resumed.progress, answered.progress);
    assert.equal('correctIndex' in answered.nextQuestion, false);
});


test('Survival ends immediately when the third life is lost', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 8, now: 1000
    });
    let question = started.question;
    for (const now of [2000, 3000, 4000]) {
        const answer = await service.answer({
            uid: 'player-1', sessionId: started.sessionId,
            questionId: question.id, answerIndex: 0, now
        });
        question = answer.nextQuestion;
        if (now < 4000) assert.equal(answer.finished, false);
        else {
            assert.equal(answer.finished, true);
            assert.equal(answer.progress.lives, 0);
            assert.equal(answer.progress.currentStreak, 0);
            assert.equal(answer.nextQuestion, null);
        }
    }
    const result = await service.complete({
        uid: 'player-1', sessionId: started.sessionId, now: 4100
    });
    assert.equal(result.livesRemaining, 0);
    assert.equal(result.answeredQuestions, 3);
});


test('replaying the third lost Survival life stays terminal and never returns another question', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 8, now: 1000
    });
    let question = started.question;
    let terminalRequest;
    for (const now of [2000, 3000, 4000]) {
        terminalRequest = {
            uid: 'player-1', sessionId: started.sessionId,
            questionId: question.id, answerIndex: 0, now
        };
        const answer = await service.answer(terminalRequest);
        question = answer.nextQuestion;
    }
    const retry = await service.answer(terminalRequest);
    assert.equal(retry.replayed, true);
    assert.equal(retry.finished, true);
    assert.equal(retry.progress.lives, 0);
    assert.equal(retry.nextQuestion, null);
    const resumed = await service.resume({
        uid: 'player-1', sessionId: started.sessionId, now: 4100
    });
    assert.equal(resumed.status, 'ready_to_complete');
    assert.equal(resumed.question, null);
});


test('concurrent identical Duel answer requests commit one round and reuse one opponent roll', async () => {
    const store = makeStore();
    let rolls = 0;
    const service = createModeSessionService({
        catalog, store, random: () => { rolls++; return 0.9; }
    });
    const started = await service.start({
        uid: 'player-1', mode: 'duel', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const request = {
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 2000
    };
    const [first, concurrentRetry] = await Promise.all([
        service.answer(request),
        service.answer(request)
    ]);
    assert.deepEqual(
        [first.correct, first.aiCorrect, first.points, first.progress],
        [concurrentRetry.correct, concurrentRetry.aiCorrect, concurrentRetry.points, concurrentRetry.progress]
    );
    assert.equal([first.replayed, concurrentRetry.replayed].filter(Boolean).length, 1);
    assert.equal(first.progress.answeredQuestions, 1);
    assert.equal(first.progress.playerScore, 10);
    assert.equal(rolls, 1);
    const resumed = await service.resume({
        uid: 'player-1', sessionId: started.sessionId, now: 2100
    });
    assert.equal(resumed.answeredQuestions, 1);
    assert.equal(resumed.progress.playerScore, 10);
});


const fourOptionCatalog = buildQuestionCatalog({
    science: {
        easy: Array.from({ length: 4 }, (_, i) => ({
            questionRU: `Четыре варианта ${i}?`, questionEN: `Four options ${i}?`,
            optionsRU: ['А', 'Б', 'В', 'Г'], optionsEN: ['A', 'B', 'C', 'D'],
            correctIndex: 2, points: 10
        })),
        medium: [], hard: []
    }
});

test('Skip consumes one item atomically and preserves Survival lives and streak', async () => {
    const store = makeStore({ 'player-1': { shopInventory: { skip: 1, fifty: 0 } } });
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 3, now: 1000
    });
    const first = await service.answer({
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 1500
    });
    assert.equal(first.progress.currentStreak, 1);
    const request = {
        uid: 'player-1', sessionId: started.sessionId, questionId: first.nextQuestion.id,
        effect: 'skip', operationId: 'skip-operation-0001', now: 2000
    };
    const skipped = await service.useBonus(request);
    assert.equal(skipped.skipped, true);
    assert.equal(skipped.correct, false);
    assert.equal(skipped.progress.answeredQuestions, 2);
    assert.equal(skipped.progress.lives, 3);
    assert.equal(skipped.progress.currentStreak, 1);
    assert.equal(skipped.progress.bestStreak, 1);
    assert.equal(store.users.get('player-1').shopInventory.skip, 0);
    const retry = await service.useBonus(request);
    assert.equal(retry.replayed, true);
    assert.equal(retry.progress.answeredQuestions, 2);
    assert.equal(store.users.get('player-1').shopInventory.skip, 0);
    const next = await service.answer({
        uid: 'player-1', sessionId: started.sessionId,
        questionId: skipped.nextQuestion.id, answerIndex: 1, now: 3000
    });
    assert.equal(next.progress.lives, 3);
    assert.equal(next.progress.answeredQuestions, 3);
    assert.equal(next.progress.currentStreak, 2);
});

test('50/50 keeps the correct option, maps visible answers to canonical indexes and cannot be consumed twice', async () => {
    const store = makeStore({ 'player-1': { shopInventory: { fifty: 1 } } });
    const service = createModeSessionService({
        catalog: fourOptionCatalog, store, random: () => 0.99
    });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    const request = {
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'fifty', operationId: 'fifty-operation-0001', now: 2000
    };
    const filtered = await service.useBonus(request);
    assert.equal(filtered.question.options.length, 2);
    assert.deepEqual(filtered.question.answerIndexes, [2, 3]);
    assert.equal('correctIndex' in filtered.question, false);
    assert.equal(filtered.inventoryCount, 0);
    assert.equal(store.users.get('player-1').shopInventory.fifty, 0);
    const retry = await service.useBonus(request);
    assert.equal(retry.replayed, true);
    assert.deepEqual(retry.question.answerIndexes, [2, 3]);
    await assert.rejects(service.useBonus({
        ...request, operationId: 'fifty-operation-0002'
    }), /BONUS_ALREADY_USED/);
    await assert.rejects(service.answer({
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 0, now: 3000
    }), /INVALID_ANSWER/);
    const answered = await service.answer({
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: filtered.question.answerIndexes[0], now: 3000
    });
    assert.equal(answered.correct, true);
    assert.equal(answered.finished, true);
});

test('bonus use rejects empty inventory, foreign owners and malformed operation identifiers', async () => {
    const store = makeStore({ 'player-1': { shopInventory: { skip: 0 } } });
    const service = createModeSessionService({ catalog, store });
    const started = await service.start({
        uid: 'player-1', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    const request = {
        uid: 'player-1', sessionId: started.sessionId, questionId: started.question.id,
        effect: 'skip', operationId: 'skip-operation-0002', now: 2000
    };
    await assert.rejects(service.useBonus(request), /BONUS_NOT_OWNED/);
    await assert.rejects(service.useBonus({ ...request, uid: 'intruder' }), /NOT_SESSION_OWNER/);
    await assert.rejects(service.useBonus({ ...request, operationId: 'x' }), /INVALID_BONUS_OPERATION_ID/);
    assert.equal(store.users.get('player-1').shopInventory.skip, 0);
});


test('Time Trial answer replay preserves the next question deadline after an uncertain response', async () => {
    const store = makeStore();
    const service = createModeSessionService({ catalog, store, sessionDurationMs: 60_000 });
    const started = await service.start({
        uid: 'player-1', mode: 'time', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    const request = {
        uid: 'player-1', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 5999
    };
    const accepted = await service.answer(request);
    assert.equal(accepted.questionDeadlineAt, 20_999);
    const replay = await service.answer(request);
    assert.equal(replay.replayed, true);
    assert.equal(replay.questionDeadlineAt, accepted.questionDeadlineAt);
    assert.equal(replay.nextQuestion.id, accepted.nextQuestion.id);
    assert.equal(replay.progress.answeredQuestions, 1);
});
