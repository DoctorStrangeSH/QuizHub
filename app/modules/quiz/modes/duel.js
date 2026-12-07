import { BaseMode } from './base.js';
import { getState } from '../../../store/state.js';
import { increment } from '../../../firebase-config.js';

export class DuelMode extends BaseMode {
    constructor() {
        super();
        this.type = 'duel';
        this.totalQuestions = 7;
        this.playerScore = 0;
        this.aiScore = 0;
        this.playerCorrect = 0;
        this.aiCorrect = 0;
        this.currentRound = 0;
    }
    
    async init(allQuestions, settings) {
        if (this.roundResultTimeout !== null && this.roundResultTimeout !== undefined) {
            clearTimeout(this.roundResultTimeout);
            this.roundResultTimeout = null;
        }
        await super.init(allQuestions, settings);
        this.questions = this.questions.slice(0, this.totalQuestions);
        this.totalQuestions = this.questions.length;
        this.playerScore = 0;
        this.aiScore = 0;
        this.playerCorrect = 0;
        this.aiCorrect = 0;
        this.currentRound = 0;
    }
    
    getAnswerHandler() {
        return 'duelAnswer(this)';
    }
    
    getProgressText() {
        const label = getState().language === 'en' ? 'Round' : 'Раунд';
        return `⚔️ ${label} ${this.currentRound + 1}/${this.totalQuestions}`;
    }
    
    renderProgressBar() {
        return `
            <div class="duel-score-bar">
                <div class="duel-player">
                    <span>${this.modeArt?.('player') ?? '😎'} ${getState().language === 'en' ? 'You' : 'Вы'}</span>
                    <span class="duel-score">${this.playerScore}</span>
                </div>
                <div class="duel-vs">VS</div>
                <div class="duel-ai">
                    <span>${this.modeArt?.('ai') ?? '🤖'} ${getState().language === 'en' ? 'AI' : 'ИИ'}</span>
                    <span class="duel-score">${this.aiScore}</span>
                </div>
            </div>
        `;
    }
    
    renderModeSpecificHeader() {
        return `
            <div class="mode-badge duel-badge">⚔️ ${getState().language === 'en' ? 'AI Duel' : 'Дуэль с ИИ'}</div>
        `;
    }
    
    getNextButtonText() {
        const isEN = getState().language === 'en';
        if (this.currentRound < this.totalQuestions - 1) return isEN ? 'Next round →' : 'Следующий раунд →';
        return isEN ? 'Finish duel 🏁' : 'Завершить дуэль 🏁';
    }
    
    handlePlayerAnswer(el) {
        const container = document.getElementById('answers-container');
        // Ignore clicks on answer cards detached during route changes.
        if (!el || !container?.contains(el)) return;
        if (this.isFinished || this.isTransitioning || this.hasAnswered || el.classList.contains('answered')) return;
        this.hasAnswered = true;
        const allCards = container.querySelectorAll('.answer-card');
        
        allCards.forEach(c => {
            c.classList.add('answered');
            c.setAttribute('aria-disabled', 'true');
            c.tabIndex = -1;
        });
        el.classList.add('selected');
        el.setAttribute('aria-pressed', 'true');
        
        // Показываем правильный ответ
        allCards.forEach(c => {
            const icon = c.querySelector('.answer-icon');
            if (c.dataset.correct === 'true') {
                c.classList.add('correct');
                icon.textContent = '✓';
            } else if (c === el && c.dataset.correct !== 'true') {
                c.classList.add('wrong');
                icon.textContent = '✗';
            }
        });
        
        this.showAnswerExplanation();

        // Игрок ответил
        const playerCorrect = el.dataset.correct === 'true';
        const points = this.questions[this.currentRound].points;
        
        if (playerCorrect) {
            this.playerScore += points;
            this.playerCorrect++;
        }
        
        // ИИ отвечает (с заданной вероятностью)
        const difficulty = getState().gameSettings?.difficulty || 'easy';
        const aiChance = difficulty === 'easy' ? 0.4 : difficulty === 'medium' ? 0.6 : 0.8;
        const aiCorrect = Math.random() < aiChance;
        
        if (aiCorrect) {
            this.aiScore += points;
            this.aiCorrect++;
        }
        
        const playerScore = document.querySelector('.duel-player .duel-score');
        const aiScore = document.querySelector('.duel-ai .duel-score');
        if (playerScore) playerScore.textContent = this.playerScore;
        if (aiScore) aiScore.textContent = this.aiScore;

        // Avoid orphaned callbacks after leaving the quiz.
        this.roundResultTimeout = setTimeout(() => {
            this.roundResultTimeout = null;
            if (!this.isFinished && document.getElementById('answers-container')) {
                this.showRoundResult(playerCorrect, aiCorrect);
            }
        }, 500);
    }
    
    showRoundResult(playerCorrect, aiCorrect) {
        const nextContainer = document.getElementById('next-btn-container');
        nextContainer.style.display = 'block';
        nextContainer.classList.add('animate-in');
        
        // Показываем результат раунда
        const isEN = getState().language === 'en';
        const correct = isEN ? '✓ Correct' : '✓ Верно';
        const wrong = isEN ? '✗ Wrong' : '✗ Мимо';
        const resultDiv = document.createElement('div');
        const you = isEN ? 'You' : 'Вы';
        const opponent = isEN ? 'AI' : 'ИИ';
        this.announceOutcome(`${you}: ${(playerCorrect ? correct : wrong).slice(2)}. ${opponent}: ${(aiCorrect ? correct : wrong).slice(2)}.`);
        resultDiv.className = 'duel-round-result glass-card animate-in mt-3';
        resultDiv.innerHTML = `
            <div class="d-flex justify-content-around align-items-center">
                <div class="text-center">
                    <span class="duel-result-icon">${this.modeArt?.('player') ?? '😎'} <span class="visually-hidden">${isEN ? 'You' : 'Вы'}: </span></span>
                    <span class="d-block ${playerCorrect ? 'text-success' : 'text-danger'}">
                        ${playerCorrect ? correct : wrong}
                    </span>
                </div>
                <span class="text-secondary">VS</span>
                <div class="text-center">
                    <span class="duel-result-icon">${this.modeArt?.('ai') ?? '🤖'} <span class="visually-hidden">${isEN ? 'AI' : 'ИИ'}: </span></span>
                    <span class="d-block ${aiCorrect ? 'text-success' : 'text-danger'}">
                        ${aiCorrect ? correct : wrong}
                    </span>
                </div>
            </div>
        `;
        
        document.getElementById('answers-container').after(resultDiv);
    }
    
    dispose() {
        super.dispose();
        if (this.roundResultTimeout) clearTimeout(this.roundResultTimeout);
    }

    async nextQuestion() {
        if (this.isFinished || this.isTransitioning || !this.hasAnswered) return;
        this.currentRound = this.currentIndex + 1;
        await super.nextQuestion();
    }

    shouldEnd() {
        return this.currentIndex >= this.questions.length;
    }
    
    async finishQuiz() {
        const playerWon = this.playerScore > this.aiScore;
        const isDraw = this.playerScore === this.aiScore;
        
        // Награды и статистика в BaseMode используют общие поля score/correctAnswers.
        this.score = this.playerScore;
        this.correctAnswers = this.playerCorrect;

        const saving = this.saveResults({
            wins: increment(playerWon ? 1 : 0),
            'stats.totalWins': increment(playerWon ? 1 : 0)
        });

        this.showResults(playerWon, isDraw);
        await saving;
        this.showResults(playerWon, isDraw);
    }
    
    showResults(playerWon, isDraw) {
        if (this.isDisposed) return;
        const resultContainer = document.querySelector('.quiz-container');
        if (!resultContainer) return;
        const isEN = getState().language === 'en';
        const coinsEarned = this.saveStatus === 'saved' ? `+${this.earnedCoins}` : this.saveStatus === 'saving' ? '…' : '—';
        
        let emoji, title;
        if (isDraw) { emoji = '🤝'; title = isEN ? 'Draw!' : 'Ничья!'; }
        else if (playerWon) { emoji = '🏆'; title = isEN ? 'Victory!' : 'Победа!'; }
        else { emoji = '🤖'; title = isEN ? 'AI wins!' : 'ИИ победил!'; }
        
        this.renderResult(resultContainer, `
            <div class="quiz-result glass-card text-center animate-in">
                <div class="result-icon">${emoji}</div>
                <h2 class="text-gradient fw-bold mb-1">${title}</h2>
                <div class="duel-final-score mt-3">
                    <div class="d-flex justify-content-center align-items-center gap-4">
                        <div class="text-center">
                            <span class="fs-3">😎</span>
                            <h3 class="text-gradient">${this.playerScore}</h3>
                            <span class="text-secondary small">${isEN ? 'You' : 'Вы'} (${this.playerCorrect}/${this.totalQuestions})</span>
                        </div>
                        <span class="fs-3 text-secondary">:</span>
                        <div class="text-center">
                            <span class="fs-3">🤖</span>
                            <h3 class="text-gold">${this.aiScore}</h3>
                            <span class="text-secondary small">${isEN ? 'AI' : 'ИИ'} (${this.aiCorrect}/${this.totalQuestions})</span>
                        </div>
                    </div>
                </div>
                <p class="mt-3">${coinsEarned} 🪙</p>
                ${this.getSaveStatusHTML()}
                <div class="mt-4 d-flex justify-content-center gap-3 flex-wrap">
                    <button class="btn-premium" onclick="window.navigateTo('home')">${isEN ? '← Home' : '← В меню'}</button>
                    <button class="btn-gold" onclick="window.navigateTo('quiz')">${isEN ? 'Rematch 🔄' : 'Реванш 🔄'}</button>
                </div>
            </div>
        `);
    }
}