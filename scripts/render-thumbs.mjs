// Ürün/ham madde küçük görsellerini oyundaki 3B prefablardan üretir.
// Kullanım: npm run build:scene && node scripts/render-thumbs.mjs [filtre...]
// Filtre (isteğe bağlı): ad veya "net" (ağ ürünleri) ya da "legacy" (ilk 19 prefab PNG; oyun artık
// bunların yerine Higgsfield WebP görsellerini kullanır, bkz. assets/PROVENANCE.md); verilmezse
// yalnız ağ ürünleri üretilir (mevcut 19 görsel yeniden üretilmez). Kimlik alt dizesi de olur.
// Playwright (Chromium) gerekir; CHROME_PATH veya PLAYWRIGHT modülü ortamdan gelir.
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const port = server.address().port;
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 768, height: 768 } });
page.on("pageerror", (e) => console.error(e.message));
await page.goto(`http://localhost:${port}/scene-harness/thumbs.html`);
await page.waitForFunction(() => "renderThumb" in window);
const legacy = await page.evaluate(() => window.thumbNames);
const net = await page.evaluate(() => window.netThumbNames);
const filters = process.argv.slice(2);
const wantLegacy = filters.includes("legacy");
const wantNet = !filters.length || filters.includes("net") || filters.some((f) => f !== "legacy" && f !== "net");
const sub = filters.filter((f) => f !== "legacy" && f !== "net");
const pick = (list) => (sub.length ? list.filter((n) => sub.some((f) => n.includes(f))) : list);
await mkdir(join(root, "assets/products/net"), { recursive: true });
const jobs = [
  ...(wantLegacy ? pick(legacy).map((n) => ["assets/products/" + n + ".png", n]) : []),
  ...(wantNet ? pick(net).map((n) => ["assets/products/net/" + n + ".png", n]) : []),
];
for (const [file, name] of jobs) {
  // Ağ görselleri dosya başına ≤ 25 KB hedefler: büyük çıkarsa daha küçük boyutla yeniden çizilir.
  const limit = file.includes("/net/") ? 25_000 : Infinity;
  let bytes;
  for (const size of [176, 160, 144, 128]) {
    const url = await page.evaluate(([n, sz]) => window.renderThumb(n, sz), [name, size]);
    bytes = Buffer.from(url.split(",")[1], "base64");
    if (bytes.length <= limit) break;
  }
  await writeFile(join(root, file), bytes);
  console.log(file, bytes.length);
}
await browser.close();
server.close();
