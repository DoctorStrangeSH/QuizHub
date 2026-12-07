import expansion from './packs/movies.js';

const moviesQuestions = {
    easy: [
        {
            questionRU: 'Как звали льва из мультфильма "Король Лев"?',
            questionEN: 'What was the name of the lion from "The Lion King"?',
            optionsRU: ['Муфаса', 'Симба', 'Шрам', 'Тимон'],
            optionsEN: ['Mufasa', 'Simba', 'Scar', 'Timon'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Симба — львёнок, вокруг взросления которого строится сюжет; Муфаса — его отец.",
            explanationEN: "Simba is the cub whose coming of age drives the story; Mufasa is his father."
        },
        {
            questionRU: 'Кто сыграл Железного человека в фильмах Marvel?',
            questionEN: 'Who played Iron Man in Marvel movies?',
            optionsRU: ['Крис Эванс', 'Роберт Дауни мл.', 'Крис Хемсворт', 'Марк Руффало'],
            optionsEN: ['Chris Evans', 'Robert Downey Jr.', 'Chris Hemsworth', 'Mark Ruffalo'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Дауни-младший сыграл Тони Старка в «Железном человеке» 2008 года и вернулся к роли в последующих фильмах.",
            explanationEN: "Downey Jr. played Tony Stark in 2008’s Iron Man and returned in later films."
        },
        {
            questionRU: 'Какой фильм получил Оскар за лучший фильм в 2020 году?',
            questionEN: 'Which film won the Oscar for Best Picture in 2020?',
            optionsRU: ['Джокер', '1917', 'Паразиты', 'Однажды в Голливуде'],
            optionsEN: ['Joker', '1917', 'Parasite', 'Once Upon a Time in Hollywood'],
            correctIndex: 2,
            points: 10,
            explanationRU: "На церемонии 2020 года награду за лучший фильм получил южнокорейский фильм Пон Джун Хо.",
            explanationEN: "Bong Joon Ho’s South Korean film won Best Picture at the 2020 ceremony."
        }
    ],
    medium: [
        {
            questionRU: 'Как называется школа волшебства в Гарри Поттере?',
            questionEN: 'What is the name of the wizarding school in Harry Potter?',
            optionsRU: ['Дурмстранг', 'Хогвартс', 'Шармбатон', 'Ильверморни'],
            optionsEN: ['Durmstrang', 'Hogwarts', 'Beauxbatons', 'Ilvermorny'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Гарри учится в Хогвартсе и поступает на факультет Гриффиндор.",
            explanationEN: "Harry studies at Hogwarts and is sorted into Gryffindor."
        },
        {
            questionRU: 'Кто снял фильм "Криминальное чтиво"?',
            questionEN: 'Who directed "Pulp Fiction"?',
            optionsRU: ['Стивен Спилберг', 'Квентин Тарантино', 'Мартин Скорсезе', 'Кристофер Нолан'],
            optionsEN: ['Steven Spielberg', 'Quentin Tarantino', 'Martin Scorsese', 'Christopher Nolan'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Квентин Тарантино поставил фильм 1994 года и написал сценарий по сюжету, над которым работал вместе с Роджером Эвери.",
            explanationEN: "Quentin Tarantino directed the 1994 film and wrote the screenplay from stories credited to him and Roger Avary."
        }
    ],
    hard: [
        {
            questionRU: 'Какой фильм был первым полнометражным анимационным фильмом?',
            questionEN: 'What was the first full-length animated feature film?',
            optionsRU: ['Король Лев', 'Белоснежка и семь гномов', 'Золушка', 'Бэмби'],
            optionsEN: ['The Lion King', 'Snow White and the Seven Dwarfs', 'Cinderella', 'Bambi'],
            correctIndex: 1,
            points: 30
        }
    ]
};

export default {
    easy: [...moviesQuestions.easy, ...expansion.easy],
    medium: [...moviesQuestions.medium, ...expansion.medium],
    hard: [...moviesQuestions.hard, ...expansion.hard],
};