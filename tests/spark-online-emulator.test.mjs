import test from 'node:test';
import assert from 'node:assert/strict';

const inviteOnly = process.env.QUIZHUB_REQUIRE_INVITE === '1';
const projectId = inviteOnly ? 'demo-quizhub-spark-invite' : 'demo-quizhub-spark';
test('Spark rules isolate personal records and do not open old accounts, rankings or chat', async () => {
    const { FIREBASE_AUTH_EMULATOR_HOST: auth, FIRESTORE_EMULATOR_HOST: firestore, GCLOUD_PROJECT } = process.env;
    assert.equal(GCLOUD_PROJECT, projectId, 'Demo project only');
    for (const host of [auth, firestore]) assert.match(host ?? '', /^127\.0\.0\.1:\d+$/);
    const prefix = 'projects/' + projectId + '/databases/(default)/documents';
    const base = `http://${firestore}/v1/${prefix}`;
    const createPlayer = async () => {
        const res = await fetch(`http://${auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-key`, {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
        });
        assert.equal(res.status, 200);
        const { localId, idToken } = await res.json();
        return { uid: localId, token: idToken };
    };
    const [alice, bob] = await Promise.all([createPlayer(), createPlayer()]);
    const own = '/sparkPlayers/' + alice.uid + '/records/classic';
    const bobRecord = '/sparkPlayers/' + bob.uid + '/records/classic';
    const invite = '/sparkInvites/' + alice.uid;
    const invitation = { fields: { issued: { booleanValue: true } } };
    const maybe = async (path, token, method = 'GET', body) => {
        const headers = { 'content-type': 'application/json' };
        if (token) headers.authorization = 'Bearer ' + token;
        const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
        return { status: res.status, data: await res.json() };
    };
    const put = (path, token, value, extra = {}) => maybe(':commit', token, 'POST', { writes: [{
        update: { name: prefix + path, fields: { bestScore: { integerValue: String(value) }, ...extra } },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
    }] });
    const check = ({ status, data }, expected) => assert.equal(status, expected, JSON.stringify(data));

    if (inviteOnly) {
        check(await maybe(invite, alice.token, 'PATCH', invitation), 403);
        check(await maybe(own, alice.token), 403);
        check(await put(own, alice.token, 20), 403);
        // Firestore emulator's owner identity; host checks above exclude any remote use.
        check(await maybe(invite, 'owner', 'PATCH', invitation), 200);
        check(await maybe(invite, alice.token), 403);
        check(await put(bobRecord, bob.token, 30), 403);
    }
    check(await maybe(own, alice.token), 404);
    check(await put(own, alice.token, 20), 200);
    check(await put(own, alice.token, 30), 200);
    const read = await maybe(own, alice.token);
    check(read, 200);
    assert.equal(read.data.fields.bestScore.integerValue, '30');
    for (const token of [bob.token, null]) {
        check(await maybe(own, token), 403);
        check(await put(own, token, 90), 403);
        check(await maybe(own, token, 'DELETE'), 403);
    }
    for (const value of [-1, 25, 30, 1000001]) check(await put(own, alice.token, value), 403);
    check(await put(own, alice.token, 35, { coins: { integerValue: '5' } }), 403);
    check(await put(own.replace('classic','other'), alice.token, 35), 403);
    check(await maybe(own.slice(0, -'/classic'.length), alice.token), 403);
    for (const path of ['/users/' + alice.uid, '/chats/old', '/dailyRankings/today']) {
        check(await maybe(path, alice.token), 403);
        check(await put(path, alice.token, 35), 403);
    }
    if (inviteOnly) {
        check(await maybe(invite, 'owner', 'DELETE'), 200);
        check(await maybe(own, alice.token), 403);
        check(await put(own, alice.token, 40), 403);
        check(await maybe(own, alice.token, 'DELETE'), 403);
        check(await maybe(invite, 'owner', 'PATCH', invitation), 200);
        check(await maybe(own, alice.token), 200);
    }
    check(await maybe(own, alice.token, 'DELETE'), 200);
    check(await maybe(own, alice.token), 404);
});
