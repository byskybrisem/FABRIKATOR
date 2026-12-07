import type { Game, Command, Arg } from "../workshop.ts";

export function auditTick(_g: Game, _now: number): void {}

export function auditCommand(_g: Game, _cmd: Command, _now: number, _arg: Arg): string {
  return "Henüz hazır değil.";
}
