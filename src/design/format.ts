// Sayı, para ve süre biçimleri. Tutarlar kuruş, süreler milisaniyedir.
// Biçim etkin dile uyar (Intl); para simgesi her dilde ₺ kalır, kur dönüşümü yapılmaz.
// Kısaltma ve süre birimleri çeviri dosyasından (`units.*`) gelir.
import { intlLocale, translate } from "../i18n/core.ts";

/** Oyun parasının simgesi: dilden bağımsız, yalnız gösterim. */
export const CURRENCY_SYMBOL = "₺";

const cache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number) {
  const locale = intlLocale();
  const key = locale + "|" + min + "|" + max;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max });
    cache.set(key, f);
  }
  return f;
}
const dec = (digits: number) => nf(0, digits);
const int = () => nf(0, 0);

/** Kısaltma basamakları: trilyon, milyar, milyon. */
const UNITS: [number, string][] = [
  [1e12, "units.trillion"],
  [1e9, "units.billion"],
  [1e6, "units.million"],
];

/** Tam para gösterimi (tr: ₺150.000 / ₺450,5 · en: ₺150,000 / ₺450.5). */
export const money = (kurus: number) => {
  const tl = kurus / 100;
  return (tl < 0 ? "-" : "") + CURRENCY_SYMBOL + dec(2).format(Math.abs(tl));
};

/**
 * Kısa para gösterimi: 1 milyon liradan büyük tutarlar kısaltılır (₺1,25 Mn / ₺1.25 M).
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
      return prefix + CURRENCY_SYMBOL + dec(digits).format(v) + " " + translate(unit);
    }
  return prefix + CURRENCY_SYMBOL + (abs >= 1000 ? int() : dec(2)).format(abs);
}

/** İşaretli para hareketi (+₺500 / −₺1.200). */
export const moneyDelta = (kurus: number) =>
  kurus === 0 ? money(0) : moneyShort(kurus, { sign: true });

/** Adet ve sayılar (1.250 / 1,250). Çok büyükse kısaltılır (12,5 Mn). */
export function count(n: number) {
  const abs = Math.abs(n);
  for (const [size, unit] of UNITS)
    if (abs >= size) return dec(abs / size >= 10 ? 1 : 2).format(n / size) + " " + translate(unit);
  return int().format(n);
}

/** Yüzde: tr "%25", en "25%". */
export const percent = (ratio: number) => translate("fmt.percent", { value: int().format(Math.round(ratio * 100)) });

/** Kalan süre: tr 45 sn · 2 dk 05 sn · 1 sa 04 dk; en 45 s · 2 m 05 s · 1 h 04 m. */
export function duration(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  const [H, M, S] = [translate("units.hourShort"), translate("units.minuteShort"), translate("units.secondShort")];
  if (h) return h + " " + H + " " + pad(m) + " " + M;
  if (m) return m + " " + M + " " + pad(s) + " " + S;
  return s + " " + S;
}

/** Saat:dakika:saniye sayaç biçimi (00:45 / 02:05 / 1:04:10). Dilden bağımsız. */
export function clock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s);
}
