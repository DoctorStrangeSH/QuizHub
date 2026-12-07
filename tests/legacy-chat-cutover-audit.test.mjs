import test from 'node:test';
import assert from 'node:assert/strict';
import { auditLegacyChatCutover } from '../server/legacy-chat-cutover-audit.mjs';
import { directChatId } from '../server/chat-messages.mjs';

const user = id => ({ id });
const record = (chat, id, data) => ({ id: chat + '/' + id, data });

test('an orphan with one possible participant pair still goes to manual review', () => {
    const snapshot = {
        users: [user('aster_one'), user('bravo')], chats: [],
        chatMessages: [record('aster_one_bravo', 'random-id', { senderId: 'aster_one', text: 'private' })]
    };
    const before = structuredClone(snapshot);
    const audit = auditLegacyChatCutover(snapshot);
    assert.deepEqual(snapshot, before);
    assert.equal(audit.counts.missingParent, 1);
    assert.equal(audit.counts.legacyReviewRequired, 1);
    assert.equal(audit.approvedForCopy, false);
    assert.doesNotMatch(JSON.stringify(audit), /aster_one|bravo|private|random-id/);
});

test('UIDs with underscores do not silently select one of several valid pairs', () => {
    const audit = auditLegacyChatCutover({
        users: ['a', 'b_c', 'a_b', 'c'].map(user), chats: [],
        chatMessages: [record('a_b_c', 'legacy', { senderId: 'a' })]
    });
    assert.equal(audit.counts.legacyAmbiguousPair, 1);
    assert.equal(audit.counts.legacyReviewRequired, 0);
});

test('unknown pair and mismatched sender are counted separately', () => {
    const audit = auditLegacyChatCutover({
        users: ['a', 'b', 'c'].map(user), chats: [],
        chatMessages: [
            record('a_b', 'legacy1', { senderId: 'c' }),
            record('a_unknown', 'legacy2', { senderId: 'a' })
        ]
    });
    assert.equal(audit.counts.legacySenderMismatch, 1);
    assert.equal(audit.counts.legacyUnknownPair, 1);
});

test('canonical chat requires the original pair and a compatible message shape', () => {
    const chat = directChatId('a', 'b');
    const other = directChatId('a', 'c');
    const message = { senderId: 'a', recipientId: 'b', edited: false, deleted: false, text: '' };
    const audit = auditLegacyChatCutover({
        users: ['a', 'b', 'c'].map(user),
        chats: [{ id: chat, data: { participants: ['b', 'a'] } }, { id: other, data: { participants: ['a', 'b'] } }],
        chatMessages: [
            record(chat, 'message-01234567', message),
            record(chat, 'message-12345678', { ...message, recipientId: 'c' }),
            record(other, 'message-23456789', message)
        ]
    });
    assert.equal(audit.counts.canonicalShape, 1);
    assert.equal(audit.counts.canonicalConflict, 2);
    assert.equal(audit.approvedForCopy, false);
});

test('missing collections, duplicate keys and invalid nested paths fail closed', () => {
    const empty = { users: [], chats: [], chatMessages: [] };
    assert.throws(() => auditLegacyChatCutover({ users: [], chats: [] }), /INVALID_CHAT_AUDIT_SNAPSHOT/);
    assert.throws(() => auditLegacyChatCutover({ ...empty, users: [user('a'), user('a')] }), /INVALID_CHAT_AUDIT_ROW/);
    assert.throws(() => auditLegacyChatCutover({ ...empty, chatMessages: [{ id: 'a/b/c' }] }), /INVALID_CHAT_AUDIT_ROW/);
});
