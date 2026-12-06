# QuizHub: редакторская проверка «Науки»

Первая партия: 74 пояснения RU/EN (58 лёгких, 12 средних и 4 сложных).
603 вопроса в разделе. До партии 597 без полного пояснения, после неё 523.
После этого переписан 21 спорный вопрос. По всему банку осталось 514 вопросов без полного пояснения из 945, все в «Науке».
Проверка `node scripts/validate-questions.mjs --release` по-прежнему блокирует выпуск.

Пояснения хранятся отдельно от текстов вопросов и привязаны к исходной
английской формулировке и верному варианту. Это позволяет сохранить старые
ID, порядок и ключи. Тест проверяет, что пояснение не привязано к другому
ответу и что каждая редакторская запись действительно встретилась в банке.

## Правки спорных вопросов

В «Науке» переписаны 10: газ в выдохе и кислород при аэробном дыхании,
традиционный счёт цветов радуги, Каспийское море как замкнутый водоём,
расход воды Амазонки, плавник парусника, атлас как павлиноглазка, предмет
гистологии, название флеровия и номер теннессина. Вне «Науки» переписаны
последние 11 вопросов без пояснений, в том числе про Disney и Нил.

Старые серверные ID исключены из нового Classic, Duel, Survival, Time Trial
и Daily, но сохранены для уже созданных сессий с исходными вариантами и
правилами оценки. Тест проверяет возобновление Daily с прежним ID и выборку
новых Daily на 90 датах. Клиент и сервер всё равно нужно выпускать с
одинаковой версией каталога на согласованной границе UTC: начатые попытки
можно продолжить, но набор для **новой** попытки может измениться между сборками.

Проверка спорных формулировок: [USGS: длина рек](https://www.usgs.gov/water-science-school/science/rivers-world-worlds-longest-rivers),
[USGS: расход Амазонки](https://pubs.usgs.gov/unnumbered/70046378/report.pdf),
[BFI: хронология полнометражной анимации](https://www.bfi.org.uk/features/lesser-spotted-british-animated-feature-film),
[Статистика Швеции: острова](https://www.scb.se/en/finding-statistics/statistics-by-subject-area/housing-construction-and-building/land-use/land-use-in-proximity-to-shoreline/pong/statistical-news/coast-shores-and-islands-in-sweden-2013),
[IBM: Fortran](https://www.ibm.com/history/fortran),
[Музей Ван Гога](https://www.vangoghmuseum.nl/en/art-and-stories/vincents-illness-and-the-healing-power-of-art),
[MAFF: рис для суши](https://www.maff.go.jp/e/policies/market/k_ryouri/search_menu/1121/index.html),
[ИЮПАК: флеровий](https://publications.iupac.org/pac/84/7/1669/index.html).

Источники для партии: [NASA: планеты](https://science.nasa.gov/solar-system/planets/),
[BIPM: единицы СИ](https://www.bipm.org/en/publications/si-brochure),
[ИЮПАК: таблица элементов](https://iupac.org/what-we-do/periodic-table-of-elements/periodic-table-archives/),
[OpenStax: кости черепа](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull).

Источники по найденным несоответствиям: [Natural History Museum: рекорды бабочек](https://www.nhm.ac.uk/discover/record-breaking-butterflies.html),
[PubChem: дубний](https://pubchem.ncbi.nlm.nih.gov/element/105) и
[PubChem: флеровий](https://pubchem.ncbi.nlm.nih.gov/element/114).
