// Ödüllü görevler (PR #11 kuralı: `reward` komutu, ödül yalnız koşul sağlanınca bir kez).
import { View } from "react-native";
import { useAtolye } from "../session";
import { GameButton, Meter, Panel, Pill, Txt } from "../design/components";
import { money } from "../design/format";
import { color, space } from "../design/tokens";
import { milestoneIds, milestones } from "../milestones";
import { t } from "../i18n";

export function MilestonePanel() {
  const { g, execute } = useAtolye();
  const done = milestoneIds.filter((id) => g.claimed.includes(id)).length;
  return (
    <Panel overline="Ödüllü görevler" title={done + " / " + milestoneIds.length + " ödül alındı"} icon="achievement" kind="gold" testID="milestones">
      {milestoneIds.map((id) => {
        const rule = milestones[id];
        const claimed = g.claimed.includes(id);
        const value = Math.min(rule.progress(g), rule.goal);
        const ready = !claimed && value >= rule.goal;
        return (
          <View key={id} style={{ gap: 6, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: color.line }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong">{rule.name}</Txt>
                <Txt variant="small" color={color.muted}>{rule.detail}</Txt>
              </View>
              {claimed ? <Pill text={t.milestones.claimed} tone="good" icon="check" /> : <Pill text={money(rule.reward)} tone="gold" icon="money" />}
            </View>
            {!claimed ? <Meter value={value / rule.goal} tone={ready ? "gold" : "accent"} height={6} ticks={0} label={rule.name} /> : null}
            {!claimed ? (
              <GameButton
                testID={"reward-" + id}
                label={ready ? t.milestones.claim : value + " / " + rule.goal}
                sub={ready ? money(rule.reward) + " kasaya" : undefined}
                variant={ready ? "premium" : "secondary"}
                size="sm"
                icon={ready ? "gift" : undefined}
                successLabel={t.milestones.claimedToast}
                locked={ready ? undefined : rule.detail + " İlerleme: " + value + " / " + rule.goal + "."}
                lockIcon="time"
                onPress={() => execute("reward", { id })}
              />
            ) : null}
          </View>
        );
      })}
    </Panel>
  );
}
