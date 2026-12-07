import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { assertIsolatedQuizHubEmulator } from '../../server/backup-restore-emulator.mjs';

export async function createShopEmulatorFixture(uid) {
    assertIsolatedQuizHubEmulator();
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' &&
        process.env.FIREBASE_AUTH_EMULATOR_HOST !== 'localhost:9099') {
        throw new Error('ISOLATED_DEMO_AUTH_EMULATOR_REQUIRED');
    }
    const app = initializeApp({ projectId: 'demo-quizhub' }, 'shop-fixture-' + randomUUID());
    const db = getFirestore(app);
    const auth = getAuth(app);
    const profile = db.doc('users/' + uid);
    const cleanup = async () => {
        try {
            await Promise.all([
                profile.delete(),
                db.recursiveDelete(db.doc('shopPurchaseRequests/' + uid)),
                db.recursiveDelete(db.doc('accountLedger/' + uid)),
                auth.deleteUser(uid)
            ]);
        } finally {
            await db.terminate();
            await deleteApp(app);
        }
    };
    try {
        await profile.create({
            coins: 400, ownedThemes: ['theme_default'], ownedFrames: ['frame_default'],
            ownedParticles: ['particles_default'], email: 'private@example.test'
        });
        return cleanup;
    } catch (error) {
        // Do not delete the profile if creation failed.
        await db.terminate();
        await deleteApp(app);
        throw error;
    }
}
