// Worker thread entry: plays an interleaved slice of seeds and posts the per-seed records back.
import { parentPort, workerData } from "node:worker_threads";
import { runNetworkSeeds, runControlSeeds, playProgress } from "./network.mjs";

const w = workerData;
let out;
if (w.kind === "network") out = { network: runNetworkSeeds(w.first, w.last, w.stride, w.offset), control: runControlSeeds(w.controlSeeds, w.stride, w.offset) };
else if (w.kind === "progress") {
  out = [];
  for (let i = w.offset; i < w.count; i += w.stride) out.push(playProgress(w.first + i, i % 2 === 0 ? "expansion" : "integrated", w.days));
}
parentPort.postMessage(out);
