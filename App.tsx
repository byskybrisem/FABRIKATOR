import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef } from 'react';
import { AppState, StyleSheet, View, useColorScheme } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { getLocales } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { ExtensionStorage } from '@bacons/apple-targets';
import { HTML } from './src/html';

// Uygulama açıkken gelen hatırlatma da üstte görünsün.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Sayfanın gönderdiği hatırlatma planı: haftalık (gün + saat) veya günlük (saat).
type Plan = { title: string; body: string; weekday?: number; hour: number; minute: number };
type Msg = { t: 'perm' } | { t: 'status' } | { t: 'sched'; list: Plan[] } | { t: 'off' } | { t: 'widget'; d: unknown };

const DEVICE_LANG = getLocales()[0]?.languageCode ?? 'tr';
const LANG_JS = `window.DEVICE_LANG=${JSON.stringify(DEVICE_LANG)};true;`;

export default function App() {
  const bg = useColorScheme() === 'dark' ? '#111312' : '#ffffff';
  const web = useRef<React.ElementRef<typeof WebView>>(null);

  const send = useCallback((data: object) => {
    web.current?.injectJavaScript(`window.onNative&&window.onNative(${JSON.stringify(data)});true;`);
  }, []);

  const status = useCallback(async () => {
    const p = await Notifications.getPermissionsAsync();
    send({ t: 'perm', ok: p.granted, ask: p.canAskAgain });
  }, [send]);

  // Uygulama öne gelince izin durumunu sayfaya bildir (Ayarlar'dan değişmiş olabilir).
  useEffect(() => {
    const s = AppState.addEventListener('change', (st) => { if (st === 'active') status(); });
    return () => s.remove();
  }, [status]);

  const onMessage = useCallback(async (e: WebViewMessageEvent) => {
    let m: Msg;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.t === 'perm') {
      const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
      send({ t: 'perm', ok: p.granted, ask: p.canAskAgain });
    } else if (m.t === 'status') {
      await status();
    } else if (m.t === 'off') {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } else if (m.t === 'widget') {
      // Widget özeti: uygulamayla widget'ın paylaştığı anahtarlık grubuna yazılır (ilk keychain-access-groups grubu).
      try {
        const opts = { keychainService: 'sontekrar', keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
        if (m.d) await SecureStore.setItemAsync('widget', JSON.stringify(m.d), opts);
        else await SecureStore.deleteItemAsync('widget', opts);
        ExtensionStorage.reloadWidget();
      } catch {}
    } else if (m.t === 'sched' && Array.isArray(m.list)) {
      const p = await Notifications.getPermissionsAsync();
      if (!p.granted) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const n of m.list.slice(0, 40)) {
        const trigger: Notifications.NotificationTriggerInput = n.weekday
          ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: n.weekday, hour: n.hour, minute: n.minute }
          : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: n.hour, minute: n.minute };
        await Notifications.scheduleNotificationAsync({ content: { title: String(n.title).slice(0, 80), body: String(n.body).slice(0, 180) }, trigger });
      }
    }
  }, [send, status]);

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style="auto" />
      <WebView
        ref={web}
        style={[styles.root, { backgroundColor: bg }]}
        originWhitelist={['*']}
        source={{ html: HTML, baseUrl: 'https://ritim.local/' }}
        injectedJavaScriptBeforeContentLoaded={LANG_JS}
        onMessage={onMessage}
        onLoadEnd={status}
        domStorageEnabled
        javaScriptEnabled
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsBackForwardNavigationGestures={false}
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        hideKeyboardAccessoryView
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
