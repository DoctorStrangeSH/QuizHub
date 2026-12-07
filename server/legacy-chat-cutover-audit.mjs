import { directChatId } from './chat-messages.mjs';

// Compatible format is not proof of authorship. The legacy client rules
// were permissive, so these counts never authorize copying any message.
const UID = /^[A-Za-z0-9_-]{1,128}$/;
const CHAT_ID = /^dm_[a-f0-9]{48}$/;
const MESSAGE_ID = /^[A-Za-z0-9_-]{16,128}$/;

function indexRows(rows, validId) {
    if (!Array.isArray(rows)) throw new TypeError('INVALID_CHAT_AUDIT_SNAPSHOT');
    const result = new Map();
    for (const row of rows) {
        if (!row || typeof row.id !== 'string' || !validId(row.id) || result.has(row.id)) {
            throw new TypeError('INVALID_CHAT_AUDIT_ROW');
        }
        result.set(row.id, row.data);
    }
    return result;
}

function canonicalPair(chatId, participants, accounts) {
    if (!Array.isArray(participants) || participants.length !== 2 ||
        !participants.every(uid => accounts.has(uid)) || participants[0] === participants[1]) return null;
    return directChatId(...participants) === chatId ? participants : null;
}

function legacyPairs(chatId, accounts) {
    // A Firebase UID may itself contain underscores. Check every possible
    // separator against the complete account-ID index, without guessing.
    const pairs = [];
    for (let index = chatId.indexOf('_'); index >= 0; index = chatId.indexOf('_', index + 1)) {
        const first = chatId.slice(0, index);
        const second = chatId.slice(index + 1);
        if (first < second && accounts.has(first) && accounts.has(second)) pairs.push([first, second]);
    }
    return pairs;
}

export function auditLegacyChatCutover(snapshot) {
    const accounts = indexRows(snapshot?.users, uid => UID.test(uid));
    const parents = indexRows(snapshot?.chats, id => id.length > 0 && id.length <= 257 && !id.includes('/'));
    const messages = indexRows(snapshot?.chatMessages, id => /^[^/]{1,257}\/[^/]{1,128}$/.test(id));
    const counts = {
        messages: messages.size, missingParent: 0, canonicalShape: 0, canonicalConflict: 0,
        legacyReviewRequired: 0, legacyAmbiguousPair: 0, legacyUnknownPair: 0, legacySenderMismatch: 0
    };
    const pairCache = new Map();
    for (const [path, message] of messages) {
        const [chatId, messageId] = path.split('/');
        if (!parents.has(chatId)) counts.missingParent++;
        if (CHAT_ID.test(chatId)) {
            const pair = canonicalPair(chatId, parents.get(chatId)?.participants, accounts);
            const compatible = pair && MESSAGE_ID.test(messageId) &&
                pair.includes(message?.senderId) && pair.includes(message?.recipientId) &&
                message.senderId !== message.recipientId &&
                typeof message.edited === 'boolean' &&
                typeof message.deleted === 'boolean' &&
                (typeof message.text === 'string' || (message.deleted && message.text === null));
            counts[compatible ? 'canonicalShape' : 'canonicalConflict']++;
            continue;
        }
        if (!pairCache.has(chatId)) pairCache.set(chatId, legacyPairs(chatId, accounts));
        const pairs = pairCache.get(chatId);
        if (pairs.length === 0) counts.legacyUnknownPair++;
        else if (pairs.length !== 1) counts.legacyAmbiguousPair++;
        else if (!pairs[0].includes(message?.senderId)) counts.legacySenderMismatch++;
        else counts.legacyReviewRequired++;
    }
    return {
        scope: 'shape_and_membership_consistency_only',
        readOnly: true,
        approvedForCopy: false,
        counts
    };
}
