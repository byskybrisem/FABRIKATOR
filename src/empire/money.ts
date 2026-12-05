// Büyük tutarlar için güvenli kuruş aritmetiği. Bütün para değerleri kuruş cinsinden tam sayıdır.
// Number.MAX_SAFE_INTEGER ≈ 9·10^15 kuruş (≈ 90 trilyon TL). Kurumsal katmandaki en büyük hedefler
// (sanayi imparatorluğu ≈ 1,5 trilyon TL = 1,5·10^14 kuruş) bu sınırın çok altındadır; ancak
// "tutar × oran" çarpımları sınırı aşabilir. Bu yüzden çarpma-bölme `mulDiv` ile yapılır.

/** Kayıtta kabul edilen en büyük tek para değeri (40 trilyon TL). Bunun üstü bozuk kayıt sayılır. */
export const MONEY_MAX = 4_000_000_000_000_000;

const SAFE = Number.MAX_SAFE_INTEGER;

/** floor(a × b / d), tam sayılarla ve hassasiyet kaybı olmadan. a, b, d tam sayı; d > 0. */
export function mulDiv(a: number, b: number, d: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(d) || d <= 0)
    throw new Error("Geçersiz para hesabı.");
  const p = a * b;
  if (Math.abs(p) <= SAFE) return Math.floor(p / d);
  const q = (BigInt(a) * BigInt(b)) / BigInt(d);
  // BigInt bölmesi sıfıra doğru yuvarlar; negatif sonuçlarda floor'a çevir.
  const exact = BigInt(a) * BigInt(b) === q * BigInt(d);
  const v = q < 0n && !exact ? q - 1n : q;
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error("Tutar sayısal sınırı aşıyor.");
  return n;
}

/** Baz puanla çarpım: floor(a × bps / 10000). */
export const bps = (a: number, b: number) => mulDiv(a, b, 10_000);

/** Kayan noktalı çarpanı (ör. 1,15) kuruşa uygular; sonuç tam sayı ve güvenli aralıkta. */
export function scale(a: number, f: number): number {
  if (!Number.isFinite(f)) throw new Error("Geçersiz çarpan.");
  return mulDiv(a, Math.round(f * 1_000_000), 1_000_000);
}

/** Toplama; sonuç güvenli aralıkta değilse hata (sessiz hassasiyet kaybı yerine). */
export function add(...xs: number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  if (!Number.isSafeInteger(s)) throw new Error("Tutar sayısal sınırı aşıyor.");
  return s;
}

/** Geçerli bir para değeri mi: güvenli tam sayı, 0 ≤ v ≤ MONEY_MAX. */
export const isMoney = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= MONEY_MAX;

/** İşaretli para değeri (dönem kârı gibi): |v| ≤ MONEY_MAX. */
export const isSignedMoney = (v: unknown): v is number => Number.isSafeInteger(v) && Math.abs(v as number) <= MONEY_MAX;

/** Gelir eklerken üst sınır: kasa MONEY_MAX'ı aşamaz (taşma yerine fazla gelir kesilir). */
export const room = (current: number) => Math.max(0, MONEY_MAX - current);
