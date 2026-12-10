// Cloudflare Worker girişi (wrangler main): index.mjs + gömülü panel dosyaları.
import { createWorker, runScheduled } from "./index.mjs";
import panelFiles from "./panel-files.mjs";

export default createWorker(panelFiles);
export { runScheduled };
