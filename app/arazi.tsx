// Kurumsal arazi: 6 bölge (fiyat, kira, değer artışı, avantaj), satın alma/kiralama, parsel listesi
// (piyasa değeri ve defter), yapı kurma/yükseltme (kullanım ve kol seçimi) ve onaylı satış.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Note, Panel, Pill, Row, Section, Sheet, Stat, StatGrid, Txt } from "../src/design/components";
import { money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { branchNames, type Branch } from "../src/production/data";
import { MAX_PARCELS } from "../src/empire/data";
import { bpsPct, buildRows, landTotals, ownedBranches, parcelRows, regionRows, usesOf, type ParcelRow, type RegionRow } from "../src/screens/empireOps";
import { corpOps as o } from "../src/i18n/corpOps";
import { intlLocale } from "../src/i18n/core.ts";

type SheetState = { kind: "build" | "sell"; id: string } | null;

export default function Land() {
  const { g, now, execute } = useAtolye();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [bsel, setBsel] = useState<Branch | "">("");
  if (!g.corp.on) {
    return (
      <Screen title={o.land.title} overline={o.land.overline} back={ROUTES.corp} testID="screen-land">
        <Empty icon="lock" title={o.gate.title} text={o.gate.text} />
        <GameButton testID="btn-gate-corp" size="md" label={o.gate.go} icon="office" onPress={() => { router.navigate(ROUTES.corp as never); return "dialog"; }} />
      </Screen>
    );
  }
  const regions = regionRows(g);
  const parcels = parcelRows(g, now);
  const totals = landTotals(g, now);
  const branches = ownedBranches(g);
  const sheetParcel = sheet ? parcels.find((p) => p.id === sheet.id) : undefined;
  const builds = buildRows(g, now, ["parcel"]);
  const branch: Branch | "" = bsel && branches.includes(bsel) ? bsel : (branches[0] ?? "");
  return (
    <Screen title={o.land.title} overline={o.land.overline} back={ROUTES.corp} testID="screen-land">
      <Panel kind="hero" overline={o.land.totals} title={o.land.pcount(totals.count) + " / " + MAX_PARCELS} icon="sector" testID="land-totals">
        <StatGrid>
          <Stat label={o.land.totalValue} value={moneyShort(totals.market)} style={styles.stat} />
          <Stat label={o.land.totalBook} value={moneyShort(totals.book)} style={styles.stat} />
          <Stat label={o.land.totalRent} value={moneyShort(totals.rent)} hint={o.common.hour} style={styles.stat} />
        </StatGrid>
      </Panel>

      <Section title={o.land.regionsTitle} hint={o.land.regionsHint} />
      {regions.map((r) => <RegionCard key={r.id} r={r} />)}

      <Section title={o.land.parcelsTitle} />
      {parcels.length ? (
        parcels.map((p) => <ParcelCard key={p.id} p={p} onBuild={() => { setSheet({ kind: "build", id: p.id }); }} onSell={() => setSheet({ kind: "sell", id: p.id })} />)
      ) : (
        <Empty icon="sector" title={o.land.parcelsEmpty} text={o.land.parcelsEmptyText} />
      )}
      {builds.length ? (
        <Panel kind="inset" title={o.land.buildsTitle} testID="land-builds">
          {builds.map((b, i) => <Row key={b.id} label={b.title + (b.sub ? " · " + b.sub : "")} value={b.leftText} icon="time" last={i === builds.length - 1} />)}
        </Panel>
      ) : null}

      <Sheet visible={sheet?.kind === "build" && !!sheetParcel} onClose={() => setSheet(null)} title={sheetParcel?.use ? o.land.upgradeSheet : o.land.buildSheet} icon="factory" testID="sheet-build">
        {sheetParcel ? (
          <>
            <Txt variant="small" color={color.muted}>{sheetParcel.regionName} · {sheetParcel.own === "buy" ? o.land.owned : o.land.leased2}</Txt>
            {!sheetParcel.use ? (
              <>
                <Txt variant="overline" color={color.muted}>{o.land.buildBranch.toLocaleUpperCase(intlLocale())}</Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {branches.map((b) => (
                    <View key={b} testID={"build-branch-" + b}>
                      <Chip label={branchNames[b]} active={b === branch} onPress={() => setBsel(b)} />
                    </View>
                  ))}
                </ScrollView>
                <Txt variant="small" color={color.faint}>{o.land.buildBranchHint}</Txt>
              </>
            ) : sheetParcel.use === "fabrika" ? (
              <Txt variant="small" color={color.muted}>{o.land.buildBranch}: {sheetParcel.branch ? branchNames[sheetParcel.branch] : ""}</Txt>
            ) : null}
            {usesOf(g, sheetParcel.id, sheetParcel.use === "fabrika" ? sheetParcel.branch : branch).map((u) => (
              <Panel key={u.use} kind="inset" testID={"use-" + u.use} title={u.name} right={<Pill text={o.land.tierNeed(u.tier)} tone="neutral" />}>
                <Txt variant="small" color={color.muted}>{u.effect}</Txt>
                <Row label={o.land.nextCost} value={money(u.cost)} />
                <Row label={o.land.nextTime} value={o.common.periods(u.time)} last />
                {!u.leaseOk ? <Note icon="info">{o.land.leaseOnly}</Note> : null}
                <GameButton
                  testID={"btn-use-" + u.use}
                  size="md"
                  icon="factory"
                  lockIcon="lock"
                  label={sheetParcel.use ? o.land.upgrade : o.land.build}
                  sub={money(u.cost)}
                  successLabel={o.land.started}
                  locked={u.block || undefined}
                  onPress={() => execute("parcelBuild", { parcel: sheetParcel.id, use: u.use, branch: u.use === "fabrika" ? (sheetParcel.use === "fabrika" ? (sheetParcel.branch as Branch) : (branch as Branch)) : undefined })}
                />
              </Panel>
            ))}
          </>
        ) : null}
      </Sheet>

      <Sheet visible={sheet?.kind === "sell" && !!sheetParcel} onClose={() => setSheet(null)} title={o.land.sellTitle} icon="alert" testID="sheet-sell">
        {sheetParcel ? (
          <>
            <Txt variant="body" color={color.textDim}>{o.land.sellText(sheetParcel.regionName + " · " + sheetParcel.useName, money(sheetParcel.proceeds))}</Txt>
            <GameButton
              testID="btn-sell-confirm"
              variant="danger"
              size="md"
              icon="alert"
              label={o.land.sellConfirm}
              locked={sheetParcel.sellBlock || undefined}
              onPress={() => {
                const r = execute("parcelSell", { parcel: sheetParcel.id });
                setSheet(null);
                return r;
              }}
            />
            <GameButton testID="btn-sell-cancel" variant="ghost" size="md" label={o.common.cancel} onPress={() => { setSheet(null); return "dialog"; }} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function RegionCard({ r }: { r: RegionRow }) {
  const { execute } = useAtolye();
  return (
    <Panel testID={"region-" + r.id} title={r.name} overline={r.note} right={<Pill text={o.land.capVal(r.count, r.max)} tone={r.count >= r.max ? "accent" : "neutral"} />}>
      <Row label={o.land.price} value={money(r.price)} />
      <Row label={o.land.rent} value={o.land.rentVal(money(r.rent))} />
      <Row label={o.land.appr} value={o.land.apprVal(bpsPct(r.apprBps, 2))} tone="good" />
      <Row label={o.land.perks} value={r.perks.length ? r.perks.join(" · ") : o.land.perkNone} last />
      <View style={styles.btnRow}>
        <GameButton testID={"btn-buy-" + r.id} size="md" icon="plus" label={o.land.buy} sub={moneyShort(r.price)} successLabel={o.land.bought} locked={r.buyBlock || undefined} style={styles.flex} onPress={() => execute("parcelBuy", { region: r.id })} />
        <GameButton testID={"btn-lease-" + r.id} size="md" variant="secondary" label={o.land.lease} sub={moneyShort(r.rent) + o.common.perPeriod} successLabel={o.land.leased} locked={r.leaseBlock || undefined} style={styles.flex} onPress={() => execute("parcelLease", { region: r.id })} />
      </View>
    </Panel>
  );
}

function ParcelCard({ p, onBuild, onSell }: { p: ParcelRow; onBuild: () => void; onSell: () => void }) {
  const gain = p.diff;
  return (
    <Panel kind="inset" testID={"parcel-" + p.id} title={p.regionName} overline={p.own === "buy" ? o.land.owned : o.land.leased2} right={p.constructing ? <Pill text={o.land.buildingNow} tone="accent" icon="time" /> : <Pill text={p.use ? o.land.buildLevel(p.useName, p.lv) : o.land.empty} tone={p.use ? "tech" : "neutral"} />}>
      {p.own === "buy" ? (
        <>
          <Row label={o.land.marketValue} value={moneyShort(p.market)} />
          <Row label={o.land.bookValue} value={moneyShort(p.book)} />
          <Row label={o.land.gain} value={moneyShort(gain, { sign: true })} tone={gain > 0 ? "good" : gain < 0 ? "bad" : "neutral"} last />
        </>
      ) : (
        <>
          <Row label={o.land.rent} value={o.land.rentVal(money(p.rent))} />
          <Row label={o.land.bookValue} value={moneyShort(p.book)} last />
        </>
      )}
      {p.missed > 0 ? <Note icon="alert" tone="bad">{o.land.missed(p.missed)}</Note> : null}
      <View style={styles.btnRow}>
        <GameButton
          testID={"btn-build-" + p.id}
          size="sm"
          icon="factory"
          label={p.use ? o.land.upgrade : o.land.build}
          locked={p.constructing ? o.land.buildingNow : p.maxed ? o.common.maxed : undefined}
          lockIcon={p.maxed ? "check" : "time"}
          style={styles.flex}
          onPress={() => { onBuild(); return "dialog"; }}
        />
        <GameButton testID={"btn-sell-" + p.id} size="sm" variant="secondary" label={o.land.sell} sub={o.land.sellSub(moneyShort(p.proceeds))} locked={p.sellBlock || undefined} style={styles.flex} onPress={() => { onSell(); return "dialog"; }} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  stat: { flexBasis: "30%", flexGrow: 1 },
  btnRow: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
  chips: { gap: space.sm, paddingVertical: space.xs },
});
