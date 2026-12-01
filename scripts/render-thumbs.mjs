// Ürün/ham madde küçük görsellerini oyundaki 3B prefablardan üretir.
// Kullanım: npm run build:scene && node scripts/render-thumbs.mjs
// Playwright (Chromium) gerekir; CHROME_PATH veya PLAYWRIGHT modülü ortamdan gelir.
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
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
await page.goto(`http://localhost:${port}/scene-harness/thumbs.html`);
await page.waitForFunction(() => "renderThumb" in window);
const names = await page.evaluate(() => window.thumbNames);
for (const name of names) {
  const url = await page.evaluate((n) => window.renderThumb(n), name);
  await writeFile(join(root, "assets/products", name + ".png"), Buffer.from(url.split(",")[1], "base64"));
  console.log("assets/products/" + name + ".png");
}
await browser.close();
server.close();
