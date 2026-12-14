import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { getAppleStoreEnvironmentAsync } from 'expo-application';
import { createGameEndGate, selectIosAdMode } from './gameEndAds';

const LIVE_UNIT = 'ca-app-pub-9601930001788206/7348278337';
const LIVE_REWARDED = 'ca-app-pub-9601930001788206/5849821848';

type Send = (data: object) => void;

export function useGameEndAds(send: Send) {
  const sendRef = useRef(send);
  sendRef.current = send;
  const showRew = useRef<(id: number) => void>(id => sendRef.current({ t: 'ad', id, ok: false }));
  const privacyRequired = useRef(false);
  const openPrivacy = useRef<() => void>(() => {});
  const pushPrivacyAvailability = useCallback(() => {
    sendRef.current({ t: 'ad-privacy-availability', required: privacyRequired.current });
  }, []);
  const gate = useRef(createGameEndGate());
  const present = useRef<(run: number) => void>(() => {});

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    let dispose: (() => void) | undefined;
    let adGeneration = 0;
    const stopAds = () => {
      adGeneration++;
      present.current = () => {};
      showRew.current = id => sendRef.current({ t: 'ad', id, ok: false });
      sendRef.current({ t: 'rew-avail', ok: false });
      dispose?.();
      dispose = undefined;
    };
    const setup = async () => {
      // Expo Go and other hosts without the native module must still play normally.
      const sdk = require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
      const liveEnabled = !__DEV__ && process.env.EXPO_PUBLIC_ASTRO_LIVE_ADS === 'true';
      const storeEnvironment = liveEnabled ? await getAppleStoreEnvironmentAsync().catch(() => null) : null;
      if (!active) return;
      const mode = selectIosAdMode(liveEnabled, storeEnvironment);
      if (mode === 'disabled') return;
      const live = mode === 'live';
      let initialized: ReturnType<ReturnType<typeof sdk.default>['initialize']> | undefined;
      const startAds = async () => {
        const generation = adGeneration;
        const isCurrent = () => active && generation === adGeneration;
        initialized ??= sdk.default().initialize().catch(error => {
          initialized = undefined;
          throw error;
        });
        await initialized;
        if (!isCurrent()) return;

        const ad = sdk.InterstitialAd.createForAdRequest(live ? LIVE_UNIT : sdk.TestIds.INTERSTITIAL);
        let ready = false;
        let showing = false;
        let retry: ReturnType<typeof setTimeout> | undefined;
        let retries = 0;
        const scheduleLoad = (delay: number) => {
          if (!isCurrent() || retry !== undefined) return;
          retry = setTimeout(() => {
            retry = undefined;
            if (!isCurrent()) return;
            try { ad.load(); } catch { loadFailed(); }
          }, delay);
        };
        const loadFailed = () => {
          if (!isCurrent()) return;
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

        // Ödüllü reklam: yalnız oyuncu isteyince. Ödül EARNED_REWARD gelirse verilir.
        const rewUnit = live ? LIVE_REWARDED : sdk.TestIds.REWARDED;
        if (rewUnit) {
          const rew = sdk.RewardedAd.createForAdRequest(rewUnit);
          let rReady = false, rId = 0, earned = false, rRetries = 0;
          let rTimer: ReturnType<typeof setTimeout> | undefined;
          const avail = (ok: boolean) => { if (isCurrent()) sendRef.current({ t: 'rew-avail', ok }); };
          const rLoad = (delay: number) => {
            if (!isCurrent() || rTimer !== undefined) return;
            rTimer = setTimeout(() => { rTimer = undefined; if (!isCurrent()) return; try { rew.load(); } catch { rFail(); } }, delay);
          };
          const finish = () => { if (rId) { sendRef.current({ t: 'ad', id: rId, ok: earned }); rId = 0; } earned = false; };
          const rFail = () => { if (!isCurrent()) return; rReady = false; avail(false); finish(); rLoad(Math.min(60_000, 5_000 * 2 ** Math.min(rRetries++, 4))); };
          const rSubs = [
            rew.addAdEventListener(sdk.RewardedAdEventType.LOADED, () => { rReady = true; rRetries = 0; avail(true); }),
            rew.addAdEventListener(sdk.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
            rew.addAdEventListener(sdk.AdEventType.CLOSED, () => { rReady = false; avail(false); finish(); rLoad(0); }),
            rew.addAdEventListener(sdk.AdEventType.ERROR, rFail),
          ];
          showRew.current = id => {
            if (!rReady || rId) { sendRef.current({ t: 'ad', id, ok: false }); return; }
            rId = id; earned = false; rReady = false; avail(false);
            try { void rew.show().catch(rFail); } catch { rFail(); }
          };
          const prev = dispose;
          dispose = () => { prev?.(); if (rTimer !== undefined) clearTimeout(rTimer); for (const u of rSubs) u(); };
          rLoad(0);
        }
      };

      if (!live) {
        await startAds();
        return;
      }

      const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } = sdk;
      const updatePrivacy = (info: Awaited<ReturnType<typeof AdsConsent.getConsentInfo>>) => {
        privacyRequired.current = info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
        pushPrivacyAvailability();
      };
      let privacyBusy = true;
      openPrivacy.current = () => {
        if (!active || privacyBusy || !privacyRequired.current || AppState.currentState !== 'active') return;
        privacyBusy = true;
        // Never re-use an ad loaded under the user's prior consent choices.
        stopAds();
        void (async () => {
          try {
            const updated = await AdsConsent.showPrivacyOptionsForm();
            if (!active) return;
            updatePrivacy(updated);
            if (updated.canRequestAds) await startAds();
          } catch {
            if (active) sendRef.current({ t: 'ad-privacy-error' });
          } finally {
            privacyBusy = false;
          }
        })();
      };

      let consent: Awaited<ReturnType<typeof AdsConsent.gatherConsent>>;
      try {
        consent = await AdsConsent.gatherConsent();
      } catch {
        // Still surface REQUIRED if the SDK has it, but never request ads on this path.
        const info = await AdsConsent.getConsentInfo().catch(() => null);
        if (active && info) updatePrivacy(info);
        return;
      } finally {
        privacyBusy = false;
      }
      if (!active) return;
      updatePrivacy(consent);
      if (consent.canRequestAds) await startAds();
    };

    void setup().catch(() => {}); // Fail closed: no ad, no dependency on ad availability.
    return () => {
      active = false;
      privacyRequired.current = false;
      openPrivacy.current = () => {};
      stopAds();
    };
  }, [pushPrivacyAvailability]);

  return {
    onRoundEnded: useCallback((run: number, noAds = false) => { if (!noAds) present.current(run); }, []),
    showRewarded: useCallback((id: number) => showRew.current(id), []),
    onPageLoadStart: useCallback(() => gate.current.pageLoaded(), []),
    pushPrivacyAvailability,
    showPrivacyOptions: useCallback(() => openPrivacy.current(), []),
  };
}
