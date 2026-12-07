import { getState } from '../../store/state.js';
import { auth, db, doc, getDoc, updateDoc, increment, arrayUnion } from '../../firebase-config.js';
import { SHOP_ITEMS } from './shop-data.js';
import { getOrCreateShopOperationId, clearShopOperationId } from './shop-operation-id.js';

const shelves = [
    ['themes', 'Темы', 'Themes', 'palette'],
    ['frames', 'Рамки', 'Frames', 'bounding-box'],
    ['particles', 'Частицы', 'Particles', 'stars'],
    ['bonuses', 'Бонусы', 'Boosts', 'lightning-charge-fill']
];
const shelfArt = { themes: 'layout-text-window', frames: 'person-fill', particles: 'stars', bonuses: 'lightning-charge-fill' };
const mint = (isRU) => isRU ? 'монет' : 'coins';

export function renderShop() {
    const isRU = getState().language !== 'en';
    return `
        <div class="dashboard-layout public-arcade spark-shop">
            <div class="sidebar-overlay" id="sidebar-overlay" onclick="window.closeSidebar()"></div>
            <aside class="dashboard-sidebar glass-card" id="sidebar">
                <div class="sidebar-header"><div class="sidebar-logo arcade-mark" aria-hidden="true"><i class="bi bi-hexagon-fill"></i><span>Q</span></div><h3 class="sidebar-title text-gradient">QuizHub</h3></div>
                <nav class="sidebar-nav">
                    <a class="sidebar-link" onclick="window.navigateTo('home'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-house-door-fill"></i></span><span>Главная</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('chat'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-chat-dots-fill"></i></span><span>Чат</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('friends'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-people-fill"></i></span><span>Друзья</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('leaderboard'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-trophy-fill"></i></span><span>Лидеры</span></a>
                    <a class="sidebar-link" onclick="window.navigateTo('achievements'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-award-fill"></i></span><span>Достижения</span></a>
                    <a class="sidebar-link active" onclick="window.navigateTo('shop'); window.closeSidebar();"><span class="sidebar-link-icon" aria-hidden="true"><i class="bi bi-bag-fill"></i></span><span>Магазин</span></a>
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
                    <header class="mobile-header glass-card"><button class="burger-btn" type="button" aria-label="Открыть меню" aria-controls="sidebar" aria-expanded="false" onclick="window.toggleSidebar()"><i class="bi bi-list" aria-hidden="true"></i></button><span class="arcade-wordmark"><img src="./app/assets/pwa/icon-192.png" alt="" width="30" height="30">QuizHub</span></header>
                    <header class="shop-header spark-marquee spark-shop-marquee glass-card">
                        <div class="spark-marquee-copy">
                            <div class="collection-eyebrow spark-kicker">${isRU ? 'КОЛЛЕКЦИЯ' : 'COLLECTION'}</div>
                            <h1>${isRU ? 'Магазин' : 'Shop'}</h1>
                            <p class="collection-subtitle">${isRU ? 'Настрой оформление профиля и выбери бонусы для следующих игр.' : 'Style your profile and pick boosts for your next rounds.'}</p>
                            <div id="shop-coins-display" class="spark-player" aria-live="polite">${isRU ? 'Проверяем баланс…' : 'Checking balance…'}</div>
                        </div>
                    </header>
                    <div class="shop-tabs glass-card" role="group" aria-label="${isRU ? 'Разделы магазина' : 'Shop sections'}">
                        ${shelves.map(([id, ru, en, icon], i) => `<button type="button" class="shop-tab ${i === 0 ? 'active' : ''}" data-tab="${id}" aria-pressed="${i === 0}" onclick="window.switchShopTab('${id}', this)"><i class="bi bi-${icon}" aria-hidden="true"></i><span>${isRU ? ru : en}</span></button>`).join('')}
                    </div>
                    <section id="shop-items" class="shop-items" data-shop-tab="themes" aria-label="${isRU ? 'Товары' : 'Items'}"><p class="spark-shop-notice" role="status">${isRU ? 'Загружаем товары…' : 'Loading items…'}</p></section>
                </div>
            </main>
        </div>
    `;
}

let latestShopRead = 0;

export async function loadShopItems(tab = 'themes') {
    const user = auth.currentUser;
    const container = document.getElementById('shop-items');
    const balance = document.getElementById('shop-coins-display');
    if (!user || !container || !balance || container.dataset.shopTab !== tab) return;
    const read = ++latestShopRead;
    const stillCurrent = () => read === latestShopRead && container.isConnected &&
        container.dataset.shopTab === tab && auth.currentUser?.uid === user.uid;
    const lang = getState().language;
    const isRU = lang === 'ru';
    try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const profile = userDoc.exists() ? userDoc.data() : {};
        const coins = profile.coins || 0;
        if (!stillCurrent()) return;
        balance.innerHTML = `<span><i class="bi bi-coin" aria-hidden="true"></i> ${new Intl.NumberFormat(lang).format(Number(coins) || 0)} <small>${mint(isRU)}</small></span>`;
        const ownedThemes = profile.ownedThemes || ['theme_default', 'theme_light'];
        const ownedFrames = profile.ownedFrames || ['frame_default'];
        const ownedParticles = profile.ownedParticles || ['particles_default'];
        const equippedTheme = profile.equippedTheme || 'theme_default';
        const equippedFrame = profile.equippedFrame || 'frame_default';
        const equippedParticles = profile.equippedParticles || 'particles_default';
        const activeBonuses = profile.activeBonuses || {};
        let items = [];
        if (tab === 'themes') items = SHOP_ITEMS.themes;
        else if (tab === 'frames') items = SHOP_ITEMS.frames;
        else if (tab === 'particles') items = SHOP_ITEMS.particles;
        else items = SHOP_ITEMS.bonuses;
        container.innerHTML = items.map(item => {
            const name = isRU ? item.nameRU : item.nameEN;
            const desc = isRU ? item.descRU : item.descEN;
            const graphic = tab === 'themes'
                ? '<span class="spark-theme-sample"><b></b><b></b><b></b><b></b></span>'
                : tab === 'bonuses'
                    ? `<span class="spark-boost-sample">${item.id === 'bonus_fifty' ? '50/50' : item.id === 'bonus_skip' ? '→' : '×2'}</span>`
                    : `<i class="bi bi-${shelfArt[tab]}"></i>`;
            const preview = `<span class="spark-shop-art" data-item="${item.id}" data-shelf="${tab}" aria-hidden="true">${graphic}</span>`;
            const buyLabel = coins >= item.price ? (isRU ? 'Купить' : 'Buy') : (isRU ? 'Не хватает монет' : 'Need more coins');
            const price = `${item.price} ${mint(isRU)}`;
            if (tab === 'bonuses') {
                const isActive = activeBonuses[item.effect] && activeBonuses[item.effect] > Date.now();
                let btn;
                if (item.duration === 0) {
                    btn = `<button type="button" class="shop-btn cant-buy" disabled>${isRU ? 'Пока недоступно' : 'Not available yet'}</button>`;
                } else if (isActive) { const r = Math.ceil((activeBonuses[item.effect] - Date.now()) / 60000); btn = `<span class="shop-btn equipped">${isRU ? `Активен · ${r} мин` : `Active · ${r} min`}</span>`; }
                else { const c = coins >= item.price; btn = `<button class="shop-btn buy ${c ? '' : 'cant-buy'}" onclick="window.buyBonus('${item.id}')" ${c ? '' : 'disabled'}>${buyLabel} · ${price}</button>`; }
                return `<div class="shop-item glass-card ${isActive ? 'equipped-item' : ''}">${preview}<div class="shop-item-info"><h4 class="shop-item-name">${name}</h4><p class="shop-item-desc">${desc}</p></div><div class="shop-item-action">${btn}</div></div>`;
            }
            let isOwned, isEquipped;
            if (tab === 'themes') { isOwned = ownedThemes.includes(item.id); isEquipped = equippedTheme === item.id; }
            else if (tab === 'frames') { isOwned = ownedFrames.includes(item.id); isEquipped = equippedFrame === item.id; }
            else { isOwned = ownedParticles.includes(item.id); isEquipped = equippedParticles === item.id; }
            let btn;
            if (isEquipped) btn = `<span class="shop-btn equipped">${isRU ? 'Используется' : 'Equipped'}</span>`;
            else if (isOwned) btn = `<button class="shop-btn equip" onclick="window.equipItem('${item.id}','${tab}')">${isRU ? 'Применить' : 'Equip'}</button>`;
            else if (item.price === 0) btn = `<span class="shop-btn equipped">${isRU ? 'Бесплатно' : 'Free'}</span>`;
            else { const c = coins >= item.price; btn = `<button class="shop-btn buy ${c ? '' : 'cant-buy'}" onclick="window.buyItem('${item.id}',${item.price},'${tab}')" ${c ? '' : 'disabled'}>${buyLabel} · ${price}</button>`; }
            return `<div class="shop-item glass-card ${isEquipped ? 'equipped-item' : ''}">${preview}<div class="shop-item-info"><h4 class="shop-item-name">${name}</h4><p class="shop-item-desc">${desc}</p></div><div class="shop-item-action">${btn}</div></div>`;
        }).join('');
    } catch (error) {
        if (stillCurrent()) {
            container.innerHTML = `<p class="spark-shop-notice" role="status">${isRU ? 'Не удалось загрузить товары.' : 'Could not load items.'} <button class="shop-btn" type="button" data-retry>${isRU ? 'Повторить' : 'Retry'}</button></p>`;
            container.querySelector('[data-retry]').addEventListener('click', () => loadShopItems(tab), { once: true });
        }
        console.error('Ошибка загрузки магазина:', error);
    }
}

window.switchShopTab = (tab, el) => {
    const container = document.getElementById('shop-items');
    if (!container || !shelves.some(([id]) => id === tab)) return;
    document.querySelectorAll('.shop-tab').forEach(button => {
        button.classList.toggle('active', button === el);
        button.setAttribute('aria-pressed', String(button === el));
    });
    container.dataset.shopTab = tab;
    container.innerHTML = `<p class="spark-shop-notice" role="status">${getState().language === 'en' ? 'Loading items…' : 'Загружаем товары…'}</p>`;
    loadShopItems(tab);
};

function isShopPreviewRequested() {
    const params = new URLSearchParams(window.location.search);
    return ['localhost', '127.0.0.1'].includes(window.location.hostname) &&
        params.get('firebaseEmulator') === '1' &&
        params.get('shopPreview') === '1';
}

function shopOperationContext(uid, itemId) {
    return {
        uid,
        itemId,
        storage: window.localStorage,
        randomUUID: () => {
            if (!window.crypto?.randomUUID) throw new Error('SECURE_OPERATION_ID_UNAVAILABLE');
            return window.crypto.randomUUID();
        }
    };
}

async function invokeLocalShop(operation, payload) {
    const { createLocalFirebaseShopInvoker } = await import('./firebase-shop-preview.js');
    const invoke = createLocalFirebaseShopInvoker();
    return invoke(operation, payload);
}

window.buyItem = async (itemId, price, type) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
        if (isShopPreviewRequested()) {
            const response = await invokeLocalShop('purchase', {
                itemId,
                operationId: getOrCreateShopOperationId(shopOperationContext(user.uid, itemId))
            });
            const receipt = response?.data;
            if (!receipt || typeof receipt.alreadyPurchased !== 'boolean' ||
                !Number.isSafeInteger(receipt.balance) || receipt.balance < 0 ||
                !Number.isSafeInteger(receipt.coinsSpent) || receipt.coinsSpent < 0) {
                throw new Error('INVALID_SHOP_PURCHASE_RECEIPT');
            }
            // Retain the same operation ID after a timeout or lost response.
            // Clear it only after a valid server receipt confirms the outcome.
            clearShopOperationId(shopOperationContext(user.uid, itemId));
            if (receipt.alreadyPurchased) {
                alert('Покупка уже обработана.');
                await loadShopItems(type);
                return;
            }
            if (type === 'themes') applyTheme(itemId);
            else if (type === 'particles') applyParticles(itemId);
            await loadShopItems(type);
            return;
        }
        const userRef = doc(db, 'users', user.uid);
        const profile = (await getDoc(userRef)).data();
        if (price > 0 && (profile.coins || 0) < price) { alert('Недостаточно монет!'); return; }
        let fn, ef;
        if (type === 'themes') { fn = 'ownedThemes'; ef = 'equippedTheme'; }
        else if (type === 'frames') { fn = 'ownedFrames'; ef = 'equippedFrame'; }
        else { fn = 'ownedParticles'; ef = 'equippedParticles'; }
        if ((profile[fn] || []).includes(itemId)) { alert('Уже есть!'); return; }
        const upd = { [fn]: arrayUnion(itemId), [ef]: itemId };
        if (price > 0) upd.coins = increment(-price);
        await updateDoc(userRef, upd);
        if (type === 'themes') applyTheme(itemId);
        else if (type === 'particles') applyParticles(itemId);
        loadShopItems(type);
    } catch (e) { alert('Ошибка: ' + e.message); }
};

window.buyBonus = async (itemId) => {
    const user = auth.currentUser;
    if (!user) return;
    const item = SHOP_ITEMS.bonuses.find(candidate => candidate.id === itemId);
    if (!item || !Number.isSafeInteger(item.duration) || item.duration <= 0) {
        alert(getState().language === 'ru' ? 'Этот бонус пока недоступен.' : 'This bonus is not available yet.');
        return;
    }
    const { price, effect, duration } = item;
    try {
        if (isShopPreviewRequested()) {
            const response = await invokeLocalShop('purchase', {
                itemId,
                operationId: getOrCreateShopOperationId(shopOperationContext(user.uid, itemId))
            });
            const receipt = response?.data;
            if (!receipt || typeof receipt.alreadyPurchased !== 'boolean' ||
                !Number.isSafeInteger(receipt.balance) || receipt.balance < 0 ||
                !Number.isSafeInteger(receipt.coinsSpent) || receipt.coinsSpent < 0) {
                throw new Error('INVALID_SHOP_PURCHASE_RECEIPT');
            }
            // Retain the same operation ID after a timeout or lost response.
            // Clear it only after a valid server receipt confirms the outcome.
            clearShopOperationId(shopOperationContext(user.uid, itemId));
            if (receipt.alreadyPurchased) {
                alert('Покупка уже обработана.');
                await loadShopItems('bonuses');
                return;
            }
            alert('Бонус активирован! 🎁');
            await loadShopItems('bonuses');
            return;
        }
        const userRef = doc(db, 'users', user.uid);
        const profile = (await getDoc(userRef)).data();
        if ((profile.coins || 0) < price) { alert('Недостаточно монет!'); return; }
        const ab = profile.activeBonuses || {};
        ab[effect] = Date.now() + duration * 1000;
        await updateDoc(userRef, { coins: increment(-price), activeBonuses: ab });
        alert('Бонус активирован! 🎁');
        loadShopItems('bonuses');
    } catch (e) { alert('Ошибка: ' + e.message); }
};

window.equipItem = async (itemId, type) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
        if (isShopPreviewRequested()) {
            await invokeLocalShop('equip', { itemId });
            if (type === 'themes') applyTheme(itemId);
            else if (type === 'particles') applyParticles(itemId);
            await loadShopItems(type);
            return;
        }
        const userRef = doc(db, 'users', user.uid);
        let ef;
        if (type === 'themes') ef = 'equippedTheme';
        else if (type === 'frames') ef = 'equippedFrame';
        else ef = 'equippedParticles';
        await updateDoc(userRef, { [ef]: itemId });
        if (type === 'themes') applyTheme(itemId);
        else if (type === 'particles') applyParticles(itemId);
        loadShopItems(type);
    } catch (e) { alert('Ошибка: ' + e.message); }
};

function applyTheme(id) {
    localStorage.setItem('shopTheme', id);
    const t = {
        theme_default: { 'data-theme': 'dark', '--accent': '#7c5cfc', '--bg-primary': '#0a0a0f', '--bg-secondary': '#12121a', '--bg-glass': 'rgba(18,18,26,0.7)', '--text-primary': '#e8e8f0', '--text-secondary': '#9898b0', '--border': 'rgba(255,255,255,0.06)', bg: '#0a0a0f' },
        theme_light: { 'data-theme': 'light', '--accent': '#6c5ce7', '--bg-primary': '#f5f5f7', '--bg-secondary': '#fff', '--bg-glass': 'rgba(255,255,255,0.8)', '--text-primary': '#1a1a2e', '--text-secondary': '#6b6b80', '--border': 'rgba(0,0,0,0.08)', bg: '#f5f5f7' },
        theme_neon: { 'data-theme': 'neon', '--accent': '#c084fc', '--bg-primary': '#0a0a1a', '--bg-secondary': '#0f0f2a', '--bg-glass': 'rgba(15,15,42,0.8)', '--text-primary': '#f0e6ff', '--text-secondary': '#b8a9d4', '--border': 'rgba(192,132,252,0.15)', bg: 'linear-gradient(135deg,#0a0a1a,#1a0a2e,#0a0a1a)' },
        theme_ocean: { 'data-theme': 'ocean', '--accent': '#38bdf8', '--bg-primary': '#0a1628', '--bg-secondary': '#0f1f3a', '--bg-glass': 'rgba(15,31,58,0.8)', '--text-primary': '#e0f2fe', '--text-secondary': '#94b8d4', '--border': 'rgba(56,189,248,0.12)', bg: 'linear-gradient(135deg,#0a1628,#0f2a3f,#0a1628)' },
        theme_sunset: { 'data-theme': 'sunset', '--accent': '#fb923c', '--bg-primary': '#1a0f0a', '--bg-secondary': '#2a1a0f', '--bg-glass': 'rgba(42,26,15,0.8)', '--text-primary': '#fff1e6', '--text-secondary': '#d4b8a9', '--border': 'rgba(251,146,60,0.12)', bg: 'linear-gradient(135deg,#1a0f0a,#2a150a,#1a0f0a)' },
        theme_forest: { 'data-theme': 'forest', '--accent': '#4ade80', '--bg-primary': '#0a1a0f', '--bg-secondary': '#0f2a1a', '--bg-glass': 'rgba(15,42,26,0.8)', '--text-primary': '#e6f5ec', '--text-secondary': '#a9c4b4', '--border': 'rgba(74,222,128,0.12)', bg: 'linear-gradient(135deg,#0a1a0f,#0f2a15,#0a1a0f)' }
    };
    const s = t[id] || t.theme_default;
    const r = document.documentElement;
    r.setAttribute('data-theme', s['data-theme']);
    Object.entries(s).forEach(([k, v]) => { if (k !== 'data-theme' && k !== 'bg') r.style.setProperty(k, v); });
    document.body.style.background = s.bg;
}

function applyParticles(id) {
    localStorage.setItem('shopParticles', id);
    import('../particles/particles.js').then(m => { if (m.updateParticlesType) m.updateParticlesType(id); });
}

const savedTheme = localStorage.getItem('shopTheme');
if (savedTheme) applyTheme(savedTheme);

export function attachShopListeners() {
    loadShopItems('themes');
    window.toggleSidebar = () => {
        const open = document.getElementById('sidebar').classList.toggle('open');
        document.getElementById('sidebar-overlay').classList.toggle('open', open);
        document.querySelector('.burger-btn')?.setAttribute('aria-expanded', String(open));
    };
    window.closeSidebar = () => {
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('sidebar-overlay').classList.remove('open');
        document.querySelector('.burger-btn')?.setAttribute('aria-expanded', 'false');
    };
}