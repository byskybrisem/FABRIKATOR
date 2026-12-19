// Oyun girişindeki rehber: ana ekrandan başlayıp bütün temel mekanikleri sırayla gösterir; adımlar ve kayıttan türetilen tamamlanma koşulları (React'siz, test edilebilir).
// Rehber durumu oyuncu tercihlerinde tutulur (prefs.tutorial); ekonomi kaydına yazılmaz.
import { products, type Game } from "../workshop.ts";
import { TUTORIAL_DONE, TUTORIAL_STEPS } from "../prefsModel.ts";

export type TutorialStepId =
  | "quests" | "buy" | "assign" | "produce" | "sell" | "orders" | "cash"
  | "lines" | "company" | "tasks" | "store" | "upgrade";
/** Ana ekranda vurgulanan öğe (testID ile aynı ad). */
export type TutorialFocus =
  | "quest-bar" | "quick-depo" | "quick-fabrikam" | "quick-piyasa" | "quick-siparisler" | "home-production" | "hud-cash"
  | "tab-uretim" | "tab-sirket" | "tab-gorevler" | "tab-magaza";

export type TutorialStep = {
  id: TutorialStepId;
  focus: TutorialFocus;
  /** "Git" butonunun açtığı ekran. */
  route: string;
  /** Oyuncu kendisi "İleri" der (kayıttan anlaşılamayan bilgi adımı). */
  manual: boolean;
  done: (g: Game) => boolean;
};

const made = (g: Game) => g.sold > 0 || g.job > 0 || products.some((p) => g.goods[p].qty > 0);

// İlk dakika önce: tek dokunuşla üretim ve satış (ana ekran paneli), ardından bilgi adımları.
// Tedarik ve işçi adımları hızlı başlangıçla kendiliğinden tamamlanır; elle oynayana yine gösterilir.
export const TUTORIAL: TutorialStep[] = [
  { id: "produce", focus: "home-production", route: "/", manual: false, done: made },
  { id: "sell", focus: "home-production", route: "/", manual: false, done: (g) => g.sold > 0 || g.delivered > 0 },
  // Görev şeridini kullanan (bir görev ödülü alan) oyuncu bu bilgi adımını kendiliğinden geçer.
  { id: "quests", focus: "quest-bar", route: "/", manual: true, done: (g) => g.claimed.length > 0 },
  { id: "buy", focus: "quick-depo", route: "/depo", manual: false, done: (g) => g.materials.board.qty > 0 || made(g) },
  { id: "assign", focus: "quick-fabrikam", route: "/fabrikam", manual: false, done: (g) => g.workers > 0 || g.sold > 0 },
  { id: "orders", focus: "quick-siparisler", route: "/siparisler", manual: true, done: (g) => g.orders.length > 0 },
  { id: "cash", focus: "hud-cash", route: "/finans", manual: true, done: () => false },
  { id: "lines", focus: "tab-uretim", route: "/uretim", manual: true, done: () => false },
  { id: "company", focus: "tab-sirket", route: "/sirket", manual: true, done: () => false },
  { id: "tasks", focus: "tab-gorevler", route: "/gorevler", manual: true, done: () => false },
  { id: "store", focus: "tab-magaza", route: "/magaza", manual: true, done: () => false },
  { id: "upgrade", focus: "quick-fabrikam", route: "/fabrikam", manual: true, done: (g) => g.level >= 2 },
];
if (TUTORIAL.length !== TUTORIAL_STEPS) throw new Error("tutorial steps");

export const tutorialActive = (step: number) => step >= 0 && step < TUTORIAL_STEPS;

/** Kayıtta zaten yapılmış adımları atlar; rehber bittiyse TUTORIAL_DONE döner. */
export function tutorialSettle(step: number, g: Game): number {
  let s = step;
  while (tutorialActive(s) && TUTORIAL[s].done(g)) s++;
  return tutorialActive(s) ? s : TUTORIAL_DONE;
}
/** "İleri"/"Bitir": sıradaki adım (son adımdan sonra bitti). */
export const tutorialNext = (step: number) => (step + 1 < TUTORIAL_STEPS ? step + 1 : TUTORIAL_DONE);
