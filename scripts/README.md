# Scripts

Утилиты репозитория разделены по назначению. Скрипты не должны обращаться к Production Firebase без отдельного защищённого сценария и явного разрешения.

| Файл | Назначение | Запуск |
|---|---|---|
| `validate-questions.mjs` | Проверяет структуру, переводы, варианты ответов, правильные индексы и дубликаты банка вопросов | `node --experimental-default-type=module scripts/validate-questions.mjs` |
| `browser-preview.mjs` | Проверяет гостевой запуск приложения в Chromium на desktop и mobile, фиксирует ошибки JS и горизонтальный overflow | `node scripts/browser-preview.mjs` |
| `quiz-flow-preview.mjs` | Проверяет интерфейс пяти режимов на реальных вопросах банка: RU/EN, порядок фокуса с клавиатуры, дерево доступности, пояснения и результат на desktop и узком mobile, без входа и записи наград | `node scripts/quiz-flow-preview.mjs` |
| `pwa-preview.mjs` | Chromium: условия установки, очистка старого кэша, запуск без сети и повторный вход в онлайн-оболочку на RU/EN | `node scripts/pwa-preview.mjs` |

## Browser previews

Для проверок интерфейса нужны Playwright и локальный HTTP-сервер:

```bash
npm install --no-save playwright
npx playwright install chromium
python -m http.server 8765
```

В другом терминале:

```bash
node scripts/browser-preview.mjs
node scripts/quiz-flow-preview.mjs
```

PWA-тест поднимает собственный локальный сервер и не требует отдельного запуска HTTP-сервера.

Можно указать другой адрес через `QUIZHUB_PREVIEW_URL`. Для проверки игровых режимов можно использовать системный Chromium, задав `QUIZHUB_CHROMIUM_PATH`. Скриншоты и отчёты создаются в `artifacts/quizhub-preview/`; эта папка является генерируемым результатом и не должна попадать в Git.

## Правила

- Не храните в скриптах реальные UID, токены, email или production project IDs.
- Эмуляторные проверки должны создавать собственные тестовые аккаунты и очищать тестовые данные.
- Не удаляйте preview script, пока его вызовы не исключены из GitHub Actions и документации.

## Автономная тестовая сборка QuizHub

Собрать один HTML-файл с настоящим банком и пятью локальными режимами:

```sh
npm install --prefix functions
node scripts/build-offline-playtest.mjs artifacts/QuizHub-Offline-Playtest.html
```

Скачай HTML и открой в актуальном Chrome или Edge. Не нужны интернет,
сервер, аккаунт, Firebase или изменение тарифа. Это отдельная локальная
сборка, а не опубликованная игра, PWA либо способ играть в онлайн-чат.
Прогресс, награды и рейтинг не сохраняются; Daily является тренировкой.
Иллюстрация и стили встроены, сетевой доступ запрещён политикой страницы.

Если Playwright и его Chromium уже установлены, проверка запускается так:

```sh
node scripts/offline-playtest-smoke.mjs artifacts/QuizHub-Offline-Playtest.html
```

Тест открывает файл при отключённой сети, завершает каждый режим на русском
десктопе и узком английском экране и проверяет отсутствие сетевых запросов.

Для Firefox или WebKit задай `QUIZHUB_PLAYTEST_ENGINE=firefox` или
`QUIZHUB_PLAYTEST_ENGINE=webkit` и установи нужный движок Playwright.
У WebKit режим имитации отключённой сети блокирует даже `file:`, поэтому
тест открывает локальный файл, а вместо переключения режима сети блокирует
любой HTTP(S)-запрос и проверяет, что запросов не было. Узкий прогон
WebKit использует мобильный режим движка, не физический Safari на iPhone.
