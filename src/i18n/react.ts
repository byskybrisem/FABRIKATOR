// React köprüsü: etkin dil değişince bileşenleri yeniden çizdirir.
import { useSyncExternalStore } from "react";
import { getLanguage, subscribeLanguage } from "./core.ts";

export function useLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}
