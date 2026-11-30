import test from 'node:test';
import assert from 'node:assert/strict';
import { createModeSessionController } from '../app/modules/quiz/mode-session-controller.js';

function sequenceRandom(values) {
    let index = 0;
    return () => values[index++] ?? 0;
}

test('controller maps shuffled visible option back to canonical server index', async () => {
    const calls = [];
    const controller = createModeSessionController({
        random: sequenceRandom([0, 0, 0]),
        client: {
            start: async () => ({
                sessionId: 'session-1', mode: 'duel', deadlineAt: 9000, totalQuestions: 2,
                question: { id: 'q1', question: 'Question?', options: ['A', 'B', 'C', 'D'] }
            }),
            answer: async payload => {
                calls.push(payload);
                return {
                    correct: payload.answerIndex === 3,
                    finished: false,
                    nextQuestion: { id: 'q2', question: 'Next?', options: ['E', 'F'] }
                };
            },
            resume: async () => ({}),
            claim: async () => ({})
        }
    });
    const started = await controller.start({ mode: 'duel', count: 2 });
    assert.deepEqual(started.question.options, ['B', 'C', 'D', 'A']);
    await controller.answerDisplayed(2);
    assert.equal(calls[0].answerIndex, 3);
    assert.equal(calls[0].questionId, 'q1');
    assert.equal(controller.getState().question.id, 'q2');
});

test('controller prevents double answers while a request is pending', async () => {
    let release;
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 's', mode: 'survival', deadlineAt: 5000, totalQuestions: 1,
                question: { id: 'q', question: 'Q', options: ['A', 'B'] }
            }),
            answer: () => new Promise(resolve => { release = resolve; }),
            resume: async () => ({}), claim: async () => ({})
        }
    });
    await controller.start({ mode: 'survival', count: 1 });
    const pending = controller.answerDisplayed(0);
    await assert.rejects(controller.answerDisplayed(1), /NO_ACTIVE_QUESTION/);
    release({ finished: true, correct: true });
    await pending;
    assert.equal(controller.getState().status, 'ready_to_claim');
});

test('controller restores server session without exposing answer keys', async () => {
    const controller = createModeSessionController({
        client: {
            start: async () => ({}), answer: async () => ({}),
            resume: async () => ({
                status: 'in_progress', sessionId: 's', mode: 'time',
                answeredQuestions: 2, totalQuestions: 10, deadlineAt: 9000,
                questionDeadlineAt: 8000,
                question: { id: 'q3', question: 'Restored?', options: ['X', 'Y'] }
            }),
            claim: async () => ({})
        }
    });
    const state = await controller.resume({ sessionId: 's' });
    assert.equal(state.answeredQuestions, 2);
    assert.equal(state.question.id, 'q3');
    assert.equal('correctIndex' in state.question, false);
});

test('controller claims only a ready session and stores the server receipt', async () => {
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 's', mode: 'survival', deadlineAt: 9000, totalQuestions: 1,
                question: { id: 'q', question: 'Q', options: ['A', 'B'] }
            }),
            answer: async () => ({ finished: true, score: 10 }),
            resume: async () => ({}),
            claim: async () => ({ xp: 5, coins: 2, alreadyClaimed: false })
        }
    });
    await assert.rejects(controller.claim(), /SESSION_NOT_READY/);
    await controller.start({ mode: 'survival', count: 1 });
    await controller.answerDisplayed(0);
    const complete = await controller.claim();
    assert.equal(complete.status, 'completed');
    assert.equal(complete.receipt.xp, 5);
});


test('controller allows claiming a session that resume marks ready_to_complete', async () => {
    let claimCalls = 0;
    const controller = createModeSessionController({
        client: {
            start: async () => ({}), answer: async () => ({}),
            resume: async () => ({
                status: 'ready_to_complete', sessionId: 's-expired',
                mode: 'time', answeredQuestions: 4, totalQuestions: 10,
                deadlineAt: 1000, question: null
            }),
            claim: async ({ sessionId }) => {
                claimCalls++;
                return { sessionId, xp: 4, coins: 2 };
            }
        }
    });
    const resumed = await controller.resume({ sessionId: 's-expired' });
    assert.equal(resumed.status, 'ready_to_complete');
    const completed = await controller.claim();
    assert.equal(claimCalls, 1);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.receipt.sessionId, 's-expired');
});


test('controller carries server-owned progress through start, answer and resume', async () => {
    const initialProgress = {
        answeredQuestions: 0, totalQuestions: 2, score: 0,
        lives: 3, currentStreak: 0, bestStreak: 0
    };
    const updatedProgress = {
        answeredQuestions: 1, totalQuestions: 2, score: 10,
        lives: 3, currentStreak: 1, bestStreak: 1
    };
    let resumed = false;
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 'progress-session', mode: 'survival',
                deadlineAt: 9000, totalQuestions: 2, progress: initialProgress,
                question: { id: 'q1', question: 'Question?', options: ['A', 'B'] }
            }),
            answer: async () => ({
                correct: true, finished: false, progress: updatedProgress,
                nextQuestion: { id: 'q2', question: 'Next?', options: ['C', 'D'] }
            }),
            resume: async () => ({
                status: 'in_progress', sessionId: 'progress-session', mode: 'survival',
                answeredQuestions: 1, totalQuestions: 2, deadlineAt: 9000,
                progress: updatedProgress,
                question: { id: 'q2', question: 'Next?', options: ['C', 'D'] }
            }),
            claim: async () => ({})
        }
    });
    assert.deepEqual((await controller.start({ mode: 'survival', count: 2 })).progress, initialProgress);
    assert.deepEqual((await controller.answerDisplayed(0)).state.progress, updatedProgress);
    resumed = await controller.resume({ sessionId: 'progress-session' });
    assert.deepEqual(resumed.progress, updatedProgress);
});


test('controller preserves canonical indexes after server-side 50/50 filtering and decrements inventory', async () => {
    const calls = [];
    const controller = createModeSessionController({
        random: sequenceRandom([0]),
        client: {
            start: async () => ({
                sessionId: 's-fifty', mode: 'survival', deadlineAt: 9000, totalQuestions: 1,
                consumables: { skip: 2, fifty: 1 },
                question: { id: 'q1', question: 'Question?', options: ['A', 'B', 'C', 'D'] }
            }),
            useBonus: async payload => {
                calls.push(payload);
                return {
                    effect: 'fifty', inventoryCount: 0,
                    question: { id: 'q1', question: 'Question?', options: ['C', 'D'], answerIndexes: [2, 3] }
                };
            },
            answer: async payload => ({ correct: payload.answerIndex === 2, finished: true }),
            resume: async () => ({}), claim: async () => ({})
        }
    });
    const started = await controller.start({ mode: 'survival', count: 1 });
    const filtered = await controller.useBonus({
        effect: 'fifty', operationId: 'fifty-operation-0001'
    });
    assert.equal(calls[0].questionId, 'q1');
    assert.equal(filtered.state.consumables.fifty, 0);
    assert.deepEqual(filtered.state.question.options, ['D', 'C']);
    await controller.answerDisplayed(1);
    assert.equal(controller.getState().result.correct, true);
});

test('controller applies Skip response and advances without trusting client inventory', async () => {
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 's-skip', mode: 'survival', deadlineAt: 9000, totalQuestions: 2,
                consumables: { skip: 1, fifty: 0 },
                question: { id: 'q1', question: 'Question?', options: ['A', 'B'] }
            }),
            useBonus: async () => ({
                effect: 'skip', skipped: true, inventoryCount: 0, finished: false,
                progress: { answeredQuestions: 1, totalQuestions: 2, score: 0, lives: 3, currentStreak: 0, bestStreak: 0 },
                nextQuestion: { id: 'q2', question: 'Next?', options: ['C', 'D'] }
            }),
            answer: async () => ({}), resume: async () => ({}), claim: async () => ({})
        }
    });
    await controller.start({ mode: 'survival', count: 2 });
    const skipped = await controller.useBonus({
        effect: 'skip', operationId: 'skip-operation-0001'
    });
    assert.equal(skipped.state.answeredQuestions, 1);
    assert.equal(skipped.state.progress.lives, 3);
    assert.equal(skipped.state.consumables.skip, 0);
    assert.equal(skipped.state.question.id, 'q2');
});


test('controller reuses the same bonus operation ID after an uncertain network failure', async () => {
    const operationIds = [];
    let attempts = 0;
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 'session-retry-123456', mode: 'survival',
                deadlineAt: 9000, totalQuestions: 1,
                question: { id: 'question-retry-123456', question: 'Q?', options: ['A', 'B'] }
            }),
            useBonus: async payload => {
                operationIds.push(payload.operationId);
                attempts++;
                if (attempts === 1) {
                    // The server commits Skip and deducts the item, but the
                    // response is lost before the browser receives it.
                    throw new Error('NETWORK_TIMEOUT');
                }
                return {
                    replayed: true,
                    effect: 'skip', skipped: true, inventoryCount: 0, finished: true,
                    progress: { answeredQuestions: 1, totalQuestions: 1, score: 0, lives: 3, currentStreak: 0, bestStreak: 0 },
                    nextQuestion: null
                };
            },
            answer: async () => ({}), resume: async () => ({}), claim: async () => ({})
        }
    });
    await controller.start({ mode: 'survival', count: 1 });
    await assert.rejects(controller.useBonus({ effect: 'skip' }), /NETWORK_TIMEOUT/);
    const completed = await controller.useBonus({ effect: 'skip' });
    assert.equal(completed.state.status, 'ready_to_claim');
    assert.equal(completed.response.replayed, true);
    assert.equal(completed.state.answeredQuestions, 1);
    assert.equal(completed.state.consumables.skip, 0);
    assert.equal(operationIds.length, 2);
    assert.equal(operationIds[0], operationIds[1]);
});


test('controller reconciles server progress when the first accepted answer response is lost', async () => {
    const requests = [];
    let attempts = 0;
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 'session-answer-retry-123456',
                mode: 'classic',
                deadlineAt: 9000,
                totalQuestions: 2,
                progress: { answeredQuestions: 0 },
                question: { id: 'question-answer-retry-123456', question: 'Q?', options: ['A', 'B'] }
            }),
            answer: async payload => {
                requests.push(payload);
                attempts++;
                if (attempts === 1) {
                    // Simulate the server committing the answer while the response
                    // is lost before it reaches the browser.
                    throw new Error('NETWORK_TIMEOUT');
                }
                return {
                    replayed: true,
                    correct: true,
                    finished: false,
                    progress: {
                        answeredQuestions: 1,
                        totalQuestions: 2,
                        score: 10,
                        lives: 3,
                        currentStreak: 1,
                        bestStreak: 1
                    },
                    nextQuestion: {
                        id: 'question-answer-retry-next',
                        question: 'Next?',
                        options: ['C', 'D']
                    }
                };
            },
            resume: async () => ({}),
            claim: async () => ({})
        }
    });
    await controller.start({ mode: 'classic', count: 2 });
    await assert.rejects(controller.answerDisplayed(0), /NETWORK_TIMEOUT/);
    assert.equal(controller.getState().answeredQuestions, 0);
    const retried = await controller.answerDisplayed(0);
    assert.equal(retried.response.replayed, true);
    assert.equal(retried.state.answeredQuestions, 1);
    assert.equal(retried.state.progress.score, 10);
    assert.equal(retried.state.question.id, 'question-answer-retry-next');
    assert.deepEqual(requests[0], requests[1]);
});


test('controller restores the same 50/50 option set after the accepted bonus response is lost', async () => {
    const operationIds = [];
    let attempts = 0;
    const controller = createModeSessionController({
        random: sequenceRandom([0, 0, 0, 0]),
        client: {
            start: async () => ({
                sessionId: 'session-fifty-retry-123456',
                mode: 'duel',
                deadlineAt: 9000,
                totalQuestions: 2,
                consumables: { skip: 0, fifty: 1 },
                question: { id: 'question-fifty-retry-123456', question: 'Q?', options: ['A', 'B', 'C', 'D'] }
            }),
            useBonus: async payload => {
                operationIds.push(payload.operationId);
                attempts++;
                if (attempts === 1) {
                    // Simulate server-side filtering and inventory deduction,
                    // followed by a lost network response.
                    throw new Error('NETWORK_TIMEOUT');
                }
                return {
                    replayed: true,
                    effect: 'fifty',
                    inventoryCount: 0,
                    question: {
                        id: 'question-fifty-retry-123456',
                        question: 'Q?',
                        options: ['C', 'D'],
                        answerIndexes: [2, 3]
                    }
                };
            },
            answer: async payload => ({ correct: payload.answerIndex === 2, finished: false,
                nextQuestion: { id: 'next-question', question: 'Next?', options: ['X', 'Y'] } }),
            resume: async () => ({}),
            claim: async () => ({})
        }
    });
    await controller.start({ mode: 'duel', count: 2 });
    await assert.rejects(controller.useBonus({ effect: 'fifty' }), /NETWORK_TIMEOUT/);
    const retried = await controller.useBonus({ effect: 'fifty' });
    assert.equal(retried.response.replayed, true);
    assert.equal(retried.state.consumables.fifty, 0);
    assert.equal(retried.state.question.id, 'question-fifty-retry-123456');
    assert.deepEqual(new Set(retried.state.question.options), new Set(['C', 'D']));
    assert.equal(operationIds.length, 2);
    assert.equal(operationIds[0], operationIds[1]);
});


test('controller restores the same completion receipt after the claim response is lost', async () => {
    const claimRequests = [];
    let attempts = 0;
    const receipt = {
        sessionId: 'session-claim-retry-123456',
        score: 120,
        xp: 12,
        coins: 6,
        alreadyClaimed: true
    };
    const controller = createModeSessionController({
        client: {
            start: async () => ({
                sessionId: 'session-claim-retry-123456',
                mode: 'classic',
                deadlineAt: 9000,
                totalQuestions: 1,
                question: { id: 'question-claim-retry-123456', question: 'Q?', options: ['A', 'B'] }
            }),
            answer: async () => ({
                finished: true,
                progress: {
                    answeredQuestions: 1,
                    totalQuestions: 1,
                    score: 120,
                    lives: 3,
                    currentStreak: 1,
                    bestStreak: 1
                }
            }),
            resume: async () => ({
                status: 'completed',
                receipt
            }),
            claim: async payload => {
                claimRequests.push(payload);
                attempts++;
                if (attempts === 1) {
                    // Simulate a committed reward claim whose response was lost.
                    throw new Error('NETWORK_TIMEOUT');
                }
                return receipt;
            }
        }
    });
    await controller.start({ mode: 'classic', count: 1 });
    await controller.answerDisplayed(0);
    await assert.rejects(controller.claim(), /NETWORK_TIMEOUT/);
    assert.equal(controller.getState().status, 'ready_to_claim');
    const recovered = await controller.claim();
    assert.equal(recovered.status, 'completed');
    assert.equal(recovered.receipt.xp, 12);
    assert.equal(recovered.receipt.coins, 6);
    assert.equal(recovered.receipt.alreadyClaimed, true);
    assert.equal(claimRequests.length, 2);
    assert.deepEqual(claimRequests[0], claimRequests[1]);
});
