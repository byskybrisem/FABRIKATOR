// Önizleme kataloğu: ağ ürünlerinin modelleri stüdyoda (studio.ts) çizilir, kol başına
// temas sayfası olarak etiketlenir (scripts/render-catalog.mjs). Yalnız yerel görsel denetim aracıdır.
import { Group } from "three";
import { PREFABS } from "../src/engine/prefabs.ts";
import { PRODUCT_MODELS, stageOf } from "../src/engine/models/products/index.ts";
import type { Stage } from "../src/engine/models/products/kit.ts";
import { branchIds, branchNames, items } from "../src/production/catalog.ts";
import { createStudio } from "./studio.ts";

const studio = createStudio(document.getElementById("scene") as HTMLCanvasElement, 768);

/** Tek hücre: bir kimliğin tek modeli, sabit yön ve kadraj (2B tuval). */
export function renderCell(id: string, size: number) {
  const g = new Group();
  g.add(studio.model(id));
  return studio.draw(g, size);
}

const STAGE_ORDER: Stage[] = ["raw", "semi", "final"];
const STAGE_LABEL: Record<Stage, string> = { raw: "Hammadde", semi: "Yarı mamul", final: "Nihai" };
const STAGE_COLOR: Record<Stage, string> = { raw: "#c98a3a", semi: "#3f8fc4", final: "#3f9d63" };

const netItems = Object.values(items).filter((it) => it.store === "net");
const byBranch: Record<string, string[]> = {};
for (const b of branchIds) {
  const ids = netItems.filter((it) => it.branch === b).map((it) => it.id);
  // raw -> semi -> final; aynı aşamada katalog sırası korunur.
  byBranch[b] = STAGE_ORDER.flatMap((st) => ids.filter((id) => stageOf(id) === st));
}
const legacy = Object.keys(PREFABS);

type Group2 = { title: string; ids: string[]; legacy?: boolean };
type SheetSpec = { title: string; groups: Group2[]; cell: number; cols: number; scale?: number };

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Temas sayfası: hücre başına ad, kimlik, aşama çipi; modeli olmayanlar "GEÇİCİ". PNG veri adresi döner. */
export function renderSheet(spec: SheetSpec) {
  const { cell, cols } = spec;
  const small = cell < 200;
  const labelH = small ? 34 : 48,
    pad = small ? 6 : 10,
    titleH = small ? 30 : 40,
    headH = small ? 26 : 34;
  const cellH = cell + labelH;
  // Düzen: her grup yeni satırda başlar.
  let y = titleH + pad;
  const rows: { y: number; group?: string; items?: string[]; legacy?: boolean }[] = [];
  for (const g of spec.groups) {
    if (spec.groups.length > 1) {
      rows.push({ y, group: g.title });
      y += headH;
    }
    for (let i = 0; i < g.ids.length; i += cols) {
      rows.push({ y, items: g.ids.slice(i, i + cols), legacy: g.legacy });
      y += cellH + pad;
    }
  }
  const W = cols * (cell + pad) + pad,
    H = y + pad;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#b5b9bc";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1a2327";
  ctx.font = `bold ${small ? 18 : 24}px sans-serif`;
  ctx.fillText(spec.title, pad + 4, titleH / 2 + 2);
  const fs = small ? 11 : 15;
  for (const row of rows) {
    if (row.group) {
      ctx.fillStyle = "#2f3b40";
      ctx.font = `bold ${small ? 14 : 18}px sans-serif`;
      ctx.fillText(row.group, pad + 4, row.y + headH / 2);
      continue;
    }
    row.items!.forEach((id, i) => {
      const x = pad + i * (cell + pad);
      ctx.fillStyle = "#c9ccce";
      roundRect(ctx, x, row.y, cell, cellH, 8);
      ctx.fill();
      ctx.drawImage(renderCell(id, cell), x, row.y);
      const it = items[id] as (typeof items)[string] | undefined;
      const name = it?.name ?? id;
      ctx.fillStyle = "#12191c";
      ctx.font = `bold ${fs + 1}px sans-serif`;
      ctx.fillText(name, x + 6, row.y + cell + labelH * 0.32, cell - 12);
      ctx.fillStyle = "#3c4a50";
      ctx.font = `${fs - 1}px sans-serif`;
      ctx.fillText(id, x + 6, row.y + cell + labelH * 0.74, cell - 12);
      if (it && it.store === "net") {
        const st = stageOf(id);
        ctx.font = `bold ${fs - 1}px sans-serif`;
        const label = STAGE_LABEL[st],
          tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = STAGE_COLOR[st];
        roundRect(ctx, x + 6, row.y + 6, tw, fs + 7, (fs + 7) / 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(label, x + 12, row.y + 6 + (fs + 7) / 2);
        if (!Object.hasOwn(PRODUCT_MODELS, id)) {
          ctx.font = `bold ${fs}px sans-serif`;
          const t = "GEÇİCİ",
            w = ctx.measureText(t).width;
          ctx.fillStyle = "#e5483b";
          ctx.fillText(t, x + cell - 8 - w, row.y + 6 + (fs + 7) / 2);
        }
      }
    });
  }
  const s = spec.scale ?? 1;
  if (s >= 1) return c.toDataURL("image/png");
  const o = document.createElement("canvas");
  o.width = Math.round(W * s);
  o.height = Math.round(H * s);
  const octx = o.getContext("2d")!;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}

const w = window as unknown as Record<string, unknown>;
w.renderCell = (id: string, size: number) => renderCell(id, size).toDataURL("image/png");
w.renderSheet = renderSheet;
w.catalogInfo = {
  branches: branchIds.map((b) => ({ id: b, name: branchNames[b], ids: byBranch[b] })),
  legacy,
};
