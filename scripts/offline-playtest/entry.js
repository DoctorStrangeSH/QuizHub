import { mountPreview } from 'quizhub-account';
import bank from '../../app/data/questions/index.js';
import { getState, setState } from '../../app/store/state.js';
import { createDailyChallenge, getUtcDateKey } from '../../app/modules/quiz/daily-challenge.js';
import { ClassicMode } from '../../app/modules/quiz/modes/classic.js';
import { DuelMode } from '../../app/modules/quiz/modes/duel.js';
import { SurvivalMode } from '../../app/modules/quiz/modes/survival.js';
import { TimeTrialMode } from '../../app/modules/quiz/modes/timetrial.js';
import { DailyChallengeMode } from '../../app/modules/quiz/modes/daily-challenge.js';

const modes = { classic: ClassicMode, duel: DuelMode, survival: SurvivalMode,
    time: TimeTrialMode, daily: DailyChallengeMode };
const tr = {
    ru: {
        subtitle: 'Тестовая сборка без интернета', menu: 'В меню', language: 'Язык',
        headline: 'Один раунд или ещё десять?',
        intro: '945 вопросов в 14 категориях. Выбери режим, тему и сложность.',
        boundary: 'Без аккаунта, чата, рейтинга и сохранения наград. Баллы считаются только в раунде.',
        mode: 'Режим', category: 'Категория', difficulty: 'Сложность', play: 'Играть', all: 'Все категории',
        mixed: 'Любая сложность', easy: 'Легко', medium: 'Средне', hard: 'Сложно',
        modeNames: ['Классика', 'Дуэль с ИИ', 'Выживание', 'На время', 'Ежедневная тренировка'],
        categoryNames: ['Животные', 'Искусство', 'Еда', 'Видеоигры', 'География', 'История',
            'IT', 'Литература', 'Кино', 'Музыка', 'Наука', 'Космос', 'Спорт', 'Технологии'],
        newDaily: 'Ежедневный набор фиксирован по UTC. Категорию и сложность определяет игра.',
        error: 'Не удалось начать раунд. Попробуй другую категорию или сложность.'
    },
    en: {
        subtitle: 'Offline playtest', menu: 'Menu', language: 'Language',
        headline: 'One round, or ten more?',
        intro: '945 questions across 14 categories. Pick a mode, topic and difficulty.',
        boundary: 'No sign-in, chat, leaderboards or saved rewards. Points are for this round only.',
        mode: 'Mode', category: 'Category', difficulty: 'Difficulty', play: 'Play', all: 'All categories',
        mixed: 'Any difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
        modeNames: ['Classic', 'AI Duel', 'Survival', 'Time Trial', 'Daily Practice'],
        categoryNames: ['Animals', 'Art', 'Food', 'Video Games', 'Geography', 'History',
            'IT', 'Literature', 'Movies', 'Music', 'Science', 'Space', 'Sports', 'Technology'],
        newDaily: 'The daily set is fixed by UTC. The game picks the topics and difficulty.',
        error: 'Could not start the round. Try a different topic or difficulty.'
    }
};
const root = document.querySelector('#app-root');
const brand = document.querySelector('#offline-tag');
const navigation = document.querySelector('#offline-home');
const language = document.querySelector('#offline-language');
const languageLabel = document.querySelector('#offline-language-label');
let screenVersion = 0;
let active = null;
let chosen = { mode: 'classic', category: 'all', difficulty: 'mixed' };
const text = () => tr[getState().language];
const dateKey = () => getUtcDateKey(new Date());
const account = mountPreview({ language: () => getState().language, currentMode: () => chosen.mode });
const demoOnline = Boolean(document.querySelector('#spark-account'));

function options(keys, names, current) {
    return keys.map((key, index) =>
        `<option value="${key}"${key === current ? ' selected' : ''}>${names[index]}</option>`).join('');
}

function syncHeader() {
    document.documentElement.lang = getState().language;
    const subtitle = demoOnline ? (getState().language === 'en' ? 'Online preview · Spark' : 'Онлайн-тест · Spark') : text().subtitle;
    document.title = `QuizHub · ${subtitle}`;
    brand.textContent = subtitle;
    navigation.textContent = text().menu;
    languageLabel.textContent = text().language;
    language.value = getState().language;
    language.disabled = Boolean(active);
    navigation.hidden = !active;
}

function menu(jump = false) {
    ++screenVersion;
    active?.dispose();
    active = null;
    syncHeader();
    const t = text();
    root.innerHTML = `<section class="offline-menu glass-card">
        <div class="offline-art" aria-hidden="true"></div>
        <div class="offline-controls">
          <h1 tabindex="-1">${t.headline}</h1>
          <p>${t.intro}</p>
          <form id="offline-options">
            <label>${t.mode}<select name="mode">${options(Object.keys(modes), t.modeNames, chosen.mode)}</select></label>
            <label>${t.category}<select name="category">${options(['all', ...Object.keys(bank).sort()], [t.all, ...t.categoryNames], chosen.category)}</select></label>
            <label>${t.difficulty}<select name="difficulty">${options(['mixed', 'easy', 'medium', 'hard'], [t.mixed, t.easy, t.medium, t.hard], chosen.difficulty)}</select></label>
            <p data-daily-note hidden>${t.newDaily}</p>
            <button type="submit" class="btn-premium">${t.play}</button>
          </form>
          <p class="offline-boundary">${demoOnline ? (getState().language === 'en'
              ? 'Play as a guest or sync private personal records. No chat, public ranking or shared rewards.'
              : 'Играй гостем или сохраняй личные рекорды. Чата, общего рейтинга и общих наград нет.') : t.boundary}</p>
          <p id="offline-error" role="status"></p>
        </div></section>`;
    const form = root.querySelector('form');
    function update() {
        const { mode, category, difficulty } = form.elements;
        chosen = { mode: mode.value, category: category.value, difficulty: difficulty.value };
        category.disabled = difficulty.disabled = chosen.mode === 'daily';
        form.querySelector('[data-daily-note]').hidden = chosen.mode !== 'daily';
        void account?.refresh();
    }
    form.addEventListener('change', update);
    form.addEventListener('submit', event => { event.preventDefault(); update(); void start(); });
    update();
    if (jump) root.querySelector('h1').focus();
}

async function start() {
    const current = ++screenVersion;
    const date = dateKey();
    let next;
    try {
        active?.dispose();
        next = new modes[chosen.mode]();
        const keys = chosen.category === 'all' ? Object.keys(bank) : [chosen.category];
        const levels = chosen.difficulty === 'mixed' ? ['easy', 'medium', 'hard'] : [chosen.difficulty];
        const pool = chosen.mode === 'daily'
            ? createDailyChallenge(date).questions
            : keys.flatMap(category => levels.flatMap(level =>
                (bank[category][level] || []).map(question => ({ ...question, category }))));
        if (!pool.length) throw new Error('Empty question pool');
        setState('gameSettings', chosen);
        next.getSaveStatusHTML = () => '';
        next.saveResults = async () => { next.saveStatus = 'practice'; return false; };
        const uid = account?.session(), mode = chosen.mode;
        if (uid) {
            const showResults = next.showResults.bind(next);
            let recorded = false;
            next.showResults = (...args) => {
                const result = showResults(...args);
                if (!recorded && screenVersion === current && root.querySelector('.quiz-result')) {
                    recorded = true;
                    void account.save(uid, mode, next.score, () => screenVersion === current);
                }
                return result;
            };
        }
        await next.init(pool, { ...chosen, challengeDate: date });
        if (screenVersion !== current) { next.dispose(); return; }
        active = next;
        syncHeader();
        root.innerHTML = next.renderQuestion(0);
        next.afterQuestionRendered?.();
        next.focusQuestion();
    } catch {
        next?.dispose();
        if (screenVersion !== current) return;
        menu(true);
        root.querySelector('#offline-error').textContent = text().error;
    }
}

window.selectAnswer = el => active?.handleAnswer(el);
window.duelAnswer = el => active?.handlePlayerAnswer(el);
window.nextQuestion = () => active?.nextQuestion();
window.navigateTo = route => { if (route === 'quiz') void start(); else menu(true); };
navigation.addEventListener('click', () => menu(true));
language.addEventListener('change', () => {
    setState('language', language.value === 'en' ? 'en' : 'ru');
    menu(false);
});
menu();
