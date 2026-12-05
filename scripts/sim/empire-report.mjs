// Aggregation and markdown rendering for the corporate-layer simulation records.
import { EMPIRE_NAMES } from "./empire.mjs";

const TIERS = [2, 3, 4, 5, 6, 7];
export function stat(xs) {
  const v = xs.filter((x) => x !== null && x !== undefined && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return { n: 0, min: null, med: null, mean: null, max: null };
  const m = v.length >> 1;
  return {
    n: v.length, min: v[0], med: v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2),
    mean: Math.round(v.reduce((s, x) => s + x, 0) / v.length * 1000) / 1000, max: v[v.length - 1],
  };
}
const r4 = (x) => Math.round(x * 10000) / 10000;

export function aggregate(records, meta) {
  const ok = records.filter((r) => !r.error);
  const errors = records.filter((r) => r.error).map((r) => ({ seed: r.seed, strat: r.strat, days: r.days, error: r.error, at: r.errorAt }));
  const horizons = [...new Set(records.map((r) => r.days))].sort((a, b) => a - b);
  const table = {};
  for (const strat of EMPIRE_NAMES) {
    table[strat] = {};
    for (const days of horizons) {
      const rs = ok.filter((r) => r.strat === strat && r.days === days);
      if (!rs.length) continue;
      const spendTotal = rs.reduce((s, r) => s + r.invested, 0) || 1;
      const exhaust = rs.map((r) => r.exhaustDay);
      table[strat][days] = {
        runs: rs.length,
        equity: stat(rs.map((r) => r.equity)),
        earned: stat(rs.map((r) => r.earned)),
        value: stat(rs.map((r) => r.value)),
        tier: stat(rs.map((r) => r.tier)),
        foundDay: stat(rs.map((r) => r.foundDay)),
        tierDay: Object.fromEntries(TIERS.map((t) => [t, { reached: rs.filter((r) => r.tierDay[t] !== undefined).length, ...stat(rs.map((r) => r.tierDay[t] ?? null)) }])),
        liquid: stat(rs.map((r) => r.liquid)),
        idleShare: stat(rs.map((r) => r4(r.idleShare))),
        invested: stat(rs.map((r) => r.invested)),
        spendShare: Object.fromEntries(["yatirim", "operasyon", "stratejik", "prestij"].map((k) => [k, r4(rs.reduce((s, r) => s + r.spend[k], 0) / spendTotal)])),
        simplePayback: stat(rs.map((r) => r.simplePayback)),
        quotedPayback: stat(rs.map((r) => r.quotedPayback)),
        share: stat(rs.map((r) => r.share)),
        rep: stat(rs.map((r) => r.rep)),
        rivals: stat(rs.map((r) => r.rivals)),
        rivalCapRatio: stat(rs.map((r) => (r.rivalCapRatio === null ? null : r4(r.rivalCapRatio)))),
        subs: stat(rs.map((r) => r.subs)),
        merged: stat(rs.map((r) => r.merged)),
        megaPhases: stat(rs.map((r) => r.megaPhases)),
        markets: stat(rs.map((r) => r.markets)),
        tightRatio: stat(rs.map((r) => r4(r.tightRatio))),
        maxSessionDrop: stat(rs.map((r) => r4(r.maxDrop))),
        maxDayDrop: stat(rs.map((r) => r4(r.maxDayDrop))),
        crisis: {
          runsWithCrisis: rs.filter((r) => r.crisis.episodes > 0).length,
          episodes: rs.reduce((s, r) => s + r.crisis.episodes, 0),
          recovered: rs.reduce((s, r) => s + r.crisis.recovered, 0),
          lost: rs.reduce((s, r) => s + r.crisis.lost, 0),
          stillOpen: rs.reduce((s, r) => s + r.crisis.open, 0),
          locked: rs.reduce((s, r) => s + r.locked, 0),
          loans: rs.reduce((s, r) => s + r.loans, 0),
          rescues: rs.reduce((s, r) => s + r.rescues, 0),
          restructures: rs.reduce((s, r) => s + r.restructures, 0),
        },
        exhaust: {
          reached: exhaust.filter((x) => x !== null).length, day: stat(exhaust),
          liquidGrowth: stat(rs.map((r) => (r.afterExhaust && r.afterExhaust.liqAt > 0 ? r4(r.afterExhaust.liqEnd / r.afterExhaust.liqAt) : null))),
          equityGrowth: stat(rs.map((r) => (r.afterExhaust ? r4(r.afterExhaust.eqEnd / Math.max(1, r.afterExhaust.eqAt)) : null))),
          daysAfter: stat(rs.map((r) => r.afterExhaust?.daysAfter ?? null)),
        },
        opts: Object.fromEntries(["applicable", "applicableCost", "cashGated", "cashGatedCost", "locked", "lockedCost", "lockedByTier", "finiteLeftCost"].map((k) => [k, stat(rs.map((r) => r.opts[k]))])),
        contracts: Object.fromEntries(["accepted", "counterOk", "counterLost", "tenderWon", "tenderLost"].map((k) => [k, rs.reduce((s, r) => s + r.contracts[k], 0)])),
        gaps: topGaps(rs),
        ms: stat(rs.map((r) => r.ms)),
      };
    }
  }
  // Tier reach per horizon.
  const tierReach = {};
  for (const days of horizons) {
    const rs = ok.filter((r) => r.days === days);
    tierReach[days] = Object.fromEntries(TIERS.map((t) => [t, rs.filter((r) => r.tierDay[t] !== undefined).length + "/" + rs.length]));
  }
  // Rejections (a command the engine's own block function allowed but advance refused).
  const reject = {};
  let acts = 0;
  let skips = 0;
  for (const r of ok) {
    for (const [k, v] of Object.entries(r.reject)) reject[k] = (reject[k] ?? 0) + v;
    acts += Object.values(r.acts).reduce((s, v) => s + v, 0);
    skips += r.blockedSkips;
  }
  const rejected = Object.values(reject).reduce((s, v) => s + v, 0);
  // Macro: hourly tails.
  const phases = {};
  let tailMax = 0;
  let tails = 0;
  for (const r of ok) {
    if (!r.tail) continue;
    tails++;
    tailMax = Math.max(tailMax, r.tail.maxDrop);
    for (const [k, v] of Object.entries(r.tail.by)) {
      const p = (phases[k] ??= { periods: 0, rev: 0, dEq: 0 });
      p.periods += v.n;
      p.rev += v.rev;
      p.dEq += v.dEq;
    }
  }
  const baseRev = Object.values(phases).reduce((s, p) => s + p.rev, 0) / Math.max(1, Object.values(phases).reduce((s, p) => s + p.periods, 0));
  const phaseTable = Object.fromEntries(Object.entries(phases).map(([k, p]) => [k, { periods: p.periods, revIndex: r4(p.rev / p.periods / Math.max(1, baseRev)), equityChangePerPeriodBps: Math.round((p.dEq / p.periods) / Math.max(1, avgEq(ok)) * 10000 * 100) / 100 }]));
  // Offline.
  const off = ok.filter((r) => r.offline);
  const offline = {
    checked: off.length,
    periods8h: stat(off.map((r) => r.offline.h8.periods)),
    periods30d: stat(off.map((r) => r.offline.d30.periods)),
    chain8h: stat(off.map((r) => r.offline.h8.chain)),
    chain30d: stat(off.map((r) => r.offline.d30.chain)),
    mismatched: off.filter((r) => r.offline.h8.periods !== r.offline.d30.periods).length,
  };
  const violations = errors.length + ok.filter((r) => r.locked || r.saveOk !== 1).length;
  return {
    meta: { ...meta, exploits: undefined },
    runs: records.length,
    perStrategy: records.length / EMPIRE_NAMES.length,
    horizons,
    strategies: EMPIRE_NAMES,
    unit: "kuruş (1 TL = 100)",
    errors: errors.slice(0, 50),
    violations,
    saveRoundTripOk: ok.filter((r) => r.saveOk === 1).length,
    tierReach,
    rejects: { commandsRun: acts, rejectedAfterBlockCheck: rejected, blockedSkips: skips, rate: r4(rejected / Math.max(1, acts)), reasons: reject },
    table,
    macro: { tails, hours: 168, maxSinglePeriodEquityDrop: r4(tailMax), phases: phaseTable },
    offline,
    exploits: meta.exploits,
    simSeconds: meta.simSeconds,
    exploitSeconds: meta.exploitSeconds,
    workers: meta.workers,
  };
}
const avgEq = (rs) => rs.reduce((s, r) => s + r.equity, 0) / Math.max(1, rs.length);
function topGaps(rs) {
  const c = {};
  for (const r of rs) for (const [k, v] of Object.entries(r.gaps ?? {})) (c[k] ??= []).push(v);
  return Object.fromEntries(Object.entries(c).sort((a, b) => b[1].length - a[1].length).slice(0, 4).map(([k, v]) => [k, { runs: v.length, haveMed: stat(v.map((x) => x[0])).med, need: v[0][1] }]));
}

const mn = (k) => (k === null ? "-" : fmt(k / 1e8));
function fmt(v) {
  if (v === null || v === undefined) return "-";
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return Math.round(v / 1e3 * 10) / 10 + "k";
  return String(Math.round(v * 100) / 100);
}

export function renderMarkdown(r) {
  const L = [];
  L.push("# Kurumsal katman ekonomi simülasyonu", "");
  L.push(`Koşu: **${r.runs}** (${r.perStrategy} / strateji), ufuklar (gün): ${r.horizons.join(", ")}; süre: ${r.simSeconds} sn (${r.workers} işçi); açık araması: ${r.exploitSeconds} sn.`);
  L.push(`Para birimi tabloda **mn TL** (özkaynak, değer, kasa); ayrıntı \`qa/empire-simulation.json\`. Değişmez ihlali: **${r.violations}**; kayıt gidiş-dönüş: ${r.saveRoundTripOk}/${r.runs - r.errors.length}.`, "");
  L.push("## Kademe ulaşma (koşu sayısı)", "", "| ufuk | " + [2, 3, 4, 5, 6, 7].map((t) => "K" + t).join(" | ") + " |", "|---|" + "---|".repeat(6));
  for (const d of r.horizons) L.push(`| ${d} g | ` + [2, 3, 4, 5, 6, 7].map((t) => r.tierReach[d][t]).join(" | ") + " |");
  for (const d of r.horizons) {
    L.push("", `## Ufuk ${d} gün`, "", "| strateji | koşu | özkaynak med (min–maks) | değer med | kademe med | kasa med | atıl % | yatırım med | pay yat/op/str/pre % | geri dönüş (basit) | pazar payı med (bps) | rakip | bağlı | mega aşama | darboğaz % |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const s of r.strategies) {
      const t = r.table[s][d];
      if (!t) continue;
      const sp = t.spendShare;
      L.push(`| ${s} | ${t.runs} | ${mn(t.equity.med)} (${mn(t.equity.min)}–${mn(t.equity.max)}) | ${mn(t.value.med)} | ${t.tier.med} | ${mn(t.liquid.med)} | ${Math.round((t.idleShare.med ?? 0) * 100)} | ${mn(t.invested.med)} | ${[sp.yatirim, sp.operasyon, sp.stratejik, sp.prestij].map((x) => Math.round(x * 100)).join("/")} | ${fmt(t.simplePayback.med)} | ${t.share.med} | ${t.rivals.med} | ${t.subs.med} | ${t.megaPhases.med} | ${Math.round((t.tightRatio.mean ?? 0) * 100)} |`);
    }
    L.push("", "Kademe ulaşma günleri (medyan; ulaşan/koşu):", "", "| strateji | K2 | K3 | K4 | K5 | K6 | K7 |", "|---|---|---|---|---|---|---|");
    for (const s of r.strategies) {
      const t = r.table[s][d];
      if (!t) continue;
      L.push(`| ${s} | ` + [2, 3, 4, 5, 6, 7].map((k) => (t.tierDay[k].reached ? `${t.tierDay[k].med} (${t.tierDay[k].reached}/${t.runs})` : "-")).join(" | ") + " |");
    }
  }
  const long = r.horizons.filter((d) => d >= 180);
  for (const d of long) {
    L.push("", `## Harcama seçenekleri tükenmesi, ufuk ${d} gün`, "", "| strateji | tükenen koşu | tükenme günü (med) | uygulanabilir (adet) | uygulanabilir bedel med | kademe kilidi | kalan sonlu yatırım bedeli med | tükenme sonrası kasa x / özkaynak x (med) |", "|---|---|---|---|---|---|---|---|");
    for (const s of r.strategies) {
      const t = r.table[s][d];
      if (!t) continue;
      L.push(`| ${s} | ${t.exhaust.reached}/${t.runs} | ${t.exhaust.day.med ?? "-"} | ${t.opts.applicable.med} | ${mn(t.opts.applicableCost.med)} | ${t.opts.lockedByTier.med} | ${mn(t.opts.finiteLeftCost.med)} | ${t.exhaust.reached ? `${t.exhaust.liquidGrowth.med}x / ${t.exhaust.equityGrowth.med}x (${t.exhaust.daysAfter.med} gün)` : "-"} |`);
    }
  }
  L.push("", "## Kriz ve kurtarma", "", "| strateji | ufuk | krizli koşu | dönem | toparlanan | kaybeden | açık | kilitlenme | kredi | kurtarma | yapılandırma |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const s of r.strategies) for (const d of r.horizons) {
    const t = r.table[s][d];
    if (!t || !t.crisis.episodes) continue;
    const c = t.crisis;
    L.push(`| ${s} | ${d} | ${c.runsWithCrisis}/${t.runs} | ${c.episodes} | ${c.recovered} | ${c.lost} | ${c.stillOpen} | ${c.locked} | ${c.loans} | ${c.rescues} | ${c.restructures} |`);
  }
  L.push("", "## Makro (saatlik izleme, 168 dönem, bot eylemi yok)", "", `İzlenen koşu: ${r.macro.tails}; en büyük tek dönem özkaynak düşüşü: **${(r.macro.maxSinglePeriodEquityDrop * 100).toFixed(2)} %**.`, "", "| faz/olay | dönem | gelir endeksi | özkaynak değişimi / dönem (bps) |", "|---|---|---|---|");
  for (const [k, p] of Object.entries(r.macro.phases).sort((a, b) => b[1].periods - a[1].periods)) L.push(`| ${k} | ${p.periods} | ${p.revIndex} | ${p.equityChangePerPeriodBps} |`);
  L.push("", "## Çevrimdışı", "", `Kontrol edilen koşu: ${r.offline.checked}; 8 saat ve 30 gün sonunda işlenen dönem sayısı eşleşmeyen: **${r.offline.mismatched}**; due zinciri en çok ${r.offline.chain8h.max ?? "-"} / ${r.offline.chain30d.max ?? "-"} komut.`);
  L.push("", "## Komut reddi", "", `Çalışan kurumsal komut: ${r.rejects.commandsRun}; motor engel işlevi serbest dediği halde reddedilen: **${r.rejects.rejectedAfterBlockCheck}** (oran ${r.rejects.rate}).`);
  for (const [k, v] of Object.entries(r.rejects.reasons)) L.push(`- ${k}: ${v}`);
  L.push("", "## Açık araması", "", "| deneme | karar | en iyi net getiri | not |", "|---|---|---|---|");
  for (const e of r.exploits) L.push(`| ${e.id} | ${e.verdict} | ${e.bestNet} | ${e.note} |`);
  L.push("");
  return L.join("\n");
}
