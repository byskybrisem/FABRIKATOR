// LiveOps testleri için ortak yardımcılar (test dosyası değildir).
import { DEFAULT_CONFIG, TL } from "../src/liveops/schema.ts";
import { setActiveConfig, resetActiveConfig } from "../src/liveops/effective.ts";

export { TL, resetActiveConfig };
export const DAY_MS = 86_400_000;
/** Varsayılan üzerine kısmi yama: econ alt alanları birleştirilir. */
export function cfg(patch = {}) {
  const base = structuredClone(DEFAULT_CONFIG);
  const { econ, ...rest } = patch;
  return { ...base, ...rest, econ: { ...base.econ, ...econ } };
}
/** Etkinleştirir ve test sonunda varsayılana döner. */
export function activate(t, patch) {
  const c = cfg(patch);
  setActiveConfig(c);
  t.after(() => resetActiveConfig());
  return c;
}
export function db(sql) {
  return {
    execSync: (q) => sql.exec(q),
    getFirstSync: (q, ...a) => sql.prepare(q).get(...a),
    runSync: (q, ...a) => sql.prepare(q).run(...a),
  };
}
