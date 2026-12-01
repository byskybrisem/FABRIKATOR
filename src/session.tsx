import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ActivityIndicator, AppState, Pressable, Text, View } from "react-native";
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { openWorkshop, apply, resume, type Entry } from "./store";
import { day, due, type Arg, type Command, type Game } from "./workshop";
import { GameEventBus } from "./game/events";
import { progress, snapshot } from "./game/factoryState";
import { color } from "./design/tokens";
import { t } from "./i18n";

/** İşlem sonucu: arayüz başarı/başarısızlık geri bildirimini buna göre gösterir. */
export type ExecResult = { ok: true } | { ok: false; error: string };
type Session = {
  g: Game;
  now: number;
  execute: (cmd: Command, arg?: number | Arg) => ExecResult;
  log: Entry[];
  error: string;
  clearError: () => void;
  /** Kayıtlı durum değişikliklerinden türetilen tekrarsız olaylar (görsel, ses, haptik). */
  events: GameEventBus;
};
const Context = createContext<Session | null>(null);
export function useAtolye() {
  const s = useContext(Context);
  if (!s) throw new Error("Atölye açılmadı.");
  return s;
}
/** Kayıt açılamazsa kendiliğinden yeniden deneme (ör. veritabanı işçisi henüz hazır değil). */
const AUTO_RETRIES = 3;
export function SessionProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null),
    [g, setG] = useState<Game | null>(null);
  const [log, setLog] = useState<Entry[]>([]),
    [now, setNow] = useState(Date.now);
  const [events] = useState(() => new GameEventBus());
  const [fatal, setFatal] = useState(false),
    [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  /** Aynı anda yalnız bir ekonomik işlem: çift dokunuş ikinci kez yazamaz. */
  const busy = useRef(false);
  function show(h: SQLiteDatabase, game: Game) {
    setLog(
      h.getAllSync<Entry>(
        "SELECT * FROM factory_log ORDER BY revision DESC LIMIT 12",
      ),
    );
    setG(game);
  }
  // Olaylar yalnızca kayıt başarıyla okunduktan sonra ve revizyon başına bir kez.
  useEffect(() => {
    if (g) events.sync(g, Date.now());
  }, [g, events]);
  useEffect(() => {
    let h: SQLiteDatabase | undefined;
    // Açılış zamanlayıcıyla yapılır: efekt gövdesinde eşzamanlı durum güncellemesi yok,
    // web'de veritabanı işçisinin yüklenmesine de zaman tanınır.
    const timer = setTimeout(
      () => {
        try {
          h = openDatabaseSync("fabrikator.db");
          show(h, openWorkshop(h));
          setDb(h);
          setFatal(false);
          setError("");
        } catch {
          h?.closeSync();
          h = undefined;
          // Kayıt silinmez; birkaç kez otomatik denenir, sonra oyuncuya sorulur.
          if (retry < AUTO_RETRIES) setRetry((v) => v + 1);
          else setFatal(true);
        }
      },
      retry ? 400 * retry : 0,
    );
    return () => {
      clearTimeout(timer);
      h?.closeSync();
    };
  }, [retry]);
  useEffect(() => {
    if (!db || !g || fatal) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (g.job) events.progress(g, progress(snapshot(g), time), time);
      // Biten üretim veya yeni günün maaşı bekliyorsa kayda işlenir.
      if (due(g, time)) {
        try {
          show(db, resume(db, time));
        } catch {
          setFatal(true);
        }
      }
    };
    const timer = setInterval(tick, g.job ? 500 : 2000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [db, g, fatal, events]);
  const clearError = useCallback(() => setError(""), []);
  if (fatal || !db || !g)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 28,
          gap: 18,
          backgroundColor: color.bg,
        }}
      >
        <Text style={{ color: color.accent, fontSize: 22, letterSpacing: 4, fontWeight: "900" }}>
          {t.brand}
        </Text>
        {fatal ? (
          <>
            <Text accessibilityRole="alert" style={{ color: color.textDim, fontSize: 15, textAlign: "center", lineHeight: 21 }}>
              {t.menu.fatal}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setRetry(0)}
              style={{
                backgroundColor: color.accent,
                borderBottomWidth: 3,
                borderBottomColor: color.accentDeep,
                borderRadius: 6,
                paddingVertical: 14,
                paddingHorizontal: 28,
              }}
            >
              <Text style={{ color: color.onAccent, fontWeight: "800", fontSize: 16 }}>{t.common.retry}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator color={color.accent} />
            <Text style={{ color: color.muted, fontSize: 14 }}>{t.menu.loading}</Text>
          </>
        )}
      </View>
    );
  function execute(cmd: Command, arg: number | Arg = {}): ExecResult {
    if (!db || !g) return { ok: false, error: t.menu.loading };
    if (busy.current) return { ok: false, error: "Önceki işlem sürüyor." };
    busy.current = true;
    try {
      const time = Date.now();
      if (cmd === "sell" && day(g, time) !== day(g, now)) {
        setNow(time);
        throw new Error(
          "Yeni gün başladı. Güncel toptancı teklifini kontrol edin.",
        );
      }
      show(db, apply(db, cmd, g.rev, time, arg));
      setNow(time);
      setError("");
      return { ok: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : "İşlem kaydedilemedi.";
      setError(message);
      try {
        show(db, resume(db));
      } catch {
        setFatal(true);
      }
      return { ok: false, error: message };
    } finally {
      busy.current = false;
    }
  }
  return (
    <Context.Provider value={{ g, now, log, execute, error, clearError, events }}>
      {children}
    </Context.Provider>
  );
}
