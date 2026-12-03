// Mağaza: gerçek uygulama içi satın alma. Fiyat yalnız mağazadan (StoreKit/Play) gelir; kodda yoktur.
// Mağaza yoksa (Expo Go, sürüm dışı) düğmeler kilitli ve nedeni yazılıdır. Sahte indirim, geri sayım
// veya "son fırsat" yoktur; paket değeri oyun içi karşılığıyla dürüstçe anlatılır.
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { router } from "expo-router";
import { Screen } from "../src/design/Screen";
import { GameButton, Note, Panel, Pill, Resource, Section, Txt } from "../src/design/components";
import { Icon, type IconName } from "../src/design/icons";
import { money } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { useAtolye } from "../src/session";
import { useStore } from "../src/monetization/contracts";
import { track } from "../src/monetization/analytics";
import { entitlementIds, iapProducts, type Entitlement, type IapId, type IapProduct } from "../src/monetization/catalog";
import { packRatio } from "../src/monetization/iap/economy";
import { iapText, storeText as T } from "../src/monetization/iap/strings";

const PACKS: { id: IapId; icon: IconName; glow: string }[] = [
  { id: "cash_250k", icon: "money", glow: color.good },
  { id: "cash_750k", icon: "money", glow: color.accent },
  { id: "cash_2500k", icon: "gold", glow: color.gold },
  { id: "cash_5000k", icon: "bank", glow: color.accent },
  { id: "cash_10000k", icon: "bank", glow: color.orange },
];
const ADVANTAGES: { id: IapId; icon: IconName; glow: string; covers?: Entitlement }[] = [
  { id: "premium_production", icon: "production", glow: color.tech, covers: "production" },
  { id: "luxury_factory", icon: "factory", glow: color.gold, covers: "luxury" },
  { id: "premium_empire", icon: "crown", glow: color.gold },
];

function Art({ icon, glow, size = 56 }: { icon: IconName; glow: string; size?: number }) {
  const id = "store-glow-" + icon + glow.replace("#", "");
  return (
    <View style={[styles.art, { width: size, height: size }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="45%" r="60%">
            <Stop offset="0" stopColor={glow} stopOpacity="0.45" />
            <Stop offset="1" stopColor={glow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Icon name={icon} size={size * 0.56} color={glow} accent={color.text} />
    </View>
  );
}

const pct = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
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
                <Pill key={e} tone="gold" icon="check" text={e === "production" ? "Premium Üretim" : e === "luxury" ? "Lüks Fabrika" : "Premium İmparatorluk"} />
              ))}
          </View>
        ) : null}
      </Panel>

      <Section title={T.packs} hint={T.packsHint} />
      <View style={styles.grid}>
        {PACKS.map(({ id, icon, glow }) => {
          const p = iapProducts[id];
          return (
            <View key={id} style={styles.card} testID={"store-pack-" + id}>
              <Art icon={icon} glow={glow} />
              <Txt variant="h3" numberOfLines={2}>{p.name}</Txt>
              <Txt variant="number" color={color.gold} style={styles.num} numberOfLines={1} adjustsFontSizeToFit>
                {money(p.cash)}
              </Txt>
              <Txt variant="small" color={color.muted}>
                {T.value}: {valueLine(p.cash)}.
              </Txt>
              <Txt variant="micro" color={color.faint}>{T.noSkip}</Txt>
              <View style={{ marginTop: "auto", paddingTop: space.sm }}>{buyButton(id)}</View>
            </View>
          );
        })}
      </View>

      <Section title={T.advantages} hint={T.advantagesHint} />
      <View style={{ gap: space.sm }}>
        {ADVANTAGES.map(({ id, icon, glow, covers }) => {
          const p = iapProducts[id];
          const owned = ownedAll(p);
          const included = !owned && covers !== undefined && empire;
          return (
            <View key={id} style={styles.row} testID={"store-adv-" + id}>
              <Art icon={icon} glow={glow} size={64} />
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
  art: {
    borderRadius: radius.md,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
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
