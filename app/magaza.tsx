// Mağaza: gerçek uygulama içi satın alma. Fiyat yalnız mağazadan (StoreKit/Play) gelir; kodda yoktur.
// Mağaza yoksa (Expo Go, sürüm dışı) düğmeler kilitli ve nedeni yazılıdır. Sahte indirim, geri sayım
// veya "son fırsat" yoktur; paket değeri oyun içi karşılığıyla dürüstçe anlatılır.
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { router } from "expo-router";
import { Screen } from "../src/design/Screen";
import { GameButton, Note, Panel, Pill, Resource, Section, Txt } from "../src/design/components";
import { ArtStage, BUILDINGS, FINANCE, STORE_ART } from "../src/design/art";
import { money } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { useAtolye } from "../src/session";
import { useStore } from "../src/monetization/contracts";
import { track } from "../src/monetization/analytics";
import { entitlementIds, iapProducts, MANAGER_TIER_MS, permanentManagerMs, permanentSpeedBps, SPEED_TIER_BPS, type Entitlement, type IapId, type IapProduct } from "../src/monetization/catalog";
import { packRatio } from "../src/monetization/iap/economy";
import { iapText, storeText as T } from "../src/monetization/iap/strings";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

const PACKS: { id: IapId; art: ImageSourcePropType; glow: string }[] = [
  { id: "cash_250k", art: FINANCE.cash, glow: color.good },
  { id: "cash_750k", art: FINANCE.crate, glow: color.accent },
  { id: "cash_2500k", art: FINANCE.gold, glow: color.gold },
  { id: "cash_5000k", art: FINANCE.vault, glow: color.tech },
  { id: "cash_10000k", art: FINANCE.chest, glow: color.orange },
];
const ADVANTAGES: { id: IapId; art: ImageSourcePropType; glow: string; covers?: Entitlement }[] = [
  { id: "luxury_factory", art: BUILDINGS.electronics, glow: color.gold, covers: "luxury" },
  { id: "premium_empire", art: FINANCE.bank, glow: color.gold },
];

const SPEEDS: { id: IapId; ent: Entitlement; art: ImageSourcePropType; tone: string }[] = [
  { id: "premium_production", ent: "production", art: STORE_ART.speed_25, tone: color.tech },
  { id: "speed_50", ent: "speed50", art: STORE_ART.speed_50, tone: color.good },
  { id: "speed_75", ent: "speed75", art: STORE_ART.speed_75, tone: color.orange },
  { id: "speed_100", ent: "speed100", art: STORE_ART.speed_100, tone: color.gold },
];
const MANAGERS: { id: IapId; ent: Entitlement; hours: number; art: ImageSourcePropType; gold: boolean }[] = [
  { id: "manager_12h", ent: "manager12", hours: 12, art: STORE_ART.manager_12h, gold: false },
  { id: "manager_24h", ent: "manager24", hours: 24, art: STORE_ART.manager_24h, gold: true },
];
const P = sb.magaza.pro;

const pct = { format: (v: number) => v.toLocaleString(intlLocale(), { maximumFractionDigits: 1 }) };
/** Paketin oyun içi karşılığı: gerçek yatırım kalemleri toplamına göre, abartısız. */
function valueLine(cash: number) {
  const ratio = packRatio(cash);
  return ratio >= 1.5 ? T.valueOver(pct.format(ratio)) : T.valueOf(Math.round(ratio * 100));
}

export default function Store() {
  const { g } = useAtolye();
  const store = useStore();
  useEffect(() => track("store_visit", {}), []);

  const working = store.status === "purchasing" || store.status === "restoring";
  const ownedAll = (p: IapProduct) => p.kind === "nonConsumable" && p.entitlements.every((e) => g.owned.includes(e));
  const empire = g.owned.includes("empire");

  /** Düğmenin kilit nedeni (boş = satın alınabilir). */
  const why = (id: IapId): string | undefined => {
    if (!store.available) return store.message || iapText.noStoreNative;
    if (!store.prices[id]) return iapText.priceLoading + ". " + iapText.priceMissing;
    if (working || store.status === "loading") return iapText.busy;
    return undefined;
  };
  /**
   * Doğrudan StoreKit/Play satın alma ekranı açılır: uygulama kendi onay penceresini göstermez (Apple'ın zorunlu
   * onayı tek onaydır). Çift dokunma, "işlem sürüyor" durumu, iptal ve hata yönetimi `store.buy` ve düğme
   * kilidinde (`locked`) kalır. Sonuç mağaza dinleyicisinden gelir; düğme başarı göstermez ("dialog").
   */
  const purchase = (id: IapId) => {
    void store.buy(id);
    return "dialog" as const;
  };
  const buyButton = (id: IapId) => (
    <GameButton
      testID={"store-buy-" + id}
      label={T.buy}
      sub={store.prices[id] ?? iapText.priceLoading}
      variant={iapProducts[id].kind === "nonConsumable" ? "premium" : "primary"}
      size="md"
      icon="store"
      locked={why(id)}
      onPress={() => purchase(id)}
    />
  );

  const state = store.available ? (working ? "work" : "ok") : store.status === "loading" ? "load" : "off";
  return (
    <Screen title={T.title} overline={T.overline} testID="screen-store">
      <Panel kind={state === "off" ? "danger" : "gold"} overline={T.status} title={state === "ok" ? T.connected : state === "off" ? T.unavailable : state === "work" ? T.working : T.connecting} icon="store" testID="store-status">
        <View style={styles.statusRow}>
          <Resource icon="money" value={money(g.cash)} label={T.balance} tone="gold" />
          {working || state === "load" ? <ActivityIndicator color={color.accent} accessibilityLabel={T.working} /> : null}
        </View>
        {store.message ? (
          <Txt variant="small" color={state === "off" ? color.bad : color.textDim} accessibilityLiveRegion="polite" testID="store-message">
            {store.message}
          </Txt>
        ) : null}
        {g.owned.length ? (
          <View style={styles.badges}>
            {entitlementIds
              .filter((e) => g.owned.includes(e))
              .map((e) => (
                <Pill key={e} tone="gold" icon="check" text={e === "production" ? sb.magaza.entitlement.production : e === "luxury" ? sb.magaza.entitlement.luxury : e === "empire" ? sb.magaza.entitlement.empire : sb.magaza.entitlement[e]} />
              ))}
          </View>
        ) : null}
      </Panel>

      <Section title={P.speedTitle} hint={P.speedHint} />
      <View style={styles.grid}>
        {SPEEDS.map(({ id, ent, art, tone }) => {
          const p = iapProducts[id];
          const tier = SPEED_TIER_BPS[ent] ?? 0;
          const have = permanentSpeedBps(g.owned) >= tier;
          return (
            <View key={id} style={[styles.card, have && { borderColor: color.good }]} testID={"store-speed-" + id}>
              <ArtStage id={"speed-" + id} source={art} glow={tone} height={104} />
              <Txt variant="number" color={tone} style={styles.num}>{P.speedBadge(tier / 100)}</Txt>
              <Txt variant="label" numberOfLines={2}>{p.name}</Txt>
              <Txt variant="small" color={color.muted}>{p.description}</Txt>
              <View style={{ marginTop: "auto", paddingTop: space.sm }}>
                {have ? <Pill tone="good" icon="check" text={g.owned.includes(ent) ? iapText.owned : iapText.covered} /> : buyButton(id)}
              </View>
            </View>
          );
        })}
      </View>

      <Section title={P.managerTitle} hint={P.managerHint} />
      {(g.rewards.managerMs ?? 0) > 0 ? (
        <Pill tone="gold" icon="worker" text={P.managerLeft((Math.round(((g.rewards.managerMs ?? 0) / 3_600_000) * 10) / 10).toLocaleString(intlLocale()))} />
      ) : null}
      <View style={styles.grid}>
        {MANAGERS.map(({ id, ent, hours, art, gold }) => {
          const p = iapProducts[id];
          const have = permanentManagerMs(g.owned) >= (MANAGER_TIER_MS[ent] ?? 0);
          return (
            <View key={id} style={[styles.card, gold && styles.goldCard, have && { borderColor: color.good }]} testID={"store-manager-" + id}>
              <ArtStage id={"manager-" + id} source={art} glow={gold ? color.gold : color.tech} height={120} />
              <Txt variant="number" color={gold ? color.gold : color.text} style={styles.num}>{P.hours(hours)}</Txt>
              <Txt variant="label" numberOfLines={2}>{p.name}</Txt>
              <Txt variant="small" color={color.muted}>{p.description}</Txt>
              <Txt variant="micro" color={gold ? color.gold : color.accent}>{P.managerDoes}</Txt>
              <View style={{ marginTop: "auto", paddingTop: space.sm }}>
                {have ? <Pill tone="good" icon="check" text={g.owned.includes(ent) ? iapText.owned : iapText.covered} /> : buyButton(id)}
              </View>
            </View>
          );
        })}
      </View>

      <Section title={T.packs} hint={T.packsHint} />
      <View style={styles.grid}>
        {PACKS.map(({ id, art, glow }) => {
          const p = iapProducts[id];
          return (
            <View key={id} style={styles.card} testID={"store-pack-" + id}>
              <ArtStage id={"pack-" + id} source={art} glow={glow} height={104} />
              <Txt variant="h3" numberOfLines={2}>{p.name}</Txt>
              <Txt variant="number" color={color.gold} style={styles.num} numberOfLines={1} adjustsFontSizeToFit>
                {money(p.cash)}
              </Txt>
              <Txt variant="small" color={color.muted}>
                {T.value}: {valueLine(p.cash)}.
              </Txt>
              <Txt variant="small" color={color.muted}>{p.description}</Txt>
              <Txt variant="micro" color={color.faint}>{T.noSkip}</Txt>
              <View style={{ marginTop: "auto", paddingTop: space.sm }}>{buyButton(id)}</View>
            </View>
          );
        })}
      </View>

      <Section title={T.advantages} hint={T.advantagesHint} />
      <View style={{ gap: space.sm }}>
        {ADVANTAGES.map(({ id, art, glow, covers }) => {
          const p = iapProducts[id];
          const owned = ownedAll(p);
          const included = !owned && covers !== undefined && empire;
          return (
            <View key={id} style={styles.row} testID={"store-adv-" + id}>
              <View style={styles.advArt}>
                <ArtStage id={"adv-" + id} source={art} glow={glow} height={84} />
              </View>
              <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
                <Txt variant="h3" numberOfLines={2}>{p.name}</Txt>
                <Txt variant="small" color={color.muted}>{p.description}</Txt>
                {owned ? (
                  <View style={{ flexDirection: "row" }}>
                    <Pill tone="good" icon="check" text={iapText.owned} />
                  </View>
                ) : included ? (
                  <View style={{ flexDirection: "row" }}>
                    <Pill tone="good" icon="check" text={iapText.covered} />
                  </View>
                ) : (
                  <View style={{ paddingTop: space.xs }}>{buyButton(id)}</View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      <GameButton
        testID="store-restore"
        label={T.restore}
        sub={T.restoreSub}
        variant="secondary"
        size="md"
        icon="unlock"
        locked={store.available ? (working || store.status === "loading" ? iapText.busy : undefined) : store.message || iapText.noStoreNative}
        onPress={() => {
          void store.restore();
          return "dialog";
        }}
      />
      <Note>{T.restoreNote}</Note>

      <Panel kind="inset" overline={T.legalTitle} icon="shield" testID="store-legal">
        {T.legal.map((line) => (
          <Note key={line}>{line}</Note>
        ))}
        {store.region ? <Note>{T.region(store.region)}</Note> : null}
        <Pressable accessibilityRole="link" accessibilityLabel={T.privacy} hitSlop={8} onPress={() => router.navigate("/gizlilik" as never)}>
          <Txt variant="label" color={color.accent}>{T.privacy}</Txt>
        </Pressable>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  goldCard: { borderColor: color.gold, borderWidth: 2, shadowColor: color.gold, shadowOpacity: 0.7, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  advArt: { width: 96, alignSelf: "flex-start", borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: color.line },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.xs },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  card: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: 6,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  num: { fontVariant: ["tabular-nums"] },
  row: {
    flexDirection: "row",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
});
