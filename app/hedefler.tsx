// Ödüllü görevler (tam liste). Görevler sekmesi aynı paneli gösterir.
import { Screen } from "../src/design/Screen";
import { MilestonePanel } from "../src/screens/Milestones";
import { ROUTES } from "../src/game/advisor";

export default function Goals() {
  return (
    <Screen title="Hedefler" overline="Ödüllü görevler" back={ROUTES.tasks} testID="screen-milestones">
      <MilestonePanel />
    </Screen>
  );
}
