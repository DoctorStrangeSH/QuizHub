export const sparkProjectId = 'quizhub-spark-preview';
export const sparkHostedOrigins = Object.freeze([
    'https://quizhub-spark-preview.web.app',
    'https://quizhub-spark-preview.firebaseapp.com'
]);

export function restrictedConfig({ origin, config }) {
    if (!sparkHostedOrigins.includes(origin) ||
        config?.projectId !== sparkProjectId ||
        config?.authDomain !== sparkProjectId + '.firebaseapp.com' ||
        typeof config?.apiKey !== 'string' || !/^AIza[\w-]{25,60}$/.test(config.apiKey) ||
        typeof config?.appId !== 'string' || !/^1:588945925402:web:[a-f0-9]+$/.test(config.appId)) {
        throw new Error('Unapproved Firebase project or origin.');
    }
    return { projectId: config.projectId, authDomain: config.authDomain,
        apiKey: config.apiKey, appId: config.appId };
}
