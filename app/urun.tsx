// Ürün detayı: parti seçimi, dinamik maliyet/kâr, koşul listesi ve çözüm yolları, başlatma.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Panel, Pill, ProductArt, Row, Stepper, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { clock, duration, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { missingFor, plan, quote, ROUTES } from "../src/game/advisor";
import { progress, snapshot } from "../src/game/factoryState";
import { catalog, lotsOf, materials, products, type ProductId } from "../src/workshop";
import { LockSheet, STATUS_TONE } from "../src/screens/production";
import { t } from "../src/i18n";

/** ok: sağlandı · wait: süren iş bitince (sonraki parti) · fail: eksik. */
type Check = { ok: boolean; wait?: boolean; label: string; detail: string; fix?: { label: string; route: string } };

export default function ProductDetail() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id: ProductId = products.includes(params.id as ProductId) ? (params.id as ProductId) : "chair";
  const { g, now, execute } = useAtolye();
  const r = catalog[id];
  const p = plan(g, id, now);
  const top = Math.max(1, g.level);
  const [want, setWant] = useState(1);
  const lots = Math.min(Math.max(1, want), top);
  const q = quote(g, id, lots, now);
  const [why, setWhy] = useState<ProductId | null>(null);
  const locked = p.status === "locked";

  const checks: Check[] = [
    {
      ok: !g.job,
      wait: !!g.job,
      label: g.job ? t.production.lineBusy(clock(g.ready - now)) : t.production.lineFree,
      detail: g.job ? t.production.lineBusyDetail : t.production.lineFreeDetail,
      fix: g.job ? { label: t.production.watchFactory, route: ROUTES.factory } : undefined,
    },
    { ok: lots <= g.level, label: t.production.machineCapacity, detail: t.production.machineCapacityDetail(g.level) },
    {
      ok: g.workers >= lots,
      label: t.production.crew,
      detail: t.production.crewDetail(g.workers, lots),
      fix: g.workers >= lots ? undefined : { label: t.production.staff, route: ROUTES.staff },
    },
    {
      ok: lotsOf(g, id) >= lots,
      label: t.production.rawMaterial,
      detail: lotsOf(g, id) >= lots ? t.production.stocked(lotsOf(g, id)) : t.production.missing(missingFor(g, id, lots).join(", ")),
      fix: lotsOf(g, id) >= lots ? undefined : { label: t.production.buyRaw, route: ROUTES.supply + "?product=" + id },
    },
    {
      ok: g.cash >= q.running,
      label: t.production.energyPack,
      detail: t.production.paidFromCash(money(q.running)),
      fix: g.cash >= q.running ? undefined : { label: t.production.sell, route: ROUTES.market },
    },
  ];
  const ready = !locked && checks.every((c) => c.ok);
  const running = !!g.job;
  const firstFail = checks.find((c) => !c.ok);

  return (
    <Screen title={r.name} overline={t.production.assembly} back={ROUTES.production} testID="screen-product">
      <Panel kind="hero">
        <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
          <ProductArt id={id} size={124} locked={locked} />
          <View style={{ flex: 1, gap: 6 }}>
            <Pill text={t.status[p.status]} tone={STATUS_TONE[p.status]} />
            <Txt variant="small" color={color.muted}>{r.group}</Txt>
            <Txt variant="small" color={color.textDim}>
              {t.production.wholesalePrice(money(q.price))}
            </Txt>
            {p.need ? <Pill text={t.production.orderNeed(p.need)} tone="tech" icon="orders" /> : null}
          </View>
        </View>
      </Panel>

      {locked ? (
        <GameButton label={t.production.whyLocked} icon="lock" variant="secondary" onPress={() => setWhy(id)} />
      ) : (
        <>
          <Panel overline={t.production.batchOverline} title={q.units + " " + r.short} icon="production">
            <Stepper value={lots} min={1} max={top} onChange={setWant} label={t.production.partLabel} format={(v) => t.production.lotsLabel(v)} />
            <Txt variant="small" color={color.muted}>
              {t.production.batchInfo(r.batch, g.level, top)}
            </Txt>
          </Panel>

          <Panel overline={t.production.estimateOverline} title={t.production.profitTitle(moneyShort(q.profit, { sign: true }))} icon="finance" kind={q.profit >= 0 ? "plate" : "danger"}>
            <Row icon="raw" label={t.production.rawLine(r.boards * lots, materials.board.name.toLocaleLowerCase("tr-TR"), r.kits * lots)} value={money(q.material)} />
            <Row icon="energy" label={t.production.energyPack} value={money(q.running)} />
            <Row icon="truck" label={t.production.shipping} value={money(q.freight + q.tax)} />
            <Row icon="money" label={t.production.saleLine(q.units, money(q.price))} value={money(q.gross)} />
            <Row icon="time" label={t.production.productionTime} value={duration(q.time)} />
            <Row label={t.production.profitPerUnit} value={moneyShort(Math.round(q.profit / q.units / 100) * 100, { sign: true })} tone={q.profit >= 0 ? "good" : "bad"} strong last />
          </Panel>

          <Panel
            overline={running ? t.production.nextOverline : t.production.conditions}
            title={ready ? t.production.readyTitle : running ? t.production.runningTitle : t.production.missingTitle}
            icon={ready ? "done" : running ? "time" : "alert"}
            kind={ready ? "plate" : running ? "tech" : "accent"}
          >
            {checks.map((c) => (
              <View key={c.label} style={styles.check}>
                <Icon name={c.ok ? "done" : c.wait ? "time" : running ? "info" : "alert"} size={20} color={c.ok ? color.good : c.wait ? color.tech : running ? color.accent : color.bad} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{c.label}</Txt>
                  <Txt variant="small" color={c.ok ? color.muted : c.wait ? color.tech : running ? color.accentHi : color.bad}>{c.detail}</Txt>
                </View>
                {c.fix ? (
                  <GameButton label={c.fix.label} size="sm" variant="secondary" onPress={() => router.navigate(c.fix!.route as never)} />
                ) : null}
              </View>
            ))}
          </Panel>

          {g.job ? (
            <Panel overline={t.production.queueOverline} title={t.production.queueTitle(g.job, catalog[g.jobProduct || "chair"].short)} icon="time" right={<Txt variant="h3" color={color.accent}>{clock(g.ready - now)}</Txt>}>
              <Meter value={progress(snapshot(g), now)} tone="good" active label="Üretim ilerlemesi" />
              <Txt variant="small" color={color.muted}>{t.production.oneLine}</Txt>
            </Panel>
          ) : null}

          <GameButton
            testID="start-production"
            label={t.production.produce(q.units, r.short)}
            sub={money(q.running) + " · " + duration(q.time)}
            icon="production"
            successLabel={t.production.started}
            locked={ready ? undefined : firstFail?.detail}
            lockIcon={running ? "time" : "lock"}
            onPress={() => execute("start", { product: id, qty: lots })}
          />
          {lotsOf(g, id) < lots ? (
            <GameButton label={t.production.buyRaw} icon="raw" variant="secondary" size="md" onPress={() => router.navigate((ROUTES.supply + "?product=" + id) as never)} />
          ) : null}
        </>
      )}
      <LockSheet id={why} onClose={() => setWhy(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  check: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.xs,
  },
});
