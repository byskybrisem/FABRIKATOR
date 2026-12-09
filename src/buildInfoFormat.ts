/** Sürüm bilgisinin saf biçimleyicisi (Node testinde çalışır). Gizli veri içermez. */
import { engineWorkshop as w } from "./i18n/engineWorkshop.ts";
export type BuildInfo = { version: string; build: string; commit: string };

const SHA = /^[0-9a-f]{7,40}$/;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[^\w.+-]/g, "").slice(0, max) : "");

/** Ham değerleri güvenli bir bilgiye çevirir; eksik alan "-" olur. */
export function makeBuildInfo(raw: { version?: unknown; build?: unknown; commit?: unknown }): BuildInfo {
  const commit = typeof raw.commit === "string" ? raw.commit.trim().toLowerCase() : "";
  return {
    version: clean(raw.version, 16) || "-",
    build: clean(raw.build, 12) || "-",
    commit: SHA.test(commit) ? commit.slice(0, 7) : "-",
  };
}

/** "Sürüm 1.1.0 (13) · a1b2c3d". */
export const formatBuildInfo = (b: BuildInfo) => w.buildInfo.format(b.version, b.build, b.commit);
