// Düz şablonla anlatılamayan (koşullu) parametreli iletiler. Her biri JSON'daki alt anahtarları
// seçer; böylece çeviri dosyalarında yine yalnız düz metin ve {{değişken}} bulunur.
// Anahtar: "<ad alanı>.<yol>"; argüman sırası `_params.json`'dadır.
import { intlLocale, translate } from "./core.ts";

type Fn = (...args: never[]) => string;

export const overrides: Record<string, Fn> = {
  "ui.net.item.trend": ((pct: number) =>
    translate(pct >= 0 ? "ui:net.item.trendUp" : "ui:net.item.trendDown", { pct: Math.abs(pct) })) as Fn,
  "ui.net.item.sellBtn": ((n: number) => (n ? translate("ui:net.item.sellBtnN", { n }) : translate("ui:net.item.sellBtnNone"))) as Fn,
  "ui.net.supply.stockSub": ((reserved: number, quality: number) =>
    reserved ? translate("ui:net.supply.stockSubReserved", { quality, reserved }) : translate("ui:net.supply.stockSubBase", { quality })) as Fn,
  "activities.notice.fairResultBody": ((rank: number, field: number, prize: string) =>
    prize ? translate("activities:notice.fairResultBodyPrize", { rank, field, prize }) : translate("activities:notice.fairResultBodyPlain", { rank, field })) as Fn,
  "corpGroup.notice.crisisBody": ((cover: number | null) =>
    cover === null ? translate("corpGroup:notice.crisisBodyNone") : translate("corpGroup:notice.crisisBodyCover", { cover })) as Fn,
  "corpGroup.rivals.stakePct": ((n: number) => translate("corpGroup:rivals.stakePctFmt", { value: n.toLocaleString(intlLocale()) })) as Fn,
  "corpGroup.holding.sellText": ((name: string, proceeds: string, book: string, gain: boolean) =>
    translate(gain ? "corpGroup:holding.sellTextGain" : "corpGroup:holding.sellTextLoss", { name, proceeds, book })) as Fn,
};
