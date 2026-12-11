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
import { screensA } from "../src/i18n/screensA.ts";

const a = screensA.finans;
const KIND: Record<string, [() => string, IconName]> = {
  opening: [() => a.kind_opening, "office"],
  buy: [() => a.kind_buy, "raw"],
  assign: [() => a.kind_assign, "worker"],
  unassign: [() => a.kind_unassign, "worker"],
  hire: [() => a.kind_hire, "worker"],
  fire: [() => a.kind_fire, "worker"],
  payroll: [() => a.kind_payroll, "money"],
  expire: [() => a.kind_expire, "alert"],
  liveSync: [() => a.kind_liveSync, "orders"],
  salvage: [() => a.kind_salvage, "raw"],
  accept: [() => a.kind_accept, "orders"],
  counter: [() => a.kind_counter, "orders"],
  decline: [() => a.kind_decline, "orders"],
  reserve: [() => a.kind_reserve, "crate"],
  deliver: [() => a.kind_deliver, "truck"],
  deposit: [() => a.kind_deposit, "bank"],
  withdraw: [() => a.kind_withdraw, "bank"],
  borrow: [() => a.kind_borrow, "loan"],
  repay: [() => a.kind_repay, "loan"],
  bank: [() => a.kind_bank, "bank"],
  start: [() => a.kind_start, "production"],
  finish: [() => a.kind_finish, "crate"],
  away: [() => a.kind_away, "crate"],
  sell: [() => a.kind_sell, "money"],
  upgrade: [() => a.kind_upgrade, "machine"],
  plantBuy: [() => a.kind_plantBuy, "factory"],
  plantFinish: [() => a.kind_plantFinish, "crate"],
  plantStart: [() => a.kind_plantStart, "production"],
  plantResearch: [() => a.kind_plantResearch, "research"],
  plantService: [() => a.kind_plantService, "maintenance"],
  plantSell: [() => a.kind_plantSell, "money"],
  shareBuy: [() => a.kind_shareBuy, "exchange"],
  shareSell: [() => a.kind_shareSell, "exchange"],
  reward: [() => a.kind_reward, "achievement"],
  grant: [() => a.kind_grant, "gift"],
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
    [a.costs_cogs, g.cogs],
    [a.costs_wages, g.wages],
    [a.costs_taxFreight, g.tax + g.freight],
    [a.costs_penalties, g.penalties + g.interest + g.lateFees + g.writeoffs],
    [a.costs_maintenance, g.maintenance],
  ];
  const max = Math.max(g.income, ...costs.map(([, v]) => v), 1);
  const total = assets(g);
  const parts: [string, number, string][] = [
    [a.parts_cash, g.cash, color.good],
    [a.parts_bank, g.bank, color.tech],
    [a.parts_stock, stockValue(g) + g.wip, color.accent],
    [a.parts_machine, g.investment, color.gold],
    [a.parts_industry, industrialValue(g.plants), color.orange],
    [a.parts_exchange, bookValue(g.portfolio), color.textDim],
  ];
  return (
    <Screen title={a.title} overline={a.overline} back={ROUTES.company} testID="screen-finance">
      <ScreenBanner art="office" overline={a.totalAssets} value={moneyShort(total)} caption={a.assetsCaption} tone={color.good} />
      <Panel kind={net >= 0 ? "hero" : "danger"} overline={a.netProfit} icon="finance">
        <Txt variant="hero" color={net >= 0 ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }} adjustsFontSizeToFit numberOfLines={1}>
          {moneyDelta(net)}
        </Txt>
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Mini label={a.salesLeft} value={moneyShort(salesProfit(g))} />
          {operatingProfit(g) !== salesProfit(g) ? <Mini label={a.operatingProfit} value={moneyShort(operatingProfit(g))} /> : null}
        </View>
      </Panel>

      <Panel overline={a.incomeOverline} title={a.incomeTitle(moneyShort(g.income))} icon="exchange">
        <Bar label={a.salesIncome} value={g.income} max={max} tone={color.good} />
        {costs.map(([label, v]) => (
          <Bar key={label} label={label} value={v} max={max} tone={color.bad} />
        ))}
        <Row label={a.depositInterest} value={moneyShort(g.interestIncome)} tone="good" />
        <Row label={a.shareProfit} value={moneyShort(g.tradingIncome - g.tradingCost)} tone={g.tradingIncome - g.tradingCost >= 0 ? "good" : "bad"} />
        <Row label={a.dividends} value={moneyShort(g.dividends)} tone="good" />
        <Row label={a.taskRewards} value={moneyShort(rewardTotal(g.claimed))} tone="good" last />
      </Panel>

      <Panel overline={a.assetsOverline} title={a.assetsTitle(moneyShort(total))} icon="bank">
        <View style={styles.stack} accessible accessibilityLabel={a.assetSplit}>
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
        <Row label={a.loanDebt} value={moneyShort(debt(g))} tone={debt(g) ? "bad" : "neutral"} />
        <Row label={a.equity} value={moneyShort(total - debt(g))} strong last />
      </Panel>

      <Panel overline={a.recentOverline} title={a.ledgerTitle} icon="orders">
        {log.length ? (
          log.map((e, i) => {
            const [labelOf, icon] = KIND[e.kind] ?? [() => e.kind, "money"];
            const label = labelOf();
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
          <Empty icon="orders" title={a.emptyTitle} text={a.emptyText} />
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
