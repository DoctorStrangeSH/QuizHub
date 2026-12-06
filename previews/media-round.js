import { clues } from './media-round-data.js';

const names = {
    ru: {
        title: 'Зал загадок', kicker: 'ПРОБНЫЙ РАУНД', subtitle: 'Рисунки, мелодии и кино. Без таймера, аккаунта и рейтинга.',
        image: 'ПО РИСУНКУ', audio: 'ПО МЕЛОДИИ', film: 'ПО КИНОПОДСКАЗКЕ', hint: 'Текстовая подсказка',
        progress: 'Прогресс раунда', audioLabel: 'Музыкальный фрагмент', play: 'Слушать фрагмент', pause: 'Пауза', seek: 'Позиция в записи', next: 'Дальше', finish: 'Показать итог',
        right: 'Верно!', wrong: 'Почти. Правильный ответ:', retry: 'Сыграть ещё раз', result: 'Раунд завершён',
        language: 'Switch to English', error: 'Медиа не загрузилось. Используй текстовую подсказку.',
        score: (n,t) => 'Верных ответов: '+n+' из '+t
    },
    en: {
        title: 'Hall of clues', kicker: 'PREVIEW ROUND', subtitle: 'Pictures, tunes and films. No timer, account or leaderboard.',
        image: 'PICTURE CLUE', audio: 'MUSIC CLUE', film: 'FILM CLUE', hint: 'Text clue',
        progress: 'Round progress', audioLabel: 'Music clip', play: 'Play clip', pause: 'Pause', seek: 'Playback position', next: 'Next', finish: 'See result',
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
const formatTime = seconds => {
    const n=Number.isFinite(seconds) ? Math.max(0,Math.floor(seconds)) : 0;
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
};
function recordPlayer(audio,t,onError) {
    const panel=document.createElement('div');
    panel.className='record-player';
    const cover=document.createElement('img');
    cover.src=new URL('./media/record-sleeve.webp',import.meta.url).href;
    cover.alt='';
    cover.width=640;
    cover.height=320;
    const transport=document.createElement('div');
    transport.className='transport';
    const play=document.createElement('button');
    play.type='button';
    play.className='play';
    const seek=document.createElement('input');
    seek.type='range';
    seek.min='0';
    seek.max='0';
    seek.step='.1';
    seek.disabled=true;
    seek.setAttribute('aria-label',t.seek);
    const time=document.createElement('span');
    time.className='time';
    time.setAttribute('aria-hidden','true');
    const sync=() => {
        play.textContent=audio.paused?'▶':'Ⅱ';
        play.setAttribute('aria-label',audio.paused?t.play:t.pause);
        if(Number.isFinite(audio.duration)){
            seek.max=String(audio.duration);
            seek.disabled=false;
        }
        seek.value=String(audio.currentTime);
        seek.setAttribute('aria-valuetext',formatTime(audio.currentTime)+' / '+formatTime(audio.duration));
        time.textContent=formatTime(audio.currentTime)+' / '+formatTime(audio.duration);
    };
    for(const event of ['loadedmetadata','timeupdate','play','pause','ended']) audio.addEventListener(event,sync);
    play.addEventListener('click',async()=>{
        if (!audio.paused){audio.pause();return;}
        if (audio.ended) audio.currentTime=0;
        try { await audio.play(); }
        catch(error) {
            if(error?.name==='AbortError'||!audio.isConnected) return;
            onError();
        }
    });
    seek.addEventListener('input',()=>{
        if(Number.isFinite(audio.duration)) audio.currentTime=Number(seek.value);
        sync();
    });
    transport.append(play,seek,time);
    panel.append(cover,transport,audio);
    sync();
    return panel;
}
function renderMedia(q,t) {
    stopMedia();
    const isAudio = q.kind === 'audio';
    const item = document.createElement(isAudio ? 'audio' : 'img');
    item.src = new URL('./media/' + q.file, import.meta.url).href;
    const detail = document.createElement('details');
    const summary = document.createElement('summary');
    const hint = document.createElement('p');
    summary.textContent = t.hint;
    hint.textContent = localized(q.hint);
    detail.append(summary,hint);
    let visual;
    const loadFailure=() => {
        if(!visual?.isConnected) return;
        visual.remove();
        detail.open = true;
        const warning = document.createElement('p');
        warning.textContent = t.error;
        warning.setAttribute('role','status');
        detail.before(warning);
    };
    if (isAudio) {
        item.preload = 'none';
        item.hidden=true;
        visual=recordPlayer(item,t,loadFailure);
    } else {
        item.alt = localized(q.hint);
        item.width = 640;
        item.height = 320;
        visual=document.createElement('div');
        visual.className='media-frame';
        visual.append(item);
    }
    item.addEventListener('error',loadFailure,{once:true});
    $('media').append(visual,detail);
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
    document.querySelector('.round').dataset.kind=q?.kind||'complete';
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
        for (const [slot,i] of optionOrder.entries()) {
            const button=document.createElement('button');
            button.type='button';
            const letter=document.createElement('span');
            letter.className='letter';
            letter.setAttribute('aria-hidden','true');
            letter.textContent=String.fromCharCode(65+slot);
            button.append(letter,document.createTextNode(localized(q.options[i])));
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
