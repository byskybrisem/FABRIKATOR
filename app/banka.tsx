// Banka ve kredi: hesaplar, kredi notu dökümü, açık krediler ve kurgusal kredi teklifleri.
// Kredi açan her işlem onay penceresinden (askLoan) geçer.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { askLoan } from "../src/consent";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { ScreenBanner } from "../src/design/art";
import { Chip, GameButton, Meter, Note, Panel, Pill, Row, Stat, StatGrid, Txt } from "../src/design/components";
import { money, moneyShort } from "../src/design/format";
import { color, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { credit, creditLimit, debt, loanProducts, loanQuote, nextInstallment, MIN_SCORE, type LoanKind } from "../src/workshop";

const STEPS = [1000000, 5000000, 10000000];

export default function Bank() {
  const { g, execute } = useAtolye();
  const c = credit(g),
    limit = creditLimit(g);
  const [step, setStep] = useState(STEPS[0]);
  const scoreTone = c.score >= 700 ? "good" : c.score >= MIN_SCORE ? "accent" : "bad";
  return (
    <Screen title="Banka" overline="Kurgusal oyun bankası" back={ROUTES.company} testID="screen-bank">
      <ScreenBanner art="bank" overline="Banka bakiyesi" value={money(g.bank)} caption={debt(g) ? "Açık borç " + moneyShort(debt(g)) : "Borcun yok; kredi notun korunuyor"} tone={debt(g) ? color.bad : color.gold} />
      <Panel kind="hero" overline="Kredi notu" icon="shield" right={<Pill text={c.score >= MIN_SCORE ? "Kredi açık" : "Kredi kapalı"} tone={c.score >= MIN_SCORE ? "good" : "bad"} />}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Txt variant="hero" color={scoreTone === "good" ? color.good : scoreTone === "accent" ? color.accent : color.bad} style={{ fontVariant: ["tabular-nums"] }}>
            {c.score}
          </Txt>
          <Txt variant="h3" color={color.muted}>/ 1000</Txt>
        </View>
        <Meter value={c.score / 1000} tone={scoreTone} ticks={10} label="Kredi notu" />
        <StatGrid>
          <Stat label="Kullanılabilir limit" value={moneyShort(limit)} tone="tech" />
          <Stat label="Toplam borç" value={moneyShort(debt(g))} tone={debt(g) ? "bad" : "neutral"} />
        </StatGrid>
      </Panel>

      <Panel overline="Hesaplar" title="Kasa ve mevduat" icon="money">
        <StatGrid>
          <Stat label="Kasa" value={moneyShort(g.cash)} />
          <Stat label="Banka hesabı" value={moneyShort(g.bank)} hint="ilk ₺150.000 için günlük %0,2 faiz" />
        </StatGrid>
        <View style={styles.chips}>
          {STEPS.map((v) => (
            <Chip key={v} label={moneyShort(v)} active={step === v} onPress={() => setStep(v)} />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <GameButton
            style={{ flex: 1 }}
            label="Yatır"
            icon="arrowDown"
            size="md"
            successLabel="Yatırıldı"
            lockIcon="money"
            locked={g.cash < step ? "Kasada " + money(step) + " yok." : undefined}
            onPress={() => execute("deposit", step)}
          />
          <GameButton
            style={{ flex: 1 }}
            label="Çek"
            icon="arrowUp"
            size="md"
            variant="secondary"
            successLabel="Çekildi"
            lockIcon="money"
            locked={g.bank < step ? "Bankada " + money(step) + " yok." : undefined}
            onPress={() => execute("withdraw", step)}
          />
        </View>
      </Panel>

      {g.loans.map((l) => {
        const due = nextInstallment(l);
        return (
          <Panel key={l.id} kind={l.missed ? "danger" : "plate"} overline="Açık kredi" title={loanProducts[l.kind].name} icon="loan">
            <Row label="Kalan anapara" value={money(l.balance)} />
            <Row label="Sonraki taksit" value={money(due.total)} />
            <Row label="Kalan taksit" value={l.left + " gün"} last />
            {l.missed ? <Note icon="alert" tone="bad">{l.missed} taksit gecikti. Gecikme bedeli borca ekleniyor.</Note> : null}
            <GameButton
              label="Tamamını erken öde"
              sub={money(l.balance)}
              variant="secondary"
              size="md"
              successLabel="Kredi kapandı"
              locked={g.cash + g.bank < l.balance ? "Kasa ve banka toplamı yetersiz." : undefined}
              onPress={() => execute("repay", { id: l.id, qty: l.balance })}
            />
          </Panel>
        );
      })}

      <Panel overline="Kredi teklifleri" title={"Limit " + moneyShort(limit)} icon="bank">
        {(["isletme", "buyume"] as LoanKind[]).map((kind) => {
          const q = loanQuote(g, kind, limit);
          const p = loanProducts[kind];
          return (
            <View key={kind} style={styles.offer}>
              <Txt variant="bodyStrong">{p.name}</Txt>
              <Txt variant="small" color={color.muted}>{p.note} · {p.days} gün vade</Txt>
              {!q.reason ? (
                <Txt variant="small" color={color.textDim} style={{ fontVariant: ["tabular-nums"] }}>
                  Faiz {money(q.interest)} · toplam geri ödeme {money(q.total)}
                </Txt>
              ) : null}
              <GameButton
                label={"Kredi kullan · " + moneyShort(limit)}
                variant="secondary"
                size="md"
                icon="loan"
                locked={q.reason || undefined}
                onPress={() => {
                  askLoan(q, execute, "borrow");
                  return "dialog";
                }}
              />
            </View>
          );
        })}
        <Note>Mevduatın ilk 150.000 TL’si günlük %0,2 faiz kazanır. Gecikmelerle kalan anapara, ilk kredi tutarının iki katına kadar çıkabilir.</Note>
        <Note>Kurgusal oyun bankası; gerçek bankacılık hizmeti değildir.</Note>
      </Panel>

      <Panel overline="Not dökümü" title="Puan kalemleri" icon="info">
        {c.parts.map(([label, pts], i) => (
          <Row key={label} label={label} value={(pts > 0 ? "+" : "") + pts} tone={pts > 0 ? "good" : pts < 0 ? "bad" : "neutral"} last={i === c.parts.length - 1} />
        ))}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", gap: space.sm },
  offer: { gap: 4, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
});
