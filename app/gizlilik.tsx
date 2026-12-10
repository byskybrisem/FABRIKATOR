// Uygulama içi gizlilik özeti (PR #11 metni; tam politika web/gizlilik.html).
import { Screen } from "../src/design/Screen";
import { Note, Panel } from "../src/design/components";
import { ROUTES } from "../src/game/advisor";
import { screensB as sb } from "../src/i18n/screensB";

export default function Privacy() {
  return (
    <Screen title={sb.gizlilik.title} overline={sb.gizlilik.overline} back={ROUTES.settings} testID="screen-privacy">
      <Panel overline={sb.gizlilik.data.overline} icon="shield">
        <Note>{sb.gizlilik.data.body}</Note>
      </Panel>
      <Panel overline={sb.gizlilik.analytics.overline} icon="shield">
        <Note>{sb.gizlilik.analytics.body}</Note>
      </Panel>
      <Panel overline={sb.gizlilik.ads.overline} icon="shield">
        <Note>{sb.gizlilik.ads.body}</Note>
      </Panel>
      <Panel overline={sb.gizlilik.purchases.overline} icon="shield">
        <Note>{sb.gizlilik.purchases.body}</Note>
      </Panel>
      <Panel overline={sb.gizlilik.manage.overline} icon="settings">
        <Note>{sb.gizlilik.manage.body}</Note>
      </Panel>
      <Panel overline={sb.gizlilik.support.overline} icon="info">
        <Note>{sb.gizlilik.support.body}</Note>
      </Panel>
    </Screen>
  );
}
