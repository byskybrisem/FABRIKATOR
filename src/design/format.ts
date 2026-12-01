// Sayı, para ve süre biçimleri. Tutarlar kuruş, süreler milisaniyedir.
// Yerel ayar tek yerden gelir; ileride 12 dil için yalnızca `LOCALE` ve sözlük değişir.
export const LOCALE = "tr-TR";

const full = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const whole = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const dec = (digits: number) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: digits });
const int = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

/** Kısaltma basamakları: bin, milyon, milyar, trilyon. */
const UNITS: [number, string][] = [
  [1e12, "Tr"],
  [1e9, "Mr"],
  [1e6, "Mn"],
];

/** Tam para gösterimi (₺150.000 / ₺450,50). */
export const money = (kurus: number) => full.format(kurus / 100);

/**
 * Kısa para gösterimi: 1 milyon liradan büyük tutarlar kısaltılır (₺1,25 Mn).
 * Küçük tutarlarda kuruş yuvarlanır. `sign` artı işaretini de gösterir.
 */
export function moneyShort(kurus: number, opts: { sign?: boolean } = {}) {
  const tl = kurus / 100;
  const abs = Math.abs(tl);
  const prefix = tl < 0 ? "−" : opts.sign && tl > 0 ? "+" : "";
  for (const [size, unit] of UNITS)
    if (abs >= size) {
      const v = abs / size;
      const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2;
      return prefix + "₺" + dec(digits).format(v) + " " + unit;
    }
  return prefix + (abs >= 1000 ? whole.format(abs) : full.format(abs));
}

/** İşaretli para hareketi (+₺500 / −₺1.200). */
export const moneyDelta = (kurus: number) =>
  kurus === 0 ? money(0) : moneyShort(kurus, { sign: true });

/** Adet ve sayılar (1.250). Çok büyükse kısaltılır (12,5 Mn). */
export function count(n: number) {
  const abs = Math.abs(n);
  for (const [size, unit] of UNITS)
    if (abs >= size) return dec(abs / size >= 10 ? 1 : 2).format(n / size) + " " + unit;
  return int.format(n);
}

export const percent = (ratio: number) => "%" + int.format(Math.round(ratio * 100));

/** Kalan süre: 45 sn · 2 dk 05 sn · 1 sa 04 dk. */
export function duration(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  if (h) return h + " sa " + pad(m) + " dk";
  if (m) return m + " dk " + pad(s) + " sn";
  return s + " sn";
}

/** Saat:dakika:saniye sayaç biçimi (00:45 / 02:05 / 1:04:10). */
export function clock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s);
}
