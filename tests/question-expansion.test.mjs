import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../app/data/questions/index.js';
import { editorialRevisions } from '../app/data/questions/packs/editorial-revisions.js';
import { mixedQuestionOrder } from '../app/data/questions/mixed-order.js';
import { buildQuestionCatalog, selectQuestions } from '../server/question-delivery.mjs';

const previous = {
    movies: [3,2,1], sports: [3,2,1], food: [3,3,2], animals: [3,3,2]
};
const difficulties=['easy','medium','hard'];
const clean = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');

test('all four thin categories now support a server-selected ten-question round at every level', () => {
    const catalog=buildQuestionCatalog(bank);
    for(const category of Object.keys(previous)) {
        for(const difficulty of difficulties) {
            const questions=selectQuestions(catalog,{category,difficulty,count:10});
            assert.equal(questions.length,10,category+'/'+difficulty);
            assert.equal(new Set(questions.map(q=>q.id)).size,10);
        }
    }
});

test('the first expansion is balanced, bilingual and has explanations and distinct choices', () => {
    const ru=new Set(), en=new Set();
    for(const [category, baseline] of Object.entries(previous)) {
        for(const [i,difficulty] of difficulties.entries()) {
            const added=bank[category][difficulty].slice(baseline[i],baseline[i]+9);
            assert.equal(added.length,9,category+'/'+difficulty);
            for(const q of added) {
                for(const [set,text] of [[ru,q.questionRU],[en,q.questionEN]]) {
                    assert.ok(!set.has(clean(text)),text);
                    set.add(clean(text));
                }
                for(const locale of ['RU','EN']) {
                    assert.equal(new Set(q['options'+locale].map(clean)).size,4);
                    assert.ok(q['explanation'+locale]?.trim().length>12);
                }
                assert.equal(q.points,[10,20,30][i]);
                assert.ok(q.correctIndex>=0 && q.correctIndex<4);
            }
        }
    }
    assert.equal(ru.size,108);
    assert.equal(en.size,108);
});

const second = {
    technology: [5,5,4], it: [3,3,3], literature: [3,3,2]
};

test('technology, IT and literature each gain eight distinct bilingual questions per level', () => {
    const catalog=buildQuestionCatalog(bank);
    const newPrompts={RU: new Set(), EN: new Set()};
    for(const [category,baseline] of Object.entries(second)) {
        for(const [i,level] of difficulties.entries()) {
            const questions=bank[category][level];
            assert.equal(questions.length,baseline[i]+8);
            const added=questions.slice(baseline[i]);
            for(const q of added) {
                for(const locale of ['RU','EN']) {
                    const text=clean(q['question'+locale]);
                    assert.ok(!newPrompts[locale].has(text),text);
                    newPrompts[locale].add(text);
                    assert.equal(questions.filter(other=>clean(other['question'+locale])===text).length,1,text);
                    assert.equal(new Set(q['options'+locale].map(clean)).size,4);
                    assert.ok(q['explanation'+locale]?.trim().length>12);
                }
                assert.equal(q.points,[10,20,30][i]);
                assert.ok(q.correctIndex>=0 && q.correctIndex<4);
            }
            const selected=selectQuestions(catalog,{category,difficulty:level,count:10});
            assert.equal(selected.length,10);
            assert.equal(new Set(selected.map(q=>q.id)).size,10);
            assert.ok(selected.every(q=>q.category===category&&q.difficulty===level));
        }
    }
    assert.equal(newPrompts.RU.size,72);
    assert.equal(newPrompts.EN.size,72);
});

test('mixed QuizHub rounds start with ten different categories at each difficulty', () => {
    const catalog = buildQuestionCatalog(bank);
    for (const difficulty of difficulties) {
        const selected = selectQuestions(catalog, { difficulty, count: 10 });
        assert.equal(new Set(selected.map(q => q.category)).size, 10);
        assert.equal(new Set(selected.map(q => q.id)).size, 10);
    }
});

test('browser mixed rotation exhausts small pools without changing input or losing questions', () => {
    const input = ['science','science','history','science','food','food']
        .map((category,id) => Object.freeze({category,id}));
    const shuffled = mixedQuestionOrder(Object.freeze(input), () => 0);
    assert.equal(new Set(shuffled.slice(0,3).map(q => q.category)).size,3);
    assert.deepEqual(shuffled.map(q=>q.id).sort((a,b)=>a-b),[0,1,2,3,4,5]);
    assert.deepEqual(input.map(q=>q.id),[0,1,2,3,4,5]);
    assert.deepEqual(mixedQuestionOrder([]),[]);
});

test('science explanations preserve legacy question identity and are attached to audited answers', async () => {
    const { default: original } = await import('../app/data/questions/science-bank.js');
    const { default: enriched } = await import('../app/data/questions/science.js');
    const { scienceExplanations } = await import('../app/data/questions/packs/science-explanations.js');
    const applied = new Set();
    for (const level of difficulties) {
        assert.equal(enriched[level].length, original[level].length);
        for (const [index, question] of enriched[level].entries()) {
            const old = original[level][index];
            if (!Object.hasOwn(scienceExplanations, question.questionEN)) {
                assert.deepEqual(question, old);
                continue;
            }
            const [answer, explanationRU, explanationEN] = scienceExplanations[question.questionEN];
            assert.equal(answer, old.optionsEN[old.correctIndex]);
            assert.ok(!old.explanationRU && !old.explanationEN);
            assert.deepEqual(question, { ...old, explanationRU, explanationEN });
            assert.ok(!applied.has(question.questionEN));
            assert.ok(explanationRU.trim().length > 12 && explanationEN.trim().length > 12);
            applied.add(question.questionEN);
        }
    }
    assert.equal(applied.size, Object.keys(scienceExplanations).length);
    assert.ok(applied.size >= 395);
});

test('editorial replacements are active but superseded IDs are only available for stored sessions', async () => {
    const { retiredQuestionBank } = await import('../app/data/questions/index.js');
    const { selectServerDailyQuestions } = await import('../server/daily-challenge-service.mjs');
    const legacy = buildQuestionCatalog(retiredQuestionBank);
    const live = buildQuestionCatalog(bank, { retiredBank: retiredQuestionBank });
    const revisionCount = Object.values(editorialRevisions)
        .reduce((count, replacements) => count + Object.keys(replacements).length, 0);
    assert.equal(legacy.size, revisionCount);
    assert.ok(revisionCount >= 214);
    for (const [id, q] of legacy) assert.deepEqual(live.get(id), { ...q, retired: true });
    const active = buildQuestionCatalog(bank);
    assert.equal(active.size, 1005);
    const retiredByPrompt = new Map([...legacy.values()].map(q => [q.category + ':' + q.questionEN, q]));
    const activeByPrompt = new Map([...active.values()].map(q => [q.category + ':' + q.questionEN, q]));
    for (const [category, replacements] of Object.entries(editorialRevisions)) {
        for (const [original, replacement] of Object.entries(replacements)) {
            const old = retiredByPrompt.get(category + ':' + original);
            const next = activeByPrompt.get(category + ':' + replacement.questionEN);
            assert.ok(old && next, original);
            assert.notEqual(old.id, next.id, original);
            assert.equal(old.difficulty, next.difficulty, original);
            assert.equal(old.points, next.points, original);
            assert.equal(next.correctIndex, replacement.correctIndex, original);
            assert.ok(replacement.explanationRU && replacement.explanationEN, original);
        }
    }
    for (const [category, group] of Object.entries(bank)) {
        for (const level of difficulties) {
            const batch = selectQuestions(live, { category, difficulty:level, count:Math.min(100,group[level].length) });
            assert.ok(batch.every(q=>active.has(q.id)));
        }
    }
    for (let day=0; day<90; day++) {
        const date = new Date(Date.UTC(2026,11,6+day)).toISOString().slice(0,10);
        assert.deepEqual(selectServerDailyQuestions(live,date), selectServerDailyQuestions(active,date));
    }
});

test('all 1005 active questions across all 16 categories have both explanations', () => {
    assert.equal(Object.keys(bank).length, 16);
    let count = 0;
    for (const [category, group] of Object.entries(bank)) {
        for (const level of difficulties) {
            for (const question of group[level]) {
                const context = category + '/' + level + ': ' + question.questionEN;
                for (const field of ['explanationRU', 'explanationEN']) {
                    assert.ok(typeof question[field] === 'string' && question[field].trim(), field + ' — ' + context);
                }
                count++;
            }
        }
    }
    assert.equal(count, 1005);
});

test('an active Daily attempt resumes a retired question with its original options', async () => {
    const { retiredQuestionBank } = await import('../app/data/questions/index.js');
    const { createServerDailyChallenge } = await import('../server/daily-challenge-service.mjs');
    const { createSession } = await import('../server/quiz-session-core.mjs');
    const { canonicalQuestion } = await import('../server/question-delivery.mjs');
    const catalog = buildQuestionCatalog(bank, { retiredBank: retiredQuestionBank });
    const retired = [...catalog.values()].find(q=>q.retired && q.questionEN==='Which element is named after the laboratory in Dubna?');
    const corrected = [...catalog.values()].find(q=>q.questionEN==='Which element is named for the Flerov Laboratory of Nuclear Reactions?');
    assert.notEqual(retired.id, corrected.id);
    assert.equal(retired.optionsEN[retired.correctIndex],'Dubnium');
    assert.equal(corrected.optionsEN[corrected.correctIndex],'Flerovium');
    const date = '2026-12-06';
    const startedAt = Date.parse(date+'T11:00:00Z');
    let attempt = { uid:'tester',date,receipt:null,session:createSession({
        uid:'tester',mode:'daily',questions:[canonicalQuestion(retired)],startedAt,deadlineAt:startedAt+60000
    }) };
    const daily = createServerDailyChallenge({ catalog, store:{
        runTransaction: fn=>fn({
          getDailyAttempt:async()=>attempt,
          setDailyAttempt:async (_key,value)=>{attempt=value;}
        })
    } });
    const resumed = await daily.resume({uid:'tester',date,now:startedAt+1000,language:'en'});
    assert.equal(resumed.question.id,retired.id);
    assert.deepEqual(resumed.question.options,retired.optionsEN);
    assert.equal(Object.hasOwn(resumed.question,'correctIndex'),false);
    assert.equal(Object.hasOwn(resumed.question,'retired'),false);
    const answered = await daily.answer({uid:'tester',date,now:startedAt+2000,language:'en',
        questionId:retired.id,answerIndex:retired.correctIndex});
    assert.equal(answered.status,'ready_to_complete');
    assert.equal(answered.answerResult.correct,true);
});

test('new topics provide ten distinct questions at each level with validated bilingual options', () => {
    const catalog = buildQuestionCatalog(bank);
    for (const category of ['mythology', 'logic']) {
        assert.ok(bank[category].nameRU && bank[category].nameEN);
        const prompts = { RU: new Set(), EN: new Set() };
        for (const [i, difficulty] of difficulties.entries()) {
            const questions = selectQuestions(catalog, { category, difficulty, count: 10 });
            assert.equal(questions.length, 10);
            assert.equal(new Set(questions.map(q => q.id)).size, 10);
            for (const q of questions) for (const locale of ['RU', 'EN']) {
                assert.equal(q.category, category);
                assert.equal(q.points, [10, 20, 30][i]);
                assert.equal(new Set(q['options' + locale].map(clean)).size, 4);
                assert.ok(bank[category][difficulty].find(raw => raw.questionEN === q.questionEN)?.['explanation' + locale].length > 12);
                const prompt = clean(q['question' + locale]);
                assert.ok(!prompts[locale].has(prompt));
                prompts[locale].add(prompt);
            }
        }
    }
});

test('adding optional topics does not reshuffle the current daily challenge calendar', async () => {
    const { createDailyChallenge } = await import('../app/modules/quiz/daily-challenge.js');
    const { selectServerDailyQuestions } = await import('../server/daily-challenge-service.mjs');
    const original = Object.fromEntries(Object.entries(bank).filter(([category]) => !['logic','mythology'].includes(category)));
    const oldCatalog = buildQuestionCatalog(original);
    const newCatalog = buildQuestionCatalog(bank);
    for (const date of ['2026-12-06','2026-12-07','2026-12-08','2027-01-01']) {
        assert.deepEqual(createDailyChallenge(date), createDailyChallenge(date, original));
        assert.deepEqual(selectServerDailyQuestions(newCatalog,date), selectServerDailyQuestions(oldCatalog,date));
    }
});
