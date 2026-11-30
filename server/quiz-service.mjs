import { randomUUID } from 'node:crypto';
import { createSession, submitAnswer } from './quiz-session-core.mjs';
import { selectQuestions, canonicalQuestion, publicQuestion } from './question-delivery.mjs';
import { claimSessionReward } from './quiz-reward-claim.mjs';

// Trusted-backend orchestration contract. Must be mounted behind an authenticated
// server endpoint, not imported by the browser. The store adapter must implement
// serializable transactions. The current Firebase app has not been switched.
export function createQuizService({ catalog, store, sessionDurationMs = 15 * 60 * 1000, random = Math.random }) {
    if (!(catalog instanceof Map) || !store || typeof store.runTransaction !== 'function' ||
        typeof random !== 'function') {
        throw new Error('INVALID_SERVICE_CONFIGURATION');
    }
    if (!Number.isSafeInteger(sessionDurationMs) || sessionDurationMs < 1000) {
        throw new Error('INVALID_DURATION');
    }

    function publicSessionQuestion(canonical, language, optionIndexes = null) {
        if (!canonical) return null;
        const question = catalog.get(canonical.id);
        if (!question) throw new Error('QUESTION_NOT_FOUND');
        const visible = publicQuestion(question, language);
        if (optionIndexes == null) return visible;
        if (!Array.isArray(optionIndexes) || optionIndexes.length !== 2 ||
            optionIndexes.some(index => !Number.isSafeInteger(index) || index < 0 || index >= visible.options.length) ||
            new Set(optionIndexes).size !== 2) throw new Error('INVALID_ACTIVE_QUESTION_OPTIONS');
        return { ...visible, options: optionIndexes.map(index => visible.options[index]), answerIndexes: [...optionIndexes] };
    }

    function publicConsumables(user) {
        const inventory = user?.shopInventory && typeof user.shopInventory === 'object' &&
            !Array.isArray(user.shopInventory) ? user.shopInventory : {};
        return Object.fromEntries(['skip', 'fifty'].map(effect => {
            const count = inventory[effect] ?? 0;
            return [effect, Number.isSafeInteger(count) && count >= 0 ? count : 0];
        }));
    }

    return {
        async start({ uid, mode, category, difficulty, count, language = 'ru', now }) {
            // Only Classic scoring has been verified end-to-end on this server.
            // Survival, Time Trial and Duel need dedicated trusted scoring rules
            // before they can create a reward-bearing session.
            if (mode !== 'classic') throw new Error('UNSUPPORTED_QUIZ_MODE');
            if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + sessionDurationMs)) {
                throw new Error('INVALID_TIME');
            }
            const selected = selectQuestions(catalog, { category, difficulty, count });
            const id = randomUUID();
            const session = createSession({
                uid, mode,
                questions: selected.map(canonicalQuestion),
                startedAt: now,
                deadlineAt: now + sessionDurationMs
            });
            const consumables = await store.runTransaction(async tx => {
                if (await tx.getSession(id)) throw new Error('SESSION_ID_COLLISION');
                const user = await tx.getUser(uid);
                await tx.setSession(id, session);
                return publicConsumables(user);
            });
            return {
                sessionId: id,
                mode: 'classic',
                deadlineAt: session.deadlineAt,
                totalQuestions: session.questions.length,
                consumables,
                question: publicQuestion(selected[0], language)
            };
        },

        async resume({ uid, sessionId, language = 'ru', now }) {
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (!Number.isSafeInteger(now)) throw new Error('INVALID_TIME');
            return store.runTransaction(async tx => {
                const session = await tx.getSession(sessionId);
                if (!session) throw new Error('SESSION_NOT_FOUND');
                if (session.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                if (session.finalized) {
                    // Return the existing receipt only to the session owner.
                    return {
                        status: 'completed',
                        sessionId,
                        mode: 'classic',
                        receipt: session.receipt ? { ...session.receipt, alreadyClaimed: true } : null
                    };
                }
                const answeredQuestions = session.answers.length;
                const user = await tx.getUser(uid);
                const finished = answeredQuestions === session.questions.length;
                const expired = now >= session.deadlineAt;
                const next = !finished && !expired ? session.questions[answeredQuestions] : null;
                const question = next ? catalog.get(next.id) : null;
                if (next && !question) throw new Error('QUESTION_NOT_FOUND');
                return {
                    status: finished ? 'ready_to_complete' : expired ? 'expired' : 'in_progress',
                    sessionId,
                    mode: 'classic',
                    deadlineAt: session.deadlineAt,
                    answeredQuestions,
                    totalQuestions: session.questions.length,
                    consumables: publicConsumables(user),
                    question: next ? publicSessionQuestion(
                        next, language,
                        session.activeQuestionOptions?.questionId === next.id
                            ? session.activeQuestionOptions.optionIndexes : null
                    ) : null
                };
            });
        },

        async answer({ uid, sessionId, questionId, answerIndex, language = 'ru', now }) {
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');
            return store.runTransaction(async tx => {
                const stored = await tx.getSession(sessionId);
                if (!stored) throw new Error('SESSION_NOT_FOUND');
                if (stored.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                if (now < stored.startedAt) throw new Error('INVALID_TIME');
                // A request may be retried after a network timeout when the
                // original answer was already committed. Replay only an exact
                // match; never allow changing a previously recorded answer.
                const previousIndex = stored.answers.findIndex(answer => answer.questionId === questionId);
                if (previousIndex !== -1) {
                    if (stored.finalized) throw new Error('SESSION_CLOSED');
                    const previous = stored.answers[previousIndex];
                    if (previous.answerIndex !== answerIndex) throw new Error('ANSWER_ALREADY_LOCKED');
                    const canonical = stored.questions[previousIndex];
                    if (!canonical || canonical.id !== questionId) throw new Error('INVALID_ANSWER_LOG');
                    const next = stored.questions[stored.answers.length];
                    const nextQuestion = next && now <= stored.deadlineAt
                        ? publicSessionQuestion(next, language,
                            stored.activeQuestionOptions?.questionId === next.id
                                ? stored.activeQuestionOptions.optionIndexes : null)
                        : null;
                    return {
                        correct: previous.answerIndex === canonical.correctIndex,
                        skipped: Boolean(previous.skipped),
                        points: previous.answerIndex === canonical.correctIndex ? canonical.points : 0,
                        finished: stored.answers.length === stored.questions.length,
                        nextQuestion,
                        replayed: true
                    };
                }
                // Apply modifications only to a copy; failed requests must not
                // mutate an object cached by the persistence adapter.
                const allowedOptions = stored.activeQuestionOptions?.questionId === questionId
                    ? stored.activeQuestionOptions.optionIndexes : null;
                if (allowedOptions && !allowedOptions.includes(answerIndex)) throw new Error('INVALID_ANSWER');
                const session = structuredClone(stored);
                const outcome = submitAnswer(session, {
                    uid, questionId, answerIndex, at: now
                });
                session.activeQuestionOptions = null;
                await tx.setSession(sessionId, session);
                const next = session.questions[session.answers.length];
                const nextQuestion = next ? catalog.get(next.id) : null;
                if (next && !nextQuestion) throw new Error('QUESTION_NOT_FOUND');
                return {
                    correct: outcome.correct,
                    points: outcome.points,
                    finished: outcome.finished,
                    nextQuestion: nextQuestion ? publicQuestion(nextQuestion, language) : null,
                    replayed: false
                };
            });
        },

        async useBonus({ uid, sessionId, questionId, effect, operationId, language = 'ru', now }) {
            if (typeof uid !== 'string' || !uid.trim()) throw new Error('AUTH_REQUIRED');
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (typeof questionId !== 'string' || !questionId) throw new Error('INVALID_QUESTION_ID');
            if (!['skip', 'fifty'].includes(effect)) throw new Error('INVALID_BONUS');
            if (typeof operationId !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(operationId)) {
                throw new Error('INVALID_BONUS_OPERATION_ID');
            }
            if (!['ru', 'en'].includes(language)) throw new Error('INVALID_LANGUAGE');
            if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');

            return store.runTransaction(async tx => {
                const stored = await tx.getSession(sessionId);
                if (!stored) throw new Error('SESSION_NOT_FOUND');
                if (stored.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                const receipts = Array.isArray(stored.bonusReceipts) ? stored.bonusReceipts : [];
                const previous = receipts.find(receipt => receipt.operationId === operationId);
                if (previous) {
                    if (previous.effect !== effect || previous.questionId !== questionId) {
                        throw new Error('BONUS_OPERATION_CONFLICT');
                    }
                    return { ...previous.result, replayed: true };
                }
                if (stored.finalized) throw new Error('SESSION_CLOSED');
                if (now < stored.startedAt) throw new Error('INVALID_TIME');
                if (now >= stored.deadlineAt) throw new Error('SESSION_EXPIRED');
                const index = stored.answers.length;
                const canonical = stored.questions[index];
                if (!canonical || canonical.id !== questionId) throw new Error('OUT_OF_ORDER');
                if (stored.answers.some(answer => answer.questionId === questionId)) {
                    throw new Error('QUESTION_ALREADY_ANSWERED');
                }
                if (effect === 'fifty' && stored.activeQuestionOptions?.questionId === questionId) {
                    throw new Error('BONUS_ALREADY_USED');
                }
                if (effect === 'fifty' && canonical.optionCount < 3) throw new Error('BONUS_NOT_APPLICABLE');

                const user = await tx.getUser(uid);
                if (!user) throw new Error('USER_NOT_FOUND');
                const inventory = user.shopInventory && typeof user.shopInventory === 'object' &&
                    !Array.isArray(user.shopInventory) ? { ...user.shopInventory } : {};
                const count = inventory[effect] ?? 0;
                if (!Number.isSafeInteger(count) || count < 0) throw new Error('INVALID_SHOP_INVENTORY');
                if (count < 1) throw new Error('BONUS_NOT_OWNED');

                const session = structuredClone(stored);
                let result;
                if (effect === 'fifty') {
                    const incorrect = Array.from({ length: canonical.optionCount }, (_, option) => option)
                        .filter(option => option !== canonical.correctIndex);
                    const randomValue = random();
                    if (typeof randomValue !== 'number' || randomValue < 0 || randomValue >= 1) {
                        throw new Error('INVALID_RANDOM_SOURCE');
                    }
                    const optionIndexes = [canonical.correctIndex,
                        incorrect[Math.floor(randomValue * incorrect.length)]].sort((a, b) => a - b);
                    session.activeQuestionOptions = { questionId, optionIndexes };
                    const question = catalog.get(canonical.id);
                    if (!question) throw new Error('QUESTION_NOT_FOUND');
                    result = {
                        effect, questionId, inventoryCount: count - 1,
                        question: publicSessionQuestion(canonical, language, optionIndexes),
                        finished: false
                    };
                } else {
                    const outcome = submitAnswer(session, {
                        uid, questionId, answerIndex: null, skipped: true, at: now
                    });
                    session.activeQuestionOptions = null;
                    result = {
                        effect, questionId, inventoryCount: count - 1,
                        skipped: true, correct: false, points: 0,
                        finished: outcome.finished,
                        nextQuestion: outcome.finished ? null : publicSessionQuestion(
                            session.questions[session.answers.length], language
                        )
                    };
                }
                inventory[effect] = count - 1;
                await tx.setShopInventory(uid, inventory);
                session.bonusReceipts = [...receipts, { operationId, effect, questionId, result }];
                await tx.setSession(sessionId, session);
                return { ...result, replayed: false };
            });
        },

        async complete({ uid, sessionId, now }) {
            return claimSessionReward({ store, sessionId, uid, at: now });
        }
    };
}
