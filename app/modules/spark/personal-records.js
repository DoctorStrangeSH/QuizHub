export const recordModes = Object.freeze(['classic', 'duel', 'survival', 'time', 'daily']);

export function checkRecordScore(score) {
    if (!Number.isSafeInteger(score) || score < 0 || score > 1000000) {
        throw new RangeError('Invalid personal score.');
    }
    return score;
}

export function recordPath(uid, mode) {
    if (typeof uid !== 'string' || !uid || uid.includes('/') || uid === '.' || uid === '..') {
        throw new TypeError('Invalid player ID.');
    }
    if (!recordModes.includes(mode)) throw new TypeError('Invalid mode.');
    return ['sparkPlayers', uid, 'records', mode];
}

// The uid comes from the authenticated SDK session, never from a form.
export function createPersonalRecords({ auth, db, doc, getDoc, runTransaction, serverTimestamp }) {
    function currentRecord(mode) {
        const uid = auth.currentUser?.uid;
        return { uid, ref: doc(db, ...recordPath(uid, mode)) };
    }
    function checkSession(uid) {
        if (auth.currentUser?.uid !== uid) throw new Error('Player changed.');
    }
    const scoreOf = snapshot => snapshot.exists() ? checkRecordScore(snapshot.data().bestScore) : null;

    return Object.freeze({
        async read(mode) {
            const { uid, ref } = currentRecord(mode);
            const snapshot = await getDoc(ref);
            checkSession(uid);
            return scoreOf(snapshot);
        },
        async save(mode, score) {
            checkRecordScore(score);
            const { uid, ref } = currentRecord(mode);
            const result = await runTransaction(db, async tx => {
                checkSession(uid);
                const previous = scoreOf(await tx.get(ref));
                checkSession(uid);
                if (previous !== null && previous >= score) return previous;
                tx.set(ref, { bestScore: score, updatedAt: serverTimestamp() });
                return score;
            });
            checkSession(uid);
            return result;
        }
    });
}
