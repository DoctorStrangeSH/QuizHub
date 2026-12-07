// Shuffle questions within each category and visit categories in random order,
// once per cycle. Larger pools only take over when smaller ones run out.
export function mixedQuestionOrder(questions, pickIndex = limit => Math.floor(Math.random() * limit)) {
    const groups = new Map();
    for (const question of questions) {
        const group = groups.get(question.category) || [];
        group.push(question);
        groups.set(question.category, group);
    }
    const shuffle = items => {
        for (let i = items.length - 1; i > 0; i--) {
            const j = pickIndex(i + 1);
            [items[i], items[j]] = [items[j], items[i]];
        }
        return items;
    };
    let rotation = shuffle([...groups.values()]);
    for (const group of rotation) shuffle(group);
    const result = [];
    while (rotation.length) {
        for (const group of rotation) result.push(group.pop());
        rotation = rotation.filter(group => group.length > 0);
    }
    return result;
}
