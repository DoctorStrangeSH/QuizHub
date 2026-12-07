// Use one string for identical RU/EN text; otherwise put the RU translation first.
const pair = value => Array.isArray(value) ? value : [value, value];
export const question = (prompt, choices, explanation) =>
    [pair(prompt), choices.map(pair), pair(explanation)];
