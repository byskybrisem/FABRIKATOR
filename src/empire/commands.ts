// Kurumsal komutlar. GEÇİCİ İSKELET: komut ajanı (E2) bu dosyayı tamamlar.
import { corpTick } from "./tick.ts";
import { need, type G } from "./state.ts";
import type { CorpArg, CorpCommand } from "./types.ts";
import type { Game } from "../workshop.ts";

export function corpCommand(game: Game, cmd: CorpCommand, _a: CorpArg & { qty?: number; id?: string; quote?: number }) {
  const g = game as G;
  if (cmd === "corpTick") return corpTick(g);
  need(false, "Bu kurumsal işlem henüz yok.");
}
