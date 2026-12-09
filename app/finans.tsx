// Finans: net kâr, gelir–gider dağılımı, varlık–borç yapısı ve son hareketler.
import { StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { ScreenBanner } from "../src/design/art";
import { Empty, Panel, Row, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { moneyDelta, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { assets, debt, operatingProfit, profit, salesProfit, stockValue } from "../src/workshop";
import { rewardTotal } from "../src/milestones";
import { industrialValue } from "../src/industry";
import { bookValue } from "../src/exchange";
import { intlLocale } from "../src/i18n/core.ts";

const KIND: Record<string, [string, IconName]> = {
  opening: ["Açılış sermayesi", "office"],
  buy: ["Ham madde alımı", "raw"],
  assign: ["Hatta atama", "worker"],
  unassign: ["Hattan çekme", "worker"],
  hire: ["Çalışan alındı · ilk gün maaşı", "worker"],
  fire: ["Çalışan ayrıldı", "worker"],
  payroll: ["Günlük maaş ödemesi", "money"],
  expire: ["Sözleşme cezası", "alert"],
  salvage: ["Malzeme elden çıkarma", "raw"],
  accept: ["Sipariş kabulü", "orders"],
  counter: ["Karşı teklif", "orders"],
  decline: ["Teklif reddi", "orders"],
  reserve: ["Siparişe stok ayırma", "crate"],
  deliver: ["Sipariş tahsilatı", "truck"],
  deposit: ["Bankaya yatırıldı", "bank"],
  withdraw: ["Bankadan çekildi", "bank"],
  borrow: ["Kredi kullanıldı", "loan"],
  repay: ["Kredi erken ödemesi", "loan"],
  bank: ["Banka günü: taksit ve faiz", "bank"],
  start: ["Üretim: enerji ve paketleme", "production"],
  finish: ["Mamul girişi", "crate"],
  sell: ["Net satış tahsilatı", "money"],
  upgrade: ["Makine yatırımı", "machine"],
  plantBuy: ["Fabrika yatırımı", "factory"],
  plantFinish: ["Sanayi üretimi tamamlandı", "crate"],
  plantStart: ["Vardiya ve malzeme", "production"],
  plantResearch: ["Üretim teknolojisi", "research"],
  plantService: ["Makine bakımı", "maintenance"],
  plantSell: ["Sanayi satışı", "money"],
  shareBuy: ["Pay alımı", "exchange"],
  shareSell: ["Pay satışı", "exchange"],
  reward: ["Görev ödülü", "achievement"],
  grant: ["Ödül / satın alma", "gift"],
};

/** Yatay oran çubuğu (gelir/gider kalemleri). */
function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  const w = max > 0 && value !== 0 ? Math.max(0.02, Math.min(1, Math.abs(value) / max)) : 0;
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={label + ": " + moneyShort(value)}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Txt variant="small" color={color.textDim}>{label}</Txt>
        <Txt variant="small" color={color.text} style={{ fontVariant: ["tabular-nums"] }}>{moneyShort(value)}</Txt>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: w * 100 + "%", backgroundColor: tone }]} />
      </View>
    </View>
  );
}

export default function Finance() {
  const { g, log } = useAtolye();
  const net = profit(g);
  const costs: [string, number][] = [
    ["Satılan ürün maliyeti", g.cogs],
    ["İşçilik", g.wages],
    ["Vergi ve nakliye", g.tax + g.freight],
    ["Ceza, faiz, değer kaybı", g.penalties + g.interest + g.lateFees + g.writeoffs],
    ["Makine bakımı", g.maintenance],
  ];
  const max = Math.max(g.income, ...costs.map(([, v]) => v), 1);
  const total = assets(g);
  const parts: [string, number, string][] = [
    ["Kasa", g.cash, color.good],
    ["Banka", g.bank, color.tech],
    ["Stok", stockValue(g) + g.wip, color.accent],
    ["Makine", g.investment, color.gold],
    ["Sanayi", industrialValue(g.plants), color.orange],
    ["Borsa", bookValue(g.portfolio), color.textDim],
  ];
  return (
    <Screen title="Finans" overline="Kâr · varlık · hareket" back={ROUTES.company} testID="screen-finance">
      <ScreenBanner art="office" overline="Toplam varlık" value={moneyShort(total)} caption="Kasa, banka, stok, makine, fabrika ve borsa" tone={color.good} />
      <Panel kind={net >= 0 ? "hero" : "danger"} overline="Net kâr (başlangıçtan beri)" icon="finance">
        <Txt variant="hero" color={net >= 0 ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }} adjustsFontSizeToFit numberOfLines={1}>
          {moneyDelta(net)}
        </Txt>
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Mini label="Satıştan kalan" value={moneyShort(salesProfit(g))} />
          {operatingProfit(g) !== salesProfit(g) ? <Mini label="Faaliyet kârı" value={moneyShort(operatingProfit(g))} /> : null}
        </View>
      </Panel>

      <Panel overline="Gelir ve giderler" title={"Gelir " + moneyShort(g.income)} icon="exchange">
        <Bar label="Satış geliri" value={g.income} max={max} tone={color.good} />
        {costs.map(([label, v]) => (
          <Bar key={label} label={label} value={v} max={max} tone={color.bad} />
        ))}
        <Row label="Mevduat faizi geliri" value={moneyShort(g.interestIncome)} tone="good" />
        <Row label="Pay satış kârı" value={moneyShort(g.tradingIncome - g.tradingCost)} tone={g.tradingIncome - g.tradingCost >= 0 ? "good" : "bad"} />
        <Row label="Temettü" value={moneyShort(g.dividends)} tone="good" />
        <Row label="Görev ödülleri" value={moneyShort(rewardTotal(g.claimed))} tone="good" last />
      </Panel>

      <Panel overline="Varlıklar ve borç" title={"Varlık " + moneyShort(total)} icon="bank">
        <View style={styles.stack} accessible accessibilityLabel="Varlık dağılımı">
          {parts.map(([label, v, c]) =>
            v > 0 ? <View key={label} style={{ flex: v, backgroundColor: c }} /> : null,
          )}
        </View>
        <View style={styles.legend}>
          {parts.map(([label, v, c]) => (
            <View key={label} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: c }]} />
              <Txt variant="small" color={color.textDim}>{label}</Txt>
              <Txt variant="small" color={color.text} style={{ fontVariant: ["tabular-nums"] }}>{moneyShort(v)}</Txt>
            </View>
          ))}
        </View>
        <Row label="Kredi borcu" value={moneyShort(debt(g))} tone={debt(g) ? "bad" : "neutral"} />
        <Row label="Özkaynak" value={moneyShort(total - debt(g))} strong last />
      </Panel>

      <Panel overline="Son hareketler" title="Kasa defteri" icon="orders">
        {log.length ? (
          log.map((e, i) => {
            const [label, icon] = KIND[e.kind] ?? [e.kind, "money"];
            return (
              <View key={e.revision} style={[styles.entry, i === log.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={styles.entryIcon}>
                  <Icon name={icon} size={16} color={color.muted} />
                </View>
                <Txt variant="small" color={color.textDim} style={{ flex: 1 }} numberOfLines={1}>{label}</Txt>
                <Txt
                  variant="bodyStrong"
                  color={e.movement > 0 ? color.good : e.movement < 0 ? color.bad : color.muted}
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {e.movement ? moneyDelta(e.movement) : "—"}
                </Txt>
              </View>
            );
          })
        ) : (
          <Empty icon="orders" title="Hareket yok" text="İlk işleminle birlikte defter dolar." />
        )}
      </Panel>
    </Screen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="micro" color={color.muted}>{label.toLocaleUpperCase(intlLocale())}</Txt>
      <Txt variant="bodyStrong" style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  barTrack: { height: 8, borderRadius: radius.xs, backgroundColor: color.bgDeep, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: radius.xs },
  stack: { flexDirection: "row", height: 14, borderRadius: radius.xs, overflow: "hidden", backgroundColor: color.bgDeep, gap: 2 },
  legend: { flexDirection: "row", flexWrap: "wrap", rowGap: 6, columnGap: space.lg },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
  },
  entryIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.xs,
    backgroundColor: color.inset,
    alignItems: "center",
    justifyContent: "center",
  },
});
