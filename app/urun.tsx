// Ürün detayı: parti seçimi, dinamik maliyet/kâr, koşul listesi ve çözüm yolları, başlatma.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Meter, Panel, Pill, ProductArt, Row, Stepper, ToggleRow, Txt } from "../src/design/components";
import { starText } from "../src/brand";
import { Icon } from "../src/design/icons";
import { clock, duration, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { missingFor, plan, quote, ROUTES } from "../src/game/advisor";
import { progress, snapshot } from "../src/game/factoryState";
import { catalog, lotsOf, materials, premiumCost, products, type ProductId } from "../src/workshop";
import { LockSheet, STATUS_TONE } from "../src/screens/production";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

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
  const [premium, setPremium] = useState(false);
  const q = quote(g, id, lots, now, premium);
  const [why, setWhy] = useState<ProductId | null>(null);
  const locked = p.status === "locked";

  const checks: Check[] = [
    {
      ok: !g.job,
      wait: !!g.job,
      label: g.job ? sb.urun.check.lineBusy(clock(g.ready - now)) : sb.urun.check.lineFree,
      detail: g.job ? sb.urun.check.lineBusyDetail : sb.urun.check.lineFreeDetail,
      fix: g.job ? { label: sb.urun.check.watch, route: ROUTES.factory } : undefined,
    },
    { ok: lots <= g.level, label: sb.urun.check.machine, detail: sb.urun.check.machineDetail(g.level, g.level) },
    {
      ok: g.workers >= lots,
      label: sb.urun.check.crew,
      detail: sb.urun.check.crewDetail(g.workers, lots, lots),
      fix: g.workers >= lots ? undefined : { label: sb.urun.check.staff, route: ROUTES.staff },
    },
    {
      ok: lotsOf(g, id) >= lots,
      label: sb.urun.check.material,
      detail: lotsOf(g, id) >= lots ? sb.urun.check.materialOk(lotsOf(g, id)) : sb.urun.check.materialMissing(missingFor(g, id, lots).join(", ")),
      fix: lotsOf(g, id) >= lots ? undefined : { label: sb.urun.check.buyMaterial, route: ROUTES.supply + "?product=" + id },
    },
    {
      ok: g.cash >= q.running,
      label: sb.urun.check.energy,
      detail: sb.urun.check.energyDetail(money(q.running)),
      fix: g.cash >= q.running ? undefined : { label: sb.urun.check.sell, route: ROUTES.market },
    },
  ];
  const ready = !locked && checks.every((c) => c.ok);
  const running = !!g.job;
  const firstFail = checks.find((c) => !c.ok);

  return (
    <Screen title={r.name} overline={sb.urun.overline} back={ROUTES.production} testID="screen-product">
      <Panel kind="hero">
        <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
          <ProductArt id={id} size={124} locked={locked} />
          <View style={{ flex: 1, gap: 6 }}>
            <Pill text={t.status[p.status]} tone={STATUS_TONE[p.status]} />
            <Txt variant="small" color={color.muted}>{r.group}</Txt>
            <Txt variant="small" color={color.textDim}>
              {sb.urun.wholesalePrice(money(q.price))}
            </Txt>
            {p.need ? <Pill text={sb.urun.openOrder(p.need)} tone="tech" icon="orders" /> : null}
          </View>
        </View>
      </Panel>

      {locked ? (
        <GameButton label={sb.urun.why} icon="lock" variant="secondary" onPress={() => setWhy(id)} />
      ) : (
        <>
          <Panel overline={sb.urun.batch.overline} title={q.units + " " + r.short} icon="production">
            <Stepper value={lots} min={1} max={top} onChange={setWant} label={sb.urun.batch.label} format={(v) => sb.urun.batch.format(v)} />
            <Txt variant="small" color={color.muted}>
              {sb.urun.batch.info(r.batch, g.level, top)}
            </Txt>
          </Panel>

          <Panel title={sb.urun.stars(starText(q.stars))} icon="star" testID="product-quality">
            <ToggleRow icon="raw" label={sb.urun.premium.label} hint={sb.urun.premium.hint(money(premiumCost(g, r, lots, now)))} value={premium} onChange={setPremium} />
            <Txt variant="small" color={color.muted}>{sb.urun.starsHint}</Txt>
          </Panel>

          <Panel overline={sb.urun.result.overline} title={sb.urun.result.profit(moneyShort(q.profit, { sign: true }))} icon="finance" kind={q.profit >= 0 ? "plate" : "danger"}>
            <Row icon="raw" label={sb.urun.result.material(r.boards * lots, materials.board.name.toLocaleLowerCase(intlLocale()), r.kits * lots)} value={money(q.material)} />
            <Row icon="energy" label={sb.urun.result.energy} value={money(q.running)} />
            <Row icon="truck" label={sb.urun.result.freight} value={money(q.freight + q.tax)} />
            <Row icon="money" label={sb.urun.result.revenue(q.units, money(q.price))} value={money(q.gross)} />
            <Row icon="time" label={sb.urun.result.time} value={duration(q.time)} />
            <Row label={sb.urun.result.perUnit} value={moneyShort(Math.round(q.profit / q.units / 100) * 100, { sign: true })} tone={q.profit >= 0 ? "good" : "bad"} strong last />
          </Panel>

          <Panel
            overline={running ? sb.urun.conditions.next : sb.urun.conditions.title}
            title={ready ? sb.urun.conditions.ready : running ? sb.urun.conditions.running : sb.urun.conditions.missing}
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
            <Panel overline={sb.urun.queue.overline} title={sb.urun.queue.title(g.job, catalog[g.jobProduct || "chair"].short)} icon="time" right={<Txt variant="h3" color={color.accent}>{clock(g.ready - now)}</Txt>}>
              <Meter value={progress(snapshot(g), now)} tone="good" active label={sb.urun.queue.progress} />
              <Txt variant="small" color={color.muted}>{sb.urun.queue.note}</Txt>
            </Panel>
          ) : null}

          <GameButton
            testID="start-production"
            label={sb.urun.start(q.units, r.short)}
            sub={money(q.running) + " · " + duration(q.time)}
            icon="production"
            successLabel={sb.urun.started}
            locked={ready ? undefined : firstFail?.detail}
            lockIcon={running ? "time" : "lock"}
            onPress={() => execute("start", { product: id, qty: lots, premium, first: true })}
          />
          {lotsOf(g, id) < lots ? (
            <GameButton label={sb.urun.check.buyMaterial} icon="raw" variant="secondary" size="md" onPress={() => router.navigate((ROUTES.supply + "?product=" + id) as never)} />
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
