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
import { intlLocale } from "../src/i18n/core.ts";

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
      label: g.job ? "Hat dolu · " + clock(g.ready - now) : "Hat boş",
      detail: g.job ? "Süren parti bitince yeni parti başlatılabilir" : "Hat yeni iş bekliyor",
      fix: g.job ? { label: "Fabrikada izle", route: ROUTES.factory } : undefined,
    },
    { ok: lots <= g.level, label: "Makine kapasitesi", detail: "Seviye " + g.level + " · çevrimde en çok " + g.level + " parti" },
    {
      ok: g.workers >= lots,
      label: "Hat ekibi",
      detail: g.workers + " çalışan hatta · " + lots + " parti için " + lots + " gerekli",
      fix: g.workers >= lots ? undefined : { label: "Personel", route: ROUTES.staff },
    },
    {
      ok: lotsOf(g, id) >= lots,
      label: "Ham madde",
      detail: lotsOf(g, id) >= lots ? "Depoda " + lotsOf(g, id) + " partilik malzeme var" : "Eksik: " + missingFor(g, id, lots).join(", "),
      fix: lotsOf(g, id) >= lots ? undefined : { label: "Ham madde al", route: ROUTES.supply + "?product=" + id },
    },
    {
      ok: g.cash >= q.running,
      label: "Enerji ve paketleme",
      detail: money(q.running) + " kasadan ödenir",
      fix: g.cash >= q.running ? undefined : { label: "Satış yap", route: ROUTES.market },
    },
  ];
  const ready = !locked && checks.every((c) => c.ok);
  const running = !!g.job;
  const firstFail = checks.find((c) => !c.ok);

  return (
    <Screen title={r.name} overline="Montaj hattı" back={ROUTES.production} testID="screen-product">
      <Panel kind="hero">
        <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
          <ProductArt id={id} size={124} locked={locked} />
          <View style={{ flex: 1, gap: 6 }}>
            <Pill text={t.status[p.status]} tone={STATUS_TONE[p.status]} />
            <Txt variant="small" color={color.muted}>{r.group}</Txt>
            <Txt variant="small" color={color.textDim}>
              Bugünkü toptan fiyat {money(q.price)} / adet
            </Txt>
            {p.need ? <Pill text={"Açık sipariş için " + p.need + " adet"} tone="tech" icon="orders" /> : null}
          </View>
        </View>
      </Panel>

      {locked ? (
        <GameButton label="Neden kilitli?" icon="lock" variant="secondary" onPress={() => setWhy(id)} />
      ) : (
        <>
          <Panel overline="Parti miktarı" title={q.units + " " + r.short} icon="production">
            <Stepper value={lots} min={1} max={top} onChange={setWant} label="Parti" format={(v) => v + " parti"} />
            <Txt variant="small" color={color.muted}>
              1 parti = {r.batch} adet · Makine seviyesi {g.level}: çevrimde en çok {top} parti
            </Txt>
          </Panel>

          <Panel overline="Tahmini sonuç" title={moneyShort(q.profit, { sign: true }) + " kâr"} icon="finance" kind={q.profit >= 0 ? "plate" : "danger"}>
            <Row icon="raw" label={"Ham madde (" + r.boards * lots + " " + materials.board.name.toLocaleLowerCase(intlLocale()) + ", " + r.kits * lots + " set)"} value={money(q.material)} />
            <Row icon="energy" label="Enerji ve paketleme" value={money(q.running)} />
            <Row icon="truck" label="Nakliye ve %5 vergi" value={money(q.freight + q.tax)} />
            <Row icon="money" label={"Satış geliri (" + q.units + " × " + money(q.price) + ")"} value={money(q.gross)} />
            <Row icon="time" label="Üretim süresi" value={duration(q.time)} />
            <Row label="Adet başına kâr" value={moneyShort(Math.round(q.profit / q.units / 100) * 100, { sign: true })} tone={q.profit >= 0 ? "good" : "bad"} strong last />
          </Panel>

          <Panel
            overline={running ? "Sonraki parti için" : "Koşullar"}
            title={ready ? "Üretime hazır" : running ? "Hat şu an çalışıyor" : "Eksik koşul var"}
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
            <Panel overline="Üretim kuyruğu" title={g.job + " " + catalog[g.jobProduct || "chair"].short + " hatta"} icon="time" right={<Txt variant="h3" color={color.accent}>{clock(g.ready - now)}</Txt>}>
              <Meter value={progress(snapshot(g), now)} tone="good" active label="Üretim ilerlemesi" />
              <Txt variant="small" color={color.muted}>Atölyede tek hat var; yeni parti bu iş bitince başlar.</Txt>
            </Panel>
          ) : null}

          <GameButton
            testID="start-production"
            label={q.units + " " + r.short + " üret"}
            sub={money(q.running) + " · " + duration(q.time)}
            icon="production"
            successLabel="Üretim başladı"
            locked={ready ? undefined : firstFail?.detail}
            lockIcon={running ? "time" : "lock"}
            onPress={() => execute("start", { product: id, qty: lots })}
          />
          {lotsOf(g, id) < lots ? (
            <GameButton label="Ham madde al" icon="raw" variant="secondary" size="md" onPress={() => router.navigate((ROUTES.supply + "?product=" + id) as never)} />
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
