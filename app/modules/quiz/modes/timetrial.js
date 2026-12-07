import { BaseMode } from './base.js';
import { getState } from '../../../store/state.js';
import { increment } from '../../../firebase-config.js';
import { remainingSeconds } from '../timer.js';

export class TimeTrialMode extends BaseMode {
    constructor() {
        super();
        this.type = 'time';
        this.totalQuestions = 10;
        this.timePerQuestion = 15; // секунд
        this.timeLeft = 15;
        this.timerInterval = null;
        this.deadlineAt = null;
    }
    
    async init(allQuestions, settings) {
        await super.init(allQuestions, settings);
        this.questions = this.questions.slice(0, this.totalQuestions);
        this.totalQuestions = this.questions.length;
        this.timeLeft = this.timePerQuestion;
        this.deadlineAt = null;
    }

    afterQuestionRendered() {
        this.timeLeft = this.timePerQuestion;
        this.startTimer();
    }

    startTimer() {
        this.clearTimer();
        this.deadlineAt = Date.now() + this.timePerQuestion * 1000;
        const tick = () => {
            if (this.isDisposed || this.isFinished || this.hasAnswered) {
                this.clearTimer();
                return;
            }
            this.timeLeft = remainingSeconds(this.deadlineAt);
            this.updateTimerDisplay();
            if (this.timeLeft <= 0) {
                this.clearTimer();
                this.handleTimeout();
            }
        };
        tick();
        if (this.timeLeft > 0) this.timerInterval = setInterval(tick, 200);
    }

    handleAnswer(el) {
        // Reject late clicks even when a background-tab timer callback was delayed.
        if (this.deadlineAt !== null && remainingSeconds(this.deadlineAt) === 0) {
            this.clearTimer();
            this.handleTimeout();
            return;
        }
        super.handleAnswer(el);
    }
    
    clearTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }
    
    getTimerText() {
        return `⏱️ ${this.timeLeft} ${getState().language === 'en' ? 's' : 'с'}`;
    }

    updateTimerDisplay() {
        const timerEl = document.getElementById('timer-display');
        if (timerEl) {
            const urgent = this.timeLeft <= 5;
            timerEl.textContent = this.getTimerText();
            timerEl.className = `timer-display ${urgent ? 'urgent' : ''}`;
        }
        const bar = document.querySelector('.timer-bar-fill');
        if (bar) {
            bar.style.width = `${Math.max(0, Math.min(100, this.timeLeft / this.timePerQuestion * 100))}%`;
            bar.classList.toggle('urgent', this.timeLeft <= 5);
        }
    }
    
    getProgressText() {
        const label = getState().language === 'en' ? 'Question' : 'Вопрос';
        return `${label} ${this.currentIndex + 1}/${this.totalQuestions}`;
    }
    
    renderProgressBar() {
        const progress = (this.currentIndex / this.totalQuestions) * 100;
        const timerProgress = (this.timeLeft / this.timePerQuestion) * 100;
        const urgent = this.timeLeft <= 5;
        
        return `
            <div class="d-flex align-items-center gap-3 mb-2">
                <div class="progress-bar-wrapper flex-grow-1">
                    <div class="progress-bar-fill" style="width: ${progress}%"></div>
                </div>
                <span id="timer-display" class="timer-display ${urgent ? 'urgent' : ''}">
                    ${this.getTimerText()}
                </span>
            </div>
            <div class="timer-bar-wrapper">
                <div class="timer-bar-fill ${urgent ? 'urgent' : ''}" 
                     style="width: ${timerProgress}%; transition: width 1s linear;">
                </div>
            </div>
        `;
    }
    
    renderModeSpecificHeader() {
        return `
            <div class="mode-badge time-badge">⏱️ ${getState().language === 'en' ? 'Time Trial' : 'На время'}</div>
        `;
    }
    
    getNextButtonText() {
        const isEN = getState().language === 'en';
        if (this.currentIndex < this.totalQuestions - 1) return isEN ? 'Next →' : 'Далее →';
        return isEN ? 'Finish 🏁' : 'Завершить 🏁';
    }
    
    onAnswer(isCorrect, points) {
        this.clearTimer();
        // Бонус за скорость
        if (isCorrect && this.timeLeft > 10) {
            this.score += 5; // бонус за быстрый ответ
        }
    }
    
    handleTimeout() {
        const container = document.getElementById('answers-container');
        if (!container || this.isFinished || this.hasAnswered) return;
        this.hasAnswered = true;

        const allCards = container.querySelectorAll('.answer-card');
        allCards.forEach(c => {
            c.classList.add('answered');
            c.setAttribute('aria-disabled', 'true');
            c.tabIndex = -1;
            if (c.dataset.correct === 'true') {
                c.classList.add('correct');
                c.querySelector('.answer-icon').textContent = '✓';
            }
        });
        
        this.recordFeedbackStreak(false);
        this.showAnswerFeedback(false, 0, 'timeout');
        this.showAnswerExplanation();
        document.getElementById('next-btn-container').style.display = 'block';
    }
    
    shouldEnd() {
        return this.currentIndex >= this.totalQuestions;
    }
    
    async finishQuiz() {
        this.clearTimer();
        
        const saving = this.saveResults({
            wins: increment(this.correctAnswers >= Math.ceil(this.totalQuestions * 0.7) ? 1 : 0),
            'stats.totalWins': increment(this.correctAnswers >= Math.ceil(this.totalQuestions * 0.7) ? 1 : 0)
        });

        this.showResults();
        await saving;
        this.showResults();
    }
    
    showResults() {
        if (this.isDisposed) return;
        const resultContainer = document.querySelector('.quiz-container');
        if (!resultContainer) return;
        const isWin = this.correctAnswers >= Math.ceil(this.totalQuestions * 0.7);
        const isEN = getState().language === 'en';
        const correctLabel = isEN ? 'Correct' : 'Правильно';
        const coinsEarned = this.saveStatus === 'saved' ? `+${this.earnedCoins}` : this.saveStatus === 'saving' ? '…' : '—';
        
        this.renderResult(resultContainer, `
            <div class="quiz-result glass-card text-center animate-in">
                <div class="result-icon">${isWin ? '⚡' : '⏱️'}</div>
                <h2 class="text-gradient fw-bold mb-1">${isEN ? 'Time Trial complete!' : 'Квиз завершён!'}</h2>
                <p class="text-secondary mb-3">${correctLabel}: ${this.correctAnswers}/${this.totalQuestions}</p>
                <div class="result-stats">
                    <div class="row g-3">
                        <div class="col-4">
                            <div class="result-stat">
                                <span class="result-value text-gradient">${this.correctAnswers}/${this.totalQuestions}</span>
                                <span class="result-label">${correctLabel}</span>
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