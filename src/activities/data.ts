import { translate } from "../i18n/core.ts";

/** İkinci el makine servis bedeli bölücüsü. */
export const USED_SERVICE_DIV = 2000;
/** Bakım takviyesi etkinken aşınma yüzdesi. */
export const BOOST_WEAR_PCT = 85;

export type GradeSpec = { w: number; wear: [number, number]; life: [number, number]; risk: [number, number]; defect: number; factor: number };
/** İkinci el sınıfları: ağırlık, aşınma (binde), ömür (parti), risk (baz puan), gizli kusur yüzdesi, fiyat çarpanı (yüzde). */
export const GRADES: Record<"A" | "B" | "C" | "D", GradeSpec> = {
  A: { w: 20, wear: [50, 200], life: [300, 500], risk: [20, 80], defect: 0, factor: 78 },
  B: { w: 35, wear: [200, 400], life: [180, 320], risk: [80, 200], defect: 15, factor: 62 },
  C: { w: 30, wear: [400, 600], life: [90, 200], risk: [200, 450], defect: 30, factor: 47 },
  D: { w: 15, wear: [600, 800], life: [30, 110], risk: [450, 900], defect: 50, factor: 32 },
};
export const GRADE_IDS = ["A", "B", "C", "D"] as const;
/** Muayene bedeli: yeni fiyatın bu yüzdesi (en az 1 TL = 100 kuruş). */
export const INSPECT_PCT = 2;
export const INSPECT_MIN = 100;
export const START_BID_PCT = 35;
export const BID_STEP_PCT = 5;
export const VOUCHER_PCT = 50;
export const LOSS_REP = 2;
/** Rakip adları: dizi şekli sabit, her öğe okunduğunda etkin dilde çevrilir. */
const lazyNames = (group: string, n: number): string[] => {
  const a = Array.from({ length: n }, () => "");
  for (let i = 0; i < n; i++) Object.defineProperty(a, i, { get: () => translate(`engineProduction:rivals.${group}.${i}`), enumerable: true, configurable: true });
  return a;
};
export const RIVAL_NAMES = lazyNames("used", 6);

// ── Fuar ────────────────────────────────────────────────────────────────────────
export const FAIR_DAYS = 3;
export const FAIR_THEMES = ["dayaniklilik", "ekonomik", "inovasyon", "kalite", "genel"] as const;
export type FairTheme = (typeof FAIR_THEMES)[number];
export const FAIR_CRITERIA = ["quality", "durability", "cost", "innovation", "reliability"] as const;
export type FairCriterion = (typeof FAIR_CRITERIA)[number];
export const FAIR_WEIGHTS: Record<FairTheme, Record<FairCriterion, number>> = {
  dayaniklilik: { durability: 45, reliability: 25, quality: 15, cost: 10, innovation: 5 },
  ekonomik: { cost: 50, reliability: 20, quality: 15, durability: 10, innovation: 5 },
  inovasyon: { innovation: 50, quality: 20, reliability: 10, cost: 10, durability: 10 },
  kalite: { quality: 45, durability: 20, reliability: 20, innovation: 10, cost: 5 },
  genel: { quality: 20, durability: 20, cost: 20, innovation: 20, reliability: 20 },
};
/** Seviye 1 bütçe kademeleri (TL); seviye 2 ×5, seviye 3 ×25. */
export const FAIR_BUDGET_TL = [15_000, 30_000, 60_000, 100_000];
export const FAIR_LEVEL_MULT = [1, 5, 25];
export const FAIR_RIVALS = 4;
export const FAIR_SALVAGE_PCT = 20;
/** Ödül çarpanı (x10): 1. sıra 3,0 x ikinci kademe bütçe, 2. 1,0, 3. 0,5. */
export const FAIR_PRIZE_X10 = [0, 30, 10, 5];
export const FAIR_REP = [0, 6, 4, 2];
export const FAIR_RIVAL_NAMES = lazyNames("fair", 6);

// ── Denetim ─────────────────────────────────────────────────────────────────────
export const AUDIT_POINTS = 6;
export const AUDIT_ACTIONS = 3;
export const AUDIT_MAX_FINDINGS = 8;
export const AUDIT_BUDGET_MIN = 500_000;
export const AUDIT_BUDGET_MAX = 5_000_000;
export const AUDIT_WEAR_FIX = 400;
export const AUDIT_WEAR_PENALTY = 150;
export const AUDIT_PASS_SCORE = 70;
