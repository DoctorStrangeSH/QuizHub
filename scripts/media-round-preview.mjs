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
        assert.deepEqual(errors,[]);
        assert.deepEqual(external,[]);
        await page.close();
    }
} finally { await browser.close(); }
console.log('Media round passed: 9 clues, RU/EN, desktop and mobile, playable audio, restart, no external requests.');
