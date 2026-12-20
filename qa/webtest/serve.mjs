// dist/ statik sunucu; expo-sqlite web (SharedArrayBuffer) için COOP/COEP başlıkları.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const root = process.argv[2], port = Number(process.argv[3] || 8081);
const types = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".m4a": "audio/mp4", ".ttf": "font/ttf", ".glb": "model/gltf-binary", ".css": "text/css" };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = join(root, p);
  let body;
  try { body = await readFile(file); } catch { try { body = await readFile(file + ".html"); file += ".html"; } catch { body = await readFile(join(root, "index.html")); file = "index.html"; } }
  res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" });
  res.end(body);
}).listen(port);
