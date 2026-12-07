const points = { easy: 10, medium: 20, hard: 30 };

// Move both translations together, so the correct answer always keeps its identity.
export function expandQuestionPack(pack) {
    return Object.fromEntries(Object.entries(pack).map(([level, rows]) => [
        level,
        rows.map(([[questionRU, questionEN], options, [explanationRU, explanationEN]], i) => {
            const correctIndex = (i + Object.keys(points).indexOf(level)) % 4;
            const order = options.slice(1);
            order.splice(correctIndex, 0, options[0]);
            return {
                questionRU, questionEN,
                optionsRU: order.map(([ru]) => ru),
                optionsEN: order.map(([, en]) => en),
                correctIndex, points: points[level], explanationRU, explanationEN
            };
        })
    ]));
}
