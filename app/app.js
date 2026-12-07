import { getState, setState } from './store/state.js';
import { auth, db, doc, getDoc, updateDoc } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

async function loadTranslations() {
    const language = getState().language === 'en' ? 'en' : 'ru';
    document.documentElement.lang = language;
    try {
        const response = await fetch(`app/locales/${language}.json`, { cache: 'no-cache' });
        if (!response.ok) throw new Error(`Translations request failed: ${response.status}`);
        const translations = await response.json();
        setState('translations', translations);
        return true;
    } catch (error) {
        console.error('Не удалось загрузить переводы:', error);
        if (language !== 'ru') {
            try {
                const fallback = await fetch('app/locales/ru.json');
                if (fallback.ok) setState('translations', await fallback.json());
            } catch (fallbackError) {
                console.error('Не удалось загрузить резервные переводы:', fallbackError);
            }
        }
        return false;
    }
}

function applyTheme() {
    const theme = getState().theme === 'light' ? 'light' : 'dark';
    setState('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
}

async function checkUserProfile(user) {
    if (!user) return false;
    try {
        const snapshot = await getDoc(doc(db, 'users', user.uid));
        return snapshot.exists() && Boolean(snapshot.data()?.nickname);
    } catch (error) {
        console.error('Ошибка проверки профиля:', error);
        // Unknown is not the same as a missing profile: never force account creation
        // when Firestore is temporarily unreachable or access is denied.
        return null;
    }
}

async function checkWeeklyReset() {
    const lastReset = localStorage.getItem('lastWeeklyReset');
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    if (!lastReset || new Date(lastReset) < monday) {
        const user = auth.currentUser;
        if (user) {
            await updateDoc(doc(db, 'users', user.uid), { weeklyExperience: 0 });
            localStorage.setItem('lastWeeklyReset', now.toISOString());
        }
    }
}

function hideSplash() {
    const splash = document.getElementById('initial-splash');
    splash?.classList.add('hidden');
    document.body.style.overflow = '';
}

async function renderCurrentRoute() {
    const router = await import('./router.js');
    await router.default();
}

window.toggleTheme = async () => {
    setState('theme', getState().theme === 'dark' ? 'light' : 'dark');
    applyTheme();
    await renderCurrentRoute();
};

window.toggleLang = async () => {
    setState('language', getState().language === 'ru' ? 'en' : 'ru');
    localStorage.setItem('lang', getState().language);
    await loadTranslations();
    await renderCurrentRoute();
};

async function init() {
    try {
        await loadTranslations();
        applyTheme();

        let authRevision = 0;
        onAuthStateChanged(auth, async (user) => {
            const revision = ++authRevision;
            document.getElementById('daily-popup-container')?.remove();
            try {
                setState('currentUser', user);

                if (!user) {
                    sessionStorage.removeItem('lastRoute');
                    sessionStorage.removeItem('lastRouteOwnerUid');
                    setState('profile', null);
                    setState('friends', []);
                    setState('currentRoute', 'auth');
                } else {
                    const ownerUid = sessionStorage.getItem('lastRouteOwnerUid');
                    const savedRoute = ownerUid === user.uid ? sessionStorage.getItem('lastRoute') : null;
                    const hasProfile = await checkUserProfile(user);
                    // A previous account's delayed profile fetch must not override the
                    // newly authenticated user's screen or cached profile.
                    if (revision !== authRevision || auth.currentUser?.uid !== user.uid) return;
                    if (ownerUid !== user.uid) {
                        setState('profile', null);
                        setState('friends', []);
                        sessionStorage.removeItem('lastRoute');
                    }
                    sessionStorage.setItem('lastRouteOwnerUid', user.uid);
                    const safeSavedRoute = hasProfile === true && savedRoute && !['auth', 'createProfile', 'quiz', 'profileUnavailable'].includes(savedRoute);
                    setState(
                        'currentRoute',
                        hasProfile === null ? 'profileUnavailable' :
                            safeSavedRoute ? savedRoute : (hasProfile ? 'home' : 'createProfile')
                    );
                }

                if (revision !== authRevision) return;
                await renderCurrentRoute();
            } catch (error) {
                if (revision !== authRevision || auth.currentUser?.uid !== (user?.uid ?? undefined)) return;
                console.error('Ошибка запуска интерфейса:', error);
                setState('currentRoute', user ? 'home' : 'auth');
                try {
                    await renderCurrentRoute();
                } catch (renderError) {
                    console.error('Не удалось отобразить приложение:', renderError);
                }
            } finally {
                hideSplash();
            }
        }, (error) => {
            console.error('Ошибка отслеживания авторизации:', error);
            setState('currentRoute', 'auth');
            renderCurrentRoute().finally(hideSplash);
        });
    } catch (error) {
        console.error('Критическая ошибка инициализации QuizHub:', error);
        hideSplash();
        const root = document.getElementById('app-root');
        if (root) {
            root.innerHTML = '<main class="container py-5 text-center"><h1>Не удалось запустить QuizHub</h1><p>Проверьте подключение к интернету и обновите страницу.</p><button class="btn-premium" onclick="location.reload()">Повторить</button></main>';
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
    void init();
}
