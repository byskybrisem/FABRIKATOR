// Sahnede seçilen nesnenin oyun verisiyle açıklaması (React Native kartı için saf veri).
import { catalog, materials, products, type Game } from "../workshop.ts";
import { plantProgress, progress, snapshot, WEAR_LIMIT } from "./factoryState.ts";
import { sectors, type Sector } from "../industry.ts";
import { intlLocale } from "../i18n/core.ts";
import { engineWorkshop as w } from "../i18n/engineWorkshop.ts";

export type Selected = { kind: string; id: string };
export type Description = { title: string; lines: [string, string][] };

const pct = (r: number) => Math.round(r * 100);

export function statusText(g: Game, now: number) {
  const s = snapshot(g);
  const line = lineStatus(g, now);
  return s.faults ? w.selection.faultyLines(line, s.faults) : line;
}

function lineStatus(g: Game, now: number) {
  const s = snapshot(g);
  switch (s.status) {
    case "running":
      return w.selection.status.running(pct(progress(s, now)));
    case "broken":
      return w.selection.status.broken;
    case "blocked":
      return s.reason === "crew" ? w.selection.status.blockedCrew : w.selection.status.blockedMaterial;
    default:
      return w.selection.status.ready;
  }
}

export function describe(hit: Selected, g: Game, now: number): Description {
  const s = snapshot(g);
  switch (hit.kind) {
    case "machine":
      return {
        title: w.selection.machine.title,
        lines: [
          [w.selection.labels.status, lineStatus(g, now)],
          [w.selection.labels.level, String(s.level)],
          [w.selection.labels.crew, s.crew + " / " + s.seats],
          ...(s.units
            ? ([[w.selection.labels.currentJob, s.units + " " + catalog[s.product || "chair"].short]] as [string, string][])
            : []),
        ],
      };
    case "conveyor":
    case "bench":
      return {
        title: hit.kind === "bench" ? w.selection.belt.benchTitle : w.selection.belt.beltTitle,
        lines: [
          [w.selection.labels.status, s.status === "running" ? w.selection.belt.flowing(pct(progress(s, now))) : w.selection.belt.stalled],
          [w.selection.labels.onBelt, s.units ? s.units + " " + catalog[s.product || "chair"].short : w.selection.belt.empty],
        ],
      };
    case "worker": {
      const i = Number(hit.id);
      return {
        title: w.selection.worker.title(i + 1),
        lines: [
          [w.selection.labels.task, i < s.crew ? w.selection.worker.onLine : w.selection.worker.onBreak],
          [w.selection.labels.line, s.status === "running" && i < s.crew ? w.selection.worker.producing : w.selection.worker.waiting],
        ],
      };
    }
    case "raw":
      return {
        title: w.selection.raw.title,
        lines: [
          [materials.board.name, g.materials.board.qty + " " + materials.board.unit],
          [materials.kit.name, g.materials.kit.qty + " " + materials.kit.unit],
        ],
      };
    case "storage":
      return {
        title: w.selection.storage.title,
        lines: products.map((p) => [
          catalog[p].name,
          g.goods[p].reserved ? w.selection.storage.qtyReserved(g.goods[p].qty, g.goods[p].reserved) : w.selection.storage.qty(g.goods[p].qty),
        ]),
      };
    case "plant": {
      const p = s.plants.find((x) => x.id === hit.id);
      const sec = sectors[hit.id as Sector];
      const state = !p
        ? w.selection.plant.noRecord
        : p.broken
          ? w.selection.plant.broken
          : p.running && now >= p.readyAt
            ? w.selection.plant.batchDone
            : p.running
              ? w.selection.plant.running(pct(plantProgress(p, now)))
              : p.worn
                ? w.selection.plant.readyWorn
                : w.selection.plant.ready;
      return {
        title: sec ? sec.name + ": " + sec.machine : w.selection.plant.fallbackTitle(hit.id),
        lines: p
          ? [
              [w.selection.labels.status, state],
              [w.selection.labels.wear, p.wear + " / " + WEAR_LIMIT],
              [w.selection.labels.technology, String(p.technology)],
              [w.selection.labels.stock, p.qty + " " + (sec ? sec.product.toLocaleLowerCase(intlLocale()) : w.selection.plant.unitFallback)],
            ]
          : [[w.selection.labels.status, state]],
      };
    }
    case "plot": {
      const plot = s.plots.find((x) => x.id === hit.id);
      const sec = sectors[hit.id as Sector];
      return {
        title: w.selection.plot.title(sec?.name ?? hit.id),
        lines:
          plot?.state === "available"
            ? [[w.selection.labels.status, w.selection.plot.available], [w.selection.labels.from, w.selection.plot.availableFrom]]
            : [
                [w.selection.labels.status, w.selection.plot.locked],
                [w.selection.labels.unlock, w.selection.plot.unlockProgress(g.sold, sec?.unlockSales ?? 0)],
              ],
      };
    }
    default:
      return { title: w.selection.factory.title, lines: [[w.selection.labels.status, statusText(g, now)]] };
  }
}
