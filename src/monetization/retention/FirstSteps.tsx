// "İlk adımlar" paneli: yeni oyuncuya sıradaki birkaç adımı gösterir; hepsi bitince kendiliğinden kaybolur.
// Adımlar kayıttan türetilir (`firstSteps`); ödül tutarları mevcut ödüllü görevlerden okunur.
import { screensB as sbText } from "../../i18n/screensB";
import { View } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../../session";
import { GameButton, Meter, Note, Panel, Pill, Txt } from "../../design/components";
import { Icon } from "../../design/icons";
import { money } from "../../design/format";
import { color, space } from "../../design/tokens";
import { firstSteps, stepWindow, type FirstStep } from "./firstSteps";
import { R } from "./strings";

function Step({ s, active }: { s: FirstStep; active: boolean }) {
  const { execute } = useAtolye();
  return (
    <View style={{ gap: 6, paddingVertical: space.xs }} testID={"step-" + s.key}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Icon name={active ? "next" : "todo"} size={18} color={active ? color.accent : color.faint} />
        <View style={{ flex: 1 }}>
          <Txt variant={active ? "bodyStrong" : "body"} color={active ? color.text : color.textDim}>{s.title}</Txt>
          {active ? <Txt variant="small" color={color.muted}>{s.hint}</Txt> : null}
        </View>
        {s.reward ? <Pill text={money(s.reward)} tone="gold" icon="money" /> : null}
        <Txt variant="label" color={color.muted} style={{ fontVariant: ["tabular-nums"] }}>{s.current}/{s.target}</Txt>
      </View>
      {active ? <Meter value={s.current / s.target} tone="accent" height={6} ticks={0} label={s.title} /> : null}
      {active && s.claimable && s.claim ? (
        <GameButton
          testID={"step-claim-" + s.claim}
          label={R.steps.claim}
          sub={sbText.milestones.toCash(money(s.reward ?? 0))}
          icon="gift"
          variant="premium"
          size="sm"
          successLabel={R.steps.claimed}
          onPress={() => execute("reward", { id: s.claim })}
        />
      ) : active ? (
        <GameButton label={R.steps.go} icon="chevronRight" variant="secondary" size="sm" onPress={() => router.navigate(s.route as never)} />
      ) : null}
    </View>
  );
}

export function FirstSteps() {
  const { g } = useAtolye();
  const steps = firstSteps(g);
  const w = stepWindow(steps);
  if (!w.active) return null;
  return (
    <Panel overline={R.steps.overline} title={R.steps.title(w.done, w.total)} icon="task" kind="accent" testID="first-steps">
      <Meter value={w.done / w.total} tone="accent" height={6} ticks={w.total} label={R.steps.overline} />
      <Step s={w.active} active />
      {w.next.map((s) => (
        <Step key={s.key} s={s} active={false} />
      ))}
      <Note>{R.steps.note}</Note>
    </Panel>
  );
}
