import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../app/data/questions/index.js';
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
    const { scienceExplanations } = await import('../app/data/questions/packs/science-explanations.js');
    const applied = new Set();
    for (const level of difficulties) {
        assert.equal(bank.science[level].length, original[level].length);
        for (const [index, question] of bank.science[level].entries()) {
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
    assert.ok(applied.size >= 74);
});
