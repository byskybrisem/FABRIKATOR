// Oyun içi bildirim merkezi: yalnızca gerçekleşmiş oyun olaylarından (GameEventBus) ve
// kayıtlı durumdan türetilen uyarılardan beslenir. Sahte olay veya ödül üretmez.
import { items, machines } from "../production/catalog.ts";
import { catalog, customers, day, available, materials, products, WAGE, type Game, type ProductId } from "../workshop.ts";
import type { GameEvent } from "./events.ts";
import { duration, money, moneyDelta } from "../design/format.ts";
import { t } from "../i18n/index.ts";
import { ROUTES } from "./advisor.ts";
import { corpGroup as cg } from "../i18n/corpGroup.ts";
import { activities as act } from "../i18n/activities.ts";
import { intlLocale } from "../i18n/core.ts";
import { engineWorkshop as w } from "../i18n/engineWorkshop.ts";

export type NoticeTone = "good" | "accent" | "bad" | "tech" | "gold" | "neutral";
/** Ses ve titreşim türü; katmanlar bu anahtara göre çalar. */
export type Cue = "start" | "success" | "coin" | "levelUp" | "warning" | "error" | "none";
export type NoticeIcon =
  | "production"
  | "crate"
  | "raw"
  | "truck"
  | "money"
  | "machine"
  | "unlock"
  | "level"
  | "breakdown"
  | "maintenance"
  | "research"
  | "time"
  | "loan";

export type Notice = {
  id: string;
  /** Aynı grup anahtarlı bildirimler birleşir (ör. aynı alımın iki malzemesi). */
  group: string;
  title: string;
  parts: string[];
  tone: NoticeTone;
  icon: NoticeIcon;
  route: string;
  critical: boolean;
  cue: Cue;
  at: number;
  read: boolean;
};

const name = (p: unknown) =>
  typeof p === "string" && p in catalog
    ? catalog[p as ProductId].short
    : typeof p === "string" && Object.hasOwn(items, p)
      ? items[p].name.toLocaleLowerCase(intlLocale())
      : w.notifications.productFallback;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Olay → bildirim. İlerleme olayı bildirim üretmez (ilerleme çubuğu gösterir). */
export function noticeFor(e: GameEvent): Notice | null {
  const base = { id: e.id, group: e.id, at: e.at, read: false, critical: false };
  const d = e.data;
  switch (e.type) {
    case "PRODUCTION_STARTED":
      return {
        ...base,
        title: t.notice.productionStarted,
        parts: [t.notice.productionStartedBody(num(d.units), name(d.product), duration(num(d.readyAt) - e.at))],
        tone: "accent",
        icon: "production",
        route: ROUTES.factory,
        cue: "start",
      };
    case "PRODUCTION_COMPLETED":
      return {
        ...base,
        title: t.notice.productionCompleted,
        parts: [t.notice.productionCompletedBody(num(d.units), name(d.product))],
        tone: "good",
        icon: "crate",
        route: ROUTES.market,
        cue: "success",
      };
    case "MATERIAL_PURCHASED":
      return {
        ...base,
        group: e.rev + ":MATERIAL_PURCHASED",
        title: t.notice.materialPurchased,
        parts: ["+" + num(d.qty) + " " + materials[d.material === "kit" ? "kit" : "board"].name.toLocaleLowerCase(intlLocale())],
        tone: "neutral",
        icon: "raw",
        route: ROUTES.supply,
        cue: "coin",
      };
    case "PRODUCT_DELIVERED":
      return d.channel === "order"
        ? {
            ...base,
            title: t.notice.orderDelivered,
            parts: [t.notice.orderDeliveredBody(num(d.count)), ...(num(d.cash) ? [moneyDelta(num(d.cash)) + " kasaya"] : [])],
            tone: "good",
            icon: "truck",
            route: ROUTES.orders,
            cue: "coin",
          }
        : {
            ...base,
            title: t.notice.sold,
            parts: [t.notice.soldBody(num(d.qty)), ...(num(d.cash) ? [moneyDelta(num(d.cash)) + " kasaya"] : [])],
            tone: "good",
            icon: "money",
            route: ROUTES.finance,
            cue: "coin",
          };
    case "MACHINE_UPGRADED":
      return {
        ...base,
        title: t.notice.upgraded,
        parts: [t.notice.upgradedBody(num(d.level))],
        tone: "tech",
        icon: "machine",
        route: ROUTES.staff,
        cue: "levelUp",
      };
    case "FACTORY_UNLOCKED":
      return {
        ...base,
        title: t.notice.unlocked,
        parts: [typeof d.name === "string" ? d.name : String(d.line)],
        tone: "gold",
        icon: "unlock",
        route: ROUTES.production,
        cue: "levelUp",
      };
    case "LEVEL_UP":
      return {
        ...base,
        title: t.notice.levelUp,
        parts: [t.notice.levelUpBody(num(d.level))],
        tone: "gold",
        icon: "level",
        route: ROUTES.tasks,
        cue: "levelUp",
      };
    case "MACHINE_BREAKDOWN":
      return {
        ...base,
        critical: true,
        title: t.notice.breakdown,
        parts: [t.notice.breakdownBody],
        tone: "bad",
        icon: "breakdown",
        route: ROUTES.factory,
        cue: "error",
      };
    case "MACHINE_REPAIRED":
      return {
        ...base,
        title: t.notice.repaired,
        parts: [t.notice.repairedBody],
        tone: "good",
        icon: "maintenance",
        route: ROUTES.factory,
        cue: "success",
      };
    case "RESEARCH_STARTED":
    case "RESEARCH_COMPLETED":
      return {
        ...base,
        title: e.type === "RESEARCH_STARTED" ? t.notice.researchStarted : t.notice.researchCompleted,
        parts: [String(d.topic ?? d.machine ?? "")].filter(Boolean),
        tone: "tech",
        icon: "research",
        route: ROUTES.factory,
        cue: e.type === "RESEARCH_STARTED" ? "start" : "success",
      };
    // Kurumsal katman. Kademe atlama belirgin kutlamadır: altın ton, "levelUp" ipucu (ses + başarı titreşimi).
    case "TIER_UP":
      return { ...base, title: cg.notice.tierUp, parts: [cg.notice.tierUpBody(num(d.tier), String(d.name ?? ""))], tone: "gold", icon: "level", route: ROUTES.corp, cue: "levelUp" };
    case "BUILD_COMPLETED": {
      const kind = String(d.kind ?? "");
      const route = kind === "parcel" ? ROUTES.land : kind === "energy" ? ROUTES.energy : kind === "research" || kind === "prestige" ? ROUTES.growth : ROUTES.facilities;
      return { ...base, group: e.rev + ":BUILD_COMPLETED", title: cg.notice.buildDone, parts: [cg.notice.buildDoneBody(cg.notice.buildKind[kind] ?? w.notifications.buildFallback)], tone: "good", icon: "machine", route, cue: "success" };
    }
    case "COMPANY_ACQUIRED":
      return { ...base, title: cg.notice.acquired, parts: [cg.notice.acquiredBody(String(d.name ?? ""))], tone: "gold", icon: "unlock", route: ROUTES.holding, cue: "levelUp" };
    case "CONTRACT_COMPLETED":
      return { ...base, title: cg.notice.contractDone, parts: [cg.notice.contractDoneBody(String(d.client ?? ""))], tone: "good", icon: "truck", route: ROUTES.trade, cue: "success" };
    case "CONTRACT_SHORT":
      return { ...base, title: cg.notice.contractShort, parts: [cg.notice.contractShortBody(String(d.client ?? ""))], tone: "bad", icon: "time", route: ROUTES.trade, cue: "error" };
    case "TENDER_WON":
      return { ...base, title: cg.notice.tenderWon, parts: [cg.notice.tenderWonBody], tone: "gold", icon: "level", route: ROUTES.trade, cue: "levelUp" };
    case "TENDER_LOST":
      return { ...base, title: cg.notice.tenderLost, parts: [cg.notice.tenderLostBody], tone: "neutral", icon: "time", route: ROUTES.trade, cue: "error" };
    case "MEGA_PHASE_COMPLETED":
      return { ...base, title: cg.notice.megaPhase, parts: [cg.notice.megaPhaseBody(String(d.name ?? ""), num(d.phase))], tone: "tech", icon: "machine", route: ROUTES.megas, cue: "success" };
    case "MEGA_COMPLETED":
      return { ...base, title: cg.notice.megaDone, parts: [cg.notice.megaDoneBody(String(d.name ?? ""))], tone: "gold", icon: "level", route: ROUTES.megas, cue: "levelUp" };
    case "ECONOMY_EVENT_STARTED":
      return { ...base, title: cg.notice.economy, parts: [String(d.label ?? "")].filter(Boolean), tone: "accent", icon: "money", route: ROUTES.economy, cue: "start" };
    case "CRISIS_WARNING":
      return { ...base, critical: true, title: cg.notice.crisis, parts: [cg.notice.crisisBody(num(d.cover) >= 0 ? num(d.cover) : null)], tone: "bad", icon: "loan", route: ROUTES.reports, cue: "warning" };
    case "AUCTION_WON":
      return { ...base, title: act.notice.auctionWon, parts: [act.notice.auctionWonBody(machines[String(d.machine)]?.name ?? "Makine")], tone: "gold", icon: "machine", route: "/pazar", cue: "levelUp" };
    case "AUCTION_LOST":
      return { ...base, title: act.notice.auctionLost, parts: [act.notice.auctionLostBody], tone: "neutral", icon: "time", route: "/pazar", cue: "error" };
    case "FAIR_RESULT":
      return { ...base, title: act.notice.fairResult, parts: [act.notice.fairResultBody(num(d.rank), num(d.field), num(d.prize) > 0 ? money(num(d.prize)) : "")], tone: num(d.rank) <= 3 ? "gold" : "neutral", icon: "level", route: "/fuar", cue: num(d.rank) <= 3 ? "levelUp" : "success" };
    case "AUDIT_CLOSED":
      return { ...base, title: act.notice.auditClosed, parts: [act.notice.auditClosedBody(num(d.score))], tone: num(d.score) >= 70 ? "good" : "accent", icon: "maintenance", route: ROUTES.events, cue: "success" };
    default:
      return null;
  }
}

/** Kayıtlı durumdan türetilen, çözülene kadar duran uyarılar (saklanmaz, her an yeniden hesaplanır). */
export function alerts(g: Game, now: number): Notice[] {
  const today = day(g, now);
  const out: Notice[] = [];
  const mk = (id: string, title: string, parts: string[], icon: NoticeIcon, route: string): Notice => ({
    id: "alert:" + id,
    group: "alert:" + id,
    title,
    parts,
    tone: "bad",
    icon,
    route,
    critical: true,
    cue: "warning",
    at: now,
    read: false,
  });
  for (const o of g.orders)
    if (o.dueDay === today) {
      const missing = o.qty - o.reserved - available(g, o.product);
      if (missing > 0)
        out.push(mk("due:" + o.id, t.notice.dueToday(customers[o.customer].name), [t.notice.dueTodayBody(missing)], "time", ROUTES.orders));
    }
  if (g.loans.some((l) => l.missed > 0)) out.push(mk("loan", t.notice.missedLoan, [t.notice.missedLoanBody], "loan", ROUTES.bank));
  const wages = g.staff * WAGE;
  const sellable = products.some((p) => available(g, p) > 0);
  if (g.staff && g.cash + g.bank < wages && !sellable)
    out.push(mk("cash", t.notice.lowCash, [t.notice.lowCashBody(money(wages))], "money", ROUTES.bank));
  return out;
}

export const noticeBody = (n: Pick<Notice, "parts">) => n.parts.join(", ");

/**
 * Bildirim listesi: aynı kimlik bir kez eklenir, aynı grup birleşir, en fazla `limit`
 * kayıt tutulur. Değişmez (immutable) güncelleme; React durumu olarak kullanılabilir.
 */
export class NoticeLog {
  readonly items: readonly Notice[];
  readonly limit: number;
  constructor(items: readonly Notice[] = [], limit = 40) {
    this.items = items.slice(0, limit);
    this.limit = limit;
  }
  /** Yeni bildirim; eklenmediyse (tekrar) aynı nesne döner. */
  add(n: Notice): NoticeLog {
    if (this.items.some((x) => x.id === n.id)) return this;
    const same = this.items.findIndex((x) => x.group === n.group);
    if (same >= 0) {
      const old = this.items[same];
      const merged = { ...old, parts: [...old.parts, ...n.parts], read: false, at: n.at, id: old.id };
      return new NoticeLog([merged, ...this.items.filter((_, i) => i !== same)], this.limit);
    }
    return new NoticeLog([n, ...this.items], this.limit);
  }
  read(id: string) {
    return new NoticeLog(
      this.items.map((x) => (x.id === id ? { ...x, read: true } : x)),
      this.limit,
    );
  }
  readAll() {
    return new NoticeLog(
      this.items.map((x) => (x.read ? x : { ...x, read: true })),
      this.limit,
    );
  }
  get unread() {
    return this.items.filter((x) => !x.read).length;
  }
  toJSON() {
    return this.items;
  }
  static parse(raw: string | null, limit = 40) {
    try {
      const v = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(v)) return new NoticeLog([], limit);
      const ok = v.filter(
        (x): x is Notice =>
          x && typeof x.id === "string" && typeof x.title === "string" && Array.isArray(x.parts) && typeof x.route === "string",
      );
      return new NoticeLog(ok, limit);
    } catch {
      return new NoticeLog([], limit);
    }
  }
}
