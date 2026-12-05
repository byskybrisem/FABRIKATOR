// Worker thread for the corporate-layer simulation: receives one job at a time, replies with the run record.
import { parentPort } from "node:worker_threads";
import { playEmpire } from "./empire.mjs";

parentPort.on("message", (job) => {
  if (job === null) return process.exit(0);
  parentPort.postMessage(playEmpire(job.seed, job.strat, job.days, job.opts));
});
parentPort.postMessage({ ready: true });
