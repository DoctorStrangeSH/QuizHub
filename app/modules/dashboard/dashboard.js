import { getState } from '../../store/state.js';
import { auth, db, doc, getDoc } from '../../firebase-config.js';
import { getCategoriesList } from '../../data/questions/index.js';
import { getUtcDateKey } from '../quiz/daily-challenge.js';
import { dailyResetCountdown } from '../quiz/daily-countdown.js';

export async function renderDashboard() {
    const t = getState().translations.dashboard || {};
    const user = getState().currentUser;
    if (!user) return '';
    
    let profile = null;
    try {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) profile = docSnap.data();
    } catch (error) { console.error('Ошибка загрузки профиля:', error); }
    
    const nickname = String(profile?.nickname || user.email || 'Игрок').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const level = profile?.level || 1;
    const coins = profile?.coins || 0;
    const quizzesCompleted = profile?.quizzesCompleted || 0;
    const wins = profile?.wins || 0;
    const friendsCount = (profile?.friends || []).length;
    
    const categories = getCategoriesList(getState().language);
    const isEN = getState().language === 'en';
    const selectedMode = ['classic', 'survival', 'time', 'duel'].includes(window.gameSettings?.mode)
        ? window.gameSettings.mode : 'classic';
    const dailyDate = getUtcDateKey();
    const dailyCountdown = dailyResetCountdown(new Date(), getState().language);
    
    const categoriesModalHTML = categories.map(cat => `
        <button type="button" class="sidebar-cat-item ${window.gameSettings?.category === cat.id ? 'active' : (cat.id === 'science' && !window.gameSettings?.category ? 'active' : '')}" 
             data-category="${cat.id}" aria-pressed="${window.gameSettings?.category === cat.id || (cat.id === 'science' && !window.gameSettings?.category)}" onclick="window.selectCategorySidebar('${cat.id}', this)">
            <span class="sidebar-cat-icon">${cat.icon}</span>
            <span class="sidebar-cat-name">${cat.name}</span>
            <span class="sidebar-cat-check" aria-hidden="true">✓</span>
        </button>
    `).join('');
    
    return `
        <div class="dashboard-layout public-arcade">
            <div class="sidebar-overlay" id="sidebar-overlay" onclick="window.closeSidebar()"></div>
            <aside class="dashboard-sidebar glass-card" id="sidebar">
                <div class="sidebar-header">
                    <div class="sidebar-logo arcade-mark" aria-hidden="true"><i class="bi bi-hexagon-fill"></i><span>Q</span></div>
                    <h3 class="sidebar-title text-gradient">QuizHub</h3>
                </div>
                <nav class="sidebar-nav">
                    <a class="sidebar-link active" onclick="window.navigateTo('home'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-house-door-fill"></i></span><span>Главная</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('chat'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-chat-dots-fill"></i></span><span>Чат</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('friends'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-people-fill"></i></span><span>Друзья</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('leaderboard'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-trophy-fill"></i></span><span>Лидеры</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('achievements'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-award-fill"></i></span><span>Достижения</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('shop'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-bag-fill"></i></span><span>Магазин</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('profile'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-person-circle"></i></span><span>Профиль</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('events'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-calendar-event-fill"></i></span><span>События</span></a>
                </nav>
                <div class="sidebar-footer">
                    <button class="sidebar-btn" onclick="window.toggleTheme()">${getState().theme === 'dark' ? '☀️ Светлая' : '🌙 Тёмная'}</button>
                    <button class="sidebar-btn" onclick="window.toggleLang()">${getState().language === 'ru' ? '🇬🇧 English' : '🇷🇺 Русский'}</button>
                </div>
            </aside>
            <main class="dashboard-main">
                <div class="dashboard-content-wrapper">
                    <header class="mobile-header glass-card">
                        <button class="burger-btn" type="button" aria-label="Открыть меню" aria-controls="sidebar" aria-expanded="false" onclick="window.toggleSidebar()"><i class="bi bi-list" aria-hidden="true"></i></button>
                        <span class="arcade-wordmark"><img src="./app/assets/pwa/icon-192.png" alt="" width="30" height="30">QuizHub</span>
                        <div class="d-flex align-items-center gap-2">
                            <span class="level-badge">⭐ ${level}</span>
                            <span class="coins-badge">🪙 ${coins}</span>
                        </div>
                    </header>
                    <section class="spark-marquee glass-card" aria-labelledby="arcade-title">
                       <div class="spark-marquee-copy">
                           <span class="spark-kicker">QUIZHUB ARCADE</span>
                           <h1 id="arcade-title">${isEN ? 'Choose your game' : 'Выбери свою игру'}</h1>
                           <p>${isEN ? 'Welcome back, ' : 'С возвращением, '}<strong>${nickname}</strong>!</p>
                           <div class="spark-player">
                               <span><i class="bi bi-star-fill" aria-hidden="true"></i> ${isEN ? 'Level' : 'Уровень'} ${level}</span>
                               <span><i class="bi bi-coin" aria-hidden="true"></i> ${coins} ${isEN ? 'coins' : 'монет'}</span>
                           </div>
                       </div>
                    </section>
                    <section class="game-section">
                        <h2 class="section-heading" id="arcade-mode-title">${isEN ? 'Game modes' : 'Режимы игры'}</h2>
                        <div class="spark-mode-grid" role="group" aria-labelledby="arcade-mode-title">
                            <button type="button" class="selector-btn spark-mode ${selectedMode === 'classic' ? 'active' : ''}" data-mode="classic" aria-pressed="${selectedMode === 'classic'}" onclick="window.selectMode(this)">
                                <img src="./app/assets/art/cabinets/classic.png" width="144" height="144" alt="">
                                <span class="spark-mode-label"><strong>${isEN ? 'Classic' : 'Классика'}</strong><small>${isEN ? 'At your own pace' : 'В своём темпе'}</small></span>
                                <span class="spark-mode-check" aria-hidden="true">✓</span>
                            </button>
                            <button type="button" class="selector-btn spark-mode ${selectedMode === 'survival' ? 'active' : ''}" data-mode="survival" aria-pressed="${selectedMode === 'survival'}" onclick="window.selectMode(this)">
                                <img src="./app/assets/art/cabinets/survival.png" width="144" height="144" alt="">
                                <span class="spark-mode-label"><strong>${isEN ? 'Survival' : 'Выживание'}</strong><small>${isEN ? 'Keep your lives' : 'Береги жизни'}</small></span>
                                <span class="spark-mode-check" aria-hidden="true">✓</span>
                            </button>
                            <button type="button" class="selector-btn spark-mode ${selectedMode === 'time' ? 'active' : ''}" data-mode="time" aria-pressed="${selectedMode === 'time'}" onclick="window.selectMode(this)">
                                <img src="./app/assets/art/cabinets/time.png" width="144" height="144" alt="">
                                <span class="spark-mode-label"><strong>${isEN ? 'Time trial' : 'На время'}</strong><small>${isEN ? 'Beat the clock' : 'Гонка с таймером'}</small></span>
                                <span class="spark-mode-check" aria-hidden="true">✓</span>
                            </button>
                            <button type="button" class="selector-btn spark-mode ${selectedMode === 'duel' ? 'active' : ''}" data-mode="duel" aria-pressed="${selectedMode === 'duel'}" onclick="window.selectMode(this)">
                                <img src="./app/assets/art/cabinets/duel.png" width="144" height="144" alt="">
                                <span class="spark-mode-label"><strong>${isEN ? 'Duel' : 'Дуэль'}</strong><small>${isEN ? 'Play against AI' : 'Матч против ИИ'}</small></span>
                                <span class="spark-mode-check" aria-hidden="true">✓</span>
                            </button>
                        </div>
                        <div class="spark-round-options">
                        <div class="selector-row glass-card">
                            <div class="selector-label">${isEN ? 'Difficulty' : 'Сложность'}</div>
                            <div class="selector-options">
                                <button class="selector-btn diff-btn active" data-difficulty="easy" onclick="window.selectDifficulty(this)">${isEN ? 'Easy' : 'Лёгкий'}</button>
                                <button class="selector-btn diff-btn" data-difficulty="medium" onclick="window.selectDifficulty(this)">${isEN ? 'Medium' : 'Средний'}</button>
                                <button class="selector-btn diff-btn" data-difficulty="hard" onclick="window.selectDifficulty(this)">${isEN ? 'Hard' : 'Сложный'}</button>
                            </div>
                        </div>
                        <div class="selector-row glass-card">
                            <div class="selector-label">${isEN ? 'Category' : 'Категория'}</div>
                            <div class="category-display">
                                <button class="category-trigger" type="button" aria-haspopup="dialog" aria-controls="category-modal" onclick="window.openCategoryModal()">
                                    <span id="selected-category-display">🔬 Наука</span>
                                    <span class="category-arrow">▾</span>
                                </button>
                            </div>
                        </div>
                        </div>
                        <button class="play-btn" type="button" onclick="window.startGame()"><i class="bi bi-play-fill" aria-hidden="true"></i> ${isEN ? 'Play' : 'Играть'} <span class="play-btn-arrow" aria-hidden="true">↗︎</span></button>
                    <section class="daily-challenge-card glass-card animate-in" aria-labelledby="daily-challenge-title">
                        <div class="daily-challenge-art" aria-hidden="true"><img src="./app/assets/art/cabinets/daily.png" width="144" height="144" alt=""></div>
                        <div class="daily-challenge-content">
                            <div class="daily-challenge-meta">${isEN ? 'DAILY CHALLENGE' : 'ЕЖЕДНЕВНОЕ ИСПЫТАНИЕ'} <span id="daily-challenge-date">${dailyDate}</span></div>
                            <h2 id="daily-challenge-title">${isEN ? 'A new challenge every day' : 'Новое испытание каждый день'}</h2>
                            <p>${isEN ? '10 questions · 3 easy · 3 medium · 4 hard. The same set for everyone.' : '10 вопросов · 3 лёгких · 3 средних · 4 сложных. Одинаковый набор для всех.'}</p>
                            <div class="daily-challenge-reset" id="daily-challenge-reset" role="timer" aria-live="off">${dailyCountdown.label}: <time>${dailyCountdown.time}</time> UTC</div>
                            <button class="btn-premium daily-challenge-button" type="button" onclick="window.startDailyChallenge()">${isEN ? 'Play today’s challenge' : 'Пройти испытание'} <span aria-hidden="true">→</span></button>
                            <small>${isEN ? 'Preview mode: special rewards will be enabled after server verification.' : 'Предпросмотр: особые награды появятся после подключения серверной проверки.'}</small>
                        </div>
                    </section>
                        <div class="quick-stats">
                            <div class="row g-3">
                                <div class="col-6 col-md-3"><div class="stat-mini-card glass-card text-center"><span class="stat-mini-value text-gradient">${quizzesCompleted}</span><span class="stat-mini-label">Квизов</span></div></div>
                                <div class="col-6 col-md-3"><div class="stat-mini-card glass-card text-center"><span class="stat-mini-value text-gold">${wins}</span><span class="stat-mini-label">Побед</span></div></div>
                                <div class="col-6 col-md-3"><div class="stat-mini-card glass-card text-center"><span class="stat-mini-value text-gradient">${level}</span><span class="stat-mini-label">Уровень</span></div></div>
                                <div class="col-6 col-md-3"><div class="stat-mini-card glass-card text-center"><span class="stat-mini-value text-gold">${friendsCount}</span><span class="stat-mini-label">Друзей</span></div></div>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </div>
        <div class="category-modal" id="category-modal" role="dialog" aria-modal="true" aria-labelledby="category-modal-title" aria-hidden="true">
            <div class="category-modal-backdrop" aria-hidden="true" onclick="window.closeCategoryModal()"></div>
            <div class="category-modal-content spark-topic-dialog glass-card">
                <div class="category-modal-header">
                    <h3 id="category-modal-title"><i class="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i> ${isEN ? 'Choose a category' : 'Выберите категорию'}</h3>
                    <button class="modal-close-btn" type="button" aria-label="${isEN ? 'Close category picker' : 'Закрыть выбор категории'}" onclick="window.closeCategoryModal()">✕</button>
                </div>
                <div class="spark-topic-search">
                    <label class="quiz-sr-only" for="quiz-category-search">${isEN ? 'Find a category' : 'Найти категорию'}</label>
                    <input id="quiz-category-search" class="input-glass" type="search" autocomplete="off" placeholder="${isEN ? 'Find a category…' : 'Найти категорию…'}" aria-controls="quiz-category-results">
                </div>
                <div class="category-modal-body" id="quiz-category-results">
                    ${categoriesModalHTML}
                    <button type="button" class="sidebar-cat-item ${window.gameSettings?.category === 'all' ? 'active' : ''}" data-category="all" aria-pressed="${window.gameSettings?.category === 'all'}" onclick="window.selectCategorySidebar('all', this)">
                        <span class="sidebar-cat-icon">🎲</span>
                        <span class="sidebar-cat-name">${getState().language === 'ru' ? 'Всё сразу' : 'All'}</span>
                        <span class="sidebar-cat-check" aria-hidden="true">✓</span>
                    </button>
                    <p class="spark-topic-empty" role="status" hidden>${isEN ? 'No matching categories.' : 'Категории не найдены.'}</p>
                </div>
            </div>
        </div>
    `;
}

export function attachDashboardListeners() {
    if (!window.gameSettings) window.gameSettings = { mode: 'classic', difficulty: 'easy', category: 'science' };

    const chosen = document.querySelector('.spark-mode[aria-pressed="true"]');
    if (chosen && window.gameSettings.mode !== chosen.dataset.mode) {
        window.gameSettings = { mode: chosen.dataset.mode, difficulty: 'easy', category: 'science' };
    }
    document.querySelectorAll('.diff-btn').forEach(button => {
        const selected = button.dataset.difficulty === window.gameSettings.difficulty;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
    });

    if (window.__dailyChallengeTimer) clearInterval(window.__dailyChallengeTimer);
    const refreshDailyCountdown = () => {
        const timer = document.getElementById('daily-challenge-reset');
        const dateLabel = document.getElementById('daily-challenge-date');
        if (!timer || !dateLabel) {
            clearInterval(window.__dailyChallengeTimer);
            window.__dailyChallengeTimer = null;
            return;
        }
        const countdown = dailyResetCountdown(new Date(), getState().language);
        dateLabel.textContent = countdown.date;
        timer.textContent = `${countdown.label}: ${countdown.time} UTC`;
    };
    refreshDailyCountdown();
    window.__dailyChallengeTimer = setInterval(refreshDailyCountdown, 1000);
    
    window.selectMode = (el) => {
        document.querySelectorAll('[data-mode].selector-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        el.classList.add('active');
        el.setAttribute('aria-pressed', 'true');
        window.gameSettings.mode = el.dataset.mode;
    };
    window.selectDifficulty = (el) => {
        document.querySelectorAll('.diff-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        el.classList.add('active');
        el.setAttribute('aria-pressed', 'true');
        window.gameSettings.difficulty = el.dataset.difficulty;
    };
    let categoryReturnFocus = null;
    const categoryModal = document.getElementById('category-modal');
    const search = categoryModal.querySelector('#quiz-category-search');
    const results = categoryModal.querySelector('#quiz-category-results');
    const topicOptions = [...results.querySelectorAll('.sidebar-cat-item')];
    const normalize = value => value.trim().toLowerCase().replaceAll('ё', 'е');
    const filterCategories = () => {
        const term = normalize(search.value);
        let matches = 0;
        for (const item of topicOptions) {
            const label = item.querySelector('.sidebar-cat-name').textContent;
            item.hidden = !(normalize(label).includes(term) || item.dataset.category.includes(term));
            if (!item.hidden) matches++;
        }
        results.querySelector('.spark-topic-empty').hidden = matches > 0;
        results.scrollTop = 0;
    };
    search.addEventListener('input', filterCategories);
    window.openCategoryModal = () => {
        const modal = document.getElementById('category-modal');
        categoryReturnFocus = document.activeElement;
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        search.value = '';
        filterCategories();
        modal.querySelector('.modal-close-btn')?.focus({ preventScroll: true });
    };
    window.closeCategoryModal = () => {
        const modal = document.getElementById('category-modal');
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        categoryReturnFocus?.focus?.();
        categoryReturnFocus = null;
    };
    categoryModal?.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') { event.preventDefault(); window.closeCategoryModal(); return; }
        if (event.key !== 'Tab') return;
        const focusable = [...categoryModal.querySelectorAll('button:not(:disabled):not([hidden]), input[type=search]')];
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    window.selectCategorySidebar = (cat, el) => {
        document.querySelectorAll('.sidebar-cat-item').forEach(i => { i.classList.remove('active'); i.setAttribute('aria-pressed', 'false'); });
        el.classList.add('active');
        el.setAttribute('aria-pressed', 'true');
        window.gameSettings.category = cat;
        const icon = el.querySelector('.sidebar-cat-icon').textContent;
        const name = el.querySelector('.sidebar-cat-name').textContent;
        document.getElementById('selected-category-display').textContent = `${icon} ${name}`;
        window.closeCategoryModal();
    };
    window.startDailyChallenge = (dateKey) => {
        // Always take today's UTC date on click; a dashboard can cross midnight.
        const challengeDate = getUtcDateKey();
        window.gameSettings = {
            mode: 'daily',
            category: 'all',
            difficulty: 'mixed',
            challengeDate
        };
        window.startGame();
    };

    window.startGame = () => {
        const settings = window.gameSettings;
        import('../../store/state.js').then(m => {
            m.setState('gameSettings', settings);
            m.setState('currentRoute', 'quiz');
            import('../../router.js').then(r => r.default());
        });
    };
    window.toggleSidebar = () => { const opened = document.getElementById('sidebar').classList.toggle('open'); document.getElementById('sidebar-overlay').classList.toggle('open', opened); document.querySelector('.burger-btn')?.setAttribute('aria-expanded', String(opened)); };
    window.closeSidebar = () => { document.getElementById('sidebar').classList.remove('open'); document.getElementById('sidebar-overlay').classList.remove('open'); document.querySelector('.burger-btn')?.setAttribute('aria-expanded', 'false'); };
    
    const activeCat = document.querySelector('.sidebar-cat-item.active');
    if (activeCat) {
        const icon = activeCat.querySelector('.sidebar-cat-icon')?.textContent || '🔬';
        const name = activeCat.querySelector('.sidebar-cat-name')?.textContent || 'Наука';
        const display = document.getElementById('selected-category-display');
        if (display) display.textContent = `${icon} ${name}`;
    }
}