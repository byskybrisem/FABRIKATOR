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
import { startCycle, loanQuote, seats, upgradePrice, workshopUpgradeFunds, MAX_STAFF, WAGE } from "../src/workshop";

const MAX_LEVEL = 3;

export default function StaffAndMachine() {
  const { g, execute } = useAtolye();
  const price = upgradePrice(g),
    idle = g.staff - g.workers,
    n = seats(g.level),
    saved = Math.max(0, workshopUpgradeFunds(g));
  const lease = loanQuote(g, "leasing", price);
  const busy = g.job ? "Üretim sürerken hat ekibi ve makine değişmez." : undefined;
  return (
    <Screen title="Personel ve makine" overline="Montaj hattı" back={ROUTES.company} testID="screen-staff">
      <Panel overline="Montaj hattı" title={g.workers + " / " + n + " koltuk dolu"} icon="worker">
        <View style={styles.seats}>
          {Array.from({ length: n }, (_, i) => {
            const on = i < g.workers;
            return (
              <View key={i} style={[styles.seat, on && styles.seatOn]} accessible accessibilityLabel={"Koltuk " + (i + 1) + (on ? ", çalışan var" : ", boş")}>
                <Icon name="worker" size={30} color={on ? color.accent : color.faint} accent={on ? color.text : undefined} />
                <Txt variant="micro" color={on ? color.accentHi : color.faint}>{on ? "HATTA" : "BOŞ"}</Txt>
              </View>
            );
          })}
        </View>
        <Note>Hattaki her çalışan çevrimi hızlandırır; makine seviyesi koltuk sayısını belirler.</Note>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <GameButton
            style={{ flex: 1 }}
            testID="staff-assign"
            label="Hatta ata"
            icon="plus"
            size="md"
            locked={busy ?? (!idle ? "Boşta çalışan yok. Önce çalışan al." : g.workers >= n ? "Hattaki bütün koltuklar dolu." : undefined)}
            onPress={() => execute("assign")}
          />
          <GameButton
            style={{ flex: 1 }}
            label="Hattan çek"
            icon="minus"
            size="md"
            variant="secondary"
            locked={busy ?? (!g.workers ? "Hatta çalışan yok." : undefined)}
            onPress={() => execute("unassign")}
          />
        </View>
      </Panel>

      <Panel overline="Personel" title={g.staff + " / " + MAX_STAFF + " çalışan"} icon="manager">
        <StatGrid>
          <Stat label="Boşta" value={String(idle)} tone={idle ? "accent" : "neutral"} />
          <Stat label="Günlük maaş" value={money(g.staff * WAGE)} hint={"kişi başı " + money(WAGE)} />
        </StatGrid>
        <GameButton
          testID="staff-hire"
          label="Montaj çalışanı al"
          sub={"İlk gün maaşı peşin · " + money(WAGE)}
          icon="worker"
          successLabel="Çalışan alındı"
          locked={g.staff >= MAX_STAFF ? "Atölyede en fazla " + MAX_STAFF + " çalışan olabilir." : g.cash < WAGE ? "İlk gün maaşı için " + money(WAGE) + " gerekli." : undefined}
          onPress={() => execute("hire")}
        />
        <GameButton
          label="Boştaki çalışanı çıkar"
          variant="danger"
          size="sm"
          locked={!idle ? "Yalnız boştaki çalışan ayrılabilir; önce hattan çek." : undefined}
          onPress={() => execute("fire")}
        />
        <Note>Her çalışan hatta olmasa da günlük {money(WAGE)} maaş alır.</Note>
      </Panel>

      <Panel overline="Makine" title={"Panel ebatlama · Seviye " + g.level} icon="machine" kind="tech">
        <View style={styles.pips} accessible accessibilityLabel={"Seviye " + g.level + " / " + MAX_LEVEL}>
          {Array.from({ length: MAX_LEVEL }, (_, i) => (
            <View key={i} style={[styles.pip, i < g.level && { backgroundColor: color.tech, borderColor: color.tech }]} />
          ))}
        </View>
        {g.level < MAX_LEVEL ? (
          <>
            <Row label="Hat koltuğu" value={seats(g.level) + " → " + seats(g.level + 1)} tone="tech" />
            <Row label="Çevrimde en çok parti" value={g.level + " → " + (g.level + 1)} tone="tech" />
            <Row
              label="Tek parti süresi (mevcut ekip)"
              value={g.workers ? duration(startCycle(g.level, 1, g.workers)) + " → " + duration(startCycle(g.level + 1, 1, g.workers)) : "ekip yok"}
              tone="tech"
            />
            <Row label="Yatırıma ayrılabilir kazanç" value={money(saved)} last />
            <GameButton
              testID="machine-upgrade"
              label="Makineyi geliştir"
              sub={money(price)}
              icon="arrowUp"
              successLabel="Makine geliştirildi"
              locked={busy ?? (saved < price ? "Birikmiş kazanç " + money(price) + " olmalı (şu an " + money(saved) + "). Finansman seçeneğini kullanabilirsin." : g.cash < price ? "Kasada " + money(price) + " gerekli." : undefined)}
              onPress={() => execute("upgrade")}
            />
            <GameButton
              label="Makine finansmanıyla geliştir"
              sub={"Toplam geri ödeme " + money(lease.total)}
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
            <Pill text="En yüksek seviye" tone="tech" icon="star" />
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
