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
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { apply, applySeq, awayCatchUp, grantReward, hasLedger, openWorkshop, recoverWorkshop, resetWorkshop, resume, type Entry, type GrantSource } from "./store";
import { markAway, rememberProduct, takeAway } from "./game/awayMark";
import type { AwayResult } from "./game/away";
import { day, due, type Arg, type Command, type Game } from "./workshop";
import { GameEventBus } from "./game/events";
import { CommandFeed } from "./game/commandFeed";
import { progress, snapshot } from "./game/factoryState";
import { color } from "./design/tokens";
import { t } from "./i18n";
import { shell as s } from "./i18n/shell.ts";
import { safeReason } from "./safeReason";
import { buildInfoText } from "./buildInfo";

/** İşlem sonucu: arayüz başarı/başarısızlık geri bildirimini buna göre gösterir. */
export type ExecResult = { ok: true } | { ok: false; error: string };
/** Kimlikli ödül sonucu: `duplicate` true ise bu işlem daha önce ödüllendirilmişti, para eklenmedi. */
export type GrantOutcome = { ok: true; duplicate: boolean; amount: number } | { ok: false; error: string };
type Session = {
  g: Game;
  now: number;
  execute: (cmd: Command, arg?: number | Arg) => ExecResult;
  /** Ardışık komutlar (ör. hızlı başlangıç): her biri ayrı satır; biri reddedilirse kalanlar çalışmaz. */
  executeSeq: (steps: { cmd: Command; arg?: number | Arg }[]) => ExecResult;
  log: Entry[];
  error: string;
  clearError: () => void;
  /**
   * Satın alma, günlük ve reklam ödülü: `txId` tek kullanımlıktır (mağaza işlem kimliği veya reklam
   * nonce'u). Kayıt ve defter tek SQL işleminde yazılır; yalnız doğrulanmış işlemle çağrılır.
   */
  grant: (source: GrantSource, txId: string, id: string) => GrantOutcome;
  /** Mağaza işlemi daha önce ödüllendirildiyse true (işlemi bitirme kararı için). */
  rewarded: (txId: string) => boolean;
  /** Açık onaydan sonra çağrılır: kaydı ve hareket defterini sıfırlar (PR #11). */
  reset: () => ExecResult;
  /** Kayıtlı durum değişikliklerinden türetilen tekrarsız olaylar (görsel, ses, haptik). */
  events: GameEventBus;
  /** Oyuncu komutlarının sonucu (ses geri bildirimi); ekonomiyi etkilemez. */
  commands: CommandFeed;
  /** Oyun kapalıyken yapılan üretimin özeti ("Sen yokken" ekranı); gösterildikten sonra temizlenir. */
  away: Pick<AwayResult, "units" | "product" | "span" | "managed" | "cashIn" | "cashOut" | "soldUnits" | "delivered"> | null;
  dismissAway: () => void;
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
  const [commands] = useState(() => new CommandFeed());
  const [fatal, setFatal] = useState(false),
    [retry, setRetry] = useState(0),
    [error, setError] = useState(""),
    [reason, setReason] = useState("");
  /** Kayıt açılamadığında gerçek nedeni (aşama + ileti) saklar ve konsola yazar; hata gizlenmez. */
  const fail = (stage: string, e: unknown) => {
    const why = safeReason(stage, e);
    console.error("[fabrikator] kayıt açılamadı —", why);
    setReason(why);
    setFatal(true);
  };
  const [away, setAway] = useState<Session["away"]>(null);
  const dismissAway = useCallback(() => setAway(null), []);
  /** Kapalı geçen süre için atölye üretimi; hata oyunu durdurmaz (yalnız üretim sayılmaz). */
  function catchUp(h: SQLiteDatabase, time: number) {
    const mark = takeAway();
    if (!mark) return;
    try {
      const r = awayCatchUp(h, mark.at, mark.product, time);
      if (r) setAway({ units: r.units, product: r.product, span: r.span, managed: r.managed, cashIn: r.cashIn, cashOut: r.cashOut, soldUnits: r.soldUnits, delivered: r.delivered });
    } catch (e) {
      console.warn("[fabrikator] kapalı süre üretimi işlenemedi —", e);
    }
  }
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
    let active = true;
    // Async açılış (web işçisi ve iOS için güvenli); kayıt silinmez, birkaç kez otomatik denenir.
    const timer = setTimeout(
      () => {
        openDatabaseAsync("fabrikator.db")
          .then((handle) => {
            if (!active) {
              handle.closeSync();
              return;
            }
            h = handle;
            setDb(handle);
            try {
              // Kapalı süre üretimi, biten işler ve maaş işlenmeden önce yazılır (sıra: üretim → devam).
              show(handle, openWorkshop(handle, Date.now(), () => catchUp(handle, Date.now())));
              setFatal(false);
              setReason("");
              setError("");
            } catch (e) {
              // Kayıt okunamadı: veritabanı açık kalır, oyuncu doğrulanmış yedeği kurtarabilir.
              fail("açılış", e);
            }
          })
          .catch((e) => {
            if (!active) return;
            if (retry < AUTO_RETRIES) setRetry((v) => v + 1);
            else fail("veritabanı", e);
          });
      },
      retry ? 400 * retry : 0,
    );
    return () => {
      active = false;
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
        } catch (e) {
          fail("devam", e);
        }
      }
    };
    // Arka planda zamanlayıcı çalışmaz (pil); öne gelince hemen işlenir.
    let timer: ReturnType<typeof setInterval> | undefined;
    const schedule = (on: boolean) => {
      if (timer) clearInterval(timer);
      // Atölye işi varken yarım saniye, ağ hatları çalışırken saniyede bir; boştayken pil için seyrek.
      timer = on ? setInterval(tick, g.job ? 500 : g.net.lines.some((l) => l.jobs.length) ? 1000 : 2000) : undefined;
    };
    schedule(AppState.currentState === "active");
    const sub = AppState.addEventListener("change", (s) => {
      schedule(s === "active");
      if (s === "background") markAway(Date.now(), g.job ? g.jobProduct : "");
      if (s === "active") {
        if (!busy.current) {
          busy.current = true;
          try {
            const time = Date.now();
            catchUp(db, time);
            show(db, resume(db, time));
          } catch (e) {
            fail("devam", e);
          } finally {
            busy.current = false;
          }
        }
        tick();
      }
    });
    return () => {
      if (timer) clearInterval(timer);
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
            <Text selectable style={{ color: color.muted, fontSize: 12, textAlign: "center" }}>
              {buildInfoText()}
            </Text>
            {reason ? (
              <Text selectable style={{ color: color.muted, fontSize: 12, textAlign: "center" }}>
                {t.menu.fatalDetail} {reason}
              </Text>
            ) : null}
            {db ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  try {
                    recoverWorkshop(db);
                    setRetry((v) => v + 1);
                  } catch {
                    setError(s.session.recoverNotFound);
                  }
                }}
                style={{ borderWidth: 1, borderColor: color.lineHi, borderRadius: 6, paddingVertical: 12, paddingHorizontal: 20 }}
              >
                <Text style={{ color: color.text, fontWeight: "700", fontSize: 15 }}>{s.session.recoverButton}</Text>
              </Pressable>
            ) : null}
            {error ? <Text accessibilityRole="alert" style={{ color: color.bad, textAlign: "center" }}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => setRetry((v) => v + 1)}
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
    if (busy.current) return { ok: false, error: s.session.busy };
    busy.current = true;
    try {
      const time = Date.now();
      if ((cmd === "sell" || cmd === "blackSell" || cmd === "plantSell") && day(g, time) !== day(g, now)) {
        setNow(time);
        throw new Error(
          s.session.newDay,
        );
      }
      show(db, apply(db, cmd, g.rev, time, arg));
      if (cmd === "start") rememberProduct((typeof arg === "object" && arg.product) || "chair");
      setNow(time);
      setError("");
      commands.emit({ kind: "command", cmd, ok: true });
      return { ok: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : s.session.saveFailed;
      setError(message);
      try {
        show(db, resume(db));
      } catch (e2) {
        fail("işlem sonrası", e2);
      }
      commands.emit({ kind: "command", cmd, ok: false });
      return { ok: false, error: message };
    } finally {
      busy.current = false;
    }
  }
  function executeSeq(steps: { cmd: Command; arg?: number | Arg }[]): ExecResult {
    if (!db || !g) return { ok: false, error: t.menu.loading };
    if (busy.current) return { ok: false, error: s.session.busy };
    busy.current = true;
    let cur = g;
    try {
      const time = Date.now();
      // Tek veritabanı işlemi: bir adım başarısızsa önceki adımlar da yazılmaz (yarım işlem kalmaz).
      cur = applySeq(db, steps, cur.rev, time);
      for (const st of steps) {
        if (st.cmd === "start") rememberProduct((typeof st.arg === "object" && st.arg.product) || "chair");
        commands.emit({ kind: "command", cmd: st.cmd, ok: true });
      }
      show(db, cur);
      setNow(time);
      setError("");
      return { ok: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : s.session.saveFailed;
      setError(message);
      try {
        show(db, resume(db));
      } catch (e2) {
        fail("işlem sonrası", e2);
      }
      commands.emit({ kind: "command", cmd: steps[steps.length - 1]?.cmd ?? "start", ok: false });
      return { ok: false, error: message };
    } finally {
      busy.current = false;
    }
  }
  function grant(source: GrantSource, txId: string, id: string): GrantOutcome {
    if (!db || !g) return { ok: false, error: t.menu.loading };
    if (busy.current) return { ok: false, error: s.session.busy };
    busy.current = true;
    try {
      const time = Date.now();
      const r = grantReward(db, source, txId, id, time, -new Date(time).getTimezoneOffset());
      show(db, r.game);
      setNow(time);
      commands.emit({ kind: "grant", source, ok: true, duplicate: r.duplicate });
      return { ok: true, duplicate: r.duplicate, amount: r.amount };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : s.session.rewardFailed };
    } finally {
      busy.current = false;
    }
  }
  function rewarded(txId: string) {
    return !!db && hasLedger(db, txId);
  }
  function reset(): ExecResult {
    if (!db || !g) return { ok: false, error: t.menu.loading };
    try {
      show(db, resetWorkshop(db, g.rev));
      setNow(Date.now());
      setError("");
      return { ok: true };
    } catch {
      const message = s.session.resetFailed;
      setError(message);
      return { ok: false, error: message };
    }
  }
  return (
    <Context.Provider value={{ g, now, log, execute, executeSeq, error, clearError, reset, events, commands, grant, rewarded, away, dismissAway }}>
      {children}
    </Context.Provider>
  );
}
