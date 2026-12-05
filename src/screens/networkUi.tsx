// Üretim ağı ekranlarının ortak görsel parçaları: saniyelik saat ve ürün satırı.
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { Pill, ProductArt, Txt } from "../design/components";
import { Icon } from "../design/icons";
import { color, radius, space, type Tone } from "../design/tokens";
import { t } from "../i18n";

/** Her saniye ilerleyen zaman: oturum saati yavaş olabilir (boştayken 2 sn), hat sayaçları akıcı olsun. */
export function useClock(): number {
  const { now } = useAtolye();
  const [local, setLocal] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setLocal(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(now, local);
}

/** Ürün kimliğinden kalem ekranına rota. */
export const itemRoute = (id: string) => ("/kalem?id=" + id) as never;

export function Thumb({
  id,
  title,
  sub,
  right,
  pill,
  size = 44,
  label,
  testID,
  onPress,
}: {
  id: string;
  title: string;
  sub?: string;
  right?: ReactNode;
  pill?: { text: string; tone: Tone };
  size?: number;
  label: string;
  testID?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress ?? (() => router.navigate(itemRoute(id)))}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.surfaceHi }]}
    >
      <ProductArt id={id} size={size} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>{title}</Txt>
        {sub ? <Txt variant="small" color={color.muted} numberOfLines={1}>{sub}</Txt> : null}
        {pill ? (
          <View style={{ flexDirection: "row" }}>
            <Pill text={pill.text} tone={pill.tone} />
          </View>
        ) : null}
      </View>
      {right}
      <Icon name="chevronRight" size={16} color={color.muted} />
    </Pressable>
  );
}

export const statusLabel = (s: keyof typeof t.net.status) => t.net.status[s];

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
});
