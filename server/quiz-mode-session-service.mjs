import { randomUUID } from 'node:crypto';
import { selectQuestions, canonicalQuestion, publicQuestion } from './question-delivery.mjs';
import { createModeState, getModeResult } from './quiz-mode-session.mjs';
import { applyCanonicalModeAnswer, resolvePublicMode } from './quiz-mode-answer-core.mjs';

const MODE_LIMITS = Object.freeze({ duel: 7, survival: 100, timetrial: 10 });
const QUESTION_TIME_MS = 15_000;

function validateStart({ uid, now, count, language }) {
    if (typeof uid !== 'string' || !uid.trim()) throw new Error('AUTH_REQUIRED');
    if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');
    if (!Number.isSafeInteger(count) || count < 1 || count > 100) throw new Error('INVALID_COUNT');
    if (!['ru', 'en'].includes(language)) throw new Error('INVALID_LANGUAGE');
}

function currentIndex(state) {
    return state.mode === 'duel' ? state.roundsPlayed : state.answeredQuestions;
}

function publicConsumables(user) {
    const inventory = user?.shopInventory && typeof user.shopInventory === 'object' &&
        !Array.isArray(user.shopInventory) ? user.shopInventory : {};
    return Object.fromEntries(['skip', 'fifty'].map(effect => {
        const count = inventory[effect] ?? 0;
        return [effect, Number.isSafeInteger(count) && count >= 0 ? count : 0];
    }));
}

function publicProgress(state) {
    if (state.mode === 'survival') {
        return {
            answeredQuestions: state.answeredQuestions,
            totalQuestions: state.totalQuestions,
            score: state.score,
            lives: state.lives,
            currentStreak: state.currentStreak,
            bestStreak: state.bestStreak
        };
    }
    if (state.mode === 'duel') {
        return {
            answeredQuestions: state.roundsPlayed,
            totalQuestions: state.totalQuestions,
            playerScore: state.playerScore,
            aiScore: state.aiScore,
            playerCorrect: state.playerCorrect,
            aiCorrect: state.aiCorrect
        };
    }
    return {
        answeredQuestions: state.answeredQuestions,
        totalQuestions: state.totalQuestions,
        score: state.score,
        correctAnswers: state.correctAnswers
    };
}

function questionDeadline(state, now, sessionDeadlineAt) {
    return state.mode === 'timetrial' ? Math.min(now + QUESTION_TIME_MS, sessionDeadlineAt) : null;
}

function publicNext(catalog, canonical, language, optionIndexes = null) {
    if (!canonical) return null;
    const question = catalog.get(canonical.id);
    if (!question) throw new Error('QUESTION_NOT_FOUND');
    const visible = publicQuestion(question, language);
    if (optionIndexes == null) return visible;
    if (!Array.isArray(optionIndexes) || optionIndexes.length < 2 ||
        optionIndexes.some(index => !Number.isSafeInteger(index) || index < 0 || index >= visible.options.length) ||
        new Set(optionIndexes).size !== optionIndexes.length) {
        throw new Error('INVALID_ACTIVE_QUESTION_OPTIONS');
    }
    return {
        ...visible,
        options: optionIndexes.map(index => visible.options[index]),
        answerIndexes: [...optionIndexes]
    };
}

function activeQuestionOptions(session, questionId) {
    return session.activeQuestionOptions?.questionId === questionId
        ? session.activeQuestionOptions.optionIndexes
        : null;
}

export function createModeSessionService({
    catalog,
    store,
    sessionDurationMs = 15 * 60 * 1000,
    random = Math.random
}) {
    if (!(catalog instanceof Map) || !store || typeof store.runTransaction !== 'function' ||
        typeof random !== 'function') throw new Error('INVALID_SERVICE_CONFIGURATION');
    if (!Number.isSafeInteger(sessionDurationMs) || sessionDurationMs < 1000) {
        throw new Error('INVALID_DURATION');
    }

    return {
        async start({ uid, mode, category = 'all', difficulty = 'easy', count, language = 'ru', now }) {
            validateStart({ uid, now, count, language });
            const domainMode = resolvePublicMode(mode);
            if (!Object.hasOwn(MODE_LIMITS, domainMode)) throw new Error('UNSUPPORTED_QUIZ_MODE');
            if (!Number.isSafeInteger(now + sessionDurationMs)) throw new Error('INVALID_TIME');
            const selectedCount = Math.min(count, MODE_LIMITS[domainMode]);
            const selected = selectQuestions(catalog, { category, difficulty, count: selectedCount });
            const id = randomUUID();
            const deadlineAt = now + sessionDurationMs;
            const modeState = createModeState(domainMode, {
                difficulty,
                totalQuestions: selected.length
            });
            const session = {
                uid,
                mode,
                domainMode,
                startedAt: now,
                deadlineAt,
                questions: selected.map(canonicalQuestion),
                modeState,
                acceptedAnswers: [],
                questionDeadlineAt: questionDeadline(modeState, now, deadlineAt),
                finalized: false
            };
            const consumables = await store.runTransaction(async tx => {
                if (await tx.getSession(id)) throw new Error('SESSION_ID_COLLISION');
                const user = await tx.getUser(uid);
                await tx.setSession(id, session);
                return publicConsumables(user);
            });
            return {
                sessionId: id,
                mode,
                deadlineAt,
                questionDeadlineAt: session.questionDeadlineAt,
                totalQuestions: selected.length,
                progress: publicProgress(modeState),
                consumables,
                question: publicQuestion(selected[0], language)
            };
        },

        async resume({ uid, sessionId, language = 'ru', now }) {
            if (typeof uid !== 'string' || !uid.trim()) throw new Error('AUTH_REQUIRED');
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');
            if (!['ru', 'en'].includes(language)) throw new Error('INVALID_LANGUAGE');
            return store.runTransaction(async tx => {
                const session = await tx.getSession(sessionId);
                if (!session) throw new Error('SESSION_NOT_FOUND');
                if (session.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                if (session.finalized) return {
                    status: 'completed',
                    result: session.result,
                    receipt: session.receipt ?? null
                };
                const index = currentIndex(session.modeState);
                const finished = index >= session.questions.length ||
                    (session.domainMode === 'survival' && session.modeState.lives <= 0);
                const expired = now >= session.deadlineAt;
                const user = await tx.getUser(uid);
                const question = !finished && !expired
                    ? publicNext(
                        catalog, session.questions[index], language,
                        activeQuestionOptions(session, session.questions[index].id)
                    )
                    : null;
                return {
                    status: finished ? 'ready_to_complete' : expired ? 'expired' : 'in_progress',
                    sessionId,
                    mode: session.mode,
                    answeredQuestions: index,
                    totalQuestions: session.questions.length,
                    progress: publicProgress(session.modeState),
                    consumables: publicConsumables(user),
                    deadlineAt: session.deadlineAt,
                    questionDeadlineAt: session.questionDeadlineAt,
                    question
                };
            });
        },

        async answer({ uid, sessionId, questionId, answerIndex, language = 'ru', now }) {
            if (typeof uid !== 'string' || !uid.trim()) throw new Error('AUTH_REQUIRED');
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (typeof questionId !== 'string' || !questionId) throw new Error('INVALID_QUESTION_ID');
            if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');
            if (!['ru', 'en'].includes(language)) throw new Error('INVALID_LANGUAGE');
            return store.runTransaction(async tx => {
                const stored = await tx.getSession(sessionId);
                if (!stored) throw new Error('SESSION_NOT_FOUND');
                if (stored.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                if (stored.finalized) throw new Error('SESSION_CLOSED');
                if (now < stored.startedAt) throw new Error('INVALID_TIME');
                const prior = stored.acceptedAnswers.find(item => item.questionId === questionId);
                if (prior) {
                    if (prior.answerIndex !== answerIndex) throw new Error('ANSWER_ALREADY_LOCKED');
                    const nextIndex = currentIndex(stored.modeState);
                    return {
                        ...prior.result,
                        replayed: true,
                        progress: publicProgress(stored.modeState),
                        finished: nextIndex >= stored.questions.length ||
                            (stored.domainMode === 'survival' && stored.modeState.lives <= 0),
                        questionDeadlineAt: stored.questionDeadlineAt ?? null,
                        nextQuestion: nextIndex >= stored.questions.length ||
                            (stored.domainMode === 'survival' && stored.modeState.lives <= 0)
                            ? null
                            : publicNext(catalog, stored.questions[nextIndex], language)
                    };
                }
                const index = currentIndex(stored.modeState);
                if (index >= stored.questions.length ||
                    (stored.domainMode === 'survival' && stored.modeState.lives <= 0)) {
                    throw new Error('MODE_FINISHED');
                }
                const canonical = stored.questions[index];
                if (!canonical || canonical.id !== questionId) throw new Error('OUT_OF_ORDER');
                const allowedOptions = activeQuestionOptions(stored, questionId);
                if (allowedOptions && !allowedOptions.includes(answerIndex)) throw new Error('INVALID_ANSWER');
                const session = structuredClone(stored);
                const aiRandomValue = session.domainMode === 'duel' ? random() : undefined;
                const applied = applyCanonicalModeAnswer({
                    state: session.modeState,
                    question: canonical,
                    answerIndex,
                    now,
                    sessionDeadlineAt: session.deadlineAt,
                    questionDeadlineAt: session.questionDeadlineAt,
                    aiRandomValue
                });
                session.modeState = applied.state;
                session.activeQuestionOptions = null;
                session.acceptedAnswers.push({
                    questionId,
                    answerIndex,
                    answeredAt: now,
                    result: applied.result
                });
                const nextIndex = currentIndex(session.modeState);
                const finished = applied.finished;
                session.questionDeadlineAt = !finished && session.domainMode === 'timetrial'
                    ? questionDeadline(session.modeState, now, session.deadlineAt)
                    : null;
                await tx.setSession(sessionId, session);
                return {
                    ...applied.result,
                    finished,
                    replayed: false,
                    progress: publicProgress(session.modeState),
                    questionDeadlineAt: session.questionDeadlineAt,
                    nextQuestion: finished ? null : publicNext(catalog, session.questions[nextIndex], language)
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

                const index = currentIndex(stored.modeState);
                if (index >= stored.questions.length ||
                    (stored.domainMode === 'survival' && stored.modeState.lives <= 0)) {
                    throw new Error('MODE_FINISHED');
                }
                const canonical = stored.questions[index];
                if (!canonical || canonical.id !== questionId) throw new Error('OUT_OF_ORDER');
                if (stored.acceptedAnswers.some(answer => answer.questionId === questionId)) {
                    throw new Error('QUESTION_ALREADY_ANSWERED');
                }
                if (effect === 'fifty' && activeQuestionOptions(stored, questionId)) {
                    throw new Error('BONUS_ALREADY_USED');
                }
                if (effect === 'fifty' && canonical.optionCount < 3) {
                    throw new Error('BONUS_NOT_APPLICABLE');
                }
                if (stored.domainMode === 'timetrial' &&
                    Number.isSafeInteger(stored.questionDeadlineAt) && now >= stored.questionDeadlineAt) {
                    throw new Error('QUESTION_EXPIRED');
                }

                // Read inventory in the same Firestore transaction as the session.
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
                    const retainedWrong = incorrect[Math.floor(randomValue * incorrect.length)];
                    const optionIndexes = [canonical.correctIndex, retainedWrong].sort((a, b) => a - b);
                    session.activeQuestionOptions = { questionId, optionIndexes };
                    result = {
                        effect, questionId, inventoryCount: count - 1,
                        question: publicNext(catalog, canonical, language, optionIndexes),
                        finished: false
                    };
                } else {
                    const previousLives = session.modeState.lives;
                    const previousStreak = session.modeState.currentStreak;
                    const incorrectIndex = canonical.correctIndex === 0 ? 1 : 0;
                    const aiRandomValue = session.domainMode === 'duel' ? random() : undefined;
                    const applied = applyCanonicalModeAnswer({
                        state: session.modeState,
                        question: canonical,
                        answerIndex: incorrectIndex,
                        now,
                        sessionDeadlineAt: session.deadlineAt,
                        questionDeadlineAt: session.questionDeadlineAt,
                        aiRandomValue
                    });
                    session.modeState = applied.state;
                    if (session.domainMode === 'survival') {
                        session.modeState.lives = previousLives;
                        session.modeState.currentStreak = previousStreak;
                        const last = session.modeState.answerLog.at(-1);
                        last.skipped = true;
                    } else if (session.domainMode === 'timetrial') {
                        session.modeState.answerLog.at(-1).skipped = true;
                    } else {
                        session.modeState.roundLog.at(-1).playerSkipped = true;
                    }
                    session.activeQuestionOptions = null;
                    const answerResult = { ...applied.result, skipped: true };
                    session.acceptedAnswers.push({
                        questionId, answerIndex: null, answeredAt: now, result: answerResult
                    });
                    const nextIndex = currentIndex(session.modeState);
                    const finished = nextIndex >= session.questions.length ||
                        (session.domainMode === 'survival' && session.modeState.lives <= 0);
                    session.questionDeadlineAt = !finished && session.domainMode === 'timetrial'
                        ? questionDeadline(session.modeState, now, session.deadlineAt)
                        : null;
                    result = {
                        ...answerResult,
                        effect, inventoryCount: count - 1, finished,
                        progress: publicProgress(session.modeState),
                        questionDeadlineAt: session.questionDeadlineAt,
                        nextQuestion: finished ? null : publicNext(catalog, session.questions[nextIndex], language)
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
            if (typeof uid !== 'string' || !uid.trim()) throw new Error('AUTH_REQUIRED');
            if (typeof sessionId !== 'string' || !sessionId) throw new Error('INVALID_SESSION_ID');
            if (!Number.isSafeInteger(now) || now < 0) throw new Error('INVALID_TIME');
            return store.runTransaction(async tx => {
                const stored = await tx.getSession(sessionId);
                if (!stored) throw new Error('SESSION_NOT_FOUND');
                if (stored.uid !== uid) throw new Error('NOT_SESSION_OWNER');
                if (stored.finalized) return { ...stored.result, alreadyFinalized: true };
                const index = currentIndex(stored.modeState);
                const finished = index >= stored.questions.length ||
                    (stored.domainMode === 'survival' && stored.modeState.lives <= 0);
                if (!finished && now < stored.deadlineAt) throw new Error('SESSION_INCOMPLETE');
                const session = structuredClone(stored);
                const result = getModeResult(session.modeState);
                session.finalized = true;
                session.finalizedAt = now;
                session.result = result;
                await tx.setSession(sessionId, session);
                return { ...result, alreadyFinalized: false };
            });
        }
    };
}
