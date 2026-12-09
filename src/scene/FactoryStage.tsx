// Fabrika ekranının üst alanı: canlı 3B sahne (veya 2B yedek), durum şeridi, seçim kartı.
// Grafik kalitesi Ayarlar'dan seçilir; sahne ekonomiyi yalnızca okur.
import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { FactoryYard } from "../FactoryYard";
import { describe, statusText } from "../game/selection";
import { snapshot } from "../game/factoryState";
import type { PickHit } from "../engine/interaction";
import type { QualityTier } from "../engine/quality";
import { router, useLocalSearchParams } from "expo-router";
import { useAtolye } from "../session";
import { AuditOverlay, AuditStartButton } from "./AuditOverlay";
import { auditOverlay } from "../screens/activities";
import { FactoryView3D, SceneBoundary } from "./FactoryView3D";
import { graphicsStore, resolveTier } from "./graphicsSettings";
import { sceneGate } from "./sceneGate";
import { Txt } from "../design/components";
import { Icon } from "../design/icons";
import { color, radius, space } from "../design/tokens";
import { shell as s } from "../i18n/shell.ts";

const HOME: PickHit = { kind: "home", id: "home", x: 0, z: 0 };
const STATUS_TONE = { running: color.good, idle: color.muted, blocked: color.accent, broken: color.bad } as const;

export function FactoryStage({ height: wanted }: { height?: number }) {
  const { g, now, execute } = useAtolye();
  const params = useLocalSearchParams<{ audit?: string }>();
  const auditing = auditOverlay(g, now);
  // Etkinlik merkezinden gelen "denetimi başlat" isteği (bir kez).
  useEffect(() => {
    if (params.audit !== "1") return;
    if (auditing.available) execute("actAuditStart");
    router.setParams({ audit: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.audit]);
  const { height: screen } = useWindowDimensions();
  const mode = useSyncExternalStore(graphicsStore.subscribe, graphicsStore.get, graphicsStore.get);
  const [auto, setAuto] = useState<QualityTier | null>(null);
  const [hit, setHit] = useState<PickHit | null>(null);
  const [focus, setFocus] = useState<PickHit | null>(null);
  const covered = useSyncExternalStore(sceneGate.subscribe, sceneGate.get, sceneGate.get);
  // Menü sahneyi örterken GL sahnesi hiç kurulmaz (paket çözme ve çizim menü kapanınca).
  const tier = covered ? null : mode === "AUTO" ? (auto ?? resolveTier("AUTO")) : resolveTier(mode);
  const height = wanted ?? Math.round(Math.min(420, Math.max(240, screen * 0.38)));
  // 3B kapalıyken veya GL açılamazsa: animasyonlu 2B atölye (PR #11).
  const flat = (
    <View style={{ height }}>
      <FactoryYard running={!!g.job} workers={g.workers} level={g.level} />
    </View>
  );
  const info = hit && hit.kind !== "home" ? describe(hit, g, now) : null;
  const status = snapshot(g).status;
  return (
    <View style={[styles.wrap, { height }]} testID="factory-stage">
      {tier ? (
        <SceneBoundary key={tier} fallback={flat}>
          <FactoryView3D
            key={tier}
            tier={tier}
            height={height}
            focus={focus}
            fallback={flat}
            onSelect={setHit}
            onDowngrade={(t) => mode === "AUTO" && setAuto(t)}
          />
        </SceneBoundary>
      ) : (
        flat
      )}
      <View pointerEvents="box-none" style={styles.overlay}>
        <View style={styles.topRow} pointerEvents="box-none">
          <View testID={"stage-" + status} style={styles.status} accessible accessibilityRole="text" accessibilityLabel={statusText(g, now)}>
            <View style={[styles.lamp, { backgroundColor: STATUS_TONE[status] }]} />
            <Txt variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
              {statusText(g, now)}
            </Txt>
          </View>
          {hit && tier ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.scene.overview}
              hitSlop={8}
              onPress={() => {
                setHit(null);
                setFocus({ ...HOME });
              }}
              style={styles.reset}
            >
              <Icon name="factory" size={16} color={color.accent} />
              <Txt variant="label" color={color.accent}>
                {s.scene.overview}
              </Txt>
            </Pressable>
          ) : null}
        </View>
        {info && !auditing.ongoing ? (
          <View style={styles.info} accessibilityLiveRegion="polite">
            <Txt variant="h3" numberOfLines={1}>
              {info.title}
            </Txt>
            {info.lines.map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
                <Txt variant="small" color={color.muted}>
                  {k}
                </Txt>
                <Txt variant="small" color={color.text} style={{ fontVariant: ["tabular-nums"] }}>
                  {v}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
        <AuditStartButton />
        <AuditOverlay hit={hit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: color.bgDeep, borderBottomWidth: 1, borderColor: color.line, overflow: "hidden" },
  overlay: { ...StyleSheet.absoluteFill, padding: space.sm, justifyContent: "space-between" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: space.sm },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: "rgba(7,11,18,0.8)",
    borderWidth: 1,
    borderColor: color.line,
    flexShrink: 1,
  },
  lamp: { width: 8, height: 8, borderRadius: 4 },
  reset: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: "rgba(7,11,18,0.85)",
    borderWidth: 1,
    borderColor: color.accentDeep,
  },
  info: {
    alignSelf: "flex-start",
    minWidth: 200,
    maxWidth: "80%",
    gap: 2,
    padding: space.md,
    borderRadius: radius.sm,
    backgroundColor: "rgba(7,11,18,0.88)",
    borderWidth: 1,
    borderColor: color.lineHi,
  },
});
