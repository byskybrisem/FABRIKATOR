import { engineWorkshop as w } from "./i18n/engineWorkshop.ts";
/**
 * Kayıt açılış hatasının ekranda ve günlükte gösterilecek güvenli özeti.
 * Yol, e-posta, uzun sayı/kimlik ve anahtar benzeri diziler maskelenir; uzunluk sınırlanır.
 * Oyun verisi (para, kayıt içeriği) iletiye zaten girmez; bu işlev ek bir emniyet katmanıdır.
 */
export function safeReason(stage: string, e: unknown, max = 120): string {
  const raw = e instanceof Error ? e.message : typeof e === "string" ? e : w.safeReason.unknown;
  const clean = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, () => w.safeReason.email)
    .replace(/(?:file:\/\/)?(?:\/|[A-Za-z]:\\)[^\s'"]*/g, () => w.safeReason.path)
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, () => w.safeReason.id)
    .replace(/\d{6,}/g, () => w.safeReason.number)
    .replace(/\s+/g, " ")
    .trim();
  return `${stage}: ${clean}`.slice(0, max);
}
