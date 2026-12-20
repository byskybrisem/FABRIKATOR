// Fabrika: canlı 3B sahne + üretim paneli + sıradaki adım + hızlı erişim.
import { useState } from "react";
import { Alert, Linking, Pressable, Share, StyleSheet, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { FactoryStage } from "../src/scene/FactoryStage";
import { Screen } from "../src/design/Screen";
import { GameButton, GuideCard, Meter, Panel, Pill, ProductArt, Stat, StatGrid, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { clock, count, money, moneyShort } from "../src/design/format";
import { color, font, radius, space } from "../src/design/tokens";
import { usePrefs } from "../src/prefs";
import { cleanName, NAME_MAX } from "../src/prefsModel";
import { t } from "../src/i18n";
import { nextStep, plan, recommend, ROUTES } from "../src/game/advisor";
import { activeGoal } from "../src/game/progression";
import { progress, snapshot } from "../src/game/factoryState";
import { useFeedback } from "../src/feedback/FeedbackProvider";
import { NOTICE_ICON } from "../src/feedback/noticeIcons";
import { noticeBody } from "../src/game/notifications";
import { available, catalog, loanQuote, lotsOf, materialBuyCost, MAX_STAFF, products, seats, unlocked, upgradePrice, WAGE, workshopUpgradeFunds, type ProductId } from "../src/workshop";
import { claimTxId, dailyView, deviceTz } from "../src/monetization/retention/model";
import { localDay } from "../src/monetization/rewards";
import { track } from "../src/monetization/analytics";
import { DailyHint } from "../src/monetization/DailyPanel";
import { ProductionNotifier } from "../src/monetization/ProductionNotifier";
import { RewardAdRow } from "../src/monetization/RewardAdRow";
import { screensB as sb } from "../src/i18n/screensB";
import { monetization as m } from "../src/i18n/monetization";
import { firstSteps, stepWindow, type FirstStep } from "../src/monetization/retention/firstSteps";
import { NextBatchButton, useTutorialFocus } from "../src/design/TutorialCoach";
import { BatchEvent, QcBelt } from "../src/design/BatchPlay";
import { demandRenewIn, firstLoopStage, firstSale, firstSaleQuote, justSoldFirst, nextBatch, QUICK_PRODUCT, quickStartPlan } from "../src/game/quickStart";
import { anchor } from "../src/design/focusReveal";
import { SHARE_SNOOZE_MS, shareCardDue, sharePostText, threadsIntentUrl } from "../src/game/shareCard";
import { SHARE_GRANT_ID, SHARE_REWARD } from "../src/monetization/rewards";
import { ArtIcon, BUILDINGS } from "../src/design/art";

const go = (path: string) => router.navigate(path as never);

/** Rehber açıkken vurgulanan öğe öne çıkar, diğerleri soluklaşır. */
const lit = (focus: string | null, id: string) => (focus === null ? null : focus === id ? styles.lit : styles.dim);

function Quick({ icon, label, value, path, badge, focus }: { icon: IconName; label: string; value: string; path: string; badge?: number; focus: string | null }) {
  return (
    <Pressable
      ref={anchor("quick-" + path.slice(1))}
      testID={"quick-" + path.slice(1)}
      accessibilityRole="button"
      accessibilityLabel={label + ", " + value}
      onPress={() => go(path)}
      style={({ pressed }) => [styles.quick, lit(focus, "quick-" + path.slice(1)), pressed && { backgroundColor: color.surfaceHi, transform: [{ scale: 0.97 }] }]}
    >
      <View style={styles.quickIcon}>
        <Icon name={icon} size={22} color={color.accent} accent={color.text} />
        {badge ? <View style={styles.quickBadge}><Txt variant="micro" color={color.onAccent}>{String(badge)}</Txt></View> : null}
      </View>
      <Txt variant="label" numberOfLines={1}>{label}</Txt>
      <Txt variant="small" color={color.muted} numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>{value}</Txt>
    </Pressable>
  );
}

/** Başlangıç görev zinciri: ekranın üstünde sıradaki görev, ödül hazırsa "Al". */
function QuestBar({ step, n, total, focus }: { step: FirstStep; n: number; total: number; focus: string | null }) {
  const { g, now, execute } = useAtolye();
  // İlk satıştan önce görev, oyun durumuna bağlı: üret → sayaç → sat (boş Satış ekranına götürmez).
  const stage = firstLoopStage(g, now);
  const f = sb.index.firstRun;
  const loop =
    stage === "start" ? { title: f.questStart, hint: f.questStartHint, route: "/" }
    : stage === "running" ? { title: f.questRunning, hint: f.questRunningHint(clock(g.ready - now)), route: "/" }
    : stage === "sell" ? { title: f.questSell, hint: f.questSellHint, route: "/" }
    : stage === "noDemand" ? { title: f.noDemandTitle, hint: f.noDemandText(clock(demandRenewIn(g, now))), route: ROUTES.orders }
    : null;
  // Makine yükseltme görevi: ne kadar kaldığı ve (yetiyorsa) tek dokunuşla yükseltme; ekonomi aynı komut.
  const up = !loop && step.claim === "starterUpgrade" && !step.done && g.level < 2 ? upgradeState(g) : null;
  // İlk faiz görevi: bankada para yoksa tek dokunuşla Banka ekranındaki ilk tutarı yatırır; varsa faizin geleceği süre.
  const dep = !loop && step.claim === "starterDeposit" && !step.done && !step.claimable ? depositState(g, now) : null;
  // Kredi geçmişi görevi: ne istendiği ve Banka'ya tek dokunuş; kredi oyuncunun kararı, burada çekilmez.
  const loan = !loop && step.claim === "starterLoan" && !step.done && !step.claimable ? loanState(g, now) : null;
  const title = loop ? loop.title : step.title;
  const hint = loop ? loop.hint : up ? up.hint : dep ? dep.hint : loan ? loan : step.hint;
  const route = loop ? loop.route : step.route;
  return (
    <Pressable ref={anchor("quest-bar")} testID="quest-bar" accessibilityRole="button" onPress={() => (route === "/" ? undefined : go(route))} style={[styles.quest, lit(focus, "quest-bar")]}>
      <Icon name="task" size={18} color={color.gold} accent={color.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="overline" color={color.gold}>{m.firstSteps.chain.progress(n, total)}</Txt>
        <Txt variant="bodyStrong" numberOfLines={1}>{title}</Txt>
        <Txt variant="small" color={color.textDim} numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>{hint}</Txt>
      </View>
      {step.claimable && step.claim ? (
        <GameButton testID={"quest-claim-" + step.claim} label={m.firstSteps.chain.claim} size="sm" onPress={() => execute("reward", { id: step.claim })} />
      ) : dep?.ready ? (
        <GameButton testID="quest-deposit" label={f.depositNow(moneyShort(DEPOSIT_STEP))} size="sm" onPress={() => execute("deposit", DEPOSIT_STEP)} />
      ) : loan && g.loans.length === 0 ? (
        <GameButton testID="quest-bank" label={f.loanGo} size="sm" onPress={() => go(ROUTES.bank)} />
      ) : up?.ready ? (
        <GameButton testID="quest-upgrade" label={f.upgradeNow(up.price)} size="sm" onPress={() => execute("upgrade")} />
      ) : (
        <Txt variant="label" color={color.muted} style={{ fontVariant: ["tabular-nums"] }}>{step.current}/{step.target}</Txt>
      )}
    </Pressable>
  );
}

/**
 * Parti sürerken tek yan adım: toplanmamış günlük ödül ya da boş koltuğa ikinci çalışan. Oyuncu 1 dakikalık
 * parti boyunca boş beklemez; komutlar ve fiyatlar oyunun kendisi (ekonomi değişmez).
 */
function SideStep() {
  const { g, now, execute, grant } = useAtolye();
  const { prefs, update } = usePrefs();
  const f = sb.index.firstRun;
  const v = dailyView(g, now, deviceTz(now));
  // Giriş ödülü ve ücretsiz paket burada tek dokunuşla alınır (Görevler'e gitmeden). Aynı ödül defteri ve
  // işlem kimliği kullanılır; günde bir kez önerilir, bir sorun olursa oyuncu o gün bir daha yönlendirilmez.
  const open = [...(v.login.claimedToday ? [] : ["login"]), ...(v.freeTaken ? [] : ["free"])];
  if (open.length && prefs.dailyHintDay !== v.today) {
    const amount = (v.login.claimedToday ? 0 : v.login.amount) + (v.freeTaken ? 0 : v.freeAmount);
    const claim = () => {
      update({ dailyHintDay: v.today });
      const at = Date.now();
      let last: { ok: boolean; error?: string } = { ok: true };
      for (const id of open) {
        const r = grant("daily", claimTxId(id, localDay(at, deviceTz(at)), Math.random().toString(36).slice(2, 10)), id);
        if (!r.ok) return { ok: false as const, error: r.error };
        if (id === "login" && !r.duplicate) track("daily_login");
        last = r;
      }
      return last.ok ? { ok: true as const } : { ok: false as const, error: last.error };
    };
    return <GameButton testID="side-daily" label={f.sideDailyClaim(moneyShort(amount))} sub={f.sideDailyClaimSub} icon="gift" variant="secondary" size="sm" onPress={claim} />;
  }
  if (g.staff < seats(g.level) && g.staff < MAX_STAFF && g.cash >= WAGE * 3)
    return <GameButton testID="side-hire" label={f.sideHire(moneyShort(WAGE))} sub={f.sideHireSub} icon="worker" variant="secondary" size="sm" onPress={() => execute("hire")} />;
  return null;
}

/**
 * Yeni açılan ürün bir kez önerilir: tek düğme hep son ürünü tekrarlamasın. "Dene" bir partilik malzemeyi alıp
 * (boştaki çalışanları atayıp) o ürünü başlatır; tek işlem, yarım kalmaz. Gösterildiği tercihlerde tutulur.
 */
function NewProduct() {
  const { g, now, executeSeq } = useAtolye();
  const { prefs, update } = usePrefs();
  const f = sb.index.firstRun;
  const p = products.find((x) => x !== (g.jobProduct || QUICK_PRODUCT) && unlocked(g, x) && !prefs.introduced.includes(x) && g.goods[x].qty === 0 && x !== QUICK_PRODUCT);
  if (!p) return null;
  const r = catalog[p as ProductId];
  const pl = plan(g, p, now);
  const seen = () => update({ introduced: [...prefs.introduced, p] });
  const cost = (lotsOf(g, p) < 1 ? materialBuyCost(r, 1, now) : 0) + r.energy + r.packaging;
  const canStart = !g.job && g.workers + Math.max(0, Math.min(g.staff, seats(g.level)) - g.workers) > 0 && g.cash >= cost;
  const tryIt = () => {
    seen();
    if (!canStart) return void go(ROUTES.product(p));
    const seat = Math.max(0, Math.min(g.staff, seats(g.level)) - g.workers);
    return executeSeq([
      ...(lotsOf(g, p) < 1 ? [{ cmd: "buy" as const, arg: { product: p, qty: 1 } }] : []),
      ...Array.from({ length: seat }, () => ({ cmd: "assign" as const, arg: {} })),
      { cmd: "start" as const, arg: { product: p, qty: 1 } },
    ]);
  };
  return (
    <Panel kind="accent" overline={f.newProduct(r.name)} title={r.name} testID="new-product">
      {pl ? <Txt variant="small" color={color.good}>{f.newProductSub(moneyShort(pl.one.profit, { sign: true }))}</Txt> : null}
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <GameButton testID="new-product-try" label={canStart ? f.newProductTry : f.newProductOpen} icon="production" size="sm" style={{ flex: 1 }} onPress={tryIt} />
        <GameButton testID="new-product-later" label={f.newProductLater} variant="ghost" size="sm" onPress={seen} />
      </View>
    </Panel>
  );
}

/** Banka ekranındaki ilk mevduat tutarı (₺10.000); faiz banka gününde gelir. */
const DEPOSIT_STEP = 1000000;
function depositState(g: ReturnType<typeof useAtolye>["g"], now: number) {
  const f = sb.index.firstRun;
  if (g.bank > 0) return { ready: false, hint: f.depositWait(clock(demandRenewIn(g, now))) };
  return { ready: g.cash >= DEPOSIT_STEP * 2, hint: f.depositHint(money(DEPOSIT_STEP)) };
}

/** Kredi geçmişi görevinin durumu: kredi yoksa ne yapılacağı, varsa ilk taksidin otomatik ödeneceği süre. */
function loanState(g: ReturnType<typeof useAtolye>["g"], now: number) {
  const f = sb.index.firstRun;
  return g.loans.length > 0 ? f.loanWait(clock(demandRenewIn(g, now))) : f.loanHint;
}

/** Makine yükseltmeye ne kaldı: kâr şartı ve fiyat workshop'taki aynı fonksiyonlardan (ekonomi değişmez). */
function upgradeState(g: ReturnType<typeof useAtolye>["g"]) {
  const f = sb.index.firstRun;
  const price = upgradePrice(g);
  const funds = workshopUpgradeFunds(g);
  const affordable = g.cash >= price && funds >= price;
  const p = money(price);
  if (affordable) return { ready: !g.job, price: moneyShort(price), hint: g.job ? f.upgradeAfterJob(p) : f.upgradeNowHint(p) };
  const lease = !loanQuote(g, "leasing", price).reason;
  const have = money(Math.max(0, funds));
  return { ready: false, price: moneyShort(price), hint: lease ? f.upgradeNeedLease(have, p) : f.upgradeNeed(have, p) };
}

/** İlk dakika: taze kayıtta tek dokunuşla ilk üretim, bitince tek dokunuşla ilk satış (rehber açıksa düğme rehber kartında). */
function FirstRunPanel({ focus, coach }: { focus: string | null; coach: boolean }) {
  const { g, now, executeSeq, execute } = useAtolye();
  const f = sb.index.firstRun;
  const plan = quickStartPlan(g, now);
  const sale = plan ? null : firstSale(g, now);
  const stage = firstLoopStage(g, now);
  if (!plan && !sale && stage !== "noDemand") return null;
  if (stage === "noDemand") {
    return (
      <Panel kind="accent" overline={f.overline} title={f.noDemandTitle} testID="first-run">
        <Txt variant="small" color={color.textDim}>{f.noDemandText(clock(demandRenewIn(g, now)))}</Txt>
        <GameButton testID="first-orders" label={f.ordersButton} icon="orders" variant="secondary" onPress={() => go(ROUTES.orders)} />
      </Panel>
    );
  }
  const product = sale ? sale.product : QUICK_PRODUCT;
  const chair = product === QUICK_PRODUCT;
  return (
    <Panel kind="accent" overline={f.overline} title={plan ? f.startTitle : chair ? f.sellTitle : f.sellTitleAny} testID="first-run">
      <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
        <ProductArt id={product} size={76} pulse={!!sale} />
        <Txt variant="small" color={color.textDim} style={{ flex: 1 }}>{plan ? f.startText : f.sellText}</Txt>
      </View>
      {/* Rehber açıkken aynı düğme rehber kartında durur; burada ikinci kopya karışıklık yaratmasın diye gizlenir. */}
      {coach ? null : plan ? (
        <GameButton style={lit(focus, "home-production")} testID="home-production" label={f.startButton} icon="production" onPress={() => executeSeq(plan)} />
      ) : sale ? (
        <GameButton
          style={lit(focus, "home-production")}
          testID="home-sell"
          label={chair ? f.sellButton(sale.qty) : f.sellButtonAny(sale.qty, catalog[sale.product].short)}
          sub={f.sellSub(moneyShort(firstSaleQuote(g, now, sale).net))}
          icon="money"
          onPress={() => execute("sell", sale)}
        />
      ) : null}
    </Panel>
  );
}

/** Hemen oyna ile gelen oyuncu ilk satıştan sonra fabrikasına isim verir: ad hazır gelir, tek dokunuşla onaylanır. */
/** İlk satış kutlaması ve isim kartı bu kadar süre görünür, sonra kendiliğinden kapanır (isim Ayarlar'dan verilir). */
const CELEBRATE_MS = 60_000;
const soldSeen = new Map<number, number>();
/** İlk satışın üzerinden kutlama süresi geçmedi mi (oturum içi; yeniden açılışta süre yeniden başlar). */
function celebrating(born: number, sold: boolean, now: number) {
  if (!sold) return false;
  if (!soldSeen.has(born)) soldSeen.set(born, now);
  return now - (soldSeen.get(born) ?? now) < CELEBRATE_MS;
}

function NameCard() {
  const { g, now } = useAtolye();
  const { prefs, update } = usePrefs();
  const [name, setName] = useState(prefs.companyName || t.menu.defaultName);
  if (!prefs.founded || prefs.named || !justSoldFirst(g) || !celebrating(g.born, true, now)) return null;
  const f = sb.index.firstRun;
  return (
    <Panel kind="accent" overline={f.soldTitle} title={f.nameTitle} testID="first-name">
      <Txt variant="small" color={color.textDim}>{f.nameText}</Txt>
      <TextInput
        testID="first-name-input"
        value={name}
        onChangeText={setName}
        selectTextOnFocus
        maxLength={NAME_MAX}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        accessibilityLabel={f.nameLabel}
        style={styles.nameInput}
      />
      <GameButton
        testID="first-name-save"
        label={f.nameButton}
        icon="factory"
        onPress={() => update({ companyName: cleanName(name) || t.menu.defaultName, named: true })}
      />
      <GameButton testID="first-name-later" label={f.nameLater} variant="ghost" size="sm" onPress={() => update({ named: true })} />
    </Panel>
  );
}

/**
 * İlk satıştan sonra: kutlama, kasaya giren para ile parti kârı ayrı, tek sıradaki adım (malzeme al ya da
 * sonraki partiyi başlat) ve geri dönme nedeni (kapalıyken depoya üretim). İsim kartına bağlı değildir.
 */
function FirstSaleCard({ coach }: { coach: boolean }) {
  const { g, now } = useAtolye();
  const { prefs } = usePrefs();
  if (!justSoldFirst(g)) return null;
  const f = sb.index.firstRun;
  const cashIn = g.income - g.tax - g.freight;
  // Kutlama bir dakika sürer; sonra kart yalnız sıradaki adımı gösterir (eski "ilk satış" yazısı ekranda kalmaz).
  const party = celebrating(g.born, true, now);
  // Rehber açıkken aynı tek adım rehber kartında durur; kutlama bittiyse burada ayrıca kart gösterilmez.
  if (coach && !party) return null;
  return (
    <Panel kind="plate" overline={prefs.companyName || t.menu.defaultName} title={party ? f.soldTitle : f.nextTitle} right={party ? <Pill text={"+" + count(g.sold)} tone="good" /> : undefined} testID="first-sale">
      {party ? (
        <StatGrid>
          <Stat icon="money" label={f.cashIn} value={moneyShort(cashIn, { sign: true })} />
          <Stat icon="finance" label={f.batchProfit} value={moneyShort(cashIn - g.cogs, { sign: true })} />
        </StatGrid>
      ) : null}
      {coach ? null : <NextBatchButton size="md" />}
      {party ? <Txt variant="small" color={color.textDim}>{f.soldText}</Txt> : null}
      {party ? <RewardAdRow kind="coin" compact /> : null}
    </Panel>
  );
}

/**
 * Ara sıra çıkan Threads paylaşım kartı. Hediye "Paylaş"a basınca verilir (Apple kuralı: paylaşım
 * doğrulanmaz, kullanıcı adı istenmez); sonra Threads hazır metinle açılır. Bir kez verilir.
 */
function ShareCard({ now }: { now: number }) {
  const { g, grant } = useAtolye();
  const { prefs, update } = usePrefs();
  if (!shareCardDue(g, prefs.shareSnoozeUntil, now)) return null;
  const f = sb.index.share;
  const share = () => {
    const nonce = Math.random().toString(36).slice(2, 10);
    const r = grant("daily", SHARE_GRANT_ID + ":" + nonce, SHARE_GRANT_ID);
    if (!r.ok) {
      Alert.alert(f.title, r.error);
      return;
    }
    const text = sharePostText(f.post(prefs.companyName || t.menu.defaultName));
    Linking.openURL(threadsIntentUrl(text)).catch(() => Share.share({ message: text }).catch(() => undefined));
  };
  return (
    <Panel kind="gold" overline={f.overline} title={f.title} right={<Pill text={"+" + moneyShort(SHARE_REWARD)} tone="gold" icon="money" />} testID="share-card">
      <View style={styles.shareRow}>
        <ArtIcon source={BUILDINGS.furniture} size={72} />
        <Txt variant="small" color={color.textDim} style={{ flex: 1 }}>{f.text(moneyShort(SHARE_REWARD))}</Txt>
      </View>
      <GameButton testID="share-threads" label={f.button} icon="money" onPress={share} />
      <GameButton testID="share-later" variant="ghost" label={f.later} onPress={() => update({ shareSnoozeUntil: Date.now() + SHARE_SNOOZE_MS })} />
    </Panel>
  );
}

export default function FactoryHome() {
  const { g, now } = useAtolye();
  const { critical } = useFeedback();
  const snap = snapshot(g);
  const step = nextStep(g, now);
  const goal = activeGoal(g);
  const rec = recommend(g, now);
  const job = g.jobProduct || "chair";
  const ratio = progress(snap, now);
  const stock = products.reduce((s, p) => s + g.goods[p].qty, 0);
  const sellable = products.reduce((s, p) => s + available(g, p), 0);
  const recPlan = rec ? plan(g, rec.id, now) : null;
  /** Ana buton önce üretimi engelleyen ilk sorunu çözdürür (çalışan, malzeme, nakit). */
  const fix = recPlan?.blockers[0]?.fix;
  // Depoda satılacak/teslim edilecek ürün varken panel malzeme almaya değil, sıradaki adıma (sat, teslim et,
  // siparişe bak) götürür: oyuncuya tek ve aynı şey söylenir.
  const stockFirst = !g.job && (step.key === "sell" || step.key === "deliver" || step.key === "marketFull");
  // İlk turdan sonra da tek dokunuş: panel "malzeme al / başlat / sat / teslim et / sipariş al" adımını kendisi yapar;
  // oyuncu her parti için Tedarik, Ürün ve Satış ekranları arasında gidip gelmez. Komutlar oyunun normal komutlarıdır.

  const focus = useTutorialFocus();
  const quest = stepWindow(firstSteps(g));
  // İlk satışa kadar (ve hemen sonrasındaki tek adım kartında) yan teklifler ve reklam ana düğmelerle yarışmaz.
  const firstLoop = firstLoopStage(g, now) !== null;
  const soldFirst = justSoldFirst(g);
  const oneTap = !g.job && !firstLoop && !soldFirst && nextBatch(g, now) !== null;
  const ATELIER_STEPS = ["sell", "deliver", "marketFull", "buy", "start", "broke"];
  return (
    <Screen hud hero={<FactoryStage />} testID="screen-factory">
      <ProductionNotifier />
      {quest.active ? <QuestBar step={quest.active} n={quest.done + 1} total={quest.total} focus={focus} /> : null}
      {critical.map((n) => (
        <Pressable key={n.id} accessibilityRole="button" onPress={() => go(n.route)} style={styles.alert}>
          <Icon name={NOTICE_ICON[n.icon]} size={20} color={color.bad} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{n.title}</Txt>
            <Txt variant="small" color={color.textDim}>{noticeBody(n)}</Txt>
          </View>
          <Icon name="chevronRight" size={16} color={color.muted} />
        </Pressable>
      ))}

      <FirstRunPanel focus={focus} coach={focus !== null} />
      <FirstSaleCard coach={focus !== null} />
      <NameCard />
      {firstLoop || soldFirst ? null : <ShareCard now={now} />}
      {quickStartPlan(g, now) || firstSale(g, now) || firstLoopStage(g, now) === "noDemand" || soldFirst ? null : <Panel
        kind={g.job ? "accent" : "plate"}
        overline={sb.index.panel.overline}
        title={g.job ? catalog[job].name : sb.index.panel.idle}
        right={<Pill text={g.job ? sb.index.panel.running : snap.status === "blocked" ? sb.index.panel.waiting : sb.index.panel.ready} tone={g.job ? "good" : snap.status === "blocked" ? "accent" : "neutral"} />}
        testID="production-panel"
      >
        {g.job ? (
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
            <ProductArt id={job} size={76} pulse />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                <Txt variant="numberLg" style={{ fontVariant: ["tabular-nums"] }}>{sb.index.panel.units(count(g.job))}</Txt>
                <Txt variant="h3" color={color.accent} style={{ fontVariant: ["tabular-nums"] }}>{clock(g.ready - now)}</Txt>
              </View>
              <Meter value={ratio} tone="good" active label={sb.index.panel.progress} />
              <Txt variant="small" color={color.muted}>
                {sb.index.panel.progressLine(Math.round(ratio * 100))}
              </Txt>
            </View>
          </View>
        ) : rec && recPlan ? (
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
            <ProductArt id={rec.id} size={76} />
            <View style={{ flex: 1, gap: 4 }}>
              <Pill text={sb.index.panel.recommended} tone="gold" icon="star" />
              <Txt variant="h3">{catalog[rec.id].name}</Txt>
              <Txt variant="small" color={color.muted}>{rec.reason}</Txt>
              <Txt variant="small" color={recPlan.one.profit >= 0 ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }}>
                {sb.index.panel.profitPerBatch(moneyShort(recPlan.one.profit, { sign: true }))}
              </Txt>
            </View>
          </View>
        ) : (
          <Txt variant="small" color={color.muted}>{sb.index.panel.pickProduct}</Txt>
        )}
        <StatGrid>
          <Stat icon="crate" label={sb.index.panel.inStorage} value={count(stock)} hint={sb.index.panel.sellable(count(sellable))} />
          <Stat icon="worker" label={sb.index.panel.crew} value={g.workers + " / " + seats(g.level)} hint={sb.index.panel.idleCount(g.staff - g.workers)} />
        </StatGrid>
        {g.job && !firstLoop && !soldFirst ? <BatchEvent /> : null}
        {g.job && !firstLoop && !soldFirst ? <QcBelt /> : null}
        {g.job && !firstLoop && !soldFirst ? <SideStep /> : null}
        {g.job && !firstLoop ? <RewardAdRow kind="speedup" compact /> : null}
        {!g.job && !stockFirst && !oneTap && recPlan?.blockers.length ? (
          <View style={styles.blockers} accessibilityLabel={sb.index.panel.blockers}>
            {recPlan.blockers.map((b) => (
              <View key={b.status} style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
                <Icon name="alert" size={14} color={color.accentHi} />
                <Txt variant="small" color={color.accentHi} style={{ flex: 1 }}>{b.text}</Txt>
              </View>
            ))}
          </View>
        ) : null}
        {oneTap ? (
          <View style={{ gap: space.xs }}>
            <NewProduct />
            <NextBatchButton size="md" />
            <GameButton testID="home-other-product" label={sb.index.firstRun.otherProduct} icon="chevronRight" variant="ghost" size="sm" onPress={() => go(ROUTES.production)} />
          </View>
        ) : !g.job && stockFirst ? (
          <GameButton style={lit(focus, "home-production")} testID="home-stock-step" label={step.action} icon={step.key === "sell" ? "money" : step.key === "deliver" ? "truck" : "orders"} onPress={() => go(step.route)} />
        ) : !g.job ? (
          <GameButton
            style={lit(focus, "home-production")}
            testID="home-production"
            label={fix ? fix.label : rec ? sb.index.panel.produce(catalog[rec.id].name) : sb.index.panel.productionScreen}
            icon={fix ? "chevronRight" : "production"}
            onPress={() => go(fix ? fix.route : rec ? ROUTES.product(rec.id) : ROUTES.production)}
          />
        ) : null}
      </Panel>}

      {step.key !== "running" && !firstLoop && !soldFirst && !stockFirst && !(oneTap && ATELIER_STEPS.includes(step.key)) ? (
        <GuideCard testID="next-step" step={sb.index.nextStep} title={step.title} text={step.text} action={step.action} onAction={() => go(step.route)} />
      ) : null}

      <View style={styles.quickRow}>
        <Quick icon="raw" label={sb.index.quick.supply} value={sb.index.quick.supplyValue(g.materials.board.qty)} path={ROUTES.supply} focus={focus} />
        <Quick icon="market" label={sb.index.quick.sales} value={sb.index.quick.salesValue(count(sellable))} path={ROUTES.market} focus={focus} />
        <Quick icon="orders" label={sb.index.quick.orders} value={sb.index.quick.ordersValue(g.orders.length)} path={ROUTES.orders} badge={g.offers.length} focus={focus} />
        <Quick icon="worker" label={sb.index.quick.staff} value={sb.index.quick.staffValue(g.staff)} path={ROUTES.staff} focus={focus} />
      </View>

      {firstLoop ? null : <DailyHint />}

      {goal ? (
        <Pressable accessibilityRole="button" onPress={() => go(ROUTES.tasks)} style={styles.goal}>
          <Icon name="task" size={22} color={color.gold} accent={color.text} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="overline" color={color.gold}>{sb.index.nextGoal}</Txt>
            <Txt variant="bodyStrong">{goal.label}</Txt>
            <Meter value={goal.current / goal.target} tone="gold" height={6} ticks={goal.target > 1 ? goal.target : 0} />
          </View>
          <Txt variant="label" color={color.muted} style={{ fontVariant: ["tabular-nums"] }}>{goal.current}/{goal.target}</Txt>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  shareRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  lit: { borderWidth: 2, borderColor: color.accent, opacity: 1 },
  nameInput: {
    fontFamily: font.semibold,
    fontSize: 20,
    color: color.text,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.lineHi,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 52,
  },
  dim: { opacity: 0.4 },
  quest: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.gold,
  },
  blockers: {
    gap: 4,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: "rgba(242,162,58,0.08)",
    borderWidth: 1,
    borderColor: "rgba(242,162,58,0.3)",
  },
  alert: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: "#2A1517",
    borderWidth: 1,
    borderColor: "#6B2A2A",
  },
  quickRow: { flexDirection: "row", gap: space.sm },
  quick: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: space.md,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  quickBadge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  goal: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: "rgba(244,206,91,0.35)",
  },
});
