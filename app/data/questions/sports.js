import expansion from './packs/sports.js';

const sportsQuestions = {
    easy: [
        {
            questionRU: 'Сколько игроков в футбольной команде на поле?',
            questionEN: 'How many players are on a football team on the field?',
            optionsRU: ['9', '10', '11', '12'],
            optionsEN: ['9', '10', '11', '12'],
            correctIndex: 2,
            points: 10,
            explanationRU: "По правилам футбола одновременно от команды могут играть не более 11 человек, включая вратаря.",
            explanationEN: "Under the Laws of the Game, a team fields at most 11 players, including a goalkeeper."
        },
        {
            questionRU: 'В каком виде спорта используется шайба?',
            questionEN: 'In which sport is a puck used?',
            optionsRU: ['Футбол', 'Хоккей', 'Баскетбол', 'Теннис'],
            optionsEN: ['Football', 'Hockey', 'Basketball', 'Tennis'],
            correctIndex: 1,
            points: 10,
            explanationRU: "В хоккее с шайбой игроки направляют плоский диск клюшками в ворота соперника.",
            explanationEN: "In ice hockey, players use sticks to send a flat puck into the opposing goal."
        },
        {
            questionRU: 'Как называется площадка для игры в теннис?',
            questionEN: 'What is a tennis playing area called?',
            optionsRU: ['Поле', 'Корт', 'Ринг', 'Трек'],
            optionsEN: ['Field', 'Court', 'Ring', 'Track'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Сетка делит корт, а нарисованные линии обозначают границы игры и зоны подачи.",
            explanationEN: "A net divides the court; the lines mark the boundaries and service boxes."
        }
    ],
    medium: [
        {
            questionRU: 'Сколько очков даётся за трёхочковый бросок в баскетболе?',
            questionEN: 'How many points is a three-point shot in basketball?',
            optionsRU: ['1', '2', '3', '4'],
            optionsEN: ['1', '2', '3', '4'],
            correctIndex: 2,
            points: 20,
            explanationRU: "Три очка дают за попадание при броске с трёхочковой зоны вне дуги.",
            explanationEN: "A successful shot taken from the three-point area beyond the arc is worth three points."
        },
        {
            questionRU: 'Какая страна выиграла ЧМ по футболу в 2018 году?',
            questionEN: 'Which country won the 2018 FIFA World Cup?',
            optionsRU: ['Германия', 'Бразилия', 'Франция', 'Аргентина'],
            optionsEN: ['Germany', 'Brazil', 'France', 'Argentina'],
            correctIndex: 2,
            points: 20,
            explanationRU: "В финале чемпионата мира 2018 года Франция обыграла Хорватию со счётом 4:2.",
            explanationEN: "France defeated Croatia 4–2 in the 2018 World Cup final."
        }
    ],
    hard: [
        {
            questionRU: 'Кто является рекордсменом по количеству золотых олимпийских медалей?',
            questionEN: 'Who holds the record for most Olympic gold medals?',
            optionsRU: ['Усэйн Болт', 'Майкл Фелпс', 'Лариса Латынина', 'Карл Льюис'],
            optionsEN: ['Usain Bolt', 'Michael Phelps', 'Larisa Latynina', 'Carl Lewis'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Американский пловец Майкл Фелпс завершил олимпийскую карьеру с 23 золотыми медалями.",
            explanationEN: "American swimmer Michael Phelps finished his Olympic career with 23 gold medals."
        }
    ]
};

export default {
    easy: [...sportsQuestions.easy, ...expansion.easy],
    medium: [...sportsQuestions.medium, ...expansion.medium],
    hard: [...sportsQuestions.hard, ...expansion.hard],
};