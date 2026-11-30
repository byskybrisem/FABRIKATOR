import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppState, Text, View, Button } from "react-native";
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import * as Haptics from "expo-haptics";
import { resetWorkshop, openWorkshop, recoverWorkshop, apply, resume, type Entry } from "./store";
import { day, due, type Arg, type Command, type Game } from "./workshop";
type Session = {
  g: Game;
  now: number;
  execute: (cmd: Command, arg?: number | Arg) => void;
  log: Entry[];
  error: string;
  reset: () => void;
};
const Context = createContext<Session | null>(null);
export function useAtolye() {
  const s = useContext(Context);
  if (!s) throw new Error("Atölye açılmadı.");
  return s;
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null),
    [g, setG] = useState<Game | null>(null);
  const [log, setLog] = useState<Entry[]>([]),
    [now, setNow] = useState(Date.now);
  const [fatal, setFatal] = useState(false),
    [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  function show(h: SQLiteDatabase, game: Game) {
    setLog(
      h.getAllSync<Entry>(
        "SELECT * FROM factory_log ORDER BY revision DESC LIMIT 12",
      ),
    );
    setG(game);
  }
  useEffect(() => {
    let h: SQLiteDatabase | undefined;
    let active = true;
    void openDatabaseAsync("fabrikator.db").then(handle => {
      if (!active) { handle.closeSync(); return; }
      h = handle;
      setDb(handle);
      show(handle, openWorkshop(handle));
      setFatal(false);
      setError("");
    }).catch(() => { if (active) setFatal(true); });
    return () => { active = false; h?.closeSync(); };
  }, [retry]);
  useEffect(() => {
    if (!db || !g || fatal) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      // Biten üretim veya yeni günün maaşı bekliyorsa kayda işlenir.
      if (due(g, time)) {
        try {
          show(db, resume(db, time));
        } catch {
          setFatal(true);
        }
      }
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    function schedule(active: boolean) {
      if (timer) clearInterval(timer);
      if (active) timer = setInterval(tick, g!.job ? 500 : 2000);
    }
    schedule(AppState.currentState === "active");
    const sub = AppState.addEventListener("change", (s) => {
      schedule(s === "active");
      if (s === "active") tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [db, g, fatal]);
  if (fatal || !db || !g)
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 28 }}>
        <Text>
          {fatal
            ? "Atölye kaydı okunamadı. Tekrar açmayı deneyin."
            : "Atölye açılıyor…"}
        </Text>
        {fatal && db && <Button title="Son işlemin doğrulanmış yedeğini kurtar" onPress={() => {
          try {
            recoverWorkshop(db);
            setRetry(v => v + 1);
          } catch {
            setError("Son işlemle eşleşen yedek bulunamadı.");
          }
        }}/>}
        {fatal && error ? <Text accessibilityRole="alert">{error}</Text> : null}
        {fatal && (
          <Button title="Tekrar dene" onPress={() => setRetry((v) => v + 1)} />
        )}
      </View>
    );
  function execute(cmd: Command, arg: number | Arg = {}) {
    if (!db || !g) return;
    try {
      const time = Date.now();
      if ((cmd === "sell" || cmd === "plantSell") && day(g, time) !== day(g, now)) {
        setNow(time);
        throw new Error(
          "Yeni gün başladı. Güncel toptancı teklifini kontrol edin.",
        );
      }
      show(db, apply(db, cmd, g.rev, time, arg));
      setNow(time);
      if (["sell","plantSell","deliver","upgrade","reward"].includes(cmd))
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem kaydedilemedi.");
      try {
        show(db, resume(db));
      } catch {
        setFatal(true);
      }
    }
  }
  function reset() {
    if (!db || !g) return;
    try {
      show(db, resetWorkshop(db, g.rev));
      setNow(Date.now());
      setError("");
    } catch {
      setError("Kayıt sıfırlanamadı. Güncel atölyeyi kontrol edin.");
    }
  }
  return (
    <Context.Provider value={{ g, now, log, execute, error, reset }}>
      {children}
    </Context.Provider>
  );
}
