// Denetim turu: 3B sahnenin üstünde kompakt kontrol şeridi. Alan çipleri güvenilir yoldur; sahnede makine/fabrika
// seçimi de (en iyi çabayla) ilgili alanı inceler. Bulgu ayrımı (detay, düzelt, ertele, yok say) alt pencerededir.
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../session";
import { Chip, GameButton, Note, Panel, Pill, Row, Sheet, Txt } from "../design/components";
import { moneyShort } from "../design/format";
import { color, radius, space } from "../design/tokens";
import { areaForPick, auditOverlay } from "../screens/activities";
import { activities as o } from "../i18n/activities";
import type { PickHit } from "../engine/interaction";

export function AuditStartButton() {
  const { g, now, execute } = useAtolye();
  const a = auditOverlay(g, now);
  if (!a.available) return null;
  return (
    <GameButton testID="btn-audit-start" size="sm" icon="maintenance" label={o.audit.start} onPress={() => execute("actAuditStart")} style={styles.start} />
  );
}

export function AuditOverlay({ hit }: { hit: PickHit | null }) {
  const { g, now, execute } = useAtolye();
  const a = auditOverlay(g, now);
  const [list, setList] = useState(false);
  const [summary, setSummary] = useState(false);
  const looked = a.areas.filter((x) => x.looked).map((x) => x.id);
  // Sahne seçimi → alan incelemesi (yalnız tur sürerken, bakılmamış alan ve puan varsa).
  useEffect(() => {
    if (!a.ongoing || !hit || hit.kind === "home" || a.points < 1) return;
    const area = areaForPick(g, hit, looked);
    if (area && !looked.includes(area)) execute("actAuditLook", { act: { area } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit]);
  const last = a.last;
  return (
    <>
      {a.ongoing ? (
        <View style={styles.bar} testID="audit-overlay">
          <View style={styles.pills}>
            <Pill text={o.audit.points + " " + a.points} tone="tech" icon="research" />
            <Pill text={o.audit.actions + " " + a.actions} tone="accent" icon="maintenance" />
            <Pill text={o.audit.budget + " " + moneyShort(a.budget)} tone="gold" icon="money" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {a.areas.map((x) => (
              <View key={x.id} testID={"area-" + x.id}>
                <Chip
                  label={x.label + (x.looked ? " ✓" : "") + (x.found ? " · " + x.found : "")}
                  active={x.looked}
                  disabled={x.looked || a.points < 1}
                  onPress={() => { execute("actAuditLook", { act: { area: x.id } }); }}
                />
              </View>
            ))}
          </ScrollView>
          <View style={styles.pills}>
            <GameButton testID="btn-audit-list" size="sm" variant="secondary" icon="task" label={o.audit.findings(a.findings.length)} onPress={() => { setList(true); return "dialog"; }} style={styles.flex} />
            <GameButton
              testID="btn-audit-close"
              size="sm"
              icon="check"
              label={o.audit.close}
              onPress={() => {
                const r = execute("actAuditClose");
                if (r.ok) setSummary(true);
                return r;
              }}
              style={styles.flex}
            />
          </View>
        </View>
      ) : null}

      <Sheet visible={list && a.ongoing} onClose={() => setList(false)} title={o.audit.sheetTitle} icon="maintenance" testID="sheet-audit">
        <View style={styles.pills}>
          <Pill text={o.audit.points + " " + a.points} tone="tech" />
          <Pill text={o.audit.actions + " " + a.actions} tone="accent" />
          <Pill text={o.audit.budget + " " + moneyShort(a.budget)} tone="gold" />
        </View>
        {a.findings.length === 0 ? <Note icon="info">{o.audit.findingsNone}</Note> : null}
        {a.findings.map((f) => (
          <Panel key={f.id} kind="inset" testID={"finding-" + f.id} overline={f.area} title={f.kind} right={f.decision ? <Pill text={o.audit.decided[f.decision]} tone={f.decision === "fix" ? "good" : "neutral"} /> : f.detailed ? <Pill text={f.sevText} tone="accent" /> : undefined}>
            <Row label={o.audit.cost("").trim()} value={f.detailed ? moneyShort(f.fixCost) : "?"} last />
            {!f.detailed ? <Txt variant="small" color={color.muted}>{f.costText}</Txt> : null}
            {!f.decision ? (
              <>
                <GameButton testID={"btn-detail-" + f.id} size="sm" variant="secondary" icon="info" label={f.detailed ? o.audit.detailDone : o.audit.detail} locked={f.detailed ? o.audit.detailDone : a.points < 1 ? o.audit.points : undefined} lockIcon="info" onPress={() => execute("actAuditDetail", { act: { id: f.id } })} />
                <View style={styles.pills}>
                  <GameButton testID={"btn-fix-" + f.id} size="sm" icon="maintenance" label={o.audit.fix} sub={f.detailed ? moneyShort(f.fixCost) : undefined} style={styles.flex} onPress={() => execute("actAuditDecide", { act: { id: f.id, d: "fix" } })} />
                  <GameButton testID={"btn-defer-" + f.id} size="sm" variant="secondary" icon="time" label={o.audit.defer} style={styles.flex} onPress={() => execute("actAuditDecide", { act: { id: f.id, d: "defer" } })} />
                  <GameButton testID={"btn-ignore-" + f.id} size="sm" variant="ghost" icon="close" label={o.audit.ignore} style={styles.flex} onPress={() => execute("actAuditDecide", { act: { id: f.id, d: "ignore" } })} />
                </View>
              </>
            ) : null}
          </Panel>
        ))}
        <GameButton testID="btn-audit-list-close" size="md" variant="ghost" label={o.market.close} onPress={() => { setList(false); return "dialog"; }} />
      </Sheet>

      <Sheet visible={summary && !a.ongoing && !!last} onClose={() => setSummary(false)} title={o.audit.summaryTitle} icon="trophy" testID="sheet-audit-summary">
        {last ? (
          <>
            <Row label={o.audit.summaryScore} value={last.score + " / 100"} strong tone={last.score >= 70 ? "good" : "accent"} />
            <Row label={o.audit.summaryFixed} value={String(last.fixed)} />
            <Row label={o.audit.summaryDeferred} value={String(last.deferred)} />
            <Row label={o.audit.summaryMissed} value={String(last.missed)} last />
            <Note icon={last.score >= 70 ? "check" : "info"} tone={last.score >= 70 ? "good" : "neutral"}>{last.score >= 70 ? o.audit.summaryPass : o.audit.summaryFail}</Note>
          </>
        ) : null}
        <GameButton testID="btn-audit-summary-close" size="md" label={o.audit.ok} onPress={() => { setSummary(false); return "dialog"; }} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: "flex-end" },
  bar: { gap: space.sm, padding: space.sm, borderRadius: radius.sm, backgroundColor: "rgba(7,11,18,0.9)", borderWidth: 1, borderColor: color.lineHi },
  pills: { flexDirection: "row", gap: space.sm, alignItems: "center", flexWrap: "wrap" },
  chips: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
});
