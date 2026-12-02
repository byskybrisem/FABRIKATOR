// Üretilmiş dosya: scripts/assets/pack.mjs. Her model paketi ayrı modül, ilk kullanımda yüklenir.
export const PACK_SOURCES: Record<string, () => Promise<{ default: string }>> = {
  "characters": () => import("./characters.ts"),
  "plastics": () => import("./plastics.ts"),
  "textile": () => import("./textile.ts"),
};
