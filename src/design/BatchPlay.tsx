// Parti sürerken ana ekranda: kalite kontrol bandı ve ara sıra çıkan sürpriz olay kartı.
// Mantık src/game/batchPlay.ts'te; ödül oyunun "qc" ve "jobEvent" komutlarıyla (küçük, parti başına sınırlı).
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useAtolye } from "../session";
import { batchEvent, qcBelt, type BatchEventKind } from "../game/batchPlay";
import { EVENT_CASH, JAM_MS, QC_GOAL } from "../workshop";
import { STAR_PRICE_BPS } from "../brand";
import { GameButton, Txt } from "./components";
import { Icon } from "./icons";
import { clock, moneyShort } from "./format";
import { color, radius, space } from "./tokens";
import { screensB as sb } from "../i18n/screensB";

const BELT_H = 52;
const ITEM = 40;

/** Bant akıcı görünsün diye bileşen yalnız görünürken kendi saatini 100 ms'de bir ilerletir. */
function useClock(on: boolean) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setT(Date.now()), 100);
    return () => clearInterval(id);
  }, [on]);
  return t;
}

export function QcBelt() {
  const { g, now, execute } = useAtolye();
  const b = sb.index.batch;
  const belt = qcBelt(g, now);
  const t = Math.max(now, useClock(belt.open));
  const live = qcBelt(g, t);
  const [caught, setCaught] = useState<string[]>([]);
  const [width, setWidth] = useState(300);
  const key = (id: number) => g.jobAt + ":" + id;
  if (!belt.open && (g.jobQc ?? 0) >= QC_GOAL && g.job > 0)
    return (
      <View style={styles.done} testID="qc-done">
        <Icon name="star" size={16} color={color.gold} />
        <Txt variant="small" color={color.gold}>{b.qcDone(STAR_PRICE_BPS / 100)}</Txt>
      </View>
    );
  if (!belt.open) return null;
  return (
    <View style={{ gap: 4 }} testID="qc-belt">
      <Txt variant="small" color={color.textDim}>
        {b.qcTitle} · {b.qcHint(live.caught, QC_GOAL)}
      </Txt>
      <View style={styles.belt} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {live.items
          .filter((it) => !caught.includes(key(it.id)))
          .map((it) => (
            <Pressable
              key={it.id}
              testID={it.bad ? "qc-bad-" + it.id : "qc-good-" + it.id}
              accessibilityRole="button"
              accessibilityLabel={it.bad ? b.qcBad : b.qcGood}
              hitSlop={6}
              onPress={() => {
                if (!it.bad) return;
                setCaught((c) => [...c.slice(-20), key(it.id)]);
                execute("qc", 1);
              }}
              style={[styles.item, { left: Math.round(it.x * (width - ITEM)) }, it.bad && styles.bad]}
            >
              <Icon name="crate" size={22} color={it.bad ? color.bad : color.textDim} />
              {it.bad ? (
                <View style={styles.crack}>
                  <Icon name="close" size={12} color={color.bad} />
                </View>
              ) : null}
            </Pressable>
          ))}
      </View>
    </View>
  );
}

const TEXT: Record<BatchEventKind, { title: (b: typeof sb.index.batch) => string }> = {
  rush: { title: (b) => b.rushTitle },
  jam: { title: (b) => b.jamTitle },
  rival: { title: (b) => b.rivalTitle },
};

export function BatchEvent() {
  const { g, now, execute } = useAtolye();
  const b = sb.index.batch;
  const ev = batchEvent(g, now);
  const [result, setResult] = useState<{ at: number; text: string } | null>(null);
  if (result && now - result.at < 4000)
    return (
      <View style={styles.result} testID="event-result">
        <Txt variant="small" color={color.good}>{result.text}</Txt>
      </View>
    );
  if (!ev) return null;
  const amount = moneyShort(EVENT_CASH);
  const sec = JAM_MS / 1000;
  const time = clock(ev.left);
  const text = ev.kind === "rush" ? b.rushText(time) : ev.kind === "jam" ? b.jamText(sec, time) : b.rivalText(time);
  const good = ev.kind === "rush" ? b.rushGood(amount) : ev.kind === "jam" ? b.jamGood : b.rivalGood(amount);
  const other = ev.kind === "rush" ? b.rushOther : ev.kind === "jam" ? b.jamOther : b.rivalOther;
  const done = ev.kind === "rush" ? b.goodRush(amount) : ev.kind === "jam" ? b.goodJam(sec) : b.goodRival(amount);
  const pick = (qty: 0 | 1) => {
    const r = execute("jobEvent", { id: ev.kind, qty });
    if (r.ok) setResult({ at: Date.now(), text: qty === 0 ? done : b.other });
    return r;
  };
  return (
    <View style={styles.event} testID={"event-" + ev.kind}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name="alert" size={16} color={color.accentHi} />
        <Txt variant="bodyStrong">{TEXT[ev.kind].title(b)}</Txt>
      </View>
      <Txt variant="small" color={color.textDim}>{text}</Txt>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <GameButton testID="event-good" label={good} size="sm" style={{ flex: 1 }} onPress={() => pick(0)} />
        <GameButton testID="event-other" label={other} variant="secondary" size="sm" onPress={() => pick(1)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  belt: {
    height: BELT_H,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
    justifyContent: "center",
  },
  item: {
    position: "absolute",
    top: (BELT_H - ITEM) / 2 - 1,
    width: ITEM,
    height: ITEM,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: color.line,
  },
  bad: { borderColor: color.bad, backgroundColor: "rgba(230,80,80,0.12)" },
  crack: { position: "absolute", top: 2, right: 2 },
  done: { flexDirection: "row", alignItems: "center", gap: 6 },
  event: { gap: 6, padding: space.sm, borderRadius: radius.md, borderWidth: 1.5, borderColor: color.accent, backgroundColor: "rgba(242,162,58,0.08)" },
  result: { padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: color.line },
});
