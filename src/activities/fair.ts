import type { Game, Command, Arg } from "../workshop.ts";

export function fairTick(_g: Game, _now: number): void {}

export function fairCommand(_g: Game, _cmd: Command, _now: number, _arg: Arg): string {
  return "Henüz hazır değil.";
}
