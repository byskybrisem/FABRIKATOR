import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { HTML } from '../src/html.ts';
import { createGameEndGate, selectIosAdMode } from '../src/gameEndAds.ts';

function makeGame({ bridge = true, bridgeError = false } = {}) {
  const messages = [];
  const events = {};
  const canvasText = [];
  const canvasContext = new Proxy({
    fillText: (label, x, y) => canvasText.push({ label, x, y }),
    measureText: label => ({ width: String(label).length * 8 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const canvas = { getContext: () => canvasContext, addEventListener: (name, cb) => { events[name] = cb; } };
  const stores = new Map();
  const scope = vm.createContext({
    innerWidth: 430,
    innerHeight: 932,
    devicePixelRatio: 2,
    document: {
      getElementById: id => id === 'c' ? canvas : { getBoundingClientRect: () => ({ top: 47, bottom: 898 }) },
      addEventListener: () => {},
      hidden: false,
    },
    localStorage: { getItem: k => stores.get(k) ?? null, setItem: (k, v) => stores.set(k, v) },
    requestAnimationFrame: () => {},
    addEventListener: () => {},
    performance: { now: () => 0 },
    setTimeout: () => 0,
    navigator: { language: 'tr' },
    ...(bridge ? {
      ReactNativeWebView: { postMessage: raw => {
        const value = JSON.parse(raw);
        if (value.t === 'round-ended' && bridgeError) throw Error('Bridge unavailable');
        messages.push(value);
      } },
    } : {}),
  });
  scope.window = scope;
  vm.runInContext(HTML.slice(HTML.indexOf('<script>') + 8, HTML.lastIndexOf('</script>')), scope);
  return { game: scope.__AK, scope, canvasText, messages, stores, ads: () => messages.filter(m => m.t === 'round-ended') };
}

function playFirstLevel(game) {
  game.startLevel(1);
  game.overlay = null;
}
function runUntilWon(game) {
  game.bot = true;
  for (let t = 0; t < 900 && !game.G.ended; t += 1 / 30) game.step(1 / 30);
  assert.equal(game.overlay, 'win');
}
function forceLoss(game) {
  game.bot = false;
  game.G.heat = 1.1;
  game.step(1 / 30);
  assert.equal(game.overlay, 'lose');
}

test('actual WebView payload reports only completed wins and losses, once each', () => {
  const { game, ads } = makeGame();
  playFirstLevel(game);
  game.step(1 / 30);
  assert.deepEqual(ads(), []);
  runUntilWon(game);
  assert.equal(game.S.level, 2);
  assert.deepEqual(ads(), [{ t: 'round-ended', run: 1, outcome: 'win', noAds: false }]);
  game.step(1 / 30);
  playFirstLevel(game);
  forceLoss(game);
  game.step(1 / 30);
  assert.deepEqual(ads(), [
    { t: 'round-ended', run: 1, outcome: 'win', noAds: false },
    { t: 'round-ended', run: 2, outcome: 'lose', noAds: false },
  ]);
  playFirstLevel(game); // Retry immediately without waiting for an ad callback.
  assert.equal(game.G.ended, false);
  game.S.noAds = true; // Remove-ads purchase tells the native side to skip interstitials.
  forceLoss(game);
  assert.deepEqual(ads().at(-1), { t: 'round-ended', run: 3, outcome: 'lose', noAds: true });
});

test('standalone browser and a failed native bridge do not block game progress', () => {
  for (const args of [{ bridge: false }, { bridgeError: true }]) {
    const { game } = makeGame(args);
    playFirstLevel(game);
    runUntilWon(game);
    assert.equal(game.S.level, 2);
    game.startLevel(2);
    assert.equal(game.G.n, 2);
  }
});

test('native gate drops duplicates and unavailable ads, applies both caps and survives page reload', () => {
  let time = 0;
  const gate = createGameEndGate(() => time);
  assert.equal(gate.tryShow(0, true), false);
  assert.equal(gate.tryShow(1, false), false);
  assert.equal(gate.tryShow(1, true), false); // no late retry
  assert.equal(gate.tryShow(2, true), true);
  assert.equal(gate.tryShow(3, true), false);
  time = 45_000;
  assert.equal(gate.tryShow(5, true), false); // enough rounds but not enough time
  gate.pageLoaded();
  assert.equal(gate.tryShow(1, true), false);
  time = 90_001;
  assert.equal(gate.tryShow(2, true), false);
  assert.equal(gate.tryShow(3, true), true);
  assert.equal(gate.tryShow(4, true), false);
});

test('store purchases are granted once per transaction and restore gives no coins', () => {
  const { game, scope, messages } = makeGame();
  assert.ok(messages.some(m => m.t === 'iap-ready'));
  const coins = game.S.coins;
  scope.onNative({ t: 'iap-grant', sku: 'com.lvstedy.astrokargo.coins1000', tx: 't1', origin: 'live' });
  scope.onNative({ t: 'iap-grant', sku: 'com.lvstedy.astrokargo.coins1000', tx: 't1', origin: 'live' });
  assert.equal(game.S.coins, coins + 1000);
  assert.equal(messages.filter(m => m.t === 'iap-done' && m.tx === 't1').length, 2); // both finish, one grant
  scope.onNative({ t: 'iap-grant', sku: 'com.lvstedy.astrokargo.starter', tx: 's9', origin: 'restore' });
  assert.equal(game.S.coins, coins + 1000);
  assert.equal(game.S.noAds, true);
  scope.onNative({ t: 'iap-grant', sku: 'com.evil.other', tx: 'x', origin: 'live' });
  assert.ok(!messages.some(m => m.t === 'iap-done' && m.tx === 'x'));
  const b = { ...game.S.boost }, c2 = game.S.coins;
  scope.onNative({ t: 'iap-grant', sku: 'com.lvstedy.astrokargo.captain', tx: 'c1', origin: 'live' });
  assert.equal(game.S.coins, c2 + 6000);
  assert.equal(game.S.boost.dock, b.dock + 10);
  scope.onNative({ t: 'iap-grant', sku: 'com.lvstedy.astrokargo.admiral', tx: 'a1', origin: 'restore' });
  assert.equal(game.S.coins, c2 + 6000);
  assert.equal(game.S.admiral, true);
});

test('live advertising needs both opt-in and verified App Store production', () => {
  assert.equal(selectIosAdMode(true, 'production'), 'live');
  assert.equal(selectIosAdMode(true, 'sandbox'), 'test');
  assert.equal(selectIosAdMode(true, 'xcode'), 'test');
  assert.equal(selectIosAdMode(true, null), 'disabled');
  assert.equal(selectIosAdMode(true, 'unknown'), 'disabled');
  assert.equal(selectIosAdMode(false, 'production'), 'test');
});

test('actual Settings canvas only offers and opens the UMP form when required', () => {
  const { game, scope, canvasText, messages } = makeGame();
  game.S.lang = 'en';
  game.overlay = 'settings';
  game.render();
  assert.equal(canvasText.find(item => item.label === 'Ad privacy'), undefined);
  assert.ok(messages.some(message => message.t === 'ad-privacy-ready'));

  scope.onNative({ t: 'ad-privacy-availability', required: true });
  canvasText.length = 0;
  game.render();
  const button = canvasText.find(item => item.label === 'Ad privacy');
  assert.ok(button);
  game.tap(button.x, button.y);
  assert.ok(messages.some(message => message.t === 'ad-privacy-open'));

  scope.onNative({ t: 'ad-privacy-availability', required: false });
  canvasText.length = 0;
  game.render();
  assert.equal(canvasText.find(item => item.label === 'Ad privacy'), undefined);
});
