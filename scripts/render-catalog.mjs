// Model kataloğu temas sayfaları: qa/model-catalog/<kol>.png (aşamaya göre sıralı), all.png ve legacy.png.
// Kullanım: npm run build:scene && node scripts/render-catalog.mjs [kol...]   (kol: furniture, textile, ...)
// Kol verilmezse bütün kollar + all + legacy üretilir. Playwright (Chromium) gerekir.
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript" };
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
await page.goto(`http://localhost:${port}/scene-harness/catalog.html`);
await page.waitForFunction(() => "renderSheet" in window);
const info = await page.evaluate(() => window.catalogInfo);
const want = process.argv.slice(2);
const all = !want.length;
const out = join(root, "qa/model-catalog");
await mkdir(out, { recursive: true });
const LIMIT = 2.5 * 1024 * 1024;

async function sheet(file, spec) {
  let bytes;
  for (const scale of [1, 0.85, 0.7, 0.55]) {
    const url = await page.evaluate((s) => window.renderSheet(s), { ...spec, scale });
    bytes = Buffer.from(url.split(",")[1], "base64");
    if (bytes.length < LIMIT) break;
  }
  await writeFile(join(out, file), bytes);
  console.log("qa/model-catalog/" + file, bytes.length);
}

for (const b of info.branches) {
  if (!all && !want.includes(b.id)) continue;
  await sheet(b.id + ".png", { title: `${b.name} (${b.id}) - ${b.ids.length} model`, groups: [{ title: b.name, ids: b.ids }], cell: 240, cols: 6 });
}
if (all || want.includes("all"))
  await sheet("all.png", {
    title: `Tüm ağ ürünleri - ${info.branches.reduce((n, b) => n + b.ids.length, 0)} model`,
    groups: info.branches.map((b) => ({ title: `${b.name} (${b.ids.length})`, ids: b.ids })),
    cell: 150,
    cols: 12,
  });
if (all || want.includes("legacy"))
  await sheet("legacy.png", { title: "Eski prefablar (denetim)", groups: [{ title: "PREFABS", ids: info.legacy, legacy: true }], cell: 200, cols: 5 });
await browser.close();
server.close();
