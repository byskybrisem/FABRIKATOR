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
import { screensA } from "../src/i18n/screensA.ts";
import { credit, creditLimit, debt, loanProducts, loanQuote, nextInstallment, MIN_SCORE, type LoanKind } from "../src/workshop";

const a = screensA.banka;
const STEPS = [1000000, 5000000, 10000000];

export default function Bank() {
  const { g, execute } = useAtolye();
  const c = credit(g),
    limit = creditLimit(g);
  const [step, setStep] = useState(STEPS[0]);
  const scoreTone = c.score >= 700 ? "good" : c.score >= MIN_SCORE ? "accent" : "bad";
  return (
    <Screen title={a.title} overline={a.overline} back={ROUTES.company} testID="screen-bank">
      <ScreenBanner art="bank" overline={a.balance} value={money(g.bank)} caption={debt(g) ? a.captionDebt(moneyShort(debt(g))) : a.captionNoDebt} tone={debt(g) ? color.bad : color.gold} />
      <Panel kind="hero" overline={a.scoreOverline} icon="shield" right={<Pill text={c.score >= MIN_SCORE ? a.creditOpen : a.creditClosed} tone={c.score >= MIN_SCORE ? "good" : "bad"} />}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Txt variant="hero" color={scoreTone === "good" ? color.good : scoreTone === "accent" ? color.accent : color.bad} style={{ fontVariant: ["tabular-nums"] }}>
            {c.score}
          </Txt>
          <Txt variant="h3" color={color.muted}>/ 1000</Txt>
        </View>
        <Meter value={c.score / 1000} tone={scoreTone} ticks={10} label={a.scoreMeter} />
        <StatGrid>
          <Stat label={a.availableLimit} value={moneyShort(limit)} tone="tech" />
          <Stat label={a.totalDebt} value={moneyShort(debt(g))} tone={debt(g) ? "bad" : "neutral"} />
        </StatGrid>
      </Panel>

      <Panel overline={a.accountsOverline} title={a.accountsTitle} icon="money">
        <StatGrid>
          <Stat label={a.cash} value={moneyShort(g.cash)} />
          <Stat label={a.bankAccount} value={moneyShort(g.bank)} hint={a.interestHint} />
        </StatGrid>
        <View style={styles.chips}>
          {STEPS.map((v) => (
            <Chip key={v} label={moneyShort(v)} active={step === v} onPress={() => setStep(v)} />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <GameButton
            style={{ flex: 1 }}
            label={a.deposit}
            icon="arrowDown"
            size="md"
            successLabel={a.deposited}
            lockIcon="money"
            locked={g.cash < step ? a.noCash(money(step)) : undefined}
            onPress={() => execute("deposit", step)}
          />
          <GameButton
            style={{ flex: 1 }}
            label={a.withdraw}
            icon="arrowUp"
            size="md"
            variant="secondary"
            successLabel={a.withdrawn}
            lockIcon="money"
            locked={g.bank < step ? a.noBank(money(step)) : undefined}
            onPress={() => execute("withdraw", step)}
          />
        </View>
      </Panel>

      {g.loans.map((l) => {
        const due = nextInstallment(l);
        return (
          <Panel key={l.id} kind={l.missed ? "danger" : "plate"} overline={a.openLoan} title={loanProducts[l.kind].name} icon="loan">
            <Row label={a.principalLeft} value={money(l.balance)} />
            <Row label={a.nextInstallment} value={money(due.total)} />
            <Row label={a.installmentsLeft} value={a.days(l.left)} last />
            {l.missed ? <Note icon="alert" tone="bad">{a.missedNote(l.missed)}</Note> : null}
            <GameButton
              label={a.repayAll}
              sub={money(l.balance)}
              variant="secondary"
              size="md"
              successLabel={a.loanClosed}
              locked={g.cash + g.bank < l.balance ? a.insufficient : undefined}
              onPress={() => execute("repay", { id: l.id, qty: l.balance })}
            />
          </Panel>
        );
      })}

      <Panel overline={a.offersOverline} title={a.limitTitle(moneyShort(limit))} icon="bank">
        {(["isletme", "buyume"] as LoanKind[]).map((kind) => {
          const q = loanQuote(g, kind, limit);
          const p = loanProducts[kind];
          return (
            <View key={kind} style={styles.offer}>
              <Txt variant="bodyStrong">{p.name}</Txt>
              <Txt variant="small" color={color.muted}>{p.note} · {a.term(p.days)}</Txt>
              {!q.reason ? (
                <Txt variant="small" color={color.textDim} style={{ fontVariant: ["tabular-nums"] }}>
                  {a.interestTotal(money(q.interest), money(q.total))}
                </Txt>
              ) : null}
              <GameButton
                label={a.useLoan(moneyShort(limit))}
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
        <Note>{a.noteInterest}</Note>
        <Note>{a.noteFictional}</Note>
      </Panel>

      <Panel overline={a.breakdownOverline} title={a.breakdownTitle} icon="info">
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
