// Uygulama simgesi ve açılış görselini oyunun kendi çizim kodlarıyla üretir.
// Kurulum: npm i --no-save @napi-rs/canvas   Çalıştır: node tools/icon.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.CANVAS_FROM || import.meta.url);
const { createCanvas } = require('@napi-rs/canvas');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const S = 1024, canvas = createCanvas(S, S);
const el = { getContext: () => canvas.getContext('2d'), addEventListener() {}, width: S, height: S };
Object.assign(globalThis, {
  window: globalThis, innerWidth: S / 2, innerHeight: S / 2, devicePixelRatio: 2, DEVICE_LANG: 'tr',
  document: { getElementById: id => id === 'c' ? el : { getBoundingClientRect: () => ({ top: 0, bottom: S / 2 }) }, addEventListener() {}, hidden: false },
  localStorage: { getItem: () => null, setItem() {} }, requestAnimationFrame: () => 0, addEventListener() {},
});
const cut = code.lastIndexOf('})();');
new Function(code.slice(0, cut) + `
globalThis.__ICON = (mode) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ${S}, ${S});
  const bgc = mode === 'bg' || mode === 'icon';
  if (bgc) {
    const g = ctx.createRadialGradient(512, 420, 60, 512, 512, 760); g.addColorStop(0, '#2a2f7a'); g.addColorStop(0.55, '#0d1238'); g.addColorStop(1, '#060a1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ${S}, ${S});
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.6) + ')'; ctx.beginPath(); ctx.arc(r() * ${S}, r() * ${S}, 1 + r() * 2.6, 0, TAU); ctx.fill(); }
    if (mode === 'bg') return;
  }
  if (mode === 'icon' || mode === 'fg' || mode === 'mono' || mode === 'splash') {
    // ön plan: yörüngede dönen kargolar ve ortada gemi
    const cx = 512, cy = 470, sc = mode === 'icon' ? 0.86 : 0.66;
    ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
    ctx.save(); ctx.translate(cx, cy + 40); ctx.rotate(-0.32);
    ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(140,170,255,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 400, 140, 0, 0, TAU); ctx.stroke();
    const ores = [0, 1, 2, 3, 4, 6];
    ores.forEach((c, i) => { const a = i / ores.length * TAU + 0.5; const x = Math.cos(a) * 400, y = Math.sin(a) * 140; if (Math.sin(a) < 0) drawOre(x, y, 110, c, 0); });
    ctx.restore();
    drawShip({ c: 0, x: cx, y: cy - 10, sc: 1, left: '', st: 'go', flash: 0 }, 470, true);
    ctx.save(); ctx.translate(cx, cy + 40); ctx.rotate(-0.32);
    ores.forEach((c, i) => { const a = i / ores.length * TAU + 0.5; const x = Math.cos(a) * 400, y = Math.sin(a) * 140; if (Math.sin(a) >= 0) drawOre(x, y, 120, c, 0); });
    ctx.restore();
    if (mode === 'mono') { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, ${S}, ${S}); ctx.globalCompositeOperation = 'source-over'; }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
};` + code.slice(cut))();
const out = (name, mode, size = S) => {
  globalThis.__ICON(mode);
  let buf = canvas;
  if (size !== S) { buf = createCanvas(size, size); buf.getContext('2d').drawImage(canvas, 0, 0, size, size); }
  writeFileSync(new URL(`../assets/${name}`, import.meta.url), buf.toBuffer('image/png')); console.log(name);
};
out('icon.png', 'icon');
out('splash-icon.png', 'splash');
out('android-icon-foreground.png', 'fg');
out('android-icon-background.png', 'bg');
out('android-icon-monochrome.png', 'mono');
out('favicon.png', 'icon', 48);
