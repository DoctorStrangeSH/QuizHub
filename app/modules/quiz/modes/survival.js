import { BaseMode } from './base.js';
import { getState } from '../../../store/state.js';
import { auth, db, doc, runTransaction } from '../../../firebase-config.js';

export class SurvivalMode extends BaseMode {
    constructor() {
        super();
        this.type = 'survival';
        this.lives = 3;
        this.currentStreak = 0;
        this.bestStreak = 0;
    }
    
    async init(allQuestions, settings) {
        await super.init(allQuestions, settings);
        this.lives = 3;
        this.currentStreak = 0;
        this.bestStreak = 0;
    }
    
    getProgressText() {
        return getState().language === 'en'
            ? `❤️ Lives: ${this.lives} | 🔥 Streak: ${this.currentStreak}`
            : `❤️ Жизни: ${this.lives} | 🔥 Серия: ${this.currentStreak}`;
    }
    
    getHearts() {
        const hearts = [];
        for (let i = 0; i < 3; i++) {
            hearts.push(i < this.lives ? '❤️' : '🖤');
        }
        return hearts.join(' ');
    }

    renderProgressBar() {
        return `<div class="lives-display" aria-hidden="true">${this.getHearts()}</div>`;
    }
    
    renderModeSpecificHeader() {
        return `
            <div class="mode-badge survival-badge">💀 ${getState().language === 'en' ? 'Survival' : 'Выживание'}</div>
        `;
    }
    
    onAnswer(isCorrect, points) {
        if (isCorrect) {
            this.currentStreak++;
            this.bestStreak = Math.max(this.bestStreak, this.currentStreak);
        } else {
            this.currentStreak = 0;
            this.lives--;
        }

        const label = document.querySelector('[data-quiz-progress-label]');
        const hearts = document.querySelector('.lives-display');
        const next = document.querySelector('#next-btn-container button');
        if (label) label.textContent = this.getProgressText();
        if (hearts) hearts.textContent = this.getHearts();
        if (next) next.textContent = this.getNextButtonText();
    }
    
    getNextButtonText() {
        const isEN = getState().language === 'en';
        const last = this.lives <= 0 || this.currentIndex + 1 >= this.questions.length;
        if (last) return isEN ? 'Finish 🏁' : 'Завершить 🏁';
        return isEN ? 'Next →' : 'Далее →';
    }
    
    shouldEnd() {
        return this.lives <= 0 || this.currentIndex >= this.questions.length;
    }
    
    async finishQuiz() {
        // Preserve the owner of this run across the asynchronous reward save.
        // The signed-in account may change before that request completes.
        const user = auth.currentUser;
        const saving = this.saveResults();
        this.showResults();
        await saving;

        // A record is a maximum, not an accumulated number of correct answers.
        // Transaction keeps concurrent sessions from overwriting a better record.
        if (user && this.bestStreak > 0) {
            try {
                const userRef = doc(db, 'users', user.uid);
                await runTransaction(db, async transaction => {
                    const snapshot = await transaction.get(userRef);
                    if (!snapshot.exists()) return;
                    const previousBest = Number(snapshot.data()?.stats?.bestStreak) || 0;
                    if (this.bestStreak > previousBest) {
                        transaction.update(userRef, { 'stats.bestStreak': this.bestStreak });
                    }
                });
            } catch (error) {
                console.error('Не удалось сохранить рекорд серии:', error);
            }
        }

        this.showResults();
    }
    
    showResults() {
        if (this.isDisposed) return;
        const resultContainer = document.querySelector('.quiz-container');
        if (!resultContainer) return;
        const isEN = getState().language === 'en';
        const coinsEarned = this.saveStatus === 'saved' ? `+${this.earnedCoins}` : this.saveStatus === 'saving' ? '…' : '—';
        const streak = this.bestStreak;
        const bestStreak = isEN ? 'Best streak' : 'Лучшая серия';
        const answered = Math.min(this.currentIndex, this.questions.length);
        const summary = isEN
            ? `${bestStreak}: ${streak} · Correct answers: ${this.correctAnswers}/${answered}`
            : `${bestStreak}: ${streak} подряд · Всего верных ответов: ${this.correctAnswers}/${answered}`;
        
        this.renderResult(resultContainer, `
            <div class="quiz-result glass-card text-center animate-in">
                <div class="result-icon">${streak >= 20 ? '🔥' : streak >= 10 ? '💀' : '💪'}</div>
                <h2 class="text-gradient fw-bold mb-1">${isEN ? 'Survival complete!' : 'Выживание завершено!'}</h2>
                <p class="text-secondary mb-3">${summary}</p>
                <div class="result-stats">
                    <div class="row g-3">
                        <div class="col-4">
                            <div class="result-stat">
                                <span class="result-value text-gradient">${streak}</span>
                                <span class="result-label">${bestStreak}</span>
                            </div>
                        </div>
                        <div class="col-4">
                            <div class="result-stat">
                                <span class="result-value text-gold">${this.score}</span>
                                <span class="result-label">${isEN ? 'Score' : 'Очки'}</span>
                            </div>
                        </div>
                        <div class="col-4">
                            <div class="result-stat">
                                <span class="result-value coin-color">${coinsEarned}</span>
                                <span class="result-label">${isEN ? 'Coins' : 'Монет'}</span>
                            </div>
                        </div>
                    </div>
                </div>
                ${this.getSaveStatusHTML()}
                <div class="mt-4 d-flex justify-content-center gap-3 flex-wrap">
                    <button class="btn-premium" onclick="window.navigateTo('home')">${isEN ? '← Home' : '← В меню'}</button>
                    <button class="btn-gold" onclick="window.navigateTo('quiz')">${isEN ? 'Play again 🔄' : 'Играть снова 🔄'}</button>
                </div>
            </div>
        `);
    }
}