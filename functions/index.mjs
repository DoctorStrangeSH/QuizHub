import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import questionBank, { retiredQuestionBank } from '../app/data/questions/index.js';
import { buildQuestionCatalog } from '../server/question-delivery.mjs';
import { createServerDailyChallenge } from '../server/daily-challenge-service.mjs';
import { createAuthenticatedDailyChallengeHandler } from '../server/authenticated-daily-challenge-handler.mjs';
import { createDailyFirestoreStore } from '../server/daily-firestore-store.mjs';
import { createDailyCallableAdapter } from '../server/firebase-daily-callable-adapter.mjs';

import { createQuizFirestoreStore } from '../server/quiz-firestore-store.mjs';
import { createQuizService } from '../server/quiz-service.mjs';
import { createAuthenticatedQuizHandler } from '../server/authenticated-quiz-handler.mjs';
import { createQuizCallableAdapter } from '../server/firebase-quiz-callable-adapter.mjs';
import { createPlayerProfile } from '../server/profile-create.mjs';
import { createProfileCallableAdapter } from '../server/profile-create-callable-adapter.mjs';
import { updatePlayerTimeZone } from '../server/profile-timezone-update.mjs';
import { createProfileTimeZoneCallableAdapter } from '../server/profile-timezone-callable-adapter.mjs';
import { createModeSessionService } from '../server/quiz-mode-session-service.mjs';
import { createAuthenticatedModeHandler } from '../server/authenticated-mode-handler.mjs';
import { createModeCallableAdapter } from '../server/firebase-mode-callable-adapter.mjs';
import { createShopPurchaseService } from '../server/shop-purchase-service.mjs';
import { createShopFirestoreStore } from '../server/shop-firestore-store.mjs';
import { createAuthenticatedShopHandler } from '../server/authenticated-shop-handler.mjs';
import { createShopCallableAdapter } from '../server/firebase-shop-callable-adapter.mjs';
import { createDailyLoginRewardService } from '../server/daily-login-reward-service.mjs';
import { createDailyLoginFirestoreStore } from '../server/daily-login-firestore-store.mjs';
import { createAuthenticatedDailyLoginHandler } from '../server/authenticated-daily-login-handler.mjs';
import { createDailyLoginCallableAdapter } from '../server/firebase-daily-login-callable-adapter.mjs';
import { createAchievementUnlockService } from '../server/achievement-unlock-service.mjs';
import { createAchievementFirestoreStore } from '../server/achievement-firestore-store.mjs';
import { createAuthenticatedAchievementHandler } from '../server/authenticated-achievement-handler.mjs';
import { createAchievementCallableAdapter } from '../server/firebase-achievement-callable-adapter.mjs';
import { createFirestoreAccountLedgerHistoryCallable } from '../server/account-ledger-history-callable-adapter.mjs';
import { updateFriendship } from '../server/friend-relationships.mjs';
import { createFriendCallableAdapter } from '../server/friend-callable-adapter.mjs';
import { createFirestoreChatSendCallable } from '../server/chat-send-callable-adapter.mjs';
import { createFirestoreChatHistoryCallable } from '../server/chat-history-callable-adapter.mjs';
import { createFirestoreChatMessageMutationCallable } from '../server/chat-message-mutation-callable-adapter.mjs';
import { createFirestoreChatReactionCallable } from '../server/chat-reaction-callable-adapter.mjs';
import { createFirestoreChatReadReceiptCallable } from '../server/chat-read-receipt-callable-adapter.mjs';
import { createFirestoreChatUnreadCountCallable } from '../server/chat-unread-count-callable-adapter.mjs';

if (!getApps().length) initializeApp();
const store = createDailyFirestoreStore(getFirestore());
const catalog = buildQuestionCatalog(questionBank, { retiredBank: retiredQuestionBank });
const handle = createAuthenticatedDailyChallengeHandler(
    createServerDailyChallenge({ catalog, store })
);

// This is deliberately NOT connected to the existing practice UI yet.
// A future verified migration will enable ranked server sessions.
const dailyChallengePreview = createDailyCallableAdapter({ handle, HttpsError });
export const dailyChallenge = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    // The current browser path is not yet migrated to trusted sessions.
    // Keep this callable emulator-only until Stage 1 and the production
    // Rules/client migration have explicit owner approval.
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'DAILY_CHALLENGE_PREVIEW_DISABLED');
    }
    return dailyChallengePreview(request);
});

// Emulator-only integration preview. This callable intentionally refuses every
// request in real Firebase projects, even from authenticated users, because
// the browser still exposes the answer key and production security rules have
// not been migrated. Do NOT remove this guard during routine deployment.
const quizPreview = createQuizCallableAdapter({
    handle: createAuthenticatedQuizHandler(
        createQuizService({ catalog, store: createQuizFirestoreStore(getFirestore()) })
    ),
    HttpsError
});
export const quizSessionPreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'QUIZ_PREVIEW_DISABLED');
    }
    return quizPreview(request);
});


// Preview of authenticated profile registration: only runs in the isolated
// Auth + Firestore + Functions emulators. Production browser registration is
// unchanged until legacy nickname claims and Firestore rules are migrated.
const profilePreview = createProfileCallableAdapter({
    create: args => createPlayerProfile(getFirestore(), args),
    HttpsError
});
export const profileCreatePreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'PROFILE_CREATE_PREVIEW_DISABLED');
    }
    return profilePreview(request);
});

const profileTimeZoneHandler = createProfileTimeZoneCallableAdapter({
    update: args => updatePlayerTimeZone(getFirestore(), args),
    HttpsError
});

// Existing-account timezone preference preview. It changes only users/{uid}.timeZone
// and remains disabled outside the isolated Auth/Firestore/Functions emulators.
export const profileTimeZonePreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'PROFILE_TIMEZONE_PREVIEW_DISABLED');
    }
    return profileTimeZoneHandler(request);
});

const modeStore = createQuizFirestoreStore(getFirestore());
const modePreview = createModeCallableAdapter({
    handle: createAuthenticatedModeHandler({
        service: createModeSessionService({ catalog, store: modeStore }),
        store: modeStore
    }),
    HttpsError
});

// Server-owned Duel, Survival and Time Trial preview. Emulator-only until
// Firestore rules, migration and client cutover are explicitly approved.
export const quizModePreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'QUIZ_MODE_PREVIEW_DISABLED');
    }
    return modePreview(request);
});


// Shop purchase preview is isolated to the local Auth + Firestore + Functions
// emulators. Production remains disabled until the browser shop and Rules are
// migrated and owner acceptance is complete.
const shopPreview = createShopCallableAdapter({
    handle: createAuthenticatedShopHandler({
        service: createShopPurchaseService({ store: createShopFirestoreStore(getFirestore()) })
    }),
    HttpsError
});
export const shopPurchasePreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'SHOP_PURCHASE_PREVIEW_DISABLED');
    }
    return shopPreview(request);
});

// Production callable is staged independently from browser cutover. It uses
// the same authenticated, catalog-priced transactional service as the preview.
// Do not deploy or connect the browser client until Rules and migration gates pass.
export const shopPurchase = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => shopPreview(request));


// Daily login reward preview is emulator-only. The existing browser claim flow
// remains unchanged until authenticated acceptance and production Rules migration.
const dailyLoginPreview = createDailyLoginCallableAdapter({
    handle: createAuthenticatedDailyLoginHandler({
        service: createDailyLoginRewardService({
            store: createDailyLoginFirestoreStore(getFirestore())
        })
    }),
    HttpsError
});
export const dailyLoginRewardPreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'DAILY_LOGIN_PREVIEW_DISABLED');
    }
    return dailyLoginPreview(request);
});


// Achievement evaluation is a preview only. It consumes server-maintained
// achievementFacts populated atomically by trusted quiz reward claims; it never
// imports browser-maintained legacy stats. Keep this callable emulator-only
// until Rules, client cutover and existing-user baseline migration are reviewed.
const achievementPreview = createAchievementCallableAdapter({
    handle: createAuthenticatedAchievementHandler({
        service: createAchievementUnlockService({
            store: createAchievementFirestoreStore(getFirestore())
        })
    }),
    HttpsError
});
export const achievementUnlockPreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'ACHIEVEMENT_PREVIEW_DISABLED');
    }
    return achievementPreview(request);
});


// Trusted friendship preview. This endpoint remains restricted to the isolated
// Auth + Firestore + Functions emulators until the production Rules, legacy
// social-data audit and owner-approved client migration are complete.
const friendRelationshipPreviewHandler = createFriendCallableAdapter({
    update: args => updateFriendship(getFirestore(), args),
    HttpsError
});
export const friendRelationshipPreview = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'FRIEND_RELATIONSHIP_PREVIEW_DISABLED');
    }
    return friendRelationshipPreviewHandler(request);
});


// CHAT-01 send preview: direct messages are accepted only for mutual friends.
// Kept behind the isolated Auth + Firestore + Functions emulator guard until
// chat read/membership Rules, unread state and legacy migration are complete.
const chatSendPreview = createFirestoreChatSendCallable({ db: getFirestore(), HttpsError });
export const chatSendPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_SEND_PREVIEW_DISABLED');
    }
    return chatSendPreview(request);
});


// CHAT-02 history preview. Reads are allowed only to one of the two
// participants stored in the server-owned chat parent document.
const chatHistoryPreview = createFirestoreChatHistoryCallable({ db: getFirestore(), HttpsError });
export const chatHistoryPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_HISTORY_PREVIEW_DISABLED');
    }
    return chatHistoryPreview(request);
});


// CHAT-03 edit/delete preview. Only the authenticated author can mutate a
// message; deletion clears the stored body. Remains emulator-only.
const chatMessageMutationPreview = createFirestoreChatMessageMutationCallable({ db: getFirestore(), HttpsError });
export const chatMessageMutationPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_MESSAGE_MUTATION_PREVIEW_DISABLED');
    }
    return chatMessageMutationPreview(request);
});


// CHAT-04 reaction preview. Participant-scoped, transactional toggle only.
const chatReactionPreview = createFirestoreChatReactionCallable({ db: getFirestore(), HttpsError });
export const chatReactionPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_REACTION_PREVIEW_DISABLED');
    }
    return chatReactionPreview(request);
});


// CHAT-05 read receipt preview. A participant can advance only their own
// receipt cursor to an incoming message in this server-owned conversation.
const chatReadReceiptPreview = createFirestoreChatReadReceiptCallable({ db: getFirestore(), HttpsError });
export const chatReadReceiptPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_READ_RECEIPT_PREVIEW_DISABLED');
    }
    return chatReadReceiptPreview(request);
});


// CHAT-05 unread count preview. Counts incoming, non-deleted messages after
// the authenticated participant's own read cursor using Firestore aggregation.
const chatUnreadCountPreview = createFirestoreChatUnreadCountCallable({ db: getFirestore(), HttpsError });
export const chatUnreadCountPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'CHAT_UNREAD_COUNT_PREVIEW_DISABLED');
    }
    return chatUnreadCountPreview(request);
});


// Owner-scoped account ledger history preview. The callable derives the owner
// exclusively from Firebase Auth and remains isolated to local emulators.
const accountLedgerHistoryPreview = createFirestoreAccountLedgerHistoryCallable({
    db: getFirestore(), HttpsError
});
export const accountLedgerHistoryPreviewCallable = onCall({
    region: 'europe-west1',
    memory: '256MiB',
    timeoutSeconds: 30
}, async request => {
    const emulatorProject = (process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) === 'demo-quizhub';
    const isolated = Boolean(process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FUNCTIONS_EMULATOR);
    if (!emulatorProject || !isolated) {
        throw new HttpsError('failed-precondition', 'ACCOUNT_LEDGER_HISTORY_PREVIEW_DISABLED');
    }
    return accountLedgerHistoryPreview(request);
});
