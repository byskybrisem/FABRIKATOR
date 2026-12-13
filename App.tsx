import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { getLocales } from 'expo-localization';
import * as Haptics from 'expo-haptics';
import { HTML } from './src/html';
import { useGameEndAds } from './src/useGameEndAds';

// Oyunun tamamı tek bir canvas sayfasıdır (web/index.html → src/html.ts).
// Yerel taraf dil, titreşim, duraklatma ve oyun sonu geçiş reklamını sağlar.
const DEVICE_LANG = getLocales()[0]?.languageCode ?? 'tr';
const LANG_JS = `window.DEVICE_LANG=${JSON.stringify(DEVICE_LANG)};true;`;
const BG = '#060a1c';

type Msg = { t: 'hap'; k: string } | { t: 'round-ended'; run: number; outcome: 'win' | 'lose' };

function haptic(k: string) {
  switch (k) {
    case 'tap': return Haptics.selectionAsync();
    case 'light': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    case 'medium': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    case 'warn': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    case 'success': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'error': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }
}

export default function App() {
  const web = useRef<React.ElementRef<typeof WebView>>(null);
  const { onRoundEnded, onPageLoadStart } = useGameEndAds();

  const send = useCallback((data: object) => {
    web.current?.injectJavaScript(`window.onNative&&window.onNative(${JSON.stringify(data)});true;`);
  }, []);

  // Uygulama arka plana geçerse oyun duraklasın.
  useEffect(() => {
    const s = AppState.addEventListener('change', (st) => { if (st !== 'active') send({ t: 'pause' }); });
    return () => s.remove();
  }, [send]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let m: Msg;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hap') haptic(String(m.k))?.catch(() => {});
    if (m.t === 'round-ended' && (m.outcome === 'win' || m.outcome === 'lose')) onRoundEnded(m.run);
  }, [onRoundEnded]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WebView
        ref={web}
        style={styles.root}
        originWhitelist={['*']}
        source={{ html: HTML, baseUrl: 'https://astrokargo.local/' }}
        injectedJavaScriptBeforeContentLoaded={LANG_JS}
        onLoadStart={onPageLoadStart}
        onMessage={onMessage}
        domStorageEnabled
        javaScriptEnabled
        bounces={false}
        scrollEnabled={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsBackForwardNavigationGestures={false}
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        hideKeyboardAccessoryView
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: BG } });
