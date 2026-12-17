// Ses yönetmeni: oyun olayı, komut sonucu, ekran ve fabrika durumu → hangi ses.
// Saf işlevler; React/expo bilmez (Node'da test edilir). Sesler yalnız gerçekleşmiş
// olaylardan ve kayıtlı durumdan türetilir: sahte olay üretilmez.
import type { Command, Game } from "../workshop.ts";
import type { GameEvent } from "../game/events.ts";
import type { FactorySnapshot } from "../game/factoryState.ts";
import { loopsFor, oneShots } from "../game/soundscape.ts";
import { SHOTS, type LoopId, type MusicId, type SoundId } from "./catalog.ts";

/**
 * Ses olayları. İhale (TENDER_*) kurumsal katmanla gerçek oldu: kayıt farkından (events.ts) ve
 * `tenderBid` komutundan çalar. Henüz üreticisi olmayan olaylar `PLANNED_EVENTS`'te listelenir.
 */
export const AUDIO_EVENTS = [
  "MONEY_EARNED",
  "MONEY_EARNED_BIG",
  "MONEY_SPENT",
  "OFFER_NEW",
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
  "OFFER_COUNTERED",
  "ORDER_SHIPPED",
  "DELIVERY_SUCCESS",
  "DELIVERY_LATE",
  "TENDER_SUBMITTED",
  "TENDER_WON",
  "TENDER_LOST",
  "RESEARCH_STARTED",
  "RESEARCH_COMPLETED",
  "MACHINE_PURCHASED",
  "FACTORY_EXPANDED",
  "LEVEL_UP",
  "FEATURE_UNLOCKED",
  "MISSION_COMPLETED",
  "DAILY_REWARD",
  "PURCHASE_SUCCESS",
  "ACTION_FAILED",
  "CRITICAL_ALERT",
  "NOTIFICATION",
  "UI_TAP",
  "UI_TOGGLE",
  "UI_BACK",
  "UI_OPEN",
  "UI_ERROR",
  "MACHINE_STARTED",
  "MACHINE_STOPPED",
  "PRODUCTION_COMPLETED",
  "MACHINE_BREAKDOWN",
  "MACHINE_REPAIRED",
  "WAREHOUSE_LOAD",
  "PRESS_HIT",
] as const;
export type AudioEvent = (typeof AUDIO_EVENTS)[number];

/** Henüz oyunda olmayan mekanikler: ses tanımlı, üretici yok. Şu an böyle bir olay kalmadı. */
export const PLANNED_EVENTS: readonly AudioEvent[] = [];

export const EVENT_SOUND: Record<AudioEvent, SoundId> = {
  MONEY_EARNED: "coin_small",
  MONEY_EARNED_BIG: "coin_big",
  MONEY_SPENT: "coin_spend",
  OFFER_NEW: "offer_new",
  OFFER_ACCEPTED: "offer_accept",
  OFFER_DECLINED: "offer_decline",
  OFFER_COUNTERED: "offer_accept",
  ORDER_SHIPPED: "order_ship",
  DELIVERY_SUCCESS: "delivery_success",
  DELIVERY_LATE: "delivery_late",
  TENDER_SUBMITTED: "offer_accept",
  TENDER_WON: "level_up",
  TENDER_LOST: "delivery_late",
  RESEARCH_STARTED: "research_start",
  RESEARCH_COMPLETED: "research_complete",
  MACHINE_PURCHASED: "machine_buy",
  FACTORY_EXPANDED: "factory_expand",
  LEVEL_UP: "level_up",
  FEATURE_UNLOCKED: "unlock",
  MISSION_COMPLETED: "mission_complete",
  DAILY_REWARD: "daily_reward",
  PURCHASE_SUCCESS: "purchase_success",
  ACTION_FAILED: "action_fail",
  CRITICAL_ALERT: "critical_alert",
  NOTIFICATION: "notify",
  UI_TAP: "ui_tap",
  UI_TOGGLE: "ui_toggle",
  UI_BACK: "ui_back",
  UI_OPEN: "ui_open",
  UI_ERROR: "ui_error",
  MACHINE_STARTED: "machine_start",
  MACHINE_STOPPED: "machine_stop",
  PRODUCTION_COMPLETED: "production_done",
  MACHINE_BREAKDOWN: "machine_break",
  MACHINE_REPAIRED: "machine_repair",
  WAREHOUSE_LOAD: "warehouse_load",
  PRESS_HIT: "press_hit",
};

/** Bu tutar (kuruş) ve üstü kazanç "büyük kazanç" sesiyle kutlanır (15.000 TL). */
export const BIG_MONEY = 1_500_000;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** GameEventBus olayı → ses olayları. İlerleme olayı ses çıkarmaz. */
export function eventSounds(e: GameEvent): AudioEvent[] {
  const d = e.data;
  switch (e.type) {
    case "PRODUCTION_STARTED":
      return ["MACHINE_STARTED"];
    case "PRODUCTION_COMPLETED":
      return ["PRODUCTION_COMPLETED"];
    case "MATERIAL_PURCHASED":
      return ["MONEY_SPENT"];
    case "PRODUCT_DELIVERED":
      if (d.channel === "order") return ["DELIVERY_SUCCESS"];
      return [num(d.cash) >= BIG_MONEY ? "MONEY_EARNED_BIG" : "MONEY_EARNED"];
    case "MACHINE_UPGRADED":
      return ["MACHINE_PURCHASED"];
    case "FACTORY_UNLOCKED":
      // Ürün hattı açılışı (ad alanı var) ile yeni sanayi parseli (fabrika genişlemesi) ayrılır.
      return [typeof d.name === "string" ? "FEATURE_UNLOCKED" : "FACTORY_EXPANDED"];
    case "LEVEL_UP":
      return ["LEVEL_UP"];
    case "MACHINE_BREAKDOWN":
      return ["MACHINE_BREAKDOWN"];
    case "MACHINE_REPAIRED":
      return ["MACHINE_REPAIRED"];
    case "RESEARCH_STARTED":
      return ["RESEARCH_STARTED"];
    case "RESEARCH_COMPLETED":
      return ["RESEARCH_COMPLETED"];
    // Kurumsal katman: mevcut ses kataloğundan.
    case "TIER_UP":
    case "MEGA_COMPLETED":
      return ["LEVEL_UP"];
    case "BUILD_COMPLETED":
    case "MEGA_PHASE_COMPLETED":
      return ["FACTORY_EXPANDED"];
    case "COMPANY_ACQUIRED":
      return ["MISSION_COMPLETED"];
    case "CONTRACT_COMPLETED":
      return ["DELIVERY_SUCCESS"];
    case "CONTRACT_SHORT":
      return ["DELIVERY_LATE"];
    case "TENDER_WON":
      return ["TENDER_WON"];
    case "TENDER_LOST":
      return ["TENDER_LOST"];
    case "ECONOMY_EVENT_STARTED":
      return ["NOTIFICATION"];
    case "CRISIS_WARNING":
      return ["CRITICAL_ALERT"];
    // Etkinlikler: mevcut ses kataloğundan.
    case "AUCTION_WON":
      return ["TENDER_WON"];
    case "AUCTION_LOST":
      return ["TENDER_LOST"];
    case "FAIR_RESULT":
      return num(d.rank) >= 1 && num(d.rank) <= 3 ? ["RESEARCH_COMPLETED"] : ["NOTIFICATION"];
    case "AUDIT_FIXED":
      return ["MACHINE_REPAIRED"];
    case "AUDIT_CLOSED":
      return ["NOTIFICATION"];
    default:
      return [];
  }
}

/**
 * Oyuncu komutunun sesi. Başarılı komutların çoğu zaten kayıt farkından olay üretir
 * (eventSounds); burada yalnız olay üretmeyen komutlar seslendirilir.
 */
export function commandSound(cmd: Command, ok: boolean): AudioEvent | null {
  if (!ok) return "ACTION_FAILED";
  switch (cmd) {
    case "accept":
      return "OFFER_ACCEPTED";
    case "decline":
      return "OFFER_DECLINED";
    case "counter":
      return "OFFER_COUNTERED";
    case "deliver":
      return "ORDER_SHIPPED";
    case "reserve":
      return "WAREHOUSE_LOAD";
    case "reward":
      return "MISSION_COMPLETED";
    case "plantStart":
      return "MACHINE_STARTED";
    case "plantService":
      return "MACHINE_REPAIRED";
    case "plantResearch":
      return "RESEARCH_STARTED";
    case "tenderBid":
    case "actBid":
    case "actWait":
      return "TENDER_SUBMITTED";
    case "actMarketBuy":
      return "MACHINE_PURCHASED";
    case "offerAccept":
      return "OFFER_ACCEPTED";
    case "offerCounter":
      return "OFFER_COUNTERED";
    case "offerDecline":
      return "OFFER_DECLINED";
    case "borrow":
    case "withdraw":
    case "shareSell":
    case "salvage":
      return "MONEY_EARNED";
    case "repay":
    case "deposit":
    case "shareBuy":
      return "MONEY_SPENT";
    default:
      return null;
  }
}

export type GrantKind = "iap" | "ad" | "daily";
export function grantSound(source: GrantKind): AudioEvent {
  return source === "iap" ? "PURCHASE_SUCCESS" : source === "daily" ? "DAILY_REWARD" : "MONEY_EARNED_BIG";
}

/**
 * Kayıt farkından gelen, olay hattında bulunmayan durumlar: yeni iş teklifi ve süresi
 * geçip ceza ile iptal edilen sipariş (geciken teslimat).
 */
export function stateSounds(prev: Game | null, next: Game): AudioEvent[] {
  if (!prev || next.rev <= prev.rev) return [];
  const out: AudioEvent[] = [];
  const before = new Set((prev.offers ?? []).map((o) => o.id));
  if ((next.offers ?? []).some((o) => !before.has(o.id))) out.push("OFFER_NEW");
  if (num(next.penalties) > num(prev.penalties)) out.push("DELIVERY_LATE");
  return out;
}

/** Ardışık fabrika görünümlerinden makine tek seferlik sesleri (sanayi hatları). */
export function machineShots(prev: FactorySnapshot | null, next: FactorySnapshot): AudioEvent[] {
  const map = { complete: "PRODUCTION_COMPLETED", press: "PRESS_HIT", forklift: "WAREHOUSE_LOAD" } as const;
  return oneShots(prev, next).map((k) => map[k]);
}

/** Aynı anda gelen olaylardan en önemli `max` tanesi (aynı ses bir kez). */
export function pickEvents(list: AudioEvent[], max = 2): AudioEvent[] {
  const seen = new Set<SoundId>();
  return [...list]
    .sort((a, b) => SHOTS[EVENT_SOUND[b]].priority - SHOTS[EVENT_SOUND[a]].priority)
    .filter((e) => {
      const s = EVENT_SOUND[e];
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    })
    .slice(0, max);
}

// ------------------------------------------------------------ ekran sahnesi
export type Scene = {
  music: MusicId;
  /** Fabrika ortamı seviyesi (0: kapalı). */
  ambience: number;
  /** Makine döngüleri seviyesi (0: kapalı; yalnız üretim sahnesi görünen ekranlarda). */
  machines: number;
};

const FLOOR = new Set(["/", "/uretim", "/fabrikam", "/depo", "/urun"]);

export function sceneFor(path: string, menuOpen: boolean): Scene {
  if (menuOpen) return { music: "main", ambience: 0.45, machines: 0 };
  const p = (path || "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (p === "/") return { music: "main", ambience: 1, machines: 1 };
  if (p === "/sanayi") return { music: "heavy", ambience: 1, machines: 0.9 };
  if (FLOOR.has(p)) return { music: "main", ambience: 0.6, machines: 0.45 };
  return { music: "office", ambience: 0, machines: 0 };
}

/** Sektör → makine döngüsü (sentezlenen makine tınısı sektörün makinesine göre). */
export const SECTOR_LOOP: Record<string, LoopId> = {
  textile: "loop_motor",
  plastics: "loop_hydraulic",
  food: "loop_conveyor",
  fashion: "loop_motor",
  metal: "loop_hydraulic",
  building: "loop_hydraulic",
  electronics: "loop_robot",
  automotive: "loop_metal",
};

export const MACHINE_LOOPS: LoopId[] = ["loop_motor", "loop_conveyor", "loop_saw", "loop_metal", "loop_hydraulic", "loop_robot", "loop_alarm"];

/**
 * Yalnız gerçekten çalışan makinelerin döngüleri: atölyede iş varsa kesim + bant; sanayide
 * çalışan (arızasız) her hat kendi makine sesini açar. Aynı tür hat çoğaldıkça ses biraz artar.
 * Arıza varsa ikaz döngüsü. Sahne makine göstermiyorsa (ofis ekranları) hiçbiri çalmaz.
 */
export function machineLoops(s: FactorySnapshot | null, scene: Scene, prefs: { ambience: boolean; sound: boolean }, active: boolean): Partial<Record<LoopId, number>> {
  const out: Partial<Record<LoopId, number>> = {};
  if (!s || scene.machines <= 0) return out;
  const gate = loopsFor(s, prefs, active);
  if (gate.workshop) {
    out.loop_saw = scene.machines;
    out.loop_conveyor = scene.machines * 0.7;
  }
  if (gate.industry) {
    const count = new Map<LoopId, number>();
    for (const p of s.plants) {
      if (!p.running || p.broken) continue;
      const id = SECTOR_LOOP[p.id] ?? "loop_motor";
      count.set(id, (count.get(id) ?? 0) + 1);
    }
    for (const [id, c] of count) out[id] = Math.max(out[id] ?? 0, scene.machines * Math.min(1, 0.7 + 0.15 * (c - 1)));
  }
  if (gate.alarm) out.loop_alarm = Math.max(0.6, scene.machines);
  return out;
}
