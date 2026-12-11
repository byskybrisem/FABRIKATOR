// Günlük ödüller: 7 günlük giriş serisi, günlük ücretsiz paket, günlük görevler ve isteğe bağlı reklamlı ödüller.
// İlerleme ve haklar motordan okunur (`retention/model`); arayüz hesap yapmaz. Temel ödüller reklam gerektirmez.
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../session";
import { usePrefs } from "../prefs";
import { GameButton, IconButton, Meter, Note, Panel, Pill, Txt } from "../design/components";
import { Icon } from "../design/icons";
import { money, moneyShort } from "../design/format";
import { color, radius, space } from "../design/tokens";
import { track } from "./analytics";
import { RewardAdRow } from "./RewardAdRow";
import { AD_DAILY_TOTAL, adKinds, adUnlimited, localDay } from "./rewards";
import { adTotalLeft, claimTxId, dailyView, deviceTz, type LoginCell } from "./retention/model";
import { R } from "./retention/strings";
import { intlLocale } from "../i18n/core.ts";

/** Günlük ödül talebi: her dokunuşta benzersiz işlem kimliği; asıl tekrar koruması motorun gün kuralıdır. */
function useClaim() {
  const { grant } = useAtolye();
  return (id: string, after?: () => void) => {
    const at = Date.now();
    const nonce = Math.random().toString(36).slice(2, 10);
    const r = grant("daily", claimTxId(id, localDay(at, deviceTz(at)), nonce), id);
    if (!r.ok) return { ok: false as const, error: r.error };
    if (!r.duplicate) after?.();
    return { ok: true as const };
  };
}

function Cell({ c }: { c: LoginCell }) {
  const today = c.state === "today";
  const claimed = c.state === "claimed";
  return (
    <View
      accessible
      accessibilityLabel={R.daily.dayLabel(c.day) + ", " + money(c.amount) + (claimed ? ", " + R.daily.cellClaimed : today ? ", " + R.daily.cellToday : "")}
      style={[styles.cell, today && styles.cellToday, claimed && styles.cellDone]}
    >
      <Txt variant="micro" color={today ? color.gold : color.muted} numberOfLines={1}>{R.daily.dayShort(c.day)}</Txt>
      {claimed ? (
        <Icon name="check" size={18} color={color.good} />
      ) : (
        <Icon name="gift" size={18} color={today ? color.gold : color.faint} />
      )}
      <Txt variant="micro" color={today ? color.text : color.muted} numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ["tabular-nums"] }}>
        {moneyShort(c.amount)}
      </Txt>
    </View>
  );
}

export function DailyPanel() {
  const { g, now } = useAtolye();
  const claim = useClaim();
  const v = dailyView(g, now, deviceTz(now));
  const { login } = v;
  const noteText =
    login.note === "claimed"
      ? R.notes.claimed(money(login.table[login.streak % login.table.length]))
      : login.note === "continue"
        ? R.notes.continue(login.streak)
        : R.notes[login.note];
  return (
    <>
      <Panel overline={R.daily.overline} title={R.daily.title} icon="gift" kind="gold" testID="daily-panel">
        <View style={styles.rowBetween}>
          <Txt variant="bodyStrong">{R.daily.series(login.streak)}</Txt>
          <Pill text={login.claimedToday ? R.daily.claimedToday : money(login.amount)} tone={login.claimedToday ? "good" : "gold"} icon={login.claimedToday ? "check" : "money"} />
        </View>
        <View style={styles.strip} accessibilityRole="list">
          {login.cells.map((c) => (
            <Cell key={c.day} c={c} />
          ))}
        </View>
        <Note icon={login.note === "broken" ? "info" : "time"}>{noteText}</Note>
        <GameButton
          testID="daily-login"
          label={R.daily.loginClaim}
          sub={money(login.amount) + " kasaya"}
          icon="gift"
          variant="premium"
          successLabel={R.daily.loginDone}
          locked={login.claimedToday ? R.daily.loginClaimed : undefined}
          lockIcon="check"
          onPress={() => claim("login", () => track("daily_login"))}
        />

        <View style={styles.block}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{R.daily.freeTitle}</Txt>
              <Txt variant="small" color={color.muted}>{R.daily.free}</Txt>
            </View>
            <Pill text={v.freeTaken ? R.daily.taskClaimed : money(v.freeAmount)} tone={v.freeTaken ? "good" : "gold"} icon={v.freeTaken ? "check" : "money"} />
          </View>
          <GameButton
            testID="daily-free"
            label={R.daily.freeClaim}
            sub={money(v.freeAmount) + " kasaya"}
            icon="gift"
            variant="secondary"
            size="md"
            successLabel={R.daily.freeDone}
            locked={v.freeTaken ? R.daily.freeClaimed : undefined}
            lockIcon="check"
            onPress={() => claim("free")}
          />
        </View>

        <View style={styles.block}>
          <Txt variant="overline" color={color.gold}>{R.daily.tasks.toLocaleUpperCase(intlLocale())}</Txt>
          {v.tasks.map((x) => (
            <View key={x.id} style={styles.task} testID={"daily-task-" + x.id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{x.name}</Txt>
                  <Txt variant="small" color={color.muted}>{x.detail}</Txt>
                </View>
                {x.claimed ? <Pill text={R.daily.taskClaimed} tone="good" icon="check" /> : <Pill text={money(x.reward)} tone="gold" icon="money" />}
              </View>
              {!x.claimed ? <Meter value={x.progress / x.goal} tone={x.claimable ? "gold" : "accent"} height={6} ticks={0} label={x.name} /> : null}
              {!x.claimed ? (
                <GameButton
                  testID={"daily-claim-" + x.id}
                  label={x.claimable ? R.daily.taskClaim : x.progress + " / " + x.goal}
                  sub={x.claimable ? money(x.reward) + " kasaya" : undefined}
                  variant={x.claimable ? "premium" : "secondary"}
                  size="sm"
                  icon={x.claimable ? "gift" : undefined}
                  successLabel={R.daily.taskDone}
                  locked={x.claimable ? undefined : R.daily.taskLocked(x.progress, x.goal)}
                  lockIcon="time"
                  onPress={() => claim("task:" + x.id)}
                />
              ) : null}
            </View>
          ))}
        </View>
        <Note>{R.daily.resets}</Note>
      </Panel>

      <Panel
        overline={R.ads.overline}
        title={R.ads.title}
        icon="ad"
        kind="tech"
        right={adUnlimited(AD_DAILY_TOTAL) ? undefined : <Pill text={R.ads.totalLeft(adTotalLeft(g, now, deviceTz(now)))} />}
        testID="daily-ads"
      >
        <Note>{R.ads.optional}</Note>
        {adKinds.map((k) => (
          <RewardAdRow key={k} kind={k} />
        ))}
      </Panel>
    </>
  );
}

/** Fabrika ekranı için küçük, kapatılabilir kart: yalnız alınabilir ödül varsa ve bugün kapatılmadıysa görünür. */
export function DailyHint() {
  const { g, now } = useAtolye();
  const { prefs, update } = usePrefs();
  const v = dailyView(g, now, deviceTz(now));
  if (!v.claimable || prefs.dailyHintDay === v.today) return null;
  return (
    <View style={styles.hint} testID="daily-hint">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={R.hint.title + ", " + R.hint.sub(v.claimable, money(v.claimableAmount)) + ". " + R.hint.open}
        onPress={() => router.navigate("/gorevler" as never)}
        style={({ pressed }) => [styles.hintMain, pressed && { opacity: 0.8 }]}
      >
        <Icon name="gift" size={22} color={color.gold} accent={color.text} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{R.hint.title}</Txt>
          <Txt variant="small" color={color.muted} numberOfLines={1}>{R.hint.sub(v.claimable, money(v.claimableAmount))}</Txt>
        </View>
        <Icon name="chevronRight" size={16} color={color.muted} />
      </Pressable>
      <IconButton icon="close" label={R.hint.close} size={36} onPress={() => update({ dailyHintDay: v.today })} />
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  strip: { flexDirection: "row", gap: 4 },
  cell: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: space.sm,
    paddingHorizontal: 2,
    borderRadius: radius.sm,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.line,
  },
  cellToday: { borderColor: color.gold, backgroundColor: "rgba(244,206,91,0.10)" },
  cellDone: { opacity: 0.75 },
  block: { gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderColor: color.line },
  task: { gap: 6, paddingVertical: space.xs },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: "rgba(244,206,91,0.35)",
  },
  hintMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 },
});
