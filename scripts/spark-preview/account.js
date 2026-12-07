import { initializeApp } from 'firebase/app';
import {
    getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword,
    createUserWithEmailAndPassword, signOut, setPersistence, browserSessionPersistence
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { createPersonalRecords } from '../../app/modules/spark/personal-records.js';

import { restrictedConfig, sparkHostedOrigins } from './hosted-config.js';

const projectId = 'demo-quizhub-spark';
export function mountPreview({ language, currentMode }) {
    const panel = document.querySelector('#spark-account');
    if (!panel) return null;
    const label = (ru, en) => language() === 'en' ? en : ru;
    const status = panel.querySelector('[role=status]');
    if (panel.dataset.target === 'hosted') {
        let adapter = null;
        const form = panel.querySelector('form');
        form.hidden = true;
        const begin = async () => {
            if (!sparkHostedOrigins.includes(location.origin)) throw new Error('Unapproved origin');
            const res = await fetch('/__/firebase/init.json', {
                credentials: 'omit', cache: 'no-store', redirect: 'error'
            });
            if (!res.ok) throw new Error('Configuration not available');
            const config = restrictedConfig({ origin: location.origin, config: await res.json() });
            adapter = activate({ panel, label, status, currentMode, config, hosted: true });
        };
        begin().catch(() => {
            status.textContent = label('Тестовый вход недоступен. Гостевой режим работает.',
                'Preview sign-in is unavailable. You can still play as a guest.');
        });
        return { session: () => adapter?.session(), refresh: () => adapter?.refresh(),
            save: (...args) => adapter?.save(...args) };
    }
    if (!['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol !== 'http:') {
        status.textContent = 'Тестовый вход доступен только на localhost. / Preview sign-in requires localhost.';
        return null;
    }
    return activate({ panel, label, status, currentMode,
        config: { projectId, apiKey: 'emulator-only-key', authDomain: projectId + '.firebaseapp.com' },
        hosted: false });
}

function activate({ panel, label, status, currentMode, config, hosted }) {
    const app = initializeApp(config);
    const auth = getAuth(app);
    const db = getFirestore(app);
    if (!hosted) {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
    const records = createPersonalRecords({ auth, db, doc, getDoc, runTransaction, serverTimestamp });
    const form = panel.querySelector('form');
    const signOutButton = panel.querySelector('#spark-sign-out');
    let revision = 0, pending = false;
    function say(ru, en) { status.textContent = label(ru, en); }
    function controls() {
        form.hidden = Boolean(auth.currentUser);
        signOutButton.hidden = !auth.currentUser;
        for (const el of [...form.elements, signOutButton]) el.disabled = pending;
        panel.querySelector('summary').textContent = label('Личный профиль · онлайн-тест', 'Personal profile · online preview');
        panel.querySelector('[for=spark-email]').textContent = label('Тестовая почта', 'Test email');
        panel.querySelector('[for=spark-password]').textContent = label('Тестовый пароль', 'Test password');
        form.querySelector('[value=login]').textContent = label('Войти', 'Sign in');
        const signup = form.querySelector('[value=register]');
        if (signup) signup.textContent = label('Создать аккаунт', 'Create account');
        signOutButton.textContent = label('Выйти', 'Sign out');
    }
    async function refresh() {
        const version = ++revision;
        controls();
        if (!auth.currentUser) {
            if (!pending) {
                if (hosted) say('Вход только для участников теста. Гостевой режим доступен всем.',
                    'Sign-in is for invited testers only. Guest play is available to everyone.');
                else say('Войди, чтобы сохранять личные рекорды. Используй вымышленные данные.',
                    'Sign in to sync personal records. Use fictional credentials.');
            }
            return;
        }
        try {
            const score = await records.read(currentMode());
            if (version !== revision) return;
            if (score === null) say('Рекорда в выбранном режиме пока нет.', 'No record for this mode yet.');
            else say('Личный рекорд: ' + score, 'Personal best: ' + score);
        } catch (error) {
            if (version !== revision) return;
            if (hosted && error?.code === 'permission-denied') say(
                'Вход выполнен. Для облачных рекордов нужно приглашение; гостевая игра доступна.',
                'Signed in. An invite is required for cloud records; guest play is still available.');
            else say('Не удалось загрузить рекорд.', 'Could not load the record.');
        }
    }
    controls();
    const ready = setPersistence(auth, browserSessionPersistence).then(() => true, () => false);
    onAuthStateChanged(auth, () => void refresh());
    async function changeAccount(action) {
        if (pending) return;
        pending = true;
        ++revision;
        controls();
        let succeeded = false;
        try {
            if (!(await ready)) throw new Error('Session storage unavailable.');
            await action();
            succeeded = true;
        } catch {
            say('Не удалось выполнить действие. Проверь данные и подключение к тестовой среде.',
                'Could not complete the action. Check the credentials and test connection.');
        } finally {
            pending = false;
            controls();
            if (succeeded) void refresh();
        }
    }
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (pending) return;
        const email = form.elements.email.value.trim(), password = form.elements.password.value;
        const method = !hosted && event.submitter?.value === 'register' ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
        void changeAccount(async () => { await method(auth, email, password); form.reset(); });
    });
    signOutButton.addEventListener('click', () => void changeAccount(() => signOut(auth)));
    return {
        session: () => auth.currentUser?.uid,
        refresh,
        save: async (uid, mode, score, visible) => {
            if (!uid || auth.currentUser?.uid !== uid) return;
            const version = ++revision;
            say('Сохраняю личный рекорд…', 'Saving your personal best…');
            try {
                const best = await records.save(mode, score);
                if (version === revision && visible()) say('Личный рекорд: ' + best, 'Personal best: ' + best);
            } catch {
                if (version === revision && visible()) say('Раунд завершён, но рекорд не сохранён.',
                    'Round complete, but the record was not saved.');
            }
        }
    };
}
