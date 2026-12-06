const spaceQuestions = {
    easy: [
        {
            questionRU: 'Какая планета известна своими кольцами?',
            questionEN: 'Which planet is known for its rings?',
            optionsRU: ['Юпитер', 'Сатурн', 'Уран', 'Нептун'],
            optionsEN: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Кольца есть у всех планет-гигантов, но яркая система колец Сатурна особенно заметна.",
            explanationEN: "All giant planets have rings, but Saturn’s bright ring system is especially conspicuous."
        },
        {
            questionRU: 'Как называется наша галактика?',
            questionEN: 'What is our galaxy called?',
            optionsRU: ['Андромеда', 'Млечный Путь', 'Туманность', 'Солнечная'],
            optionsEN: ['Andromeda', 'Milky Way', 'Nebula', 'Solar'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Солнечная система находится в Млечном Пути; Андромеда — соседняя галактика.",
            explanationEN: "The Solar System is in the Milky Way; Andromeda is a neighboring galaxy."
        },
        {
            questionRU: 'Какая планета красная?',
            questionEN: 'Which planet is red?',
            optionsRU: ['Венера', 'Марс', 'Юпитер', 'Меркурий'],
            optionsEN: ['Venus', 'Mars', 'Jupiter', 'Mercury'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Железосодержащие оксиды в пыли и породах придают поверхности Марса рыжий цвет.",
            explanationEN: "Iron oxides in Martian dust and rocks give the surface its rusty color."
        },
        {
            "questionRU": "Как называется звезда в центре нашей Солнечной системы?",
            "questionEN": "What is the star at the center of our Solar System called?",
            "optionsRU": [
                "Сириус",
                "Солнце",
                "Полярная звезда",
                "Вега"
            ],
            "optionsEN": [
                "Sirius",
                "Sun",
                "Polaris",
                "Vega"
            ],
            "correctIndex": 1,
            "explanationRU": "Солнце удерживает планеты на орбитах своей гравитацией.",
            "explanationEN": "The Sun's gravity keeps the planets in orbit.",
            "points": 10
        },
        {
            "questionRU": "Как называется естественный спутник Земли?",
            "questionEN": "What is Earth's natural satellite called?",
            "optionsRU": [
                "Титан",
                "Луна",
                "Европа",
                "Фобос"
            ],
            "optionsEN": [
                "Titan",
                "Moon",
                "Europa",
                "Phobos"
            ],
            "correctIndex": 1,
            "explanationRU": "Луна — единственный постоянный естественный спутник Земли.",
            "explanationEN": "The Moon is Earth's only permanent natural satellite.",
            "points": 10
        },
        {
            "questionRU": "Какой прибор используют для наблюдения далёких галактик?",
            "questionEN": "Which instrument is used to observe distant galaxies?",
            "optionsRU": [
                "Микроскоп",
                "Барометр",
                "Телескоп",
                "Термометр"
            ],
            "optionsEN": [
                "Microscope",
                "Barometer",
                "Telescope",
                "Thermometer"
            ],
            "correctIndex": 2,
            "explanationRU": "Телескопы собирают свет от далёких объектов, помогая астрономам их изучать.",
            "explanationEN": "Telescopes collect light from distant objects for astronomers to study.",
            "points": 10
        }
    ],
    medium: [
        {
            questionRU: 'Какая планета вращается вокруг своей оси почти «лёжа на боку»?',
            questionEN: 'Which planet rotates on its axis almost on its side?',
            optionsRU: ['Юпитер', 'Уран', 'Марс', 'Меркурий'],
            optionsEN: ['Jupiter', 'Uranus', 'Mars', 'Mercury'],
            correctIndex: 1,
            explanationRU: 'Наклон оси Урана составляет примерно 98 градусов, поэтому его вращение часто описывают как движение «на боку».',
            explanationEN: 'Uranus has an axial tilt of about 98 degrees, so it is often described as rotating on its side.',
            points: 20
        },
        {
            questionRU: 'Что такое "чёрная дыра"?',
            questionEN: 'What is a "black hole"?',
            optionsRU: ['Пустое пространство', 'Область с огромной гравитацией', 'Тёмная планета', 'Тип звезды'],
            optionsEN: ['Empty space', 'Region with enormous gravity', 'Dark planet', 'Type of star'],
            correctIndex: 1,
            points: 20,
            explanationRU: "За горизонтом событий даже свет не может уйти наружу. Сам горизонт определяет границу чёрной дыры.",
            explanationEN: "Beyond the event horizon even light cannot escape to the outside; the horizon defines the black hole’s boundary."
        },
        {
            questionRU: 'Какая планета самая большая?',
            questionEN: 'Which planet is the largest?',
            optionsRU: ['Сатурн', 'Юпитер', 'Уран', 'Нептун'],
            optionsEN: ['Saturn', 'Jupiter', 'Uranus', 'Neptune'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Юпитер — крупнейшая планета Солнечной системы по диаметру и массе.",
            explanationEN: "Jupiter is the largest planet in the Solar System by diameter and by mass."
        },
        {
            "questionRU": "На какой планете находится вулкан Олимп?",
            "questionEN": "Which planet has Olympus Mons?",
            "optionsRU": [
                "Венера",
                "Марс",
                "Меркурий",
                "Юпитер"
            ],
            "optionsEN": [
                "Venus",
                "Mars",
                "Mercury",
                "Jupiter"
            ],
            "correctIndex": 1,
            "explanationRU": "Олимп — огромный щитовой вулкан на Марсе.",
            "explanationEN": "Olympus Mons is an enormous shield volcano on Mars.",
            "points": 20
        },
        {
            "questionRU": "Как называется граница, после которой свет не может покинуть чёрную дыру?",
            "questionEN": "What is the boundary beyond which light cannot escape a black hole?",
            "optionsRU": [
                "Фотосфера",
                "Горизонт событий",
                "Эклиптика",
                "Магнитопауза"
            ],
            "optionsEN": [
                "Photosphere",
                "Event horizon",
                "Ecliptic",
                "Magnetopause"
            ],
            "correctIndex": 1,
            "explanationRU": "За горизонтом событий сигналы уже не могут достичь далёкого наблюдателя.",
            "explanationEN": "Signals from inside the event horizon cannot reach a distant observer.",
            "points": 20
        },
        {
            "questionRU": "Какая планета вращается вокруг своей оси с необычно большим наклоном около 98 градусов?",
            "questionEN": "Which planet has an axial tilt of about 98 degrees?",
            "optionsRU": [
                "Земля",
                "Уран",
                "Марс",
                "Сатурн"
            ],
            "optionsEN": [
                "Earth",
                "Uranus",
                "Mars",
                "Saturn"
            ],
            "correctIndex": 1,
            "explanationRU": "Уран словно вращается лёжа на боку, что связано с необычными сезонами.",
            "explanationEN": "Uranus rotates almost on its side, giving it unusual seasons.",
            "points": 20
        }
    ],
    hard: [
        {
            questionRU: 'Что такое "световой год"?',
            questionEN: 'What is a "light year"?',
            optionsRU: ['Единица времени', 'Расстояние, которое свет проходит за год', 'Скорость света', 'Яркость звезды'],
            optionsEN: ['Unit of time', 'Distance light travels in a year', 'Speed of light', 'Star brightness'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Световой год — единица расстояния, а не времени: около 9,46 триллиона километров.",
            explanationEN: "A light-year is a unit of distance, not time: about 9.46 trillion kilometers."
        },
        {
            questionRU: 'Какая температура на поверхности Солнца (примерно)?',
            questionEN: 'What is the temperature on the surface of the Sun (approximately)?',
            optionsRU: ['1000°C', '5500°C', '10000°C', '50000°C'],
            optionsEN: ['1000°C', '5500°C', '10000°C', '50000°C'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Приблизительно 5500 °C — температура фотосферы, видимого слоя Солнца, а не его ядра.",
            explanationEN: "About 5,500 °C is the temperature of the photosphere, the Sun’s visible layer, not its core."
        },
        {
            questionRU: 'Что находится в центре Млечного Пути?',
            questionEN: 'What is at the center of the Milky Way?',
            optionsRU: ['Огромная звезда', 'Сверхмассивная чёрная дыра', 'Пустота', 'Скопление планет'],
            optionsEN: ['Huge star', 'Supermassive black hole', 'Void', 'Cluster of planets'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Сверхмассивная чёрная дыра в центре Млечного Пути называется Стрелец A*.",
            explanationEN: "The supermassive black hole at the center of the Milky Way is called Sagittarius A*."
        },
        {
            "questionRU": "Какой космический телескоп работает в основном в инфракрасном диапазоне и назван в честь Джеймса Уэбба?",
            "questionEN": "Which space telescope primarily observes infrared light and is named after James Webb?",
            "optionsRU": [
                "Хаббл",
                "Джеймс Уэбб",
                "Кеплер",
                "Чандра"
            ],
            "optionsEN": [
                "Hubble",
                "James Webb",
                "Kepler",
                "Chandra"
            ],
            "correctIndex": 1,
            "explanationRU": "Телескоп Уэбба изучает ранние галактики, используя инфракрасные наблюдения.",
            "explanationEN": "The Webb telescope uses infrared observations to study early galaxies.",
            "points": 30
        },
        {
            "questionRU": "Как называется точка орбиты, наиболее удалённая от Земли?",
            "questionEN": "What is the farthest point from Earth in an Earth-centered orbit called?",
            "optionsRU": [
                "Перигей",
                "Апогей",
                "Перигелий",
                "Афелий"
            ],
            "optionsEN": [
                "Perigee",
                "Apogee",
                "Perihelion",
                "Aphelion"
            ],
            "correctIndex": 1,
            "explanationRU": "Апогей относится к орбитам вокруг Земли; афелий — к орбитам вокруг Солнца.",
            "explanationEN": "Apogee applies to Earth-centered orbits; aphelion applies to Sun-centered orbits.",
            "points": 30
        },
        {
            "questionRU": "Какая звезда является ближайшей к Солнцу?",
            "questionEN": "Which star is closest to the Sun?",
            "optionsRU": [
                "Сириус",
                "Проксима Центавра",
                "Вега",
                "Бетельгейзе"
            ],
            "optionsEN": [
                "Sirius",
                "Proxima Centauri",
                "Vega",
                "Betelgeuse"
            ],
            "correctIndex": 1,
            "explanationRU": "Проксима Центавра находится примерно в 4,24 светового года от Солнца.",
            "explanationEN": "Proxima Centauri is about 4.24 light-years from the Sun.",
            "points": 30
        }
    ]
};

export default spaceQuestions;