import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const fromFunctions = createRequire(new URL('../functions/package.json', import.meta.url));
const { build } = fromFunctions('esbuild');
const root = fileURLToPath(new URL('../', import.meta.url));
const hosted = process.argv[2] === '--spark-hosted';
const online = hosted || process.argv[2] === '--spark-preview';
const output = resolve((online ? process.argv[3] : process.argv[2]) ||
    (hosted ? 'artifacts/spark-hosted/index.html' : online ? 'artifacts/QuizHub-Spark-Preview.html' : 'artifacts/QuizHub-Offline-Playtest.html'));
const read = (file, encoding) => readFile(resolve(root, file), encoding);
const b64 = async file => (await read(file)).toString('base64');
const result = await build({
    absWorkingDir: root,
    entryPoints: ['scripts/offline-playtest/entry.js'],
    bundle: true, minify: true, write: false, metafile: true, format: 'iife',
    platform: 'browser', ...(online && process.env.QUIZHUB_FIREBASE_NODE_MODULES
        ? { nodePaths: [resolve(process.env.QUIZHUB_FIREBASE_NODE_MODULES)] } : {}), target: ['es2018'], legalComments: 'none',
    plugins: [{
        name: 'offline-boundary',
        setup(builder) {
            builder.onResolve({ filter: /^quizhub-account$/ }, () => online
                ? { path: resolve(root, 'scripts/spark-preview/account.js') }
                : { path: 'account', namespace: 'offline' });
            builder.onResolve({ filter: /(?:firebase-config|store\/state)\.js$/ }, args =>
                ({ path: args.path.endsWith('firebase-config.js') ? 'firebase' : 'state', namespace: 'offline' }));
            builder.onResolve({ filter: /achievements\/achievements\.js$/ }, () =>
                ({ path: 'achievements', namespace: 'offline' }));
            builder.onResolve({ filter: /^(?:https?:|\/\/)/ }, () =>
                ({ errors: [{ text: 'External imports are forbidden in the offline playtest.' }] }));
            builder.onLoad({ filter: /.*/, namespace: 'offline' }, ({ path }) => ({
                contents: path === 'account'
                    ? 'export const mountPreview = () => null;'
                    : path === 'achievements'
                    ? "export function checkAchievements(){throw new Error('OFFLINE_NO_ACHIEVEMENTS')}"
                    : path === 'state'
                    ? "const state={language:'ru',gameSettings:{}};export const getState=()=>({...state});export const setState=(key,value)=>{state[key]=value};"
                    : "const blocked=()=>{throw new Error('OFFLINE_NO_FIREBASE')};export const auth={currentUser:null},db=null,doc=blocked,getDoc=blocked,updateDoc=blocked,runTransaction=blocked,increment=value=>value;"
            }));
        }
    }]
});
if (Object.values(result.metafile.outputs).some(file => file.imports.some(ref => ref.external))) {
    throw new Error('Build retained an external dependency.');
}
const cssFiles = ['app/styles/themes.css', 'app/styles/main.css', 'app/modules/quiz/quiz.css',
    'app/styles/midnight-arcade.css', 'scripts/offline-playtest/style.css'];
const css = (await Promise.all(cssFiles.map(file => read(file, 'utf8')))).join('\n');
if (/@import\b|\burl\s*\(/i.test(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    throw new Error('Offline styles must not contain external assets.');
}
const foyer = await b64('app/assets/art/quizhub-foyer.webp');
const [favicon, icon] = await Promise.all([
    b64('app/assets/pwa/favicon.png'), b64('app/assets/pwa/icon-192.png')
]);
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const connectPolicy = hosted
    ? "'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com"
    : online ? 'http://127.0.0.1:9099 http://127.0.0.1:8080' : "'none'";
const account = online ? `<details id="spark-account" data-target="${hosted ? 'hosted' : 'local'}" class="glass-card"${hosted ? '' : ' open'}>
  <summary>Личный профиль · онлайн-тест</summary>
  <form${hosted ? ' hidden' : ''}>
    <label for="spark-email">Тестовая почта</label>
    <input required id="spark-email" type="email" name="email" autocomplete="username">
    <label for="spark-password">Тестовый пароль</label>
    <input required id="spark-password" type="password" name="password" minlength="6" autocomplete="current-password">
    <button class="btn-premium" type="submit" value="login">Войти</button>
    ${hosted ? '' : '<button class="btn-premium" type="submit" value="register">Создать аккаунт</button>'}
  </form>
  <button class="btn-premium" type="button" id="spark-sign-out" hidden>Выйти</button>
  <p role="status" aria-live="polite">${hosted ? 'Загружаю тестовый вход…' : ''}</p>
</details>` : '';
const html = `<!doctype html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src ${connectPolicy}; form-action 'none'; base-uri 'none'">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:image/png;base64,${favicon}">
<title>QuizHub · Тестовая сборка без интернета</title>
<style>:root{--foyer-art:url("data:image/webp;base64,${foyer}")}\n${css}</style>
${online ? '<style>#spark-account{margin:1rem auto;padding:1rem;width:min(92%,65rem)}#spark-account form:not([hidden]){display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin:.6rem 0}#spark-account input{min-width:0;max-width:100%;padding:.4rem}#spark-account summary{cursor:pointer}</style>' : ''}
</head>
<body>
<header class="offline-top">
  <div class="offline-brand"><img alt="" src="data:image/png;base64,${icon}"><div><strong>QuizHub</strong><small id="offline-tag"></small></div></div>
  <span id="arcade-round-mode" class="arcade-round-mode" hidden></span>
  <button type="button" class="btn-premium offline-actions" id="offline-home" hidden>В меню</button>
  <label><span id="offline-language-label">Язык</span><select id="offline-language"><option value="ru">Русский</option><option value="en">English</option></select></label>
</header>
${account}
<main id="app-root"></main>
<noscript>Чтобы сыграть, разреши JavaScript для этого файла. / Enable JavaScript to play this file.</noscript>
<script>${script}</script>
</body></html>`;
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
console.log(output);
