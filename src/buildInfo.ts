// Çalışma zamanı sürüm bilgisi: iOS CFBundleShortVersionString / CFBundleVersion ve CI'ın damgaladığı commit.
import * as Application from "expo-application";
import Constants from "expo-constants";
import { formatBuildInfo, makeBuildInfo, type BuildInfo } from "./buildInfoFormat";

let cached: BuildInfo | undefined;
/** Hata vermez: okunamayan alan "-" gösterilir. */
export function buildInfo(): BuildInfo {
  if (cached) return cached;
  let version: unknown, build: unknown, commit: unknown;
  try {
    version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version;
    build = Application.nativeBuildVersion;
    commit = (Constants.expoConfig?.extra as { build?: { commit?: unknown } } | undefined)?.build?.commit;
  } catch {
    // bilgi gösterimi oyunu etkilemez
  }
  cached = makeBuildInfo({ version, build, commit });
  return cached;
}
export const buildInfoText = () => formatBuildInfo(buildInfo());
