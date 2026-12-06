import bank from './science-bank.js';
import { scienceExplanations } from './packs/science-explanations.js';

// The original prompts, choices and order determine quiz identity and selection.
// Add editorial feedback separately so none of those fields changes.
export default Object.fromEntries(Object.entries(bank).map(([level, questions]) => [
    level,
    questions.map(question => {
        const entry = Object.hasOwn(scienceExplanations, question.questionEN)
            ? scienceExplanations[question.questionEN]
            : undefined;
        if (!entry || question.optionsEN[question.correctIndex] !== entry[0]) return question;
        const [, explanationRU, explanationEN] = entry;
        return { ...question, explanationRU, explanationEN };
    })
]));
