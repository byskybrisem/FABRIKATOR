// İlk 5 dakika rehberi: oyun ekranlarının altında, sekme çubuğunun üstünde duran küçük adım kartı.
// Adım, kayıttaki ilerlemeyle kendiliğinden geçer; "Atla" rehberi kapatır (Ayarlar'dan yeniden açılır).
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { TUTORIAL_DONE } from "../prefsModel";
import { TUTORIAL, tutorialActive, tutorialNext, tutorialSettle } from "../game/tutorial";
import { GameButton, Sheet, Txt } from "./components";
import { clock, count, duration, moneyShort } from "./format";
import { demandRenewIn, firstLoopStage, firstSale, firstSaleQuote, justSoldFirst, nextBatch, QUICK_PRODUCT, quickStartPlan } from "../game/quickStart";
import { reveal, setCoachHeight } from "./focusReveal";
import { track } from "../monetization/analytics";
import { screensB as sb } from "../i18n/screensB";
import { catalog, type ProductId } from "../catalog";
import { market, upgradePrice, workshopUpgradeFunds } from "../workshop";
import { Icon, type IconName } from "./icons";
import { color, radius, space, tone, type Tone } from "./tokens";
import { shell as s } from "../i18n/shell.ts";

/** Rehberin şu an vurguladığı ana ekran öğesi (yoksa null). */
export function useTutorialFocus() {
  const { prefs } = usePrefs();
  return tutorialActive(prefs.tutorial) ? TUTORIAL[prefs.tutorial].focus : null;
}

/** Hızlı başlangıç bu adımları her zaman kendiliğinden tamamlar; sayaçta gösterilmez (prefs indeksi değişmez). */
const AUTO_STEPS = new Set(["buy", "assign"]);
const VISIBLE_TOTAL = TUTORIAL.filter((x) => !AUTO_STEPS.has(x.id)).length;
const visibleIndex = (step: number) => TUTORIAL.slice(0, step + 1).filter((x) => !AUTO_STEPS.has(x.id)).length;
/** Ekranda kaydırılarak görünür yapılabilen hedefler (sekmeler ve üst bilgi zaten hep görünür). */
/** Bilgi adımı açık kaldıktan sonra kendiliğinden küçülür (ms). */
const COLLAPSE_MS = 10_000;
/** Küçülmüş bilgi adımı (ilk satıştan sonra) bu kadar sonra kendiliğinden geçer (ms). */
const AUTO_MS = 20_000;
const SCROLL_TARGETS = new Set(["quest-bar", "quick-depo", "quick-fabrikam", "quick-piyasa", "quick-siparisler"]);

/** Üretim ve satış adımında asıl işlem düğmesi kartın içindedir: kart onu örtemez, kaydırma gerekmez. */
function CoachAction() {
  const { g, now, execute, executeSeq } = useAtolye();
  const f = sb.index.firstRun;
  const stage = firstLoopStage(g, now);
  if (stage === "start") {
    const plan = quickStartPlan(g, now);
    return plan ? <GameButton testID="tutorial-action" label={f.startButton} icon="production" onPress={() => executeSeq(plan)} /> : null;
  }
  if (stage === "running") {
    return (
      <View style={styles.running} testID="tutorial-running">
        <Icon name="time" size={16} color={color.good} />
        <Txt variant="bodyStrong" color={color.good} style={{ fontVariant: ["tabular-nums"] }}>{s.tutorial.running(clock(g.ready - now))}</Txt>
      </View>
    );
  }
  if (stage === "sell") {
    const sale = firstSale(g, now);
    if (!sale) return null;
    const label = sale.product === QUICK_PRODUCT ? f.sellButton(sale.qty) : f.sellButtonAny(sale.qty, catalog[sale.product].short);
    return <GameButton testID="tutorial-action" label={label} sub={f.sellSub(moneyShort(firstSaleQuote(g, now, sale).net))} icon="money" onPress={() => execute("sell", sale)} />;
  }
  if (stage === "noDemand") {
    return (
      <View style={{ gap: 4 }}>
        <Txt variant="small" color={color.accentHi}>{f.noDemandText(clock(demandRenewIn(g, now)))}</Txt>
        <GameButton testID="tutorial-orders" label={f.ordersButton} icon="orders" variant="secondary" size="sm" onPress={() => router.navigate("/siparisler" as never)} />
      </View>
    );
  }
  return null;
}

/**
 * İlk satıştan sonraki tek sıradaki adım (teslim, satış, bekleme/sipariş, başlat, malzeme, banka). Rehber kartı ve
 * ana ekrandaki ilk satış kartı aynı bileşeni kullanır; oyuncuya hep tek ve aynı şey söylenir.
 */
export function NextBatchButton({ size = "sm" }: { size?: "sm" | "md" }) {
  const { g, now, execute, executeSeq } = useAtolye();
  const f = sb.index.firstRun;
  const next = nextBatch(g, now);
  if (!next) return null;
  const run = () => (next.kind === "wait" || next.kind === "broke" ? undefined : execute(next.step.cmd, next.step.arg));
  if (next.kind === "deliver")
    return <GameButton testID="next-batch-deliver" label={f.deliverOrder(next.qty, catalog[next.product].short)} sub={f.deliverSub(moneyShort(next.net))} icon="truck" size={size} onPress={run} />;
  if (next.kind === "sell") {
    const label = next.product === QUICK_PRODUCT ? f.sellButton(next.qty) : f.sellButtonAny(next.qty, catalog[next.product].short);
    return <GameButton testID="next-batch-sell" label={label} sub={f.sellSub(moneyShort(next.net))} icon="money" size={size} onPress={run} />;
  }
  if (next.kind === "wait") {
    const o = next.offer;
    return (
      <View style={{ gap: 4 }} testID="next-batch-wait">
        <Txt variant="small" color={color.accentHi}>{o ? f.waitOrdersText(clock(next.renewIn)) : f.noDemandText(clock(next.renewIn))}</Txt>
        {o ? null : <Txt variant="small" color={color.textDim} testID="next-batch-goal">{f.waitGoal(g.level + 1, moneyShort(Math.max(0, upgradePrice(g) - workshopUpgradeFunds(g))))}</Txt>}
        {o ? (
          <GameButton testID="next-batch-accept" label={f.acceptOrder(o.qty, catalog[o.product].short)} sub={f.acceptSub(moneyShort(o.gain, { sign: true }))} icon="check" size={size} onPress={() => execute("accept", { id: o.id })} />
        ) : (
          <GameButton testID="next-batch-orders" label={f.ordersButton} icon="orders" variant="secondary" size={size} onPress={() => router.navigate("/siparisler" as never)} />
        )}
      </View>
    );
  }
  if (next.kind === "upgrade")
    return <GameButton testID="next-batch-upgrade" label={f.upgradeNext(moneyShort(next.price))} sub={f.upgradeNextSub} icon="level" size={size} onPress={run} />;
  if (next.kind === "start") return <GameButton testID="next-batch-start" label={f.nextStart} icon="production" size={size} onPress={() => (next.steps.length > 1 ? executeSeq(next.steps) : run())} />;
  if (next.kind === "buy") return <GameButton testID="next-batch-buy" label={f.nextBuy} sub={f.nextBuySub(moneyShort(next.cost))} icon="raw" size={size} onPress={run} />;
  return <GameButton testID="next-batch-bank" label={f.nextBroke} icon="chevronRight" variant="secondary" size={size} onPress={() => router.navigate("/banka" as never)} />;
}

export function TutorialCoach() {
  const { g, now } = useAtolye();
  const { prefs, update } = usePrefs();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const step = prefs.tutorial;
  useEffect(() => {
    const next = tutorialSettle(step, g);
    if (next !== step) {
      if (next === TUTORIAL_DONE && tutorialActive(step)) track("tutorial_complete");
      update({ tutorial: next });
    }
  }, [g, step, update]);
  const active = tutorialActive(step);
  useEffect(() => {
    if (!active) setCoachHeight(0);
    return () => setCoachHeight(0);
  }, [active]);
  // Bilgi adımları (oyuncunun "İleri" dediği) birkaç saniye açık kalır, sonra tek satıra küçülür: okumayan oyuncuda
  // kart ekranın altını kapatmaz. Dokununca yeniden açılır; yeni adımda yeniden açık başlar.
  const [closed, setClosed] = useState(-1);
  useEffect(() => {
    const t = setTimeout(() => setClosed(step), COLLAPSE_MS);
    return () => clearTimeout(t);
  }, [step]);
  const open = closed !== step;
  // İlk satıştan sonra küçülen bilgi adımları kendiliğinden ilerler (okumayan oyuncuda rehber 5/10'da asılı kalmaz).
  // Böyle biten rehber gerçek bitiş sayılmaz: ölçümde "atlandı" (yer: auto) olarak görünür.
  const sold = g.sold > 0 || g.delivered > 0;
  const autoStep = active && sold && TUTORIAL[step]?.manual === true && closed === step;
  useEffect(() => {
    if (!autoStep) return;
    const t = setTimeout(() => {
      const next = tutorialNext(step);
      if (next === TUTORIAL_DONE) track("tutorial_skip", { placement: "auto" });
      update({ tutorial: next });
    }, AUTO_MS);
    return () => clearTimeout(t);
  }, [autoStep, step, update]);
  if (!active) return null;
  const st = TUTORIAL[step];
  const text = (s.tutorial.steps as unknown as Record<string, { title: string; text: string }>)[st.id];
  const last = tutorialNext(step) === TUTORIAL_DONE;
  // İlk döngü adımları (üretim/satış) oyun durumuna bağlı: işlem kartta, oyuncu başka ekrandaysa "Git" ana ekrana döner.
  const loop = st.id === "produce" || st.id === "sell";
  const stage = loop ? firstLoopStage(g, now) : null;
  const inCard = loop && stage !== null && stage !== "manual";
  const canReveal = path === st.route && SCROLL_TARGETS.has(st.focus);
  const afterFirstSale = !loop && justSoldFirst(g);
  const compact = st.manual && !inCard && !open;
  const go = () => {
    router.navigate(st.route as never);
    if (SCROLL_TARGETS.has(st.focus)) setTimeout(() => reveal(st.focus), 450);
  };
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 78 }]}>
      <View style={styles.card} testID="tutorial-coach" accessibilityLiveRegion="polite" onLayout={(e) => setCoachHeight(e.nativeEvent.layout.height)}>
        <View style={styles.head}>
          <Icon name="next" size={16} color={color.accent} />
          <Pressable
            testID="tutorial-toggle"
            accessibilityRole="button"
            accessibilityLabel={compact ? s.tutorial.expand : s.tutorial.collapse}
            onPress={() => setClosed(compact ? -1 : step)}
            style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}
          >
            <Txt variant="overline" color={color.accent}>
              {s.tutorial.overline(visibleIndex(step), VISIBLE_TOTAL)}
            </Txt>
            {compact ? <Txt variant="small" color={color.text} numberOfLines={1} style={{ flex: 1 }}>{text.title}</Txt> : null}
            {st.manual && !inCard ? <View style={{ transform: [{ rotate: compact ? "-90deg" : "90deg" }] }}><Icon name="chevronRight" size={14} color={color.muted} /></View> : null}
          </Pressable>
          <GameButton
            testID="tutorial-skip"
            label={s.tutorial.skip}
            variant="ghost"
            size="sm"
            onPress={() => {
              track("tutorial_skip", { placement: st.id });
              update({ tutorial: TUTORIAL_DONE });
            }}
          />
        </View>
        {compact ? null : <Txt variant="bodyStrong">{text.title}</Txt>}
        {compact ? null : <Txt variant="small" color={color.textDim}>{text.text}</Txt>}
        {inCard ? <CoachAction /> : afterFirstSale ? <NextBatchButton /> : null}
        {compact ? null : <View style={styles.row}>
          {/* İşlem kartın içindeyse ayrıca "Git" gösterilmez: kart küçük kalır, alttaki içeriği örtmez. */}
          {inCard ? null : path !== st.route ? (
            <GameButton testID="tutorial-go" label={s.tutorial.go} icon="chevronRight" variant={st.manual || inCard ? "secondary" : "primary"} size="sm" onPress={go} style={{ flex: 1 }} />
          ) : canReveal ? (
            <GameButton testID="tutorial-show" label={s.tutorial.show} icon="chevronRight" variant="secondary" size="sm" onPress={() => reveal(st.focus)} style={{ flex: 1 }} />
          ) : null}
          {st.manual ? (
            <GameButton
              testID="tutorial-next"
              label={last ? s.tutorial.done : s.tutorial.next}
              icon={last ? "check" : "next"}
              size="sm"
              onPress={() => {
                const next = tutorialNext(step);
                if (next === TUTORIAL_DONE) track("tutorial_complete");
                update({ tutorial: next });
              }}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.md, right: space.md, alignItems: "center" },
  card: {
    width: "100%",
    maxWidth: 520,
    gap: 4,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(14,22,36,0.97)",
    borderWidth: 1.5,
    borderColor: color.accent,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  row: { flexDirection: "row", gap: space.sm, marginTop: space.xs },
  running: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: space.xs },
  banner: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: tone.accent.line, backgroundColor: tone.accent.bg },
  bannerGold: { borderColor: tone.gold.line, backgroundColor: tone.gold.bg, shadowColor: color.gold, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  stat: { flexBasis: "47%", flexGrow: 1, gap: 2, padding: space.sm, borderRadius: radius.md, borderWidth: 1 },
  netCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: space.sm, borderRadius: radius.md, borderWidth: 1.5, backgroundColor: "rgba(14,22,36,0.6)" },
});

/** Dönüş ekranı: yarı hızda kendi kendine üretim ya da yöneticinin tam hızda yaptıkları, kartlarla. */
function Stat({ icon, label, value, tn = "neutral" }: { icon: IconName; label: string; value: string; tn?: Tone }) {
  return (
    <View style={[styles.stat, { backgroundColor: tone[tn].bg, borderColor: tone[tn].line }]}>
      <View style={styles.head}>
        <Icon name={icon} size={16} color={tone[tn].fg} />
        <Txt variant="small" color={color.textDim} numberOfLines={1}>{label}</Txt>
      </View>
      <Txt variant="bodyStrong" color={tone[tn].fg} numberOfLines={1}>{value}</Txt>
    </View>
  );
}

export function AwaySheet() {
  const { g, now, away, dismissAway } = useAtolye();
  if (!away) return null;
  const name = catalog[away.product as ProductId]?.name || away.product;
  const managed = away.managed > 0;
  const left = g.rewards.managerMs ?? 0;
  const net = away.cashIn - away.cashOut;
  const stockValue = Math.max(0, away.units - away.soldUnits) * market(g, now, away.product).price;
  return (
    <Sheet visible onClose={dismissAway} title={s.away.title} icon={managed ? "manager" : "crate"} testID="away-sheet">
      <View style={{ gap: space.sm }}>
        <View style={[styles.banner, managed ? styles.bannerGold : null]}>
          <Icon name={managed ? "manager" : "production"} size={22} color={managed ? color.gold : color.accentHi} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{managed ? s.away.managerTitle : s.away.halfTitle}</Txt>
            <Txt variant="small" color={color.textDim}>{managed ? s.away.managerRan(duration(away.managed)) : name}</Txt>
          </View>
        </View>
        <View style={styles.grid}>
          <Stat icon="production" label={s.away.produced} value={s.away.units(count(away.units))} tn="accent" />
          {managed ? <Stat icon="truck" label={s.away.sold} value={s.away.units(count(away.soldUnits))} tn="tech" /> : null}
          {managed ? <Stat icon="task" label={s.away.delivered} value={s.away.orders(count(away.delivered))} tn="tech" /> : null}
          {stockValue > 0 ? <Stat icon="warehouse" label={s.away.stock} value={moneyShort(stockValue)} /> : null}
          {managed ? <Stat icon="money" label={s.away.cashIn} value={moneyShort(away.cashIn, { sign: true })} tn="good" /> : null}
          {managed ? <Stat icon="exchange" label={s.away.cashOut} value={moneyShort(-away.cashOut, { sign: true })} tn="bad" /> : null}
        </View>
        {managed ? (
          <View style={[styles.netCard, { borderColor: tone[net >= 0 ? "good" : "bad"].line }]}>
            <Txt variant="bodyStrong">{s.away.net}</Txt>
            <Txt variant="numberLg" color={tone[net >= 0 ? "good" : "bad"].fg}>{moneyShort(net, { sign: true })}</Txt>
          </View>
        ) : null}
        {managed && left > 0 ? <Txt variant="small" color={color.gold}>{s.away.managerLeft(duration(left))}</Txt> : null}
        <Txt variant="small" color={color.textDim}>{managed ? s.away.managerRule : s.away.rule}</Txt>
        <View style={styles.row}>
          <GameButton testID="away-sell" label={s.away.sell} icon="chevronRight" variant="secondary" onPress={() => { dismissAway(); router.navigate("/piyasa" as never); }} style={{ flex: 1 }} />
          <GameButton testID="away-ok" label={s.away.ok} onPress={dismissAway} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}
