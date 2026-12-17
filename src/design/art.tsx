// Higgsfield ile üretilen mobil oyun görselleri (sanat varlıkları) ve onları saran bileşenler.
// Kaynak sayfalar scripts/assets/process_art.py ile bölündü; WebP/JPEG olarak küçültüldü.
import React from "react";
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { Txt } from "./components";
import { color, radius, space } from "./tokens";
import { intlLocale } from "../i18n/core.ts";

export const BANNERS = {
  bank: require("../../assets/art/banners/bank.jpg"),
  exchange: require("../../assets/art/banners/exchange.jpg"),
  supply: require("../../assets/art/banners/supply.jpg"),
  office: require("../../assets/art/banners/office.jpg"),
} as const;
export type BannerName = keyof typeof BANNERS;

/** Mağaza: hız kademeleri ve yöneticiler (scripts/blender/store_art.py ile Blender'da üretildi). */
export const STORE_ART = {
  speed_25: require("../../assets/art/store/speed_25.webp"),
  speed_50: require("../../assets/art/store/speed_50.webp"),
  speed_75: require("../../assets/art/store/speed_75.webp"),
  speed_100: require("../../assets/art/store/speed_100.webp"),
  manager_12h: require("../../assets/art/store/manager_12h.webp"),
  manager_24h: require("../../assets/art/store/manager_24h.webp"),
};

export const FINANCE = {
  cash: require("../../assets/art/finance/cash.webp"),
  crate: require("../../assets/art/finance/crate.webp"),
  gold: require("../../assets/art/finance/gold.webp"),
  vault: require("../../assets/art/finance/vault.webp"),
  chest: require("../../assets/art/finance/chest.webp"),
  bank: require("../../assets/art/finance/bank.webp"),
} as const;
export type FinanceArt = keyof typeof FINANCE;

/** Sanayi bölgesi ve mağaza için izometrik fabrika binaları. */
export const BUILDINGS: Record<string, ImageSourcePropType> = {
  furniture: require("../../assets/art/buildings/furniture.webp"),
  textile: require("../../assets/art/buildings/textile.webp"),
  plastics: require("../../assets/art/buildings/plastics.webp"),
  food: require("../../assets/art/buildings/food.webp"),
  metal: require("../../assets/art/buildings/metal.webp"),
  building: require("../../assets/art/buildings/building.webp"),
  electronics: require("../../assets/art/buildings/electronics.webp"),
  automotive: require("../../assets/art/buildings/automotive.webp"),
  fashion: require("../../assets/art/buildings/fashion.webp"),
};

/** Saydam arka planlı oyun ikonu (para, külçe, kasa…). Ekran okuyuculardan gizli: etiket yanındaki metindedir. */
export function ArtIcon({ source, size, dim = false, style }: { source: ImageSourcePropType; size: number; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={source} style={{ width: size, height: size, opacity: dim ? 0.4 : 1 }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

/** Parıltılı sahne: ışıklı zemin üstünde ikon/bina. Mağaza paketleri ve sanayi bölgesi kullanır. */
export function ArtStage({
  source,
  glow = color.accent,
  height = 120,
  dim = false,
  id,
  children,
}: {
  source: ImageSourcePropType;
  glow?: string;
  height?: number;
  dim?: boolean;
  id: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={[styles.stage, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={"stage-" + id} cx="50%" cy="62%" r="62%">
            <Stop offset="0" stopColor={glow} stopOpacity="0.42" />
            <Stop offset="0.6" stopColor={glow} stopOpacity="0.1" />
            <Stop offset="1" stopColor={glow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#stage-${id})`} />
      </Svg>
      <Image source={source} style={{ width: "100%", height: height - 8, opacity: dim ? 0.45 : 1 }} resizeMode="contain" accessibilityIgnoresInvertColors />
      {children}
    </View>
  );
}

/**
 * Ekran üstü sahne kartı: solda başlık/özet, sağda izometrik bina illüstrasyonu.
 * Resim koyu lacivert zeminle aynı tonda olduğundan karta dikişsiz karışır.
 */
export function ScreenBanner({ art, overline, value, caption, tone = color.accent, testID }: { art: BannerName; overline: string; value: string; caption?: string; tone?: string; testID?: string }) {
  return (
    <View style={styles.banner} testID={testID} accessible accessibilityLabel={overline + ": " + value + (caption ? ". " + caption : "")}>
      <Image source={BANNERS[art]} style={styles.bannerImg} resizeMode="cover" accessibilityIgnoresInvertColors />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={"bn-" + art} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color.bgDeep} stopOpacity="1" />
            <Stop offset="0.5" stopColor={color.bgDeep} stopOpacity="0.9" />
            <Stop offset="0.78" stopColor={color.bgDeep} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#bn-${art})`} />
      </Svg>
      <View style={[styles.bannerEdge, { backgroundColor: tone }]} />
      <View style={styles.bannerText}>
        <Txt variant="overline" color={tone} numberOfLines={1}>
          {overline.toLocaleUpperCase(intlLocale())}
        </Txt>
        <Txt variant="numberLg" color={color.text} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ["tabular-nums"] }}>
          {value}
        </Txt>
        {caption ? (
          <Txt variant="small" color={color.textDim} numberOfLines={2}>
            {caption}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: radius.md, backgroundColor: color.inset },
  banner: {
    height: 128,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: color.bgDeep,
    borderWidth: 1,
    borderColor: color.lineHi,
  },
  bannerImg: { position: "absolute", right: -8, top: -12, width: 152, height: 152 },
  bannerEdge: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3 },
  bannerText: { flex: 1, maxWidth: "58%", justifyContent: "center", gap: 2, paddingHorizontal: space.lg },
});
