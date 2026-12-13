// Keep ad eligibility separate from gameplay and the SDK. Never queue a missed ad.
export function createGameEndGate(now: () => number = Date.now) {
  let lastRun = 0;
  let lastAdRun = -Infinity;
  let lastAdAt = -Infinity;
  return {
    pageLoaded() {
      lastRun = 0;
      // A WebView reload must not reset the time cap. Rebase the run counter.
      if (Number.isFinite(lastAdRun)) lastAdRun = 0;
    },
    tryShow(run: number, eligible: boolean) {
      if (!Number.isSafeInteger(run) || run <= lastRun) return false;
      lastRun = run;
      const time = now();
      if (!eligible || run - lastAdRun < 3 || time - lastAdAt < 90_000) return false;
      lastAdRun = run;
      lastAdAt = time;
      return true;
    },
  };
}

// StoreKit reports TestFlight/App Review as sandbox, even for a distribution build.
export function selectIosAdMode(liveEnabled: boolean, storeEnvironment: unknown): 'live' | 'test' | 'disabled' {
  if (!liveEnabled || storeEnvironment === 'sandbox' || storeEnvironment === 'xcode') return 'test';
  if (storeEnvironment === 'production') return 'live';
  return 'disabled'; // Never request live inventory for an unverified install.
}
