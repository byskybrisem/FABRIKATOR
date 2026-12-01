// Fabrikam ekranının üst alanı: 3B sahne (veya 2B yedek), seçim kartı ve grafik kalitesi.
import React, { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Factory } from "../Factory";
import { describe, statusText } from "../game/selection";
import type { PickHit } from "../engine/interaction";
import type { QualityTier } from "../engine/quality";
import { useAtolye } from "../session";
import { c } from "../ui";
import { products } from "../workshop";
import { FactoryView3D, SceneBoundary } from "./FactoryView3D";
import { loadMode, MODES, modeLabel, resolveTier, saveMode, type GraphicsMode } from "./graphicsSettings";

const HOME: PickHit = { kind: "home", id: "home", x: 0, z: 0 };

export function FactoryStage() {
  const { g, now } = useAtolye();
  const { height: screen } = useWindowDimensions();
  const [mode, setMode] = useState<GraphicsMode>(loadMode);
  const [auto, setAuto] = useState<QualityTier | null>(null);
  const [hit, setHit] = useState<PickHit | null>(null);
  const [focus, setFocus] = useState<PickHit | null>(null);
  const tier = mode === "AUTO" ? (auto ?? resolveTier("AUTO")) : resolveTier(mode);
  const height = Math.round(Math.min(460, Math.max(260, screen * 0.42)));
  const stage =
    g.job ? "collect" : products.some((p) => g.goods[p].qty) ? "sell" : g.materials.board.qty ? "start" : "buy";
  const flat = (
    <View style={{ height, justifyContent: "center" }}>
      <Factory stage={stage} />
    </View>
  );
  const info = hit && hit.kind !== "home" ? describe(hit, g, now) : null;

  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 10, gap: 8 }}>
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
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text style={{ color: c.muted, fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>
          {info ? info.title : statusText(g, now)}
        </Text>
        {hit && tier ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              setHit(null);
              setFocus({ ...HOME });
            }}
          >
            <Text style={{ color: c.accent, fontWeight: "800" }}>Genel görünüm</Text>
          </Pressable>
        ) : null}
      </View>
      {info ? (
        <View style={{ backgroundColor: c.card, borderRadius: 12, padding: 10, gap: 4 }}>
          {info.lines.map(([k, v]) => (
            <View key={k} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: c.muted }}>{k}</Text>
              <Text style={{ color: c.text, fontWeight: "700" }}>{v}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
        <Text style={{ color: c.muted, fontSize: 12, alignSelf: "center" }}>Grafik</Text>
        {MODES.map((m) => (
          <Pressable
            key={m}
            accessibilityRole="radio"
            accessibilityState={{ selected: m === mode }}
            onPress={() => {
              setMode(m);
              setAuto(null);
              setHit(null);
              saveMode(m);
            }}
            style={{
              paddingVertical: 5,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: m === mode ? c.accent : c.line,
              backgroundColor: m === mode ? c.cardHi : "transparent",
            }}
          >
            <Text style={{ color: m === mode ? c.accent : c.muted, fontSize: 12, fontWeight: "700" }}>
              {modeLabel[m]}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
