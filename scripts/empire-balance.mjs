// Corporate-layer economy simulation: >= 10 000 deterministic runs (10 strategies x horizons), exploit search,
// invariant and save checks. Writes qa/empire-simulation.json and qa/empire-simulation.md.
//   node scripts/empire-balance.mjs            full run (default plan, worker_threads)
//   node scripts/empire-balance.mjs --quick    small sample for CI (seconds)
//   --plan=14:850,60:120,180:20,365:10         runs PER STRATEGY for each horizon (days)
//   --workers=N                                worker thread count (default min(4, cpus))
import fs from "node:fs";
import os from "node:os";
import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { EMPIRE_NAMES } from "./sim/empire.mjs";
import { runEmpireExploits } from "./sim/empire-exploits.mjs";
import { aggregate, renderMarkdown } from "./sim/empire-report.mjs";

const arg = (name) => process.argv.find((a) => a.startsWith("--" + name + "="))?.split("=")[1];
const quick = process.argv.includes("--quick");
const FULL_PLAN = "14:850,60:120,180:20,365:10";
const QUICK_PLAN = "14:3,60:2,120:1";
const planText = arg("plan") ?? (quick ? QUICK_PLAN : FULL_PLAN);
const plan = Object.fromEntries(planText.split(",").map((p) => p.split(":").map(Number)));
const workers = Math.max(1, Number(arg("workers")) || Math.min(4, os.availableParallelism?.() ?? os.cpus().length));
const FIRST_SEED = 80001;

/** Seeds are consecutive; every strategy gets exactly the same number of runs per horizon. */
export function makeJobs(plan) {
  const jobs = [];
  let seed = FIRST_SEED;
  for (const [days, perStrategy] of Object.entries(plan).map(([d, n]) => [Number(d), n])) {
    for (let k = 0; k < perStrategy; k++) {
      for (const strat of EMPIRE_NAMES) {
        const opts = {};
        // Hourly tail and offline checks on every 8th long run of the first strategies' rounds (cheap subset).
        if (days >= 60 && k % 8 === 0) {
          opts.tail = 168;
          opts.offline = 1;
        }
        jobs.push({ seed: seed++, strat, days, opts });
      }
    }
  }
  return jobs;
}

function runPool(jobs) {
  // Longest horizons first for load balance; results are re-sorted by seed so the output is independent of scheduling.
  const queue = jobs.slice().sort((a, b) => b.days - a.days || a.seed - b.seed);
  const out = [];
  let done = 0;
  return new Promise((resolve, reject) => {
    let live = workers;
    const t0 = performance.now();
    for (let i = 0; i < workers; i++) {
      const w = new Worker(new URL("./sim/empire-worker.mjs", import.meta.url));
      const next = () => {
        const job = queue.shift();
        if (job) w.postMessage(job);
        else w.postMessage(null);
      };
      w.on("message", (m) => {
        if (!m.ready) {
          out.push(m);
          done++;
          if (done % 500 === 0) process.stderr.write(`  ${done}/${jobs.length} runs, ${Math.round((performance.now() - t0) / 1000)} s\n`);
        }
        next();
      });
      w.on("error", reject);
      w.on("exit", () => {
        if (--live === 0) resolve(out);
      });
    }
  });
}

const t0 = performance.now();
const jobs = makeJobs(plan);
const records = (await runPool(jobs)).sort((a, b) => a.seed - b.seed);
const simSeconds = Math.round((performance.now() - t0) / 100) / 10;
const te = performance.now();
const exploits = runEmpireExploits({ quick });
const exploitSeconds = Math.round((performance.now() - te) / 100) / 10;
const result = aggregate(records, {
  plan, workers, quick, firstSeed: FIRST_SEED, simSeconds, exploitSeconds, exploits,
});
const stamp = quick ? "empire-simulation.quick" : "empire-simulation";
const dir = new URL("../qa/", import.meta.url);
if (!quick) {
  fs.writeFileSync(new URL(stamp + ".json", dir), JSON.stringify(result, null, 1) + "\n");
  fs.writeFileSync(new URL(stamp + ".md", dir), renderMarkdown(result));
}
console.log(JSON.stringify({
  runs: result.runs, simSeconds, exploitSeconds, errors: result.errors.length, violations: result.violations,
  tiers: result.tierReach, exploits: result.exploits.map((e) => ({ id: e.id, verdict: e.verdict, best: e.bestNet })),
}, null, 1));
if (result.errors.length || result.violations) process.exitCode = 1;
