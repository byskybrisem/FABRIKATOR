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
