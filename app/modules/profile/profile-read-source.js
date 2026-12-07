import { buildPublicProfile } from './public-profile-data.js';

// One migration gate for every directory-style read.
// Keep disabled until publicProfiles is fully backfilled and security rules
// have been verified against all profile/friends/leaderboard queries.
export const PUBLIC_PROFILE_READS_ENABLED = false;

// Mirror the Firebase SDK's loopback-only switch. The release flag above
// stays off; a query string on an actual site can never opt into this path.
export function isPublicProfileEmulatorPreview(location = globalThis.location) {
    if (!location || !['localhost', '127.0.0.1'].includes(location.hostname)) return false;
    const params = new URLSearchParams(location.search);
    return params.get('firebaseEmulator') === '1' && params.get('publicProfilePreview') === '1';
}

export function directoryCollection(location = globalThis.location) {
    return PUBLIC_PROFILE_READS_ENABLED || isPublicProfileEmulatorPreview(location)
        ? 'publicProfiles'
        : 'users';
}

export function profileCollectionForViewer(viewerUid, targetUid) {
    // Private account data is needed for the owner's own profile and settings.
    // After cutover, foreign profile cards must never fetch users/{otherUid}.
    return viewerUid && viewerUid === targetUid ? 'users' : directoryCollection();
}

// Legacy directory queries still fetch users/{uid} until the migration.
// Never pass a foreign private account record into UI renderers or callers.
export function projectProfileForViewer(viewerUid, targetUid, rawProfile) {
    if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
        throw new TypeError('INVALID_PROFILE_DATA');
    }
    if (viewerUid && viewerUid === targetUid) {
        // The Firestore document path, not an editable payload field, owns identity.
        return { ...rawProfile, uid: targetUid };
    }
    return buildPublicProfile(targetUid, rawProfile);
}


// Project foreign directory records before they reach friend/search UI code.
// This is a client-side data minimization boundary, not a substitute for Rules.
export function projectDirectoryProfile(uid, rawProfile) {
    if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
        throw new TypeError('INVALID_PROFILE_DATA');
    }
    return buildPublicProfile(uid, rawProfile);
}
