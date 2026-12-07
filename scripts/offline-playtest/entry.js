import art from './mode-icons.json';
import { mountPreview } from 'quizhub-account';
import bank, { getCategoriesList } from '../../app/data/questions/index.js';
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
        marquee: 'АРКАДНЫЙ ЗАЛ', choose: 'Выбери режим', setup: 'Настрой раунд', 
        blurbs: ['Десять вопросов', 'Игрок против ИИ', 'Три жизни', 'Ответы на скорость', 'Новый набор каждый день'],
        subtitle: 'Тестовая сборка без интернета', menu: 'В меню', language: 'Язык',
        headline: 'Один раунд или ещё десять?',
        intro: 'Выбери режим, тему и сложность.',
        boundary: 'Без аккаунта, чата, рейтинга и сохранения наград. Баллы считаются только в раунде.',
        mode: 'Режим', category: 'Категория', difficulty: 'Сложность', play: 'Играть', all: 'Все категории',
        mixed: 'Любая сложность', easy: 'Легко', medium: 'Средне', hard: 'Сложно',
        modeNames: ['Классика', 'Дуэль с ИИ', 'Выживание', 'На время', 'Ежедневная тренировка'],
        searchTopics: 'Быстрый поиск темы', noTopics: 'Темы не найдены',
        newDaily: 'Ежедневный набор фиксирован по UTC. Категорию и сложность определяет игра.',
        error: 'Не удалось начать раунд. Попробуй другую категорию или сложность.'
    },
    en: {
        marquee: 'ARCADE HALL', choose: 'Pick a mode', setup: 'Round settings',
        blurbs: ['Ten questions', 'Player versus AI', 'Three lives', 'Beat the clock', 'A new set every day'],
        subtitle: 'Offline playtest', menu: 'Menu', language: 'Language',
        headline: 'One round, or ten more?',
        intro: 'Pick a mode, topic and difficulty.',
        boundary: 'No sign-in, chat, leaderboards or saved rewards. Points are for this round only.',
        mode: 'Mode', category: 'Category', difficulty: 'Difficulty', play: 'Play', all: 'All categories',
        mixed: 'Any difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
        modeNames: ['Classic', 'AI Duel', 'Survival', 'Time Trial', 'Daily Practice'],
        searchTopics: 'Quick topic search', noTopics: 'No matching topics',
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

function modeArt(mode, className = '') {
    return `<img alt="" class="${className}" width="144" height="144" src="data:image/png;base64,${art[mode]}">`;
}
function showModeStamp(mode) {
    const slot = document.querySelector('#arcade-round-mode');
    if (!slot) return;
    slot.hidden = !active;
    slot.innerHTML = active ? modeArt(mode) + '<span></span>' : '';
    if (active) slot.lastElementChild.textContent = text().modeNames[Object.keys(modes).indexOf(mode)];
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
    document.body.dataset.cabinet = chosen.mode;
    showModeStamp(chosen.mode);
}

function menu(jump = false) {
    ++screenVersion;
    active?.dispose();
    active = null;
    syncHeader();
    const t = text();
    const categories = getCategoriesList(getState().language).sort((a, b) => a.id.localeCompare(b.id));
    root.innerHTML = `<section class="offline-menu glass-card">
        <div class="offline-marquee">
          <div class="offline-art" aria-hidden="true"></div>
          <div class="arcade-head">
            <span class="arcade-kicker">${t.marquee}</span>
            <h1 tabindex="-1">${t.headline}</h1>
            <p>${t.intro}</p>
          </div>
        </div>
        <div class="offline-controls">
          <form id="offline-options">
            <fieldset class="arcade-modes">
              <legend>${t.choose}</legend>
              <div class="arcade-mode-grid">${Object.keys(modes).map((id, i) =>
                `<label class="arcade-mode" data-mode="${id}">
                  <input type="radio" name="mode" value="${id}"${chosen.mode === id ? ' checked' : ''}>
                  ${modeArt(id)}
                  <span class="arcade-mode-text"><strong>${t.modeNames[i]}</strong><small>${t.blurbs[i]}</small></span>
                </label>`).join('')}</div>
            </fieldset>
            <fieldset class="arcade-settings">
              <legend>${t.setup}</legend>
              <label>${t.category}<select name="category">${options(['all', ...categories.map(c => c.id)], [t.all, ...categories.map(c => c.name)], chosen.category)}</select></label>
              <label>${t.difficulty}<select name="difficulty">${options(['mixed', 'easy', 'medium', 'hard'], [t.mixed, t.easy, t.medium, t.hard], chosen.difficulty)}</select></label>
              <div class="arcade-topic-search" data-topic-search>
                <label>${t.searchTopics}<input type="search" name="topicSearch" autocomplete="off" aria-controls="arcade-topic-matches"></label>
                <p data-topic-empty role="status" hidden>${t.noTopics}</p>
                <div id="arcade-topic-matches" class="arcade-topic-matches"></div>
              </div>
              <p data-daily-note hidden>${t.newDaily}</p>
            </fieldset>
            <button type="submit" class="btn-premium arcade-start">${t.play}<span aria-hidden="true"> →</span></button>
          </form>
          <p class="offline-boundary">${demoOnline ? (getState().language === 'en'
              ? 'Play as a guest or sync private personal records. No chat, public ranking or shared rewards.'
              : 'Играй гостем или сохраняй личные рекорды. Чата, общего рейтинга и общих наград нет.') : t.boundary}</p>
          <p id="offline-error" role="status"></p>
        </div></section>`;
    const form = root.querySelector('form');
    const search = form.elements.topicSearch;
    const suggested = form.querySelector('.arcade-topic-matches');
    const empty = form.querySelector('[data-topic-empty]');
    const normalize = value => value.trim().toLowerCase().replace(/ё/g, 'е');
    const aliases = getCategoriesList(getState().language === 'ru' ? 'en' : 'ru');
    const aliasById = new Map(aliases.map(({id, name}) => [id, name]));
    function chooseTopic(id) {
        form.elements.category.value = id;
        search.value = '';
        renderTopicMatches();
        update();
        form.elements.category.focus();
    }
    function renderTopicMatches() {
        const query = normalize(search.value);
        const matches = query && !search.disabled
            ? categories.filter(({id, name}) => [id, name, aliasById.get(id)].some(label => label && normalize(label).includes(query)))
            : [];
        empty.hidden = !query || search.disabled || matches.length > 0;
        suggested.replaceChildren(...matches.map(({id, name}) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = name;
            button.addEventListener('click', () => chooseTopic(id));
            return button;
        }));
    }
    search.addEventListener('input', renderTopicMatches);
    search.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (suggested.childElementCount === 1) suggested.firstElementChild.click();
    });
    function update() {
        const { mode, category, difficulty } = form.elements;
        chosen = { mode: mode.value, category: category.value, difficulty: difficulty.value };
        document.body.dataset.cabinet = chosen.mode;
        category.disabled = difficulty.disabled = search.disabled = chosen.mode === 'daily';
        form.querySelector('[data-topic-search]').hidden = search.disabled;
        renderTopicMatches();
        form.querySelector('[data-daily-note]').hidden = chosen.mode !== 'daily';
        void account?.refresh();
    }
    form.addEventListener('change', event => { if (event.target !== search) update(); });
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
        const showResults = next.showResults.bind(next);
        if (mode === 'duel') next.modeArt = (key) => modeArt(key, 'arcade-duel-avatar');
        const modeHeader = next.renderModeSpecificHeader.bind(next);
        next.renderModeSpecificHeader = () => {
            const header = modeHeader();
            return header.replace(/(>)[^<]*?([A-ZА-ЯЁ])/u, (_, open, letter) =>
                open + modeArt(mode, 'arcade-badge-icon') + letter);
        };
        let recorded = false;
        next.showResults = (...args) => {
            const result = showResults(...args);
            const screen = root.querySelector('.quiz-result');
            if (screenVersion !== current || !screen) return result;
            const emblem = screen.querySelector('.result-icon');
            if (emblem) {
                emblem.classList.add('arcade-emblem');
                emblem.setAttribute('aria-hidden', 'true');
                emblem.innerHTML = modeArt(mode, 'arcade-result-mode');
            }
            if (uid && !recorded) {
                recorded = true;
                void account.save(uid, mode, next.score, () => screenVersion === current);
            }
            return result;
        };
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
