// web/index.html → src/html.ts (WebView içine gömülü sayfa). Değişiklikten sonra: node scripts/build-html.mjs
import { readFileSync, writeFileSync } from 'node:fs';
let html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
html = html.replace('initial-scale=1,', 'initial-scale=1,maximum-scale=1,user-scalable=no,');
writeFileSync(new URL('../src/html.ts', import.meta.url),
  '// Otomatik üretildi: node scripts/build-html.mjs\nexport const HTML = ' + JSON.stringify(html) + ';\n');
console.log('src/html.ts', html.length, 'karakter');
