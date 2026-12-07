import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHOP_ITEMS } from '../app/modules/shop/shop-data.js';
import { createShopPurchaseService } from '../server/shop-purchase-service.mjs';

function makeStore(users) {
    const purchases = new Map();
    const ledger = new Map();
    let queue = Promise.resolve();
    const store = {
        users: structuredClone(users),
        purchases,
        ledger,
        runTransaction(callback) {
            const task = queue.then(async () => {
                const writes = [];
                const tx = {
                    async getUser(uid) { return structuredClone(store.users[uid] ?? null); },
                    async getPurchase(uid, id) { return structuredClone(purchases.get(uid + '/' + id) ?? null); },
                    async setUserPatch(uid, patch) { writes.push(() => { store.users[uid] = { ...store.users[uid], ...structuredClone(patch) }; }); },
                    async setPurchase(uid, id, receipt) { writes.push(() => { purchases.set(uid + '/' + id, structuredClone(receipt)); }); },
                    async createLedgerEntry(entry) { writes.push(() => { if (ledger.has(entry.uid + '/' + entry.entryId)) throw new Error('LEDGER_ENTRY_EXISTS'); ledger.set(entry.uid + '/' + entry.entryId, structuredClone(entry)); }); }
                };
                const result = await callback(tx);
                writes.forEach(write => write());
                return result;
            });
            queue = task.catch(() => {});
            return task;
        }
    };
    return store;
}

const operationId = 'purchase_req_0001';

test('cosmetic purchase uses catalog price and updates ownership, equipment and balance atomically', async () => {
    const store = makeStore({ alice: { coins: 700, ownedThemes: ['theme_default'], email: 'private@example.test' } });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    const receipt = await service.purchase({ uid: 'alice', itemId: 'theme_neon', operationId });
    assert.equal(receipt.coinsSpent, 500);
    assert.equal(receipt.balance, 200);
    assert.deepEqual(store.users.alice.ownedThemes, ['theme_default', 'theme_neon']);
    assert.equal(store.users.alice.equippedTheme, 'theme_neon');
    assert.equal(store.users.alice.email, 'private@example.test');
    const [entry] = [...store.ledger.values()];
    assert.equal(entry.type, 'shop_purchase');
    assert.equal(entry.coinsDelta, -500);
    assert.equal(entry.itemId, 'theme_neon');
    assert.equal(entry.sourceId, operationId);
});

test('concurrent identical purchase retries charge once and return the stored receipt', async () => {
    const store = makeStore({ alice: { coins: 600, ownedFrames: ['frame_default'] } });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    const [first, retry] = await Promise.all([
        service.purchase({ uid: 'alice', itemId: 'frame_gold', operationId }),
        service.purchase({ uid: 'alice', itemId: 'frame_gold', operationId })
    ]);
    assert.equal(first.coinsSpent, 300);
    assert.equal(first.balance, 300);
    assert.equal(first.alreadyPurchased, false);
    assert.equal(retry.alreadyPurchased, true);
    assert.equal(store.users.alice.coins, 300);
    assert.deepEqual(store.users.alice.ownedFrames, ['frame_default', 'frame_gold']);
    assert.equal(store.ledger.size, 1);
});

test('idempotency key cannot be reused for a different item', async () => {
    const store = makeStore({ alice: { coins: 1000, ownedFrames: ['frame_default'] } });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    await service.purchase({ uid: 'alice', itemId: 'frame_gold', operationId });
    await assert.rejects(service.purchase({ uid: 'alice', itemId: 'theme_neon', operationId }), /IDEMPOTENCY_KEY_REUSED/);
    assert.equal(store.users.alice.coins, 700);
});

test('insufficient balance and already-owned items do not mutate the profile', async () => {
    const store = makeStore({
        alice: { coins: 20, ownedThemes: ['theme_default'] },
        bob: { coins: 1000, ownedFrames: ['frame_default', 'frame_gold'] }
    });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    await assert.rejects(service.purchase({ uid: 'alice', itemId: 'theme_neon', operationId }), /INSUFFICIENT_COINS/);
    await assert.rejects(service.purchase({ uid: 'bob', itemId: 'frame_gold', operationId: 'purchase_req_0002' }), /ITEM_ALREADY_OWNED/);
    assert.equal(store.users.alice.coins, 20);
    assert.equal(store.users.bob.coins, 1000);
});

test('bonus expiry is derived from server time and an active bonus cannot be purchased again', async () => {
    const store = makeStore({ alice: { coins: 500, activeBonuses: {} } });
    const service = createShopPurchaseService({ store, now: () => 10_000 });
    const receipt = await service.purchase({ uid: 'alice', itemId: 'bonus_xp_boost', operationId });
    assert.equal(receipt.expiresAt, 3_610_000);
    assert.equal(store.users.alice.activeBonuses.xp_boost, 3_610_000);
    await assert.rejects(
        service.purchase({ uid: 'alice', itemId: 'bonus_xp_boost', operationId: 'purchase_req_0002' }),
        /BONUS_ALREADY_ACTIVE/
    );
    assert.equal(store.users.alice.coins, 300);
});

test('client-supplied prices, unknown items and malformed operation IDs are not accepted', async () => {
    const store = makeStore({ alice: { coins: 5000 } });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    await assert.rejects(service.purchase({ uid: 'alice', itemId: 'not-a-real-item', operationId }), /SHOP_ITEM_NOT_FOUND/);
    await assert.rejects(service.purchase({ uid: 'alice', itemId: 'theme_neon', operationId: 'x' }), /INVALID_OPERATION_ID/);
    assert.equal(store.users.alice.coins, 5000);
});

test('equipping requires server-confirmed ownership and never changes the coin balance', async () => {
    const store = makeStore({
        alice: { coins: 42, ownedThemes: ['theme_default', 'theme_neon'], equippedTheme: 'theme_default' },
        bob: { coins: 99, ownedFrames: ['frame_default'] }
    });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    const receipt = await service.equip({ uid: 'alice', itemId: 'theme_neon' });
    assert.deepEqual(receipt, { itemId: 'theme_neon', type: 'theme', equipped: true });
    assert.equal(store.users.alice.equippedTheme, 'theme_neon');
    assert.equal(store.users.alice.coins, 42);
    await assert.rejects(service.equip({ uid: 'bob', itemId: 'theme_neon' }), /ITEM_NOT_OWNED/);
    await assert.rejects(service.equip({ uid: 'alice', itemId: 'bonus_xp_boost' }), /UNSUPPORTED_SHOP_ITEM/);
    assert.equal(store.users.bob.coins, 99);
});

test('unimplemented consumables never charge coins or create a purchase receipt', async () => {
    const original = { coins: 800, activeBonuses: { xp_boost: 3000 } };
    const store = makeStore({ alice: original });
    const service = createShopPurchaseService({ store, now: () => 1000 });
    for (const itemId of ['bonus_skip','bonus_fifty']) {
        await assert.rejects(service.purchase({ uid: 'alice', itemId, operationId }), /UNSUPPORTED_SHOP_ITEM/);
    }
    assert.deepEqual(store.users.alice, original);
    assert.equal(store.purchases.size, 0);
    assert.equal(store.ledger.size, 0);
});

test('shop shows unsupported bonuses as unavailable in both languages and never starts a write', async () => {
    const source = readFileSync(new URL('../app/modules/shop/shop.js',import.meta.url),'utf8')
        .replace(/^import .*;$/gm,'')
        .replace(/^export /gm,'');
    const win = {};
    const elements = new Map(['shop-coins-display','shop-items'].map(id=>[id,{ innerHTML: '', isConnected: true, dataset: { shopTab: 'bonuses' } }]));
    const notices = [];
    let reads = 0;
    let language = 'ru';
    const run = new Function('getState','auth','db','doc','getDoc','updateDoc','SHOP_ITEMS','window','document','alert','localStorage',
        source+'\nreturn loadShopItems;');
    const load = run(() => ({language}),{currentUser:{uid:'alice'}},{},()=>({}),
        async () => { reads++; return {exists:()=>true,data:()=>({coins:999})}; },
        () => assert.fail('should not write'), SHOP_ITEMS, win,
        {getElementById:id=>elements.get(id)}, msg=>notices.push(msg), {getItem:()=>null});
    for (const [lang,label] of [['ru','Пока недоступно'],['en','Not available yet']]) {
        language = lang;
        await load('bonuses');
        const html = elements.get('shop-items').innerHTML;
        assert.match(html,new RegExp(label));
        assert.doesNotMatch(html,/buyBonus\('bonus_(skip|fifty)'\)/);
        assert.match(html,/buyBonus\('bonus_xp_boost'\)/);
    }
    await win.buyBonus('bonus_skip');
    await win.buyBonus('bonus_fifty');
    assert.equal(reads,2,'blocked mutations do not even fetch the profile');
    assert.equal(notices.length,2);
});
