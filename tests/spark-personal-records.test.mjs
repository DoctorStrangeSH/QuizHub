import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersonalRecords, checkRecordScore, recordPath } from '../app/modules/spark/personal-records.js';

function setup() {
    const auth = { currentUser: { uid: 'alice' } };
    const storage = new Map(), writes = [];
    const read = ref => ({ exists: () => storage.has(ref), data: () => storage.get(ref) });
    const records = createPersonalRecords({ auth, db: {},
        doc: (_, ...segments) => segments.join('/'), getDoc: async ref => read(ref),
        serverTimestamp: () => 'timestamp',
        runTransaction: (_, fn) => fn({
            get: async ref => read(ref),
            set: (ref, data) => { writes.push(ref); storage.set(ref, data); }
        })
    });
    return { auth, records, writes };
}

test('replays or worse rounds never lower records, and modes stay separate', async () => {
    const { records, writes } = setup();
    assert.equal(await records.read('classic'), null);
    assert.equal(await records.save('classic', 40), 40);
    assert.equal(await records.save('classic', 30), 40);
    assert.equal(await records.save('classic', 40), 40);
    assert.equal(await records.save('classic', 50), 50);
    assert.equal(await records.read('classic'), 50);
    assert.equal(await records.save('daily', 0), 0);
    assert.equal(await records.read('daily'), 0);
    assert.equal(writes.length, 3);
});

test('the record path always belongs to the current signed-in player', async () => {
    const { records, auth } = setup();
    await records.save('classic', 30);
    auth.currentUser = { uid: 'bob' };
    assert.equal(await records.read('classic'), null);
    await records.save('classic', 70);
    auth.currentUser = { uid: 'alice' };
    assert.equal(await records.read('classic'), 30);
    auth.currentUser = null;
    await assert.rejects(records.read('classic'), /Invalid player ID/);
});

test('invalid input and responses from a previous player are not accepted', async () => {
    const { records, auth, writes } = setup();
    for (const score of [-1, 0.1, '12', NaN, 1000001]) {
        assert.throws(() => checkRecordScore(score), RangeError);
        await assert.rejects(records.save('classic', score), RangeError);
    }
    assert.throws(() => recordPath('alice/other', 'classic'), TypeError);
    await assert.rejects(records.save('unranked', 10), TypeError);
    const saving = records.save('classic', 80);
    auth.currentUser = { uid: 'bob' };
    await assert.rejects(saving, /Player changed/);
    assert.equal(writes.length, 0);
});
