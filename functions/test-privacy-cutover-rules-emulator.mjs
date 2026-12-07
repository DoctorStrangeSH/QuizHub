import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { assertIsolatedQuizHubEmulator } from '../server/backup-restore-emulator.mjs';

import { buildPublicProfile, publicProfileFields } from '../app/modules/profile/public-profile-data.js';

const projectId = 'demo-quizhub';

async function register(host) {
    const response = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-key`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}'
    });
    assert.equal(response.status, 200);
    const { localId: uid, idToken: token } = await response.json();
    assert.ok(uid && token);
    return { uid, token };
}

test('emulator-only cutover keeps private profiles and messages outside the public directory', async t => {
    assertIsolatedQuizHubEmulator();
    const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    assert.match(authHost ?? '', /^127\.0\.0\.1:\d+$/);
    const api = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${projectId}/databases/(default)/documents`;
    const [alice, bob] = await Promise.all([register(authHost), register(authHost)]);
    const app = initializeApp({ projectId }, 'privacy-' + randomUUID());
    const db = getFirestore(app);
    const ownPath = '/users/' + alice.uid;
    const publicPath = '/publicProfiles/' + alice.uid;
    const chatPath = '/chats/' + randomUUID();
    const messagePath = chatPath + '/messages/demo';
    const orphanPath = '/chats/' + randomUUID() + '/messages/legacy';
    const profile = { email: 'player@example.invalid', nickname: 'Aster', coins: 21, wins: 8 };
    const fixtures = [
        [ownPath, profile],
        [publicPath, buildPublicProfile(alice.uid, profile)],
        [chatPath, { participants: [alice.uid, bob.uid] }],
        [messagePath, { text: 'Synthetic message' }],
        [orphanPath, { text: 'Synthetic legacy message without its parent' }]
    ];
    const refs = fixtures.map(([path]) => db.doc(path.slice(1)));
    const request = async (path, token, { method = 'GET', data } = {}) => {
        const headers = { 'content-type': 'application/json' };
        if (token) headers.authorization = 'Bearer ' + token;
        const response = await fetch(api + path, {
            method, headers, ...(data === undefined ? {} : { body: JSON.stringify(data) })
        });
        return { status: response.status, body: await response.json() };
    };
    const denied = async (path, token, options) => {
        const { status, body } = await request(path, token, options);
        assert.equal(status, 403);
        assert.equal(body.error?.status, 'PERMISSION_DENIED');
    };
    const query = (collectionId, limit, filters) => ({
        method: 'POST',
        data: { structuredQuery: {
            from: [{ collectionId }], ...(limit === undefined ? {} : { limit }), ...filters
        } }
    });

    try {
        await Promise.all(refs.map((ref, index) => ref.create(fixtures[index][1])));

        await t.test('only the owner reads the private profile, without client-side balance writes', async () => {
            const { status, body } = await request(ownPath, alice.token);
            assert.equal(status, 200);
            assert.equal(body.fields.coins.integerValue, '21');
            await denied(ownPath, bob.token);
            await denied(ownPath, null);
            await denied(':runQuery', alice.token, query('users', 10));
            await denied(ownPath + '?updateMask.fieldPaths=coins', alice.token, {
                method: 'PATCH', data: { fields: { coins: { integerValue: '22' } } }
            });
            assert.equal((await refs[0].get()).data().coins, 21);
        });

        await t.test('signed-in players see the public projection, not private fields', async () => {
            const { status, body } = await request(publicPath, bob.token);
            assert.equal(status, 200);
            assert.deepEqual(Object.keys(body.fields).sort(), publicProfileFields().sort());
            await denied(publicPath, null);
            await denied(publicPath, alice.token, {
                method: 'PATCH', data: { fields: { nickname: { stringValue: 'Edited' } } }
            });
        });

        await t.test('directory and leaderboard queries work with a limit', async () => {
            const lookup = query('publicProfiles', 1, {
                where: { fieldFilter: {
                    field: { fieldPath: 'nicknameLower' }, op: 'EQUAL', value: { stringValue: 'aster' }
                } }
            });
            const friendSearch = query('publicProfiles', 50, {
                where: { compositeFilter: { op: 'AND', filters: [
                    { fieldFilter: { field: { fieldPath: 'nicknameLower' },
                        op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: 'ast' } } },
                    { fieldFilter: { field: { fieldPath: 'nicknameLower' },
                        op: 'LESS_THAN_OR_EQUAL', value: { stringValue: 'ast\uf8ff' } } }
                ] } }
            });
            const rankings = query('publicProfiles', 50, {
                orderBy: [{ field: { fieldPath: 'wins' }, direction: 'DESCENDING' }]
            });
            for (const options of [lookup, friendSearch, rankings]) {
                const { status, body } = await request(':runQuery', bob.token, options);
                assert.equal(status, 200);
                assert.equal(body.find(row => row.document)?.document.fields.nickname.stringValue, 'Aster');
            }
            await denied(':runQuery', null, lookup);
            await denied(':runQuery', bob.token, query('publicProfiles', 51));
            await denied(':runQuery', bob.token, query('publicProfiles'));
        });

        await t.test('browser uses the trusted chat service, never the private collections directly', async () => {
            for (const path of [chatPath, messagePath, orphanPath]) {
                for (const token of [alice.token, bob.token, null]) await denied(path, token);
            }
            await denied(':runQuery', alice.token, query('chats', 20));
            const saved = await refs[3].get();
            assert.equal(saved.data().text, 'Synthetic message');
        });
    } finally {
        try {
            await Promise.all(refs.map(ref => ref.delete()));
        } finally {
            await db.terminate();
            await deleteApp(app);
        }
    }
});
