import test from 'node:test';
import assert from 'node:assert/strict';
import { restrictedConfig, sparkHostedOrigins } from '../scripts/spark-preview/hosted-config.js';

const projectId = 'quizhub-spark-preview';
const valid = { projectId, authDomain: projectId + '.firebaseapp.com',
    appId: '1:588945925402:web:abcdef', apiKey: 'AIza' + 'x'.repeat(35) };

test('only the two exact HTTPS hosts can load the separate Spark configuration', () => {
    for (const origin of sparkHostedOrigins) assert.deepEqual(restrictedConfig({ origin, config: valid }), valid);
    for (const origin of ['http://quizhub-spark-preview.web.app', 'https://quizhub-e65f5.web.app',
        'https://quizhub-spark-preview.web.app.example.invalid', 'http://127.0.0.1']) {
        assert.throws(() => restrictedConfig({ origin, config: valid }), /Unapproved/);
    }
    for (const config of [{ ...valid, projectId: 'quizhub-e65f5' },
        { ...valid, authDomain: 'other.firebaseapp.com' }, { ...valid, appId: '1:0:web:aa' }, null]) {
        assert.throws(() => restrictedConfig({ origin: sparkHostedOrigins[0], config }), /Unapproved/);
    }
});
