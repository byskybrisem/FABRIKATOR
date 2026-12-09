// Sahnede seçilen nesnenin oyun verisiyle açıklaması (React Native kartı için saf veri).
import { catalog, materials, products, type Game } from "../workshop.ts";
import { plantProgress, progress, snapshot, WEAR_LIMIT } from "./factoryState.ts";
import { sectors, type Sector } from "../industry.ts";
import { intlLocale } from "../i18n/core.ts";

export type Selected = { kind: string; id: string };
export type Description = { title: string; lines: [string, string][] };

const percent = (r: number) => "%" + Math.round(r * 100);

export function statusText(g: Game, now: number) {
  const s = snapshot(g);
  const line = lineStatus(g, now);
  return s.faults ? line + " · " + s.faults + " hat arızalı" : line;
}

function lineStatus(g: Game, now: number) {
  const s = snapshot(g);
  switch (s.status) {
    case "running":
      return "Üretimde " + percent(progress(s, now));
    case "broken":
      return "Arızalı, bakım bekliyor";
    case "blocked":
      return s.reason === "crew" ? "Bekliyor: hatta çalışan yok" : "Bekliyor: malzeme yetersiz";
    default:
      return "Hazır, iş bekliyor";
  }
}

export function describe(hit: Selected, g: Game, now: number): Description {
  const s = snapshot(g);
  switch (hit.kind) {
    case "machine":
      return {
        title: "Panel ebatlama makinesi",
        lines: [
          ["Durum", lineStatus(g, now)],
          ["Seviye", String(s.level)],
          ["Hattaki ekip", s.crew + " / " + s.seats],
          ...(s.units
            ? ([["Süren iş", s.units + " " + catalog[s.product || "chair"].short]] as [string, string][])
            : []),
        ],
      };
    case "conveyor":
    case "bench":
      return {
        title: hit.kind === "bench" ? "Montaj tezgâhı" : "Üretim bandı",
        lines: [
          ["Durum", s.status === "running" ? "Akıyor " + percent(progress(s, now)) : "Durgun"],
          ["Bantta", s.units ? s.units + " " + catalog[s.product || "chair"].short : "Boş"],
        ],
      };
    case "worker": {
      const i = Number(hit.id);
      return {
        title: "Çalışan " + (i + 1),
        lines: [
          ["Görev", i < s.crew ? "Montaj hattında" : "Molada (boşta)"],
          ["Hat", s.status === "running" && i < s.crew ? "Üretimde" : "Bekliyor"],
        ],
      };
    }
    case "raw":
      return {
        title: "Ham madde alanı",
        lines: [
          [materials.board.name, g.materials.board.qty + " " + materials.board.unit],
          [materials.kit.name, g.materials.kit.qty + " " + materials.kit.unit],
        ],
      };
    case "storage":
      return {
        title: "Ürün deposu",
        lines: products.map((p) => [
          catalog[p].name,
          g.goods[p].qty + " adet" + (g.goods[p].reserved ? " (" + g.goods[p].reserved + " ayrılmış)" : ""),
        ]),
      };
    case "plant": {
      const p = s.plants.find((x) => x.id === hit.id);
      const sec = sectors[hit.id as Sector];
      const state = !p
        ? "Kayıt yok"
        : p.broken
          ? "Arızalı, bakım bekliyor"
          : p.running && now >= p.readyAt
            ? "Parti bitti, depoya alınıyor"
            : p.running
              ? "Üretimde " + percent(plantProgress(p, now))
              : p.worn
                ? "Hazır (aşınma yüksek)"
                : "Hazır, iş bekliyor";
      return {
        title: sec ? sec.name + ": " + sec.machine : "Sanayi hattı: " + hit.id,
        lines: p
          ? [
              ["Durum", state],
              ["Aşınma", p.wear + " / " + WEAR_LIMIT],
              ["Teknoloji", String(p.technology)],
              ["Depo", p.qty + " " + (sec ? sec.product.toLocaleLowerCase(intlLocale()) : "adet")],
            ]
          : [["Durum", state]],
      };
    }
    case "plot": {
      const plot = s.plots.find((x) => x.id === hit.id);
      const sec = sectors[hit.id as Sector];
      return {
        title: (sec?.name ?? hit.id) + " parseli",
        lines:
          plot?.state === "available"
            ? [["Durum", "Satın alınabilir"], ["Nereden", "Şirket > Sanayi bölgesi"]]
            : [
                ["Durum", "Kilitli"],
                ["Açılış", g.sold + " / " + (sec?.unlockSales ?? 0) + " satış"],
              ],
      };
    }
    default:
      return { title: "Fabrika", lines: [["Durum", statusText(g, now)]] };
  }
}
