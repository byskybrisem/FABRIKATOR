// Geri bildirim katmanı: GameEventBus olaylarını bildirim merkezine, kısa animasyonlu
// bildirimlere (toast), sese ve titreşime bağlar. Yalnızca gerçekleşmiş olaylar gösterilir.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { alerts, noticeBody, noticeFor, NoticeLog, type Notice } from "../game/notifications";
import { hapticFor } from "./cues";
import { emitAudio } from "../audio/runtime";
import { Icon } from "../design/icons";
import { Txt } from "../design/components";
import { color, motion, radius, space, tone as tones } from "../design/tokens";
import { NOTICE_ICON } from "./noticeIcons";

const KEY = "ui.notices.v1";
const loadLog = () => {
  try {
    return NoticeLog.parse(Storage.getItemSync(KEY));
  } catch {
    return new NoticeLog();
  }
};

type Ctx = {
  log: NoticeLog;
  /** Çözülene kadar duran, kayıttan türetilen uyarılar. */
  critical: Notice[];
  unread: number;
  read: (id: string) => void;
  readAll: () => void;
  open: (n: Notice) => void;
};
const FeedbackContext = createContext<Ctx | null>(null);
export function useFeedback() {
  const v = useContext(FeedbackContext);
  if (!v) throw new Error("Geri bildirim katmanı açılmadı.");
  return v;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { g, now, events } = useAtolye();
  const { prefs } = usePrefs();
  const [log, setLog] = useState(loadLog);
  const [toasts, setToasts] = useState<Notice[]>([]);
  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  const persist = useCallback((next: NoticeLog) => {
    try {
      Storage.setItemSync(KEY, JSON.stringify(next));
    } catch {
      // Saklanamazsa yalnız bu oturumda tutulur.
    }
    return next;
  }, []);

  useEffect(
    () =>
      events.on("*", (e) => {
        const n = noticeFor(e);
        if (!n) return;
        setLog((l) => persist(l.add(n)));
        const p = prefsRef.current;
        // Olayın sesi AudioDirector'da (src/audio); burada yalnız titreşim.
        if (p.haptics && n.cue !== "none") hapticFor(n.cue);
        if (!p.notices) return;
        setToasts((list) => {
          const same = list.findIndex((x) => x.group === n.group);
          if (same >= 0) {
            const merged = { ...list[same], parts: [...list[same].parts, ...n.parts] };
            return list.map((x, i) => (i === same ? merged : x));
          }
          return [...list.filter((x) => x.id !== n.id), n].slice(-2);
        });
      }),
    [events, persist],
  );

  // Kritik uyarılar: yeni ortaya çıkan bir kez titreşir; aynı uyarı tekrar tekrar çalmaz.
  const critical = useMemo(() => alerts(g, now), [g, now]);
  const announced = useRef(new Set<string>());
  useEffect(() => {
    for (const a of critical)
      if (!announced.current.has(a.id)) {
        announced.current.add(a.id);
        if (prefsRef.current.haptics) hapticFor("warning");
        emitAudio("CRITICAL_ALERT");
      }
    for (const id of [...announced.current]) if (!critical.some((a) => a.id === id)) announced.current.delete(id);
  }, [critical]);

  const read = useCallback((id: string) => setLog((l) => persist(l.read(id))), [persist]);
  const readAll = useCallback(() => setLog((l) => persist(l.readAll())), [persist]);
  const open = useCallback(
    (n: Notice) => {
      if (!n.id.startsWith("alert:")) read(n.id);
      router.navigate(n.route as never);
    },
    [read],
  );
  const dismiss = useCallback((id: string) => setToasts((l) => l.filter((x) => x.id !== id)), []);
  const value = useMemo(
    () => ({ log, critical, unread: log.unread + critical.length, read, readAll, open }),
    [log, critical, read, readAll, open],
  );
  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <ToastHost toasts={toasts} onDismiss={dismiss} onOpen={open} />
    </FeedbackContext.Provider>
  );
}

function ToastHost({ toasts, onDismiss, onOpen }: { toasts: Notice[]; onDismiss: (id: string) => void; onOpen: (n: Notice) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 6 }]}>
      {toasts.map((n) => (
        <Toast key={n.id} n={n} onDismiss={onDismiss} onOpen={onOpen} />
      ))}
    </View>
  );
}

function Toast({ n, onDismiss, onOpen }: { n: Notice; onDismiss: (id: string) => void; onOpen: (n: Notice) => void }) {
  const { reduceMotion } = usePrefs();
  const [anim] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (!reduceMotion) Animated.spring(anim, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
    const life = n.critical ? motion.toastCritical : motion.toast;
    const timer = setTimeout(() => {
      if (reduceMotion) onDismiss(n.id);
      else Animated.timing(anim, { toValue: 0, duration: motion.base, useNativeDriver: true }).start(() => onDismiss(n.id));
    }, life);
    return () => clearTimeout(timer);
  }, [anim, n.id, n.critical, onDismiss, reduceMotion]);
  const c = tones[n.tone];
  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }, { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={n.title + ". " + noticeBody(n)}
        onPress={() => {
          onDismiss(n.id);
          onOpen(n);
        }}
        style={[styles.toast, { borderColor: c.line }]}
      >
        <View style={[styles.stripe, { backgroundColor: c.fg }]} />
        <View style={[styles.icon, { backgroundColor: c.bg }]}>
          <Icon name={NOTICE_ICON[n.icon]} size={20} color={c.fg} accent={color.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="h3" numberOfLines={1}>
            {n.title}
          </Txt>
          <Txt variant="small" color={color.textDim} numberOfLines={2}>
            {noticeBody(n)}
          </Txt>
        </View>
        <Icon name="chevronRight" size={16} color={color.muted} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: space.md, right: space.md, gap: space.sm, zIndex: 50, elevation: 50 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: color.surfaceHi,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: space.md,
    paddingRight: space.md,
    paddingLeft: space.lg,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  stripe: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  icon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
});
