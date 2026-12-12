// Reklam ve analitik için aynı doğrulanmış StoreKit sonucunu kullan. iOS dışından çağrılmaz.
import * as Application from "expo-application";
import type { StoreEnv } from "./ads/config";

let pending: Promise<StoreEnv> | undefined;
export function detectStoreEnv(): Promise<StoreEnv> {
  if (!pending) {
    const read = Promise.resolve().then(() => Application.getAppleStoreEnvironmentAsync()).catch(() => null as StoreEnv);
    const timeout = new Promise<StoreEnv>((resolve) => setTimeout(() => resolve(null), 5000));
    pending = Promise.race([read, timeout]);
  }
  return pending;
}
