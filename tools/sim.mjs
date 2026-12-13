// Oyun mantığını ve çizimini tarayıcısız dener. Kurulum: npm i --no-save @napi-rs/canvas
//   node tools/sim.mjs solve        -> 100 seviyeyi botla oynatır (kazanma/kaybetme, süre)
//   node tools/sim.mjs shots <dir>  -> ekran görüntüleri üretir
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.CANVAS_FROM || import.meta.url);
const { createCanvas } = require('@napi-rs/canvas');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const [mode, out = '/tmp/shots'] = process.argv.slice(2);
const W = Number(process.env.W || 430), H = Number(process.env.H || 932), SAT = Number(process.env.SAT ?? 47), SAB = Number(process.env.SAB ?? 34), DPR = Number(process.env.DPR || 2);
let canvas = createCanvas(W * DPR, H * DPR);
const store = {};
const el = {
  getContext: () => canvas.getContext('2d'), addEventListener() {},
  set width(v) { if (canvas.width !== v) canvas = createCanvas(v, canvas.height); }, get width() { return canvas.width; },
  set height(v) { if (canvas.height !== v) canvas = createCanvas(canvas.width, v); }, get height() { return canvas.height; },
};
Object.assign(globalThis, {
  window: globalThis, innerWidth: W, innerHeight: H, devicePixelRatio: DPR, DEVICE_LANG: process.env.LANG2 || 'tr',
  document: { getElementById: id => id === 'c' ? el : { getBoundingClientRect: () => ({ top: SAT, bottom: H - SAB }) }, addEventListener() {}, hidden: false },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
  requestAnimationFrame: () => 0, addEventListener() {},
});
new Function(code)();
const AK = globalThis.__AK;
const run = (sec, dt = 1 / 60) => { for (let i = 0; i < sec / dt; i++) AK.step(dt); };
if (mode === 'solve') {
  let fails = 0, total = 0;
  for (let n = 1; n <= 100; n++) {
    const L = AK.levelDef(n); if (L.n !== n) { console.log('FALLBACK', n); fails++; }
    { let r = 1; for (let i = 1; i < L.ores.length; i++) { r = L.ores[i] >= 0 && L.ores[i] === L.ores[i - 1] ? r + 1 : 1; if (r > 2) { console.log('RUN3', n, i); break; } } }
    AK.startLevel(n); AK.overlay = null; AK.bot = true;
    let t = 0; while (!AK.G.ended && t < 900) { AK.step(1 / 30); t += 1 / 30; }
    const res = AK.overlay; total += t;
    if (res !== 'win') { fails++; console.log('LEVEL', n, 'result', res, AK.G.why, 'heat', AK.G.maxHeat.toFixed(2), 't', t.toFixed(0), 'done', AK.G.done, '/', AK.G.total); }
    if (n % 10 === 0 || n <= 3) console.log(`n=${n} k=${L.k} ships=${L.order.length} ores=${AK.G.total} B=${L.B} deb=${L.deb} t=${t.toFixed(0)}s ${res}`);
  }
  console.log('fails', fails, 'avg sec', (total / 100).toFixed(1));
} else if (mode === 'shots') {
  mkdirSync(out, { recursive: true });
  const snap = name => { AK.render(); writeFileSync(`${out}/${name}.png`, canvas.toBuffer('image/png')); console.log(name); };
  AK.S.dayKey = 'x'; run(1.2); snap('11-gunluk-hediye'); AK.overlay = null;
  { const d = new Date(); AK.S.dayKey = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  run(0.5); snap('01-ana-ekran');
  AK.startLevel(1); run(2.5); snap('02-seviye1-ipucu');
  AK.bot = true; run(5); AK.bot = false; run(1.5); snap('03-seviye1-oyun');
  AK.S.maxColor = 3; AK.startLevel(21); snap('04-sektor-kart'); AK.overlay = null;
  AK.bot = true; run(16); AK.bot = false; run(0.6); snap('05-seviye21-cop');
  AK.startLevel(47); AK.overlay = null; AK.bot = true; run(25); AK.bot = false; run(0.4); snap('06-seviye47');
  AK.startLevel(95); AK.overlay = null; AK.bot = true; run(12); AK.bot = false; snap('07-kara-delik');
  AK.overlay = 'lose'; AK.G.ended = true; snap('08-kaybetme');
  AK.startLevel(4); AK.overlay = null; AK.bot = true; for (let i = 0; i < 9000 && AK.overlay !== 'win'; i++) AK.step(1 / 30); AK.bot = false; run(0.5); snap('09-kazanma');
  AK.startLevel(12); AK.overlay = 'pause'; snap('10-duraklat');
  AK.startLevel(31); AK.overlay = null; AK.bot = true; run(6); AK.bot = false; AK.useBoost('beam'); run(0.3); snap('12-isinla');
  run(1.8); AK.overlay = 'shop'; snap('13-magaza');
  AK.shopScroll = 99999; AK.render(); snap('14-magaza-paketler'); AK.shopScroll = 0;
  AK.startLevel(8); AK.overlay = null; run(0.5);
  for (const [nm, o] of [['15-teklif-paket', { kind: 'pack', k: 'welcome' }], ['16-teklif-reklam', { kind: 'ad2x' }], ['17-teklif-jeton', { kind: 'coins', k: 'coins3000' }]]) { AK.offer = { ...o, t0: -99, then() {} }; AK.overlay = 'offer'; snap(nm); }
  AK.offer = null; AK.overlay = null;
}
