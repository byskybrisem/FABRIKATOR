// Üretim bildirimleri için ince expo-notifications adaptörü. YALNIZ YEREL bildirim (push/sunucu yok).
// Zamanlama kararları `notifyModel.ts`'te (saf, Node testli); burada yalnız yerel modül çağrıları var.
// Modül yoksa (Expo Go kısıtı, web, test) her işlev sessizce atlar. Bu dosya Node'da import edilmez.
import { Platform } from "react-native";
import Storage from "expo-sqlite/kv-store";
import type { Game } from "../workshop";
import { monetization as s } from "../i18n/monetization";
import { emptyNotifyState, parseNotifyState, planSchedule, productionJobs, settle, type NotifyState } from "./notifyModel";

const KEY = "notify.prod.v1";
const CHANNEL = "production";

type Native = typeof import("expo-notifications");
let loaded: Promise<Native | null> | undefined;

/** Yerel modülü ilk kullanımda yükler; yoksa null. Ön plandaki oyuncuya sistem bildirimi gösterilmez. */
function native(): Promise<Native | null> {
  if (Platform.OS === "web") return Promise.resolve(null);
  loaded ??= import("expo-notifications")
    .then((m) => {
      m.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
      });
      return m;
    })
    .catch(() => null);
  return loaded;
}

function readState(): NotifyState {
  try {
    return parseNotifyState(Storage.getItemSync(KEY));
  } catch {
    return emptyNotifyState();
  }
}
function writeState(s: NotifyState) {
  try {
    Storage.setItemSync(KEY, JSON.stringify(s));
  } catch {
    // Kaydedilemezse bir sonraki eşitlemede yeniden hesaplanır.
  }
}

export type NotifyPermission = "granted" | "denied" | "unavailable";

/** İzni SORMADAN durumunu okur. */
export async function notifyPermission(): Promise<NotifyPermission> {
  const n = await native();
  if (!n) return "unavailable";
  try {
    return (await n.getPermissionsAsync()).granted ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

/** Sistem iznini ister. YALNIZ oyuncu ayarlarda anahtarı açıp onayladığında çağrılır. */
export async function requestNotifyPermission(): Promise<NotifyPermission> {
  const n = await native();
  if (!n) return "unavailable";
  try {
    let s = await n.getPermissionsAsync();
    if (!s.granted && s.canAskAgain) s = await n.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return s.granted ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

/** İşlemler sırayla çalışır: eşzamanlı eşitlemeler aynı bildirimi iki kez zamanlamaz. */
let chain: Promise<void> = Promise.resolve();
const queue = (job: () => Promise<void>) => {
  chain = chain.then(job).catch(() => {});
  return chain;
};

async function cancelAll(n: Native, state: NotifyState) {
  for (const s of Object.values(state.scheduled)) await n.cancelScheduledNotificationAsync(s.nid).catch(() => {});
  writeState({ scheduled: {}, sent: state.sent });
}

/**
 * Süren işlere göre bildirimleri eşitler: yeni işi zamanlar; biten, iptal edilen veya zamanı değişen işi temizler.
 * `enabled` kapalıysa hepsi iptal edilir. Sessiz saat ve günlük sınır `planSchedule`'dadır.
 */
export function syncProductionNotifications(g: Pick<Game, "job" | "jobProduct" | "ready" | "plants">, enabled: boolean, tz: number, now = Date.now()) {
  return queue(async () => {
    const n = await native();
    if (!n) return;
    const state = settle(readState(), now);
    if (!enabled || (await n.getPermissionsAsync()).granted === false) {
      await cancelAll(n, state);
      return;
    }
    if (Platform.OS === "android") await n.setNotificationChannelAsync(CHANNEL, { name: s.notification.channel, importance: n.AndroidImportance.DEFAULT }).catch(() => null);
    const plan = planSchedule(productionJobs(g, now), state, now, tz);
    for (const id of plan.cancel) {
      const s = state.scheduled[id];
      if (s) await n.cancelScheduledNotificationAsync(s.nid).catch(() => {});
      delete state.scheduled[id];
    }
    for (const s of plan.schedule) {
      try {
        const nid = await n.scheduleNotificationAsync({
          content: { title: s.title, body: s.body, data: { route: "/" } },
          trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: s.fireAt, channelId: CHANNEL },
        });
        state.scheduled[s.id] = { fireAt: s.fireAt, nid };
      } catch {
        // Zamanlanamadıysa oyun etkilenmez; sonraki eşitlemede yeniden denenir.
      }
    }
    writeState(state);
  });
}

/** Oyuncu uygulamayı açınca: teslim edilmiş bildirimleri bildirim merkezinden kaldırır. */
export function clearDeliveredNotifications() {
  return queue(async () => {
    const n = await native();
    if (n) await n.dismissAllNotificationsAsync().catch(() => {});
  });
}

/** Anahtar kapatılınca: zamanlanmış bütün üretim bildirimlerini siler. */
export function cancelProductionNotifications() {
  return queue(async () => {
    const n = await native();
    if (n) await cancelAll(n, settle(readState(), Date.now()));
  });
}
