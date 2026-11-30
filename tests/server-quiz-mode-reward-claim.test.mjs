import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizFirestoreStore } from '../server/quiz-firestore-store.mjs';
import { buildQuestionCatalog } from '../server/question-delivery.mjs';
import { createModeSessionService } from '../server/quiz-mode-session-service.mjs';
import { accountLedgerEntryId } from '../server/account-ledger-entry.mjs';
import { claimModeSessionReward } from '../server/quiz-mode-reward-claim.mjs';

function fakeFirestore() {
    const records = new Map();
    let queue = Promise.resolve();
    const ref = path => ({ path, collection: name => ({ doc: id => ref(path + '/' + name + '/' + id) }) });
    return {
        records,
        collection: name => ({ doc: id => ref(name + '/' + id) }),
        runTransaction(callback) {
            const task = queue.then(async () => {
                const pending = [];
                let wrote = false;
                const tx = {
                    async get(document) {
                        assert.equal(wrote, false, 'transaction reads must precede writes');
                        return {
                            exists: records.has(document.path),
                            data: () => structuredClone(records.get(document.path))
                        };
                    },
                    create(document, value) {
                        wrote = true;
                        assert.equal(records.has(document.path), false, 'receipt must be immutable');
                        pending.push({ path: document.path, value: structuredClone(value) });
                    },
                    set(document, value) {
                        wrote = true;
                        pending.push({ path: document.path, value: structuredClone(value) });
                    },
                    update(document, fields) {
                        wrote = true;
                        pending.push({ path: document.path, fields: structuredClone(fields) });
                    }
                };
                const result = await callback(tx);
                for (const write of pending) {
                    if (write.fields) {
                        const current = structuredClone(records.get(write.path));
                        assert.ok(current);
                        for (const [key, value] of Object.entries(write.fields)) {
                            const parts = key.split('.');
                            let target = current;
                            for (const part of parts.slice(0, -1)) {
                                target[part] ??= {};
                                target = target[part];
                            }
                            target[parts.at(-1)] = value;
                        }
                        records.set(write.path, current);
                    } else records.set(write.path, write.value);
                }
                return result;
            });
            queue = task.catch(() => {});
            return task;
        }
    };
}

const catalog = buildQuestionCatalog({
    science: {
        easy: Array.from({ length: 12 }, (_, i) => ({
            questionRU: `Вопрос ${i}?`,
            questionEN: `Question ${i}?`,
            optionsRU: ['Нет', 'Да'],
            optionsEN: ['No', 'Yes'],
            correctIndex: 1,
            points: 10
        })),
        medium: [],
        hard: []
    }
});

function setup(random = () => 0.99) {
    const db = fakeFirestore();
    db.records.set('users/player', {
        experience: 5, weeklyExperience: 5, coins: 7, wins: 2,
        quizzesCompleted: 0,
        stats: { totalGames: 0, totalQuestions: 0, correctAnswers: 0, totalWins: 2, bestStreak: 1 },
        email: 'private@example.test',
        friends: ['friend'],
        shopInventory: { skip: 1, fifty: 1 }
    });
    const store = createQuizFirestoreStore(db);
    const service = createModeSessionService({ catalog, store, random });
    return { db, store, service };
}

async function answerAll(service, started, count, now = 2000) {
    let question = started.question;
    let result;
    for (let i = 0; i < count; i++) {
        result = await service.answer({
            uid: 'player', sessionId: started.sessionId,
            questionId: question.id, answerIndex: 1, now: now + i
        });
        question = result.nextQuestion;
    }
    return result;
}

test('Duel reward is atomic, increments wins only for a player victory, and replays once', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'duel', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await answerAll(service, started, 1);
    const [first, retry] = await Promise.all([
        claimModeSessionReward({ store, uid: 'player', sessionId: started.sessionId, at: 3000 }),
        claimModeSessionReward({ store, uid: 'player', sessionId: started.sessionId, at: 3000 })
    ]);
    assert.equal(first.won, true);
    assert.equal(first.alreadyClaimed, false);
    assert.equal(retry.alreadyClaimed, true);
    const user = db.records.get('users/player');
    assert.equal(user.wins, 3);
    assert.equal(user.stats.totalWins, 3);
    assert.equal(user.stats.totalGames, 1);
    assert.equal(user.stats.correctAnswers, 1);
    assert.deepEqual(user.achievements, ['first_quiz', 'first_win']);
    assert.deepEqual(db.records.get('achievementFacts/player'), { totalGames: 1, experience: first.xp, totalWins: 1, perfectGames: 0, level: 1, unlockedIds: ['first_quiz', 'first_win'] });
    assert.equal(db.records.get('achievementUnlockReceipts/player/unlocks/first_quiz').achievementId, 'first_quiz');
    const quizEvent = db.records.get(`accountLedger/player/entries/${accountLedgerEntryId('quiz_reward', started.sessionId)}`);
    assert.ok(quizEvent);
    assert.equal(quizEvent.coinsDelta, first.coins);
    assert.equal(quizEvent.xpDelta, first.xp);
    const achievementEvent = db.records.get(`accountLedger/player/entries/${accountLedgerEntryId('achievement_unlock', 'first_quiz')}`);
    assert.equal(achievementEvent.type, 'achievement_unlock');
    assert.equal(achievementEvent.achievementId, 'first_quiz');
    assert.equal(achievementEvent.coinsDelta, 0);
    assert.equal(achievementEvent.xpDelta, 0);
    assert.equal([...db.records.keys()].filter(path => path.startsWith('accountLedger/player/entries/')).length, 3);
    assert.equal(user.email, 'private@example.test');
    assert.deepEqual(user.friends, ['friend']);
});

test('Survival updates best streak using max semantics and does not increment wins', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 3, now: 1000
    });
    await answerAll(service, started, 3);
    const receipt = await claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 3000
    });
    assert.equal(receipt.bestStreak, 3);
    const user = db.records.get('users/player');
    assert.equal(user.stats.bestStreak, 3);
    assert.equal(db.records.get('achievementFacts/player').totalWins, 0);
    assert.equal(db.records.get('achievementFacts/player').perfectGames, 0);
    assert.equal(user.wins, 2);
    assert.equal(user.stats.totalWins, 2);
    const events = [...db.records.entries()].filter(([path]) => path.startsWith('accountLedger/player/entries/'));
    assert.equal(events.length, 2);
    assert.ok(events.some(([, event]) => event.type === 'quiz_reward' && event.coinsDelta === receipt.coins && event.xpDelta === receipt.xp));
    assert.ok(events.some(([, event]) => event.type === 'achievement_unlock' && event.achievementId === 'first_quiz'));
});

test('Time Trial applies strict 70 percent win threshold and server-scored rewards', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'time', category: 'science',
        difficulty: 'easy', count: 10, now: 1000
    });
    let question = started.question;
    for (let i = 0; i < 10; i++) {
        const result = await service.answer({
            uid: 'player', sessionId: started.sessionId,
            questionId: question.id, answerIndex: 1, now: 1100 + i
        });
        question = result.nextQuestion;
    }
    const receipt = await claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 2000
    });
    assert.equal(receipt.correctAnswers, 10);
    assert.equal(receipt.won, true);
    assert.equal(receipt.perfect, true);
    assert.ok(db.records.get('users/player').achievements.includes('perfect_score'));
    assert.equal(db.records.get('achievementFacts/player').totalWins, 1);
    assert.equal(db.records.get('achievementFacts/player').perfectGames, 1);
    assert.equal(db.records.get('users/player').wins, 3);
    const events = [...db.records.entries()].filter(([path]) => path.startsWith('accountLedger/player/entries/'));
    assert.equal(events.length, 4);
    assert.ok(events.some(([, event]) => event.type === 'quiz_reward' && event.coinsDelta === receipt.coins && event.xpDelta === receipt.xp));
    for (const achievementId of ['first_quiz', 'first_win', 'perfect_score']) {
        assert.ok(events.some(([, event]) => event.type === 'achievement_unlock' && event.achievementId === achievementId));
    }
});

test('foreign owner, incomplete run and corrupted mode log cannot claim rewards', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 2, now: 1000
    });
    await assert.rejects(claimModeSessionReward({
        store, uid: 'intruder', sessionId: started.sessionId, at: 2000
    }), /NOT_SESSION_OWNER/);
    await assert.rejects(claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 2000
    }), /SESSION_INCOMPLETE/);
    const stored = db.records.get(`quizSessions/${started.sessionId}`);
    stored.modeState.score = 999999;
    await assert.rejects(claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 901_000
    }), /INVALID_MODE_RESULT/);
    assert.equal(db.records.get('users/player').coins, 7);
    assert.equal(db.records.get(`quizSessions/${started.sessionId}`).finalized, false);
    assert.equal([...db.records.keys()].filter(path => path.startsWith('accountLedger/player/entries/')).length, 0);
});


test('Duel draw and loss never increment the player win counters', async () => {
    for (const scenario of [
        { name: 'draw', random: () => 0.99, expected: 'draw' },
        { name: 'loss', random: () => 0.1, expected: 'loss' }
    ]) {
        const { db, store, service } = setup(scenario.random);
        const started = await service.start({
            uid: 'player', mode: 'duel', category: 'science',
            difficulty: 'easy', count: 1, now: 1000
        });
        await service.answer({
            uid: 'player', sessionId: started.sessionId,
            questionId: started.question.id, answerIndex: 0, now: 2000
        });
        const receipt = await claimModeSessionReward({
            store, uid: 'player', sessionId: started.sessionId, at: 3000
        });
        assert.equal(receipt.outcome, scenario.expected, scenario.name);
        assert.equal(receipt.won, false);
        assert.equal(db.records.get('users/player').wins, 2);
        assert.equal(db.records.get('users/player').stats.totalWins, 2);
        assert.equal(db.records.get('achievementFacts/player').totalWins, 0);
        assert.equal(db.records.get('users/player').achievements.includes('first_win'), false);
    }
});

test('Survival can claim after losing all three lives and preserves the previous best streak', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 8, now: 1000
    });
    let question = started.question;
    for (const now of [2000, 3000, 4000]) {
        const answer = await service.answer({
            uid: 'player', sessionId: started.sessionId,
            questionId: question.id, answerIndex: 0, now
        });
        question = answer.nextQuestion;
    }
    assert.equal(question, null);
    const receipt = await claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 5000
    });
    assert.equal(receipt.livesRemaining, 0);
    assert.equal(receipt.answeredQuestions, 3);
    assert.equal(receipt.bestStreak, 0);
    const user = db.records.get('users/player');
    assert.equal(user.stats.bestStreak, 1);
    assert.equal(user.stats.totalGames, 1);
    assert.equal(user.stats.correctAnswers, 0);
});

test('Time Trial win threshold is exactly seven correct answers out of ten', async () => {
    for (const correctCount of [6, 7]) {
        const { db, store, service } = setup();
        const started = await service.start({
            uid: 'player', mode: 'time', category: 'science',
            difficulty: 'easy', count: 10, now: 1000
        });
        let question = started.question;
        for (let i = 0; i < 10; i++) {
            const answer = await service.answer({
                uid: 'player', sessionId: started.sessionId,
                questionId: question.id,
                answerIndex: i < correctCount ? 1 : 0,
                now: 1100 + i
            });
            question = answer.nextQuestion;
        }
        const receipt = await claimModeSessionReward({
            store, uid: 'player', sessionId: started.sessionId, at: 2000
        });
        assert.equal(receipt.correctAnswers, correctCount);
        assert.equal(receipt.won, correctCount === 7);
        assert.equal(db.records.get('users/player').wins, correctCount === 7 ? 3 : 2);
    }
});

test('mode reward claims sync level only for trusted registration baselines', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'duel', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await answerAll(service, started, 1);
    db.records.get('users/player').nickname = 'Player';
    db.records.set('achievementFacts/player', {
        totalGames: 0, experience: 90, totalWins: 0, perfectGames: 0,
        level: 1, unlockedIds: [], baselineTrusted: true
    });
    const syncedStore = createQuizFirestoreStore(db, { syncPublicProfiles: true });
    const receipt = await claimModeSessionReward({
        store: syncedStore, uid: 'player', sessionId: started.sessionId, at: 3000
    });
    assert.equal(receipt.xp, 10);
    assert.equal(db.records.get('achievementFacts/player').level, 2);
    assert.equal(db.records.get('users/player').level, 2);
    assert.equal(db.records.get('publicProfiles/player').level, 2);
});

test('mode reward claims preserve unverified legacy levels', async () => {
    const { db, store, service } = setup();
    db.records.get('users/player').level = 77;
    const started = await service.start({
        uid: 'player', mode: 'duel', category: 'science',
        difficulty: 'easy', count: 1, now: 1000
    });
    await answerAll(service, started, 1);
    await claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 3000
    });
    assert.equal(db.records.get('users/player').level, 77);
    assert.equal(Object.hasOwn(db.records.get('achievementFacts/player'), 'baselineTrusted'), false);
});


test('Survival skip is excluded from life loss and reward-claim integrity checks', async () => {
    const { db, store, service } = setup();
    const started = await service.start({
        uid: 'player', mode: 'survival', category: 'science',
        difficulty: 'easy', count: 3, now: 1000
    });
    const first = await service.answer({
        uid: 'player', sessionId: started.sessionId,
        questionId: started.question.id, answerIndex: 1, now: 1400
    });
    const skipped = await service.useBonus({
        uid: 'player', sessionId: started.sessionId, questionId: first.nextQuestion.id,
        effect: 'skip', operationId: 'claim-skip-operation-01', now: 1500
    });
    assert.equal(skipped.progress.lives, 3);
    assert.equal(skipped.progress.currentStreak, 1);
    const last = await service.answer({
        uid: 'player', sessionId: started.sessionId,
        questionId: skipped.nextQuestion.id, answerIndex: 1, now: 2500
    });
    assert.equal(last.progress.currentStreak, 2);
    const receipt = await claimModeSessionReward({
        store, uid: 'player', sessionId: started.sessionId, at: 3000
    });
    assert.equal(receipt.answeredQuestions, 3);
    assert.equal(receipt.correctAnswers, 2);
    assert.equal(receipt.livesRemaining, 3);
    assert.equal(receipt.bestStreak, 2);
    assert.equal(db.records.get('users/player').shopInventory.skip, 0);
});


test('Skip is a neutral completed round in Duel and Time Trial and remains claimable', async () => {
    for (const mode of ['duel', 'time']) {
        const { db, store, service } = setup();
        const started = await service.start({
            uid: 'player', mode, category: 'science',
            difficulty: 'easy', count: 1, now: 1000
        });
        const skipped = await service.useBonus({
            uid: 'player', sessionId: started.sessionId, questionId: started.question.id,
            effect: 'skip', operationId: `claim-skip-${mode}-0001`, now: 2000
        });
        assert.equal(skipped.skipped, true);
        assert.equal(skipped.finished, true);
        const receipt = await claimModeSessionReward({
            store, uid: 'player', sessionId: started.sessionId, at: 3000
        });
        assert.equal(receipt.answeredQuestions ?? receipt.totalQuestions, 1);
        assert.equal(receipt.correctAnswers, 0);
        assert.equal(db.records.get('users/player').shopInventory.skip, 0);
    }
});
