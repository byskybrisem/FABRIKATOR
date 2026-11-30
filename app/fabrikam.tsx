import { FactoryYard } from "../src/FactoryYard";
import { WorkshopAudio } from "../src/WorkshopAudio";
import { Text, View } from "react-native";
import { askLoan } from "../src/consent";
import { useAtolye } from "../src/session";
import { Action, Card, Note, Page, Stat, Stats, c, cash, s } from "../src/ui";
import {
  cycle,
  loanQuote,
  seats,
  workshopUpgradeFunds,
  upgradePrice,
  MAX_STAFF,
  WAGE,
} from "../src/workshop";
export default function FactoryScreen() {
  const { g, execute } = useAtolye(),
    p = upgradePrice(g),
    idle = g.staff - g.workers,
    n = seats(g.level);
  return (
    <Page title="Fabrikam">
      <FactoryYard running={!!g.job} workers={g.workers} level={g.level} />
      <WorkshopAudio running={!!g.job} />
      <Card title="Montaj hattı">
        <View style={{ flexDirection: "row", gap: 10 }}>
          {Array.from({ length: n }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 64,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: i < g.workers ? c.accent : c.line,
                backgroundColor: i < g.workers ? c.cardHi : "transparent",
              }}
            >
              <Text style={{ fontSize: 28, opacity: i < g.workers ? 1 : 0.25 }}>
                👷
              </Text>
            </View>
          ))}
        </View>
        <Note>
          Hatta {g.workers} / {n} koltuk dolu. Hattaki her çalışan çevrimi
          hızlandırır.
        </Note>
      </Card>
      <Card title="Personel">
        <Stats>
          <Stat label="TOPLAM" value={g.staff + " / " + MAX_STAFF} />
          <Stat label="BOŞTA" value={idle} tone={idle ? "accent" : "text"} />
          <Stat
            label="GÜNLÜK MAAŞ"
            value={cash(g.staff * WAGE)}
            hint={"kişi başı " + cash(WAGE)}
          />
        </Stats>
        <Action
          label={"Montaj çalışanı al · " + cash(WAGE)}
          disabled={g.staff >= MAX_STAFF || g.cash < WAGE}
          onPress={() => execute("hire")}
        />
        <Action
          kind="ghost"
          label="Hatta ata"
          disabled={!!g.job || !idle || g.workers >= n}
          onPress={() => execute("assign")}
        />
        <Action
          kind="ghost"
          label="Hattan çek"
          disabled={!!g.job || !g.workers}
          onPress={() => execute("unassign")}
        />
        <Action
          kind="danger"
          label="Boştaki çalışanı çıkar"
          disabled={!idle}
          onPress={() => execute("fire")}
        />
        <Note>
          Her çalışan hatta olmasa da günlük {cash(WAGE)} maaş alır. İşe alırken
          o günün maaşı peşin ödenir.
        </Note>
      </Card>
      <Card title={"Makine · Seviye " + g.level}>
        <Stats>
          <Stat
            label="TEK PARTİ"
            value={
              g.workers ? cycle(g.level, 1, g.workers) / 1000 + " sn" : "—"
            }
          />
          <Stat label="ÇEVRİM KAPASİTESİ" value={g.level * 10 + " adet"} />
        </Stats>
        {g.level < 3 ? (
          <>
            <Note>
              Yatırıma ayrılabilir kazanç:{" "}
              {cash(Math.max(0, workshopUpgradeFunds(g)))}. Sonraki seviyede
              çevrimde {10 * (g.level + 1)} adet ve hatta {seats(g.level + 1)}{" "}
              koltuk olur.
            </Note>
            <Action
              label={"Makineyi geliştir · " + cash(p)}
              disabled={!!g.job || workshopUpgradeFunds(g) < p || g.cash < p}
              onPress={() => execute("upgrade")}
            />
            <Action
              kind="ghost"
              label={
                "Makine finansmanıyla geliştir · " +
                cash(loanQuote(g, "leasing", p).total)
              }
              disabled={!!g.job || !!loanQuote(g, "leasing", p).reason}
              onPress={() =>
                askLoan(loanQuote(g, "leasing", p), execute, "upgrade")
              }
            />
          </>
        ) : (
          <Text style={s.note}>En yüksek makine seviyesi.</Text>
        )}
      </Card>
    </Page>
  );
}
