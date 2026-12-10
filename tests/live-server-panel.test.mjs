// Panel sunumu (src/panel.mjs): içerik türü, _headers ile aynı başlıklar, ETag/304, 404 ve API önceliği.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createWorker } from "../server/live/src/index.mjs";
import { PANEL_HEADERS } from "../server/live/src/panel.mjs";

const PUB = fileURLToPath(new URL("../server/live/public/", import.meta.url));
const files = Object.fromEntries(readdirSync(PUB).filter((f) => /\.(html|css|js)$/.test(f)).map((f) => [f, readFileSync(PUB + f, "utf8")]));
const worker = createWorker(files);
const get = (path, headers = {}, method = "GET") => worker.fetch(new Request("https://live.test" + path, { method, headers }), {});

test("PANEL_HEADERS public/_headers ile birebir aynı", () => {
  const parsed = {};
  for (const line of readFileSync(PUB + "_headers", "utf8").split("\n").slice(1)) {
    const m = line.match(/^\s+([^:\s]+):\s*(.+?)\s*$/);
    if (m) parsed[m[1].toLowerCase()] = m[2];
  }
  assert.deepEqual(PANEL_HEADERS, parsed);
});

test("panel panel-files.mjs ile aynı dosya kümesini kapsar", () => {
  assert.deepEqual(Object.keys(files).sort(), ["app.css", "app.js", "charts.js", "index.html", "liveops.js", "util.js"]);
  assert.match(readFileSync(new URL("../server/live/src/panel-files.mjs", import.meta.url), "utf8"), /public\/util\.js/);
});

test("/ ve dosyalar doğru tür + _headers başlıklarıyla sunulur", async () => {
  const expected = { "/": "text/html; charset=utf-8", "/index.html": "text/html; charset=utf-8", "/app.css": "text/css; charset=utf-8", "/app.js": "application/javascript; charset=utf-8", "/util.js": "application/javascript; charset=utf-8" };
  for (const [path, type] of Object.entries(expected)) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers.get("content-type"), type);
    for (const [k, v] of Object.entries(PANEL_HEADERS)) assert.equal(r.headers.get(k), v, k);
  }
  assert.equal(await (await get("/app.js")).text(), files["app.js"]);
});

test("HEAD gövdesiz; ETag güçlü, If-None-Match ile 304", async () => {
  const r = await get("/app.css");
  const etag = r.headers.get("etag");
  assert.match(etag, /^"[0-9a-f]{32}"$/);
  const h = await get("/app.css", {}, "HEAD");
  assert.equal(h.status, 200);
  assert.equal(await h.text(), "");
  assert.equal(h.headers.get("etag"), etag);
  const n = await get("/app.css", { "if-none-match": etag });
  assert.equal(n.status, 304);
  assert.equal(await n.text(), "");
  assert.equal((await get("/app.css", { "if-none-match": '"x"' })).status, 200);
});

test("bilinmeyen yol, _headers ve dizin gezme 404; POST panel yolunda 404; API/health önceliği", async () => {
  for (const p of ["/yok.js", "/_headers", "/../server.mjs", "/app.js/x", "/constructor", "/__proto__"]) assert.equal((await get(p)).status, 404, p);
  assert.equal((await get("/api/yok")).status, 404);
  assert.equal((await get("/v1/yok")).status, 404);
  assert.equal((await get("/health")).headers.get("content-type").startsWith("application/json"), true);
  assert.equal((await get("/", {}, "POST")).status, 404);
});
