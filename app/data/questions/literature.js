import expansion from './packs/literature.js';

const literatureQuestions = {
    easy: [
        {
            questionRU: 'Кто написал "Войну и мир"?',
            questionEN: 'Who wrote "War and Peace"?',
            optionsRU: ['Достоевский', 'Толстой', 'Чехов', 'Пушкин'],
            optionsEN: ['Dostoevsky', 'Tolstoy', 'Chekhov', 'Pushkin'],
            correctIndex: 1,
            points: 10
        },
        {
            questionRU: 'Как звали главного героя "Гарри Поттера"?',
            questionEN: 'What was the main character of "Harry Potter" called?',
            optionsRU: ['Рон', 'Гарри', 'Драко', 'Снейп'],
            optionsEN: ['Ron', 'Harry', 'Draco', 'Snape'],
            correctIndex: 1,
            points: 10
        },
        {
            questionRU: 'Кто написал "Ромео и Джульетту"?',
            questionEN: 'Who wrote "Romeo and Juliet"?',
            optionsRU: ['Чарльз Диккенс', 'Уильям Шекспир', 'Джейн Остин', 'Марк Твен'],
            optionsEN: ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Mark Twain'],
            correctIndex: 1,
            points: 10
        }
    ],
    medium: [
        {
            questionRU: 'Как называется роман-антиутопия Джорджа Оруэлла?',
            questionEN: 'What is George Orwell\'s dystopian novel called?',
            optionsRU: ['1984', '451 по Фаренгейту', 'Дивный новый мир', 'Мы'],
            optionsEN: ['1984', 'Fahrenheit 451', 'Brave New World', 'We'],
            correctIndex: 0,
            points: 20
        },
        {
            questionRU: 'Кто автор "Преступления и наказания"?',
            questionEN: 'Who is the author of "Crime and Punishment"?',
            optionsRU: ['Лев Толстой', 'Фёдор Достоевский', 'Антон Чехов', 'Иван Тургенев'],
            optionsEN: ['Leo Tolstoy', 'Fyodor Dostoevsky', 'Anton Chekhov', 'Ivan Turgenev'],
            correctIndex: 1,
            points: 20
        },
        {
            questionRU: 'Как называется первая книга "Властелина колец"?',
            questionEN: 'What is the first book of "The Lord of the Rings" called?',
            optionsRU: ['Две крепости', 'Братство кольца', 'Возвращение короля', 'Хоббит'],
            optionsEN: ['The Two Towers', 'The Fellowship of the Ring', 'The Return of the King', 'The Hobbit'],
            correctIndex: 1,
            points: 20
        }
    ],
    hard: [
        {
            questionRU: 'Кто написал "Божественную комедию"?',
            questionEN: 'Who wrote "The Divine Comedy"?',
            optionsRU: ['Петрарка', 'Данте Алигьери', 'Боккаччо', 'Макиавелли'],
            optionsEN: ['Petrarch', 'Dante Alighieri', 'Boccaccio', 'Machiavelli'],
            correctIndex: 1,
            points: 30
        },
        {
            questionRU: 'Какой писатель создал язык "Надсат" для своего романа?',
            questionEN: 'Which writer created the "Nadsat" language for his novel?',
            optionsRU: ['Джордж Оруэлл', 'Энтони Бёрджесс', 'Олдос Хаксли', 'Рэй Брэдбери'],
            optionsEN: ['George Orwell', 'Anthony Burgess', 'Aldous Huxley', 'Ray Bradbury'],
            correctIndex: 1,
            points: 30
        }
    ]
};

export default {
    easy: [...literatureQuestions.easy, ...expansion.easy],
    medium: [...literatureQuestions.medium, ...expansion.medium],
    hard: [...literatureQuestions.hard, ...expansion.hard],
};