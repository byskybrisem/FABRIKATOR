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
export const RIVAL_NAMES = ["Kuzey Makine", "Demirhan Ticaret", "Anadolu Sanayi", "Yıldız Hurda", "Boğaz Metal", "Ege Üretim"];
