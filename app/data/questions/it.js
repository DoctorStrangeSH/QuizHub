import expansion from './packs/it.js';

const itQuestions = {
    easy: [
        {
            questionRU: 'Что такое HTML?',
            questionEN: 'What is HTML?',
            optionsRU: ['Язык программирования', 'Язык разметки', 'База данных', 'Операционная система'],
            optionsEN: ['Programming language', 'Markup language', 'Database', 'Operating system'],
            correctIndex: 1,
            points: 10,
            explanationRU: "HTML описывает структуру документа: заголовки, абзацы, ссылки и другие элементы.",
            explanationEN: "HTML describes a document’s structure, including headings, paragraphs, links and other elements."
        },
        {
            questionRU: 'Сколько бит в одном байте?',
            questionEN: 'How many bits are in one byte?',
            optionsRU: ['4', '8', '16', '32'],
            optionsEN: ['4', '8', '16', '32'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Современный байт состоит из восьми битов и может кодировать 256 разных комбинаций.",
            explanationEN: "A modern byte contains eight bits and can represent 256 distinct patterns."
        },
        {
            questionRU: 'Что такое "баг" в программировании?',
            questionEN: 'What is a "bug" in programming?',
            optionsRU: ['Функция', 'Ошибка', 'Вирус', 'Обновление'],
            optionsEN: ['Function', 'Error', 'Virus', 'Update'],
            correctIndex: 1,
            points: 10,
            explanationRU: "Баг — дефект, из-за которого программа ведёт себя не так, как предполагается.",
            explanationEN: "A bug is a defect that makes a program behave differently from what was intended."
        }
    ],
    medium: [
        {
            questionRU: 'Какой протокол используется для передачи веб-страниц?',
            questionEN: 'Which protocol is used to transfer web pages?',
            optionsRU: ['FTP', 'HTTP', 'SMTP', 'TCP'],
            optionsEN: ['FTP', 'HTTP', 'SMTP', 'TCP'],
            correctIndex: 1,
            points: 20,
            explanationRU: "Браузер запрашивает страницы по HTTP; HTTPS — защищённое соединение для HTTP.",
            explanationEN: "A browser requests pages over HTTP; HTTPS provides a secure connection for HTTP."
        },
        {
            questionRU: 'Что означает аббревиатура "API"?',
            questionEN: 'What does "API" stand for?',
            optionsRU: ['Application Programming Interface', 'Apple Programming Integration', 'Advanced Platform Interface', 'Automated Program Index'],
            optionsEN: ['Application Programming Interface', 'Apple Programming Integration', 'Advanced Platform Interface', 'Automated Program Index'],
            correctIndex: 0,
            points: 20,
            explanationRU: "API задаёт интерфейс, через который один программный компонент может обращаться к другому.",
            explanationEN: "An API defines how one software component can interact with another."
        },
        {
            questionRU: 'Какой язык используется для стилей веб-страниц?',
            questionEN: 'Which language is used for styling web pages?',
            optionsRU: ['HTML', 'CSS', 'JavaScript', 'PHP'],
            optionsEN: ['HTML', 'CSS', 'JavaScript', 'PHP'],
            correctIndex: 1,
            points: 20,
            explanationRU: "CSS управляет оформлением элементов: цветом, отступами, расположением и другими свойствами.",
            explanationEN: "CSS controls how elements look, including color, spacing and layout."
        }
    ],
    hard: [
        {
            questionRU: 'Что такое "рекурсия" в программировании?',
            questionEN: 'What is "recursion" in programming?',
            optionsRU: ['Повторение цикла', 'Функция, вызывающая саму себя', 'Обработка ошибок', 'Создание класса'],
            optionsEN: ['Loop repetition', 'Function calling itself', 'Error handling', 'Class creation'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Рекурсивная функция решает меньшую версию той же задачи и останавливается на базовом случае.",
            explanationEN: "A recursive function handles a smaller instance of the same problem and stops at a base case."
        },
        {
            questionRU: 'Какой алгоритм лежит в основе блокчейна?',
            questionEN: 'Which algorithm is the basis of blockchain?',
            optionsRU: ['Сортировка', 'Хеширование', 'Сжатие', 'Шифрование Цезаря'],
            optionsEN: ['Sorting', 'Hashing', 'Compression', 'Caesar cipher'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Хеш предыдущего блока связывает блоки; это не то же самое, что алгоритм консенсуса сети.",
            explanationEN: "The previous block’s hash links the blocks; hashing is not the same as a network’s consensus algorithm."
        },
        {
            questionRU: 'Что такое Big O notation?',
            questionEN: 'What is Big O notation?',
            optionsRU: ['Размер программы', 'Оценка сложности алгоритма', 'Формат данных', 'Тип переменной'],
            optionsEN: ['Program size', 'Algorithm complexity estimation', 'Data format', 'Variable type'],
            correctIndex: 1,
            points: 30,
            explanationRU: "Big O задаёт верхнюю границу порядка роста, например времени или памяти, при увеличении входа.",
            explanationEN: "Big O expresses an upper bound on growth, for example of time or memory as input size increases."
        }
    ]
};

export default {
    easy: [...itQuestions.easy, ...expansion.easy],
    medium: [...itQuestions.medium, ...expansion.medium],
    hard: [...itQuestions.hard, ...expansion.hard],
};