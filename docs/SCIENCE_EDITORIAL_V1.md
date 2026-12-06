# QuizHub: редакторская проверка «Науки»

Первая партия: 74 пояснения RU/EN (58 лёгких, 12 средних и 4 сложных).
603 вопроса в разделе. До партии 597 без полного пояснения, после неё 523.
После этого переписан 21 спорный вопрос. После следующего прохода по физике и химии осталось 440 вопросов без полного пояснения из 945, все в «Науке».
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

## Второй проход: физика и химия

Добавлены 74 пояснения (15 лёгких, 32 средних, 27 сложных).
Формулировки и ключи не менялись. Вопросы охватывают единицы измерения,
фундаментальные константы, электричество, химические связи, изотопы
и строение атома. Всего в двух партиях по «Науке» 148 пояснений.

Источники для проверки: [BIPM: единицы СИ](https://www.bipm.org/en/si-brochure-9),
[NIST/CODATA: фундаментальные константы](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf),
[OpenStax: кислоты и основания](https://openstax.org/books/chemistry-2e/pages/14-introduction),
[OpenStax: строение атома и изотопы](https://openstax.org/books/chemistry-2e/pages/2-3-atomic-structure-and-symbolism)
и [ИЮПАК: периодическая таблица](https://iupac.org/what-we-do/periodic-table-of-elements/).

## Третий проход: исправление фактов и формулировок

Переписаны 17 вопросов с пояснениями RU/EN. Конфликтующие вопросы о числе
изотопов водорода теперь проверяют состав ядер и знание трёх природных
изотопов. Неоднозначный рекорд плотности заменён двумя заданиями по таблице
элементов. Исправлены признаки болезни Грейвса, прямой и чистый выход АТФ,
радиоактивность висмута, давление планет и экзосфера Меркурия. В заданиях
про галактики уточнены расстояние до Андромеды, статус Большого Магелланова
Облака и отсутствие уверенности в будущем столкновении.

В банке по-прежнему 945 игровых вопросов, пояснения есть у 522. Осталось
423, все в «Науке». Всего 38 прежних версий доступны для возобновления
начатых раундов, но не выдаются в новые игры.

Источники: [DOE: природные изотопы водорода](https://www.energy.gov/science/ip/articles/creating-atom-thin-filters-separate-smallest-isotopes),
[NIDDK: болезнь Грейвса](https://www.niddk.nih.gov/health-information/endocrine-diseases/graves-disease),
[OpenStax: гликолиз](https://openstax.org/books/biology-2e/pages/7-2-glycolysis),
[OpenStax: цикл Кребса](https://openstax.org/books/biology-2e/pages/7-3-oxidation-of-pyruvate-and-the-citric-acid-cycle),
[OpenStax: окислительное фосфорилирование](https://openstax.org/books/biology-2e/pages/7-4-oxidative-phosphorylation),
[NASA: Венера](https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html),
[NASA: Меркурий](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html),
[NASA: планеты](https://science.nasa.gov/solar-system/planets/),
[NASA: Андромеда](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/),
[NASA: прогноз столкновения](https://science.nasa.gov/missions/hubble/apocalypse-when-hubble-casts-doubt-on-certainty-of-galactic-collision/),
[RSC: осмий](https://periodic-table.rsc.org/element/76/osmium) и
[RSC: висмут](https://periodic-table.rsc.org/element/83/bismuth).

## Четвёртый проход: космос и Земля

Добавлены 48 пояснений к существующим вопросам (15 лёгких, 19 средних,
14 сложных), формулировки и ключи этих вопросов сохранены. Переписаны ещё
8 вопросов: геоид, Фобос и Деймос, солнечный ветер, синхронное вращение Луны,
обратное вращение Венеры, солнечные сутки Меркурия, радиус Шварцшильда
и коллапс ядра массивной звезды. Всего 46 старых редакций доступны только
начатым раундам. Из 945 активных вопросов у 578 есть оба пояснения;
367 вопросов «Науки» остаются без полного пояснения.

Источники: [NASA: планеты](https://science.nasa.gov/solar-system/planets/),
[NASA: Меркурий](https://science.nasa.gov/mercury/facts/),
[NASA: спутники Марса](https://science.nasa.gov/mars/moons/),
[NASA: Луна](https://science.nasa.gov/moon/facts/),
[NOAA: геоид](https://www.ngs.l.noaa.gov/docs/datums.html),
[NOAA: глубина океана](https://oceanexplorer.noaa.gov/ocean-fact/ocean-depth/).

## Финальный проход: весь банк 1.0

Обработаны все 367 остававшихся вопросов «Науки»: добавлены 199 новых пар
пояснений без изменения ключей, 168 вопросов переписаны вместе с пояснениями.
Исправлены устаревшие счётчики, сравнения без явной шкалы, неточные термины
и вопросы с несколькими подходящими ответами. Например, вместо переменного
числа обнаруженных экзопланет теперь спрашиваем, как работает транзитный метод.
Дата и условия важны для заданий с числами, а не только для объяснений.

У всех 945 активных вопросов в 14 категориях теперь есть пояснения на обоих
языках. Сегодняшний пакет не меняет объём банка. Все 214 прежних версий
доступны начатым раундам и не участвуют в новых выборках. Это проверка
контента, не разрешение на развёртывание: см. [статус выпуска](RELEASE_READINESS_V1.md).

Опорные источники для финального прохода:

- [Международная система единиц (BIPM)](https://www.bipm.org/en/publications/si-brochure),
  [NIST: двоичные приставки](https://pml.nist.gov/cuu/Units/binary.html),
  [NIST: атомные массы и изотопный состав](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ver=html).
- [NASA: транзит](https://science.nasa.gov/exoplanets/whats-a-transit/),
  [NASA: COBE и спектр реликтового излучения](https://science.nasa.gov/mission/cobe/science/),
  [NASA: Эрида](https://science.nasa.gov/dwarf-planets/eris/),
  [NASA: Уран](https://science.nasa.gov/uranus/facts/),
  [CERN: Стандартная модель](https://home.cern/science/physics/standard-model/),
  [CERN: кварк-глюонная плазма](https://home.cern/science/physics/heavy-ions-and-quark-gluon-plasma/).
- [NGA: модель WGS 84](https://earth-info.nga.mil/index.php?action=wgs84&dir=wgs84),
  [NOAA: солёность океана](https://oceanservice.noaa.gov/facts/whysalty.html),
  [NOAA Fisheries: синий кит](https://www.fisheries.noaa.gov/species/blue-whale).
- [Архив Ньютона: рассказ о яблоке](https://www.newton.ac.uk/about/art-artefacts/apple-tree/),
  [Устав и история ООН](https://www.un.org/en/about-us/history-of-the-un).
- [NIDDK: работа почек](https://www.niddk.nih.gov/health-information/kidney-disease/kidneys-how-they-work),
  [NHGRI: гены и число белок-кодирующих генов](https://www.genome.gov/genetics-glossary/Gene),
  [NCBI: варианты генетического кода](https://trace.ncbi.nlm.nih.gov/datasets/docs/v2/data-processing/taxonomy-processing/genetic-codes/).
