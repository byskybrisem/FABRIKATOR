import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { createGameEndGate } from './gameEndAds';

const LIVE_UNIT = 'ca-app-pub-9601930001788206/7348278337';

export function useGameEndAds() {
  const gate = useRef(createGameEndGate());
  const present = useRef<(run: number) => void>(() => {});

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    let dispose: (() => void) | undefined;
    const setup = async () => {
      // Expo Go and other hosts without the native module must still play normally.
      const sdk = require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
      const live = !__DEV__ && process.env.EXPO_PUBLIC_ASTRO_LIVE_ADS === 'true';
      if (live) {
        const consent = await sdk.AdsConsent.gatherConsent();
        if (!consent.canRequestAds) return;
      }
      if (!active) return;
      await sdk.default().initialize();
      if (!active) return;

      const ad = sdk.InterstitialAd.createForAdRequest(live ? LIVE_UNIT : sdk.TestIds.INTERSTITIAL);
      let ready = false;
      let showing = false;
      let retry: ReturnType<typeof setTimeout> | undefined;
      let retries = 0;
      const scheduleLoad = (delay: number) => {
        if (!active || retry !== undefined) return;
        retry = setTimeout(() => {
          retry = undefined;
          try { ad.load(); } catch { loadFailed(); }
        }, delay);
      };
      const loadFailed = () => {
        ready = false;
        showing = false;
        scheduleLoad(Math.min(60_000, 5_000 * 2 ** Math.min(retries++, 4)));
      };
      const unsubscribers = [
        ad.addAdEventListener(sdk.AdEventType.LOADED, () => { ready = true; retries = 0; }),
        ad.addAdEventListener(sdk.AdEventType.CLOSED, () => {
          ready = false;
          showing = false;
          scheduleLoad(0);
        }),
        ad.addAdEventListener(sdk.AdEventType.ERROR, loadFailed),
      ];
      present.current = run => {
        if (!gate.current.tryShow(run, ready && !showing && AppState.currentState === 'active')) return;
        ready = false;
        showing = true;
        try { void ad.show().catch(loadFailed); } catch { loadFailed(); }
      };
      dispose = () => {
        if (retry !== undefined) clearTimeout(retry);
        for (const unsubscribe of unsubscribers) unsubscribe();
      };
      scheduleLoad(0);
    };

    void setup().catch(() => {}); // Fail closed: no ad, no dependency on ad availability.
    return () => {
      active = false;
      present.current = () => {};
      dispose?.();
    };
  }, []);

  return {
    onRoundEnded: useCallback((run: number) => present.current(run), []),
    onPageLoadStart: useCallback(() => gate.current.pageLoaded(), []),
  };
}
