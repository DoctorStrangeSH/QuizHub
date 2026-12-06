import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../app/data/questions/index.js';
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
