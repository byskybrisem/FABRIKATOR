// Oyuncu komutlarının sonucu (başarılı/başarısız) için tekrarsız dinleyici hattı.
// Ekonomiyi değiştirmez: yalnız kayıt işlemi bittikten sonra haber verir (ses, analitik).
import type { Command } from "../workshop.ts";

export type CommandOutcome =
  | { kind: "command"; cmd: Command; ok: boolean }
  | { kind: "grant"; source: "iap" | "ad" | "daily"; ok: boolean; duplicate: boolean };

export class CommandFeed {
  private listeners = new Set<(o: CommandOutcome) => void>();

  on(fn: (o: CommandOutcome) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  emit(o: CommandOutcome) {
    for (const fn of this.listeners)
      try {
        fn(o);
      } catch {
        // Dinleyici hatası oyunu durdurmaz.
      }
  }
}
