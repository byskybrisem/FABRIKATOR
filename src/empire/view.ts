// Salt okunur kurumsal görünüm (3B sahne ve arayüz için). Ekonomi komutu çağırmaz; bozuk/eksik kayıtta boş döner.
import type { Game } from "../workshop.ts";
import { branchIds } from "../production/data.ts";
import { megaIds, prestigeIds, vehicleIds } from "./data.ts";
import { capOf } from "./facility.ts";
import type { Corp, EmpireView } from "./types.ts";

const emptyView = (): EmpireView => ({
  on: false,
  tier: 1,
  facilities: [],
  parcels: [],
  fleet: { kamyonet: 0, kamyon: 0, tir: 0 },
  energy: { gunes: 0, ruzgar: 0, depolama: 0, santral: 0 },
  hq: 0,
  megas: [],
  prestige: [],
  builds: [],
});

export function empireView(g: Game): EmpireView {
  try {
    const c = (g as Game & { corp?: Corp }).corp;
    if (!c || c.v !== 1 || !c.on) return emptyView();
    const gg = g as Game & { corp: Corp };
    const v = emptyView();
    v.on = true;
    v.tier = c.tier;
    for (const b of branchIds) {
      const f = c.fac[b];
      if (!f) continue;
      const cap = capOf(gg, b);
      v.facilities.push({
        branch: b, hat: f.lv.hat, makine: f.lv.makine, robot: f.lv.robot, kalite: f.lv.kalite, paket: f.lv.paket,
        iklim: f.lv.iklim, depo: f.lv.depo, lojistik: f.lv.lojistik, closed: f.closed,
        util: cap > 0 ? Math.max(0, Math.min(1, f.last.made / cap)) : 0,
      });
    }
    let gunes = 0;
    let ruzgar = 0;
    for (const p of c.parcels) {
      v.parcels.push({ id: p.id, region: p.region, use: p.use, lv: p.lv, branch: p.branch });
      if (p.use === "gunes") gunes += p.lv;
      else if (p.use === "ruzgar") ruzgar += p.lv;
    }
    for (const id of vehicleIds) v.fleet[id] = c.fleet[id] ?? 0;
    v.energy = { gunes, ruzgar, depolama: c.energy.depolama ?? 0, santral: c.energy.santral ?? 0 };
    v.hq = c.hq;
    for (const id of megaIds) {
      const m = c.mega[id];
      if (m) v.megas.push({ id, ph: m.ph });
    }
    for (const id of prestigeIds) if (c.prestige.includes(id)) v.prestige.push(id);
    for (const b of c.builds) v.builds.push({ kind: b.kind, key: b.key });
    return v;
  } catch {
    return emptyView();
  }
}
