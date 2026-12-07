import expansion from './packs/food.js';

const foodQuestions = {
    easy: [
        {
            questionRU: 'Какой фрукт называют "королём фруктов" в Азии?',
            questionEN: 'Which fruit is called the "king of fruits" in Asia?',
            optionsRU: ['Манго', 'Дуриан', 'Личи', 'Питайя'],
            optionsEN: ['Mango', 'Durian', 'Lychee', 'Pitaya'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Такое прозвище часто относится к дуриану, плоду с шипастой кожурой и сильным запахом.",
            explanationEN: "The nickname commonly refers to durian, a fruit with a spiky rind and a strong smell."
        },
        {
            questionRU: 'Из какой страны пицца?',
            questionEN: 'Which country is pizza from?',
            optionsRU: ['Франция', 'Италия', 'Греция', 'Испания'],
            optionsEN: ['France', 'Italy', 'Greece', 'Spain'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Современную пиццу связывают прежде всего с Неаполем на юге Италии.",
            explanationEN: "Modern pizza is associated above all with Naples in southern Italy."
        },
        {
            questionRU: 'Какой овощ на 96% состоит из воды?',
            questionEN: 'Which vegetable is 96% water?',
            optionsRU: ['Морковь', 'Огурец', 'Помидор', 'Перец'],
            optionsEN: ['Carrot', 'Cucumber', 'Tomato', 'Pepper'],
            correctIndex: 1,
            points: 10
        }
    ],
    medium: [
        {
            questionRU: 'Что такое "суши" в японской кухне?',
            questionEN: 'What is "sushi" in Japanese cuisine?',
            optionsRU: ['Жареная рыба', 'Рис с рыбой и морепродуктами', 'Суп с лапшой', 'Маринованные овощи'],
            optionsEN: ['Fried fish', 'Rice with fish and seafood', 'Noodle soup', 'Pickled vegetables'],
            correctIndex: 1,
            points: 20
        },
        {
            questionRU: 'Какой напиток самый популярный в мире после воды?',
            questionEN: 'What is the most popular drink in the world after water?',
            optionsRU: ['Кофе', 'Чай', 'Кола', 'Пиво'],
            optionsEN: ['Coffee', 'Tea', 'Cola', 'Beer'],
            correctIndex: 1,
            points: 20
        },
        {
            questionRU: 'Что такое "паэлья"?',
            questionEN: 'What is "paella"?',
            optionsRU: ['Итальянская паста', 'Испанское блюдо из риса', 'Французский суп', 'Мексиканские лепёшки'],
            optionsEN: ['Italian pasta', 'Spanish rice dish', 'French soup', 'Mexican tortillas'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Паэлью обычно готовят в широкой неглубокой сковороде; у блюда валенсийские корни.",
            explanationEN: "Paella is usually cooked in a wide, shallow pan and has its roots in Valencia."
        }
    ],
    hard: [
        {
            questionRU: 'Какая страна является родиной круассанов?',
            questionEN: 'Which country is the birthplace of croissants?',
            optionsRU: ['Франция', 'Австрия', 'Италия', 'Швейцария'],
            optionsEN: ['France', 'Austria', 'Italy', 'Switzerland'],
            correctIndex: 1,
            points: 30
        },
        {
            questionRU: 'Что такое "моле" в мексиканской кухне?',
            questionEN: 'What is "mole" in Mexican cuisine?',
            optionsRU: ['Острый перец', 'Соус из шоколада и специй', 'Кукурузная лепёшка', 'Авокадо'],
            optionsEN: ['Hot pepper', 'Chocolate and spice sauce', 'Corn tortilla', 'Avocado'],
            correctIndex: 1,
            points: 30
        }
    ]
};

export default {
    easy: [...foodQuestions.easy, ...expansion.easy],
    medium: [...foodQuestions.medium, ...expansion.medium],
    hard: [...foodQuestions.hard, ...expansion.hard],
};