// Ödüllü görevler (tam liste). Görevler sekmesi aynı paneli gösterir.
import { Screen } from "../src/design/Screen";
import { MilestonePanel } from "../src/screens/Milestones";
import { ROUTES } from "../src/game/advisor";
import { screensB as sb } from "../src/i18n/screensB";

export default function Goals() {
  return (
    <Screen title={sb.hedefler.title} overline={sb.hedefler.overline} back={ROUTES.tasks} testID="screen-milestones">
      <MilestonePanel />
    </Screen>
  );
}
