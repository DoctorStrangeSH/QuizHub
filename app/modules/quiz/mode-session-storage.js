const STORAGE_PREFIX = 'quizhub:server-mode-session:';

function keyFor(mode) {
    if (!['classic', 'survival', 'duel', 'time'].includes(mode)) throw new Error('UNSUPPORTED_QUIZ_MODE');
    return STORAGE_PREFIX + mode;
}

/**
 * Persists only the opaque server session id. The server remains the source
 * of truth for progress, deadlines, answers, rewards and consumable inventory.
 * A secondary store can be supplied to migrate ids from the previous
 * sessionStorage implementation without abandoning an in-flight game.
 */
export function createModeSessionStorage(storage, legacyStorage = null) {
    if (!storage || typeof storage.getItem !== 'function' ||
        typeof storage.setItem !== 'function' || typeof storage.removeItem !== 'function' ||
        (legacyStorage && ['getItem', 'setItem', 'removeItem'].some(name =>
            typeof legacyStorage[name] !== 'function'))) {
        throw new Error('INVALID_SESSION_STORAGE');
    }
    return Object.freeze({
        read(mode) {
            const key = keyFor(mode);
            const value = storage.getItem(key);
            if (typeof value === 'string' && value.trim()) return value;
            if (!legacyStorage) return null;
            const legacyValue = legacyStorage.getItem(key);
            if (typeof legacyValue !== 'string' || !legacyValue.trim()) return null;
            storage.setItem(key, legacyValue);
            legacyStorage.removeItem(key);
            return legacyValue;
        },
        write(mode, sessionId) {
            if (typeof sessionId !== 'string' || !sessionId.trim()) {
                throw new Error('INVALID_SESSION_ID');
            }
            const key = keyFor(mode);
            storage.setItem(key, sessionId);
            legacyStorage?.removeItem(key);
        },
        clear(mode) {
            const key = keyFor(mode);
            storage.removeItem(key);
            legacyStorage?.removeItem(key);
        }
    });
}
