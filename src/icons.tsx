// Özgün oyun ikonları (SVG). Sistem emojisi kullanılmaz; renk ve boyut temadan gelir.
import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type IconName =
  | "panel"
  | "factory"
  | "gear"
  | "crate"
  | "market"
  | "office"
  | "worker"
  | "done"
  | "next"
  | "todo";

const stroke = { strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Glyph({ name, color }: { name: IconName; color: string }) {
  const s = { stroke: color, fill: "none", ...stroke };
  switch (name) {
    case "panel":
      return (
        <>
          <Rect x={3} y={3} width={8} height={10} rx={1.5} {...s} />
          <Rect x={13} y={3} width={8} height={6} rx={1.5} {...s} />
          <Rect x={13} y={11} width={8} height={10} rx={1.5} {...s} />
          <Rect x={3} y={15} width={8} height={6} rx={1.5} {...s} />
        </>
      );
    case "factory":
      return (
        <>
          <Path d="M3 21V11l5 3V11l5 3V11l5 3V4h3v17Z" {...s} />
          <Path d="M7 18h2M11 18h2M15 18h2" {...s} />
        </>
      );
    case "gear":
      return (
        <>
          <Circle cx={12} cy={12} r={3.2} {...s} />
          <Path
            d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"
            {...s}
          />
          <Circle cx={12} cy={12} r={6.6} {...s} />
        </>
      );
    case "crate":
      return (
        <>
          <Path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z" {...s} />
          <Path d="M3 7.5 12 12l9-4.5M12 12v9M7.5 5.2l9 4.5" {...s} />
        </>
      );
    case "market":
      return (
        <>
          <Path d="M3 4h2.5l2.2 11h10.6L20.5 7H7" {...s} />
          <Circle cx={9.5} cy={19} r={1.6} {...s} />
          <Circle cx={16.5} cy={19} r={1.6} {...s} />
        </>
      );
    case "office":
      return (
        <>
          <Path d="M4 21V5l8-2v18M12 8h8v13M2.5 21h19" {...s} />
          <Path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" {...s} />
        </>
      );
    case "worker":
      return (
        <>
          <Path d="M6 11a6 6 0 0 1 12 0Z" {...s} />
          <Path d="M4.5 11h15M12 5v3" {...s} />
          <Path d="M8 13.5a4 4 0 0 0 8 0M5 21c1-3.5 3.8-5 7-5s6 1.5 7 5" {...s} />
        </>
      );
    case "done":
      return (
        <>
          <Circle cx={12} cy={12} r={9} {...s} />
          <Path d="m7.8 12.3 2.8 2.8 5.6-6" {...s} />
        </>
      );
    case "next":
      return (
        <>
          <Circle cx={12} cy={12} r={9} {...s} />
          <Path d="M10 8.3v7.4l5.6-3.7Z" fill={color} stroke={color} strokeLinejoin="round" />
        </>
      );
    case "todo":
      return <Circle cx={12} cy={12} r={8.5} {...s} />;
  }
}

export function Icon({
  name,
  color,
  size = 22,
  opacity = 1,
}: {
  name: IconName;
  color: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" opacity={opacity} accessible={false}>
      <Glyph name={name} color={color} />
    </Svg>
  );
}
