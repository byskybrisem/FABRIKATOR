// Üretim ekranlarının ortak parçaları: durum tonu, malzeme ihtiyacı, kilit açıklaması.
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { GameButton, Meter, ProductArt, Sheet, Txt } from "../design/components";
import { Icon } from "../design/icons";
import { color, radius, space, type Tone } from "../design/tokens";
import type { ProductStatus } from "../game/advisor";
import { unlockOf } from "../game/progression";
import { materials, type ProductId } from "../workshop";
import { t } from "../i18n";
import { intlLocale } from "../i18n/core.ts";
import { screensB as sb } from "../i18n/screensB";

export const STATUS_TONE: Record<ProductStatus, Tone> = {
  ready: "good",
  busy: "tech",
  noCrew: "accent",
  noMaterial: "bad",
  noCash: "bad",
  locked: "neutral",
};

export function Need({ id, have, need }: { id: "board" | "kit"; have: number; need: number }) {
  const ok = have >= need;
  return (
    <View style={styles.need} accessible accessibilityLabel={sb.lockSheet.need(materials[id].name, need, have)}>
      <ProductArt id={id} size={26} plate={false} />
      <Txt variant="bodyStrong" color={ok ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }}>
        {have}/{need}
      </Txt>
      <Txt variant="small" color={color.textDim} numberOfLines={1} style={{ flexShrink: 1 }}>
        {materials[id].name.toLocaleLowerCase(intlLocale())}
      </Txt>
    </View>
  );
}

export function LockSheet({ id, onClose }: { id: ProductId | null; onClose: () => void }) {
  const { g } = useAtolye();
  const u = id ? unlockOf(g, id) : null;
  return (
    <Sheet visible={!!u} onClose={onClose} title={u ? u.name : ""} icon="lock" testID="lock-sheet">
      {u ? (
        <>
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
            <ProductArt id={u.id} size={88} locked />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="overline" color={color.accent}>{t.progression.lockedWhy.toLocaleUpperCase(intlLocale())}</Txt>
              <Txt variant="small" color={color.textDim}>{sb.lockSheet.autoOpen}</Txt>
            </View>
          </View>
          {u.requirements.map((r) => (
            <View key={r.key} style={styles.req}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Icon name={r.met ? "done" : "todo"} size={18} color={r.met ? color.good : color.accent} />
                <Txt variant="bodyStrong" style={{ flex: 1 }}>{r.label}</Txt>
                <Txt variant="h3" color={r.met ? color.good : color.text} style={{ fontVariant: ["tabular-nums"] }}>
                  {Math.min(r.current, r.target)} / {r.target}
                </Txt>
              </View>
              <Meter value={r.current / r.target} tone={r.met ? "good" : "accent"} height={8} ticks={0} />
              <Txt variant="small" color={color.muted}>{r.hint}</Txt>
              {!r.met ? (
                <GameButton
                  label={r.key === "rep" ? sb.lockSheet.goOrders : sb.lockSheet.upgradeMachine}
                  size="sm"
                  variant="secondary"
                  icon="chevronRight"
                  onPress={() => {
                    onClose();
                    router.navigate(r.route as never);
                  }}
                />
              ) : null}
            </View>
          ))}
          <Txt variant="overline" color={color.gold}>{sb.lockSheet.onUnlock}</Txt>
          {u.benefits.map((b) => (
            <View key={b} style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
              <Icon name="star" size={14} color={color.gold} />
              <Txt variant="small" color={color.textDim}>{b}</Txt>
            </View>
          ))}
        </>
      ) : null}
    </Sheet>
  );
}


const styles = StyleSheet.create({
  need: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  req: { gap: 6, padding: space.md, borderRadius: radius.sm, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});
