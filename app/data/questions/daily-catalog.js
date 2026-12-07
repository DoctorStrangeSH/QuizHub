// New topics enter regular modes first. Keep existing daily question IDs
// and seeded selections stable across clients until a coordinated rotation update.
export const isDailyCategory = category => category !== 'mythology' && category !== 'logic';
