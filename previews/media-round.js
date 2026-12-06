import { clues } from './media-round-data.js';

const names = {
    ru: {
        title: 'Зал загадок', kicker: 'ПРОБНЫЙ РАУНД', subtitle: 'Рисунки, мелодии и кино. Без таймера, аккаунта и рейтинга.',
        image: 'ПО РИСУНКУ', audio: 'ПО МЕЛОДИИ', film: 'ПО КИНОПОДСКАЗКЕ', hint: 'Текстовая подсказка',
        progress: 'Прогресс раунда', audioLabel: 'Музыкальный фрагмент', next: 'Дальше', finish: 'Показать итог',
        right: 'Верно!', wrong: 'Почти. Правильный ответ:', retry: 'Сыграть ещё раз', result: 'Раунд завершён',
        language: 'Switch to English', error: 'Медиа не загрузилось. Используй текстовую подсказку.',
        score: (n,t) => 'Верных ответов: '+n+' из '+t
    },
    en: {
        title: 'Hall of clues', kicker: 'PREVIEW ROUND', subtitle: 'Pictures, tunes and films. No timer, account or leaderboard.',
        image: 'PICTURE CLUE', audio: 'MUSIC CLUE', film: 'FILM CLUE', hint: 'Text clue',
        progress: 'Round progress', audioLabel: 'Music clip', next: 'Next', finish: 'See result',
        right: 'Correct!', wrong: 'Not quite. The answer is:', retry: 'Play again', result: 'Round complete',
        language: 'Переключить на русский', error: 'Media failed to load. Use the text clue.',
        score: (n,t) => n+' correct out of '+t
    }
};
let lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ru';
let index = 0, points = 0, picked = null, optionOrder = [];
const $ = id => document.getElementById(id);
const fields = ['title', 'kicker', 'subtitle'];
const localized = data => data[lang === 'ru' ? 0 : 1];
function newOptions() {
    optionOrder = [0,1,2,3];
    for (let i=3;i>0;i--) {
        const j = Math.floor(Math.random()*(i+1));
        [optionOrder[i],optionOrder[j]] = [optionOrder[j],optionOrder[i]];
    }
}
function stopMedia() {
    $('media').querySelector('audio')?.pause();
    $('media').replaceChildren();
}
function renderMedia(q,t) {
    stopMedia();
    const isAudio = q.kind === 'audio';
    const item = document.createElement(isAudio ? 'audio' : 'img');
    item.src = new URL('./media/' + q.file, import.meta.url).href;
    if (isAudio) {
        item.controls = true;
        item.preload = 'none';
        item.setAttribute('aria-label', t.audioLabel);
    } else {
        item.alt = localized(q.hint);
        item.width = 640;
        item.height = 320;
    }
    const detail = document.createElement('details');
    const summary = document.createElement('summary');
    const hint = document.createElement('p');
    summary.textContent = t.hint;
    hint.textContent = localized(q.hint);
    detail.append(summary,hint);
    item.addEventListener('error', () => {
        item.remove();
        detail.open = true;
        const warning = document.createElement('p');
        warning.textContent = t.error;
        warning.setAttribute('role','status');
        detail.before(warning);
    }, { once:true });
    $('media').append(item,detail);
}
function showFeedback(q,t) {
    const correct = picked === 0;
    for (const button of $('options').children) {
        button.disabled = true;
        if (+button.dataset.choice === 0) button.dataset.correct = '';
        else if (+button.dataset.choice === picked) button.dataset.wrong = '';
    }
    const lead = correct ? t.right : t.wrong + ' ' + localized(q.options[0]) + '.';
    $('result').textContent = lead + ' ' + localized(q.note);
    $('next').hidden = false;
    $('next').textContent = index + 1 === clues.length ? t.finish : t.next;
}
function render(focus = false) {
    const t = names[lang];
    document.documentElement.lang = lang;
    document.title = 'QuizHub · '+t.title;
    for (const field of fields) $(field).textContent=t[field];
    $('language').textContent=lang==='ru'?'EN':'RU';
    $('language').lang=lang==='ru'?'en':'ru';
    $('language').setAttribute('aria-label',t.language);
    $('progress').setAttribute('aria-label',t.progress);
    $('progress').value=index + (picked!==null ? 1 : 0);
    $('counter').textContent=Math.min(index+1,clues.length)+' / '+clues.length;
    $('options').replaceChildren();
    $('result').textContent='';
    $('next').hidden = true;
    const q=clues[index];
    if (!q) {
        stopMedia();
        $('cue').textContent='';
        $('prompt').textContent=t.result;
        $('result').textContent=t.score(points,clues.length);
        $('next').textContent=t.retry;
        $('next').hidden=false;
    } else {
        $('cue').textContent=t[q.kind];
        $('prompt').textContent=localized(q.prompt);
        renderMedia(q,t);
        for (const i of optionOrder) {
            const button=document.createElement('button');
            button.type='button';
            button.textContent=localized(q.options[i]);
            button.dataset.choice=i;
            button.addEventListener('click',()=>{
                if (picked!==null) return;
                picked=i;
                if (i===0) points++;
                $('progress').value=index+1;
                showFeedback(q,t);
                $('next').focus({preventScroll:true});
            });
            $('options').append(button);
        }
        if (picked!==null) showFeedback(q,t);
    }
    if (focus) $('prompt').focus();
}
$('next').addEventListener('click',()=>{
    if (index < clues.length && picked===null) return;
    if (index===clues.length) { index=0;points=0; }
    else index++;
    picked=null;
    newOptions();
    render(true);
});
$('language').addEventListener('click',()=>{
    lang=lang==='ru'?'en':'ru';
    render();
});
newOptions();
render();
