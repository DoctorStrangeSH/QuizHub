import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base=process.env.QUIZHUB_PREVIEW_URL || 'http://127.0.0.1:8765/';
const output='artifacts/quizhub-preview';
await mkdir(output,{recursive:true});
const browser=await chromium.launch();
try {
    for (const width of [1440,390]) {
        const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
        const errors=[];
        const external=[];
        page.on('pageerror',err=>errors.push(err.message));
        page.on('request',req=>{ if (new URL(req.url()).origin!==new URL(base).origin) external.push(req.url()); });
        await page.goto(new URL('previews/media-round.html',base).href);
        const prompt=page.locator('#prompt');
        await page.getByRole('heading',{name:'Зал загадок'}).waitFor();
        assert.equal(await page.locator('#media img').evaluate(async img=>{await img.decode();return img.naturalWidth}),640);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        await page.screenshot({path:output+'/media-round-'+width+'.png'});
        await page.getByRole('button',{name:'Япония',exact:true}).focus();
        await page.keyboard.press('Enter');
        assert.match(await page.locator('#result').innerText(),/Верно/);
        await page.locator('#next').click();
        const player=page.locator('audio');
        assert.equal(await player.evaluate(a=>a.paused && !a.autoplay),true);
        await page.locator('#media summary').click();
        assert.match(await page.locator('details[open] p').innerText(),/Бетховена/);
        await page.getByRole('button',{name:'Слушать фрагмент'}).click();
        await page.waitForFunction(()=>document.querySelector('audio').currentTime>0.04);
        assert.ok(await player.evaluate(a=>a.duration>=9));
        await page.getByRole('slider',{name:'Позиция в записи'}).focus();
        await page.keyboard.press('End');
        await page.waitForFunction(()=>document.querySelector('audio').currentTime>=8);
        await page.screenshot({path:output+'/media-audio-'+width+'.png'});
        await page.getByRole('button',{name:'Слушать фрагмент'}).click();
        await page.waitForFunction(()=>!document.querySelector('audio').paused);
        await page.getByRole('button',{name:'Пауза'}).click();
        assert.equal(await player.evaluate(a=>a.paused),true);
        await page.getByRole('button',{name:'Слушать фрагмент'}).click();
        await page.waitForFunction(()=>!document.querySelector('audio').paused);
        await page.evaluate(()=>window.previousAudio=document.querySelector('audio'));
        await page.getByRole('button',{name:'Switch to English'}).click();
        assert.equal(await page.evaluate(()=>window.previousAudio.paused),true);
        assert.equal(await prompt.innerText(),'Which tune is playing?');
        await page.getByRole('button',{name:'Ode to Joy',exact:true}).click();
        await page.locator('#next').click();
        assert.match(await page.locator('#cue').innerText(),/FILM CLUE/);
        for(let i=2;i<9;i++){
            const item=page.locator('#media .media-frame img, #media audio');
            if(await item.evaluate(el=>el.tagName==='IMG')){
                assert.ok(await item.evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
            }else{
                assert.equal(await item.evaluate(a=>a.paused),true);
                assert.ok(await item.evaluate(async a=>{await a.play();a.pause();return a.duration>=9}));
            }
            // One deliberately wrong answer checks the cumulative result.
            await page.locator('#options [data-choice="'+(i===2?1:0)+'"]').click();
            await page.locator('#next').click();
        }
        assert.equal(await prompt.innerText(),'Round complete');
        assert.equal(await page.locator('#result').innerText(),'8 correct out of 9');
        await page.getByRole('button',{name:'Play again'}).click();
        assert.equal(await page.locator('#counter').innerText(),'1 / 9');
        // The hits deck is separate, bilingual and does not play or fetch music.
        await page.getByRole('button',{name:'English-language hits',exact:true}).click();
        assert.equal(await page.locator('#counter').innerText(),'1 / 12');
        assert.equal(await page.locator('#progress').getAttribute('max'),'12');
        assert.equal(await page.locator('audio').count(),0);
        await page.getByText('Another clue',{exact:true}).click();
        await page.locator('details[open] p').getByText(/After Hours/).waitFor();
        await page.getByRole('button',{name:'Переключить на русский'}).click();
        assert.equal(await prompt.innerText(),'Что это за песня?');
        await page.locator('details[open] p').getByText(/After Hours/).waitFor();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        await page.screenshot({path:output+'/media-hits-'+width+'.png'});
        await page.getByRole('button',{name:'Blinding Lights',exact:true}).click();
        assert.match(await page.locator('#result').innerText(),/The Weeknd/);
        await page.locator('#next').click();
        await page.getByRole('button',{name:'Зал загадок',exact:true}).click();
        assert.equal(await page.locator('#counter').innerText(),'1 / 9');
        await page.getByRole('button',{name:'Англоязычные хиты',exact:true}).click();
        assert.equal(await page.locator('#counter').innerText(),'2 / 12');
        assert.equal(await page.locator('details[open]').count(),0);
        const titles=new Set(['Blinding Lights']);
        for(let i=1;i<12;i++){
            const options=await page.locator('#options button').allTextContents();
            assert.equal(new Set(options.map(text=>text.slice(1))).size,4);
            titles.add((await page.locator('#options [data-choice="0"]').textContent()).slice(1));
            await page.locator('#options [data-choice="'+(i===1?1:0)+'"]').click();
            await page.locator('#next').click();
        }
        assert.equal(titles.size,12);
        assert.equal(await page.locator('#result').innerText(),'Верных ответов: 11 из 12');
        await page.getByRole('button',{name:'Сыграть ещё раз'}).click();
        assert.equal(await page.locator('#counter').innerText(),'1 / 12');
        assert.deepEqual(errors,[]);
        assert.deepEqual(external,[]);
        await page.close();
    }
} finally { await browser.close(); }
console.log('Media round passed: 9 media clues and 12 hit questions, RU/EN, desktop and mobile, playable audio, restart, no external requests.');
