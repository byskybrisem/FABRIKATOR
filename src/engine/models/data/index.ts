// Üretilmiş dosya: scripts/assets/pack.mjs. Her model paketi ayrı modül, ilk kullanımda yüklenir.
export const PACK_SOURCES: Record<string, () => Promise<{ default: string }>> = {
  "automotive": () => import("./automotive.ts"),
  "building": () => import("./building.ts"),
  "characters": () => import("./characters.ts"),
  "district": () => import("./district.ts"),
  "electronics": () => import("./electronics.ts"),
  "fashion": () => import("./fashion.ts"),
  "food": () => import("./food.ts"),
  "metal": () => import("./metal.ts"),
  "plastics": () => import("./plastics.ts"),
  "textile": () => import("./textile.ts"),
  "vehicles": () => import("./vehicles.ts"),
  "workshop": () => import("./workshop.ts"),
};
