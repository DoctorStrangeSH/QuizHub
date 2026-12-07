import expansion from './packs/literature.js';

const literatureQuestions = {
    easy: [
        {
            questionRU: 'Кто написал "Войну и мир"?',
            questionEN: 'Who wrote "War and Peace"?',
            optionsRU: ['Достоевский', 'Толстой', 'Чехов', 'Пушкин'],
            optionsEN: ['Dostoevsky', 'Tolstoy', 'Chekhov', 'Pushkin'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Лев Толстой написал роман о семьях, чьи судьбы меняются на фоне Наполеоновских войн.",
            explanationEN: "Leo Tolstoy wrote the novel about families whose lives change against the background of the Napoleonic Wars."
        },
        {
            questionRU: 'Как звали главного героя "Гарри Поттера"?',
            questionEN: 'What was the main character of "Harry Potter" called?',
            optionsRU: ['Рон', 'Гарри', 'Драко', 'Снейп'],
            optionsEN: ['Ron', 'Harry', 'Draco', 'Snape'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Гарри Поттер — заглавный герой серии Джоан Роулинг; Рон — один из его близких друзей.",
            explanationEN: "Harry Potter is the title character of J. K. Rowling’s series; Ron is one of his closest friends."
        },
        {
            questionRU: 'Кто написал "Ромео и Джульетту"?',
            questionEN: 'Who wrote "Romeo and Juliet"?',
            optionsRU: ['Чарльз Диккенс', 'Уильям Шекспир', 'Джейн Остин', 'Марк Твен'],
            optionsEN: ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Mark Twain'],
            correctIndex: 1,
            points: 10,
            explanationRU: "В трагедии Шекспира Ромео и Джульетта принадлежат к враждующим семьям Вероны.",
            explanationEN: "In Shakespeare’s tragedy, Romeo and Juliet belong to rival families in Verona."
        }
    ],
    medium: [
        {
            questionRU: 'Как называется роман-антиутопия Джорджа Оруэлла?',
            questionEN: 'What is George Orwell\'s dystopian novel called?',
            optionsRU: ['1984', '451 по Фаренгейту', 'Дивный новый мир', 'Мы'],
            optionsEN: ['1984', 'Fahrenheit 451', 'Brave New World', 'We'],
            correctIndex: 0,
            points: 20,
            explanationRU: "Оруэлл изобразил общество тотального наблюдения, где Уинстон Смит работает в Министерстве правды.",
            explanationEN: "Orwell depicts a surveillance state where Winston Smith works at the Ministry of Truth."
        },
        {
            questionRU: 'Кто автор "Преступления и наказания"?',
            questionEN: 'Who is the author of "Crime and Punishment"?',
            optionsRU: ['Лев Толстой', 'Фёдор Достоевский', 'Антон Чехов', 'Иван Тургенев'],
            optionsEN: ['Leo Tolstoy', 'Fyodor Dostoevsky', 'Anton Chekhov', 'Ivan Turgenev'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Фёдор Достоевский написал роман о Родионе Раскольникове и последствиях его преступления.",
            explanationEN: "Fyodor Dostoevsky wrote the novel about Rodion Raskolnikov and the consequences of his crime."
        },
        {
            questionRU: 'Как называется первая книга "Властелина колец"?',
            questionEN: 'What is the first book of "The Lord of the Rings" called?',
            optionsRU: ['Две крепости', 'Братство кольца', 'Возвращение короля', 'Хоббит'],
            optionsEN: ['The Two Towers', 'The Fellowship of the Ring', 'The Return of the King', 'The Hobbit'],
            correctIndex: 1,
            points: 20,
            explanationRU: "«Братство кольца» — первый из трёх опубликованных томов «Властелина колец»; «Хоббит» вышел отдельно раньше.",
            explanationEN: "The Fellowship of the Ring is the first of the three published volumes of The Lord of the Rings; The Hobbit was published separately earlier."
        }
    ],
    hard: [
        {
            questionRU: 'Кто написал "Божественную комедию"?',
            questionEN: 'Who wrote "The Divine Comedy"?',
            optionsRU: ['Петрарка', 'Данте Алигьери', 'Боккаччо', 'Макиавелли'],
            optionsEN: ['Petrarch', 'Dante Alighieri', 'Boccaccio', 'Machiavelli'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Поэма Данте состоит из трёх частей: «Ад», «Чистилище» и «Рай».",
            explanationEN: "Dante’s poem has three parts: Inferno, Purgatorio and Paradiso."
        },
        {
            questionRU: 'Какой писатель создал язык "Надсат" для своего романа?',
            questionEN: 'Which writer created the "Nadsat" language for his novel?',
            optionsRU: ['Джордж Оруэлл', 'Энтони Бёрджесс', 'Олдос Хаксли', 'Рэй Брэдбери'],
            optionsEN: ['George Orwell', 'Anthony Burgess', 'Aldous Huxley', 'Ray Bradbury'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Бёрджесс создал надсат для героев «Заводного апельсина», смешав английский жаргон со словами из русского и других источников.",
            explanationEN: "Burgess devised Nadsat for A Clockwork Orange, blending English slang with words drawn from Russian and other sources."
        }
    ]
};

export default {
    easy: [...literatureQuestions.easy, ...expansion.easy],
    medium: [...literatureQuestions.medium, ...expansion.medium],
    hard: [...literatureQuestions.hard, ...expansion.hard],
};