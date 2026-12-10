// Personel ve makine: hat koltukları, işe alım/atama, makine seviyesi ve geliştirme.
import { StyleSheet, View } from "react-native";
import { askLoan } from "../src/consent";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { GameButton, Note, Panel, Pill, Row, Stat, StatGrid, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { duration, money } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { screensB as sb } from "../src/i18n/screensB";
import { startCycle, loanQuote, seats, upgradePrice, workshopUpgradeFunds, MAX_STAFF, WAGE } from "../src/workshop";

const MAX_LEVEL = 3;

export default function StaffAndMachine() {
  const { g, execute } = useAtolye();
  const price = upgradePrice(g),
    idle = g.staff - g.workers,
    n = seats(g.level),
    saved = Math.max(0, workshopUpgradeFunds(g));
  const lease = loanQuote(g, "leasing", price);
  const busy = g.job ? sb.fabrikam.line.busy : undefined;
  return (
    <Screen title={sb.fabrikam.title} overline={sb.fabrikam.line.overline} back={ROUTES.company} testID="screen-staff">
      <Panel overline={sb.fabrikam.line.overline} title={sb.fabrikam.line.seatsFull(g.workers, n)} icon="worker">
        <View style={styles.seats}>
          {Array.from({ length: n }, (_, i) => {
            const on = i < g.workers;
            return (
              <View key={i} style={[styles.seat, on && styles.seatOn]} accessible accessibilityLabel={on ? sb.fabrikam.line.seatOn(sb.fabrikam.line.seat(i + 1)) : sb.fabrikam.line.seatOff(sb.fabrikam.line.seat(i + 1))}>
                <Icon name="worker" size={30} color={on ? color.accent : color.faint} accent={on ? color.text : undefined} />
                <Txt variant="micro" color={on ? color.accentHi : color.faint}>{on ? sb.fabrikam.line.onLine : sb.fabrikam.line.empty}</Txt>
              </View>
            );
          })}
        </View>
        <Note>{sb.fabrikam.line.note}</Note>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <GameButton
            style={{ flex: 1 }}
            testID="staff-assign"
            label={sb.fabrikam.line.assign}
            icon="plus"
            size="md"
            locked={busy ?? (!idle ? sb.fabrikam.line.noIdle : g.workers >= n ? sb.fabrikam.line.seatsAllFull : undefined)}
            onPress={() => execute("assign")}
          />
          <GameButton
            style={{ flex: 1 }}
            label={sb.fabrikam.line.unassign}
            icon="minus"
            size="md"
            variant="secondary"
            locked={busy ?? (!g.workers ? sb.fabrikam.line.noWorkers : undefined)}
            onPress={() => execute("unassign")}
          />
        </View>
      </Panel>

      <Panel overline={sb.fabrikam.staff.overline} title={sb.fabrikam.staff.title(g.staff, MAX_STAFF)} icon="manager">
        <StatGrid>
          <Stat label={sb.fabrikam.staff.idle} value={String(idle)} tone={idle ? "accent" : "neutral"} />
          <Stat label={sb.fabrikam.staff.dailyWage} value={money(g.staff * WAGE)} hint={sb.fabrikam.staff.perPerson(money(WAGE))} />
        </StatGrid>
        <GameButton
          testID="staff-hire"
          label={sb.fabrikam.staff.hire}
          sub={sb.fabrikam.staff.hireSub(money(WAGE))}
          icon="worker"
          successLabel={sb.fabrikam.staff.hired}
          locked={g.staff >= MAX_STAFF ? sb.fabrikam.staff.maxStaff(MAX_STAFF) : g.cash < WAGE ? sb.fabrikam.staff.firstWage(money(WAGE)) : undefined}
          onPress={() => execute("hire")}
        />
        <GameButton
          label={sb.fabrikam.staff.fire}
          variant="danger"
          size="sm"
          locked={!idle ? sb.fabrikam.staff.fireLocked : undefined}
          onPress={() => execute("fire")}
        />
        <Note>{sb.fabrikam.staff.wageNote(money(WAGE))}</Note>
      </Panel>

      <Panel overline={sb.fabrikam.machine.overline} title={sb.fabrikam.machine.title(g.level)} icon="machine" kind="tech">
        <View style={styles.pips} accessible accessibilityLabel={sb.fabrikam.machine.levelOf(g.level, MAX_LEVEL)}>
          {Array.from({ length: MAX_LEVEL }, (_, i) => (
            <View key={i} style={[styles.pip, i < g.level && { backgroundColor: color.tech, borderColor: color.tech }]} />
          ))}
        </View>
        {g.level < MAX_LEVEL ? (
          <>
            <Row label={sb.fabrikam.machine.seats} value={seats(g.level) + " → " + seats(g.level + 1)} tone="tech" />
            <Row label={sb.fabrikam.machine.batches} value={g.level + " → " + (g.level + 1)} tone="tech" />
            <Row
              label={sb.fabrikam.machine.batchTime}
              value={g.workers ? duration(startCycle(g.level, 1, g.workers)) + " → " + duration(startCycle(g.level + 1, 1, g.workers)) : sb.fabrikam.machine.noCrew}
              tone="tech"
            />
            <Row label={sb.fabrikam.machine.savings} value={money(saved)} last />
            <GameButton
              testID="machine-upgrade"
              label={sb.fabrikam.machine.upgrade}
              sub={money(price)}
              icon="arrowUp"
              successLabel={sb.fabrikam.machine.upgraded}
              locked={busy ?? (saved < price ? sb.fabrikam.machine.needSavings(money(price), money(saved)) : g.cash < price ? sb.common.cashNeeded(money(price)) : undefined)}
              onPress={() => execute("upgrade")}
            />
            <GameButton
              label={sb.fabrikam.machine.finance}
              sub={sb.fabrikam.machine.financeSub(money(lease.total))}
              icon="loan"
              variant="secondary"
              size="md"
              locked={busy ?? (lease.reason || undefined)}
              onPress={() => {
                askLoan(lease, execute, "upgrade");
                return "dialog";
              }}
            />
          </>
        ) : (
          <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
            <Pill text={sb.common.maxLevel} tone="tech" icon="star" />
          </View>
        )}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  seats: { flexDirection: "row", gap: space.sm },
  seat: {
    flex: 1,
    height: 76,
    gap: 2,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineHi,
    backgroundColor: color.inset,
  },
  seatOn: { borderStyle: "solid", borderColor: color.accent, backgroundColor: "rgba(242,162,58,0.10)" },
  pips: { flexDirection: "row", gap: 6 },
  pip: { flex: 1, height: 8, borderRadius: 2, borderWidth: 1, borderColor: color.lineHi, backgroundColor: color.inset },
});
