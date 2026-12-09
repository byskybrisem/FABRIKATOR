// Geliştirici/yönetici özeti: YALNIZ bu cihazdaki toplu sayaçlar. Oyuncu menüsüne bağlı değil.
// Gelir/ARPU burada yoktur: cihaz gerçek parayı bilmez (App Store Connect ve AdMob'dan okunur).
import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Screen } from "../src/design/Screen";
import { GameButton, Note, Panel, Pill, Row, Section, Stat, StatGrid } from "../src/design/components";
import { ROUTES } from "../src/game/advisor";
import { analyticsRows } from "../src/monetization/analytics";
import { dayToIso, EVENTS, utcDay, type Row as EventRow } from "../src/monetization/analytics/model";
import { summarize, totals, windowCounts, type Retention } from "../src/monetization/analytics/kpi";

const LABEL: Record<string, string> = {
  first_open: "İlk açılış",
  tutorial_complete: "İlk-oyun yolu tamam",
  first_production: "İlk üretim",
  first_sale: "İlk satış/teslim",
  store_visit: "Mağaza ziyareti",
  purchase_start: "Satın alma başladı",
  purchase_complete: "Satın alma tamam",
  purchase_fail: "Satın alma başarısız",
  restore_start: "Geri yükleme başladı",
  restore_complete: "Geri yükleme tamam",
  ad_offer_view: "Reklam teklifi görüldü",
  ad_offer_start: "Reklam başladı",
  ad_offer_complete: "Reklam tamamlandı",
  ad_offer_fail: "Reklam başarısız",
  daily_login: "Aktif gün",
  offer_view: "Teklif görüldü",
  production_started: "Üretim başlangıcı",
  sale_completed: "Satış / teslimat",
  session_start: "Oturum",
};

const pct = (v: number | null) => (v === null ? "—" : "%" + Math.round(v * 100));

function retentionText(r: Retention) {
  if (r.day === null) return "—";
  if (!r.eligible) return "Henüz erken";
  return r.retained ? "Döndü" : "Dönmedi";
}

export default function Revenue() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [at, setAt] = useState(() => utcDay(Date.now()));
  const refresh = useCallback(() => {
    setRows(analyticsRows());
    setAt(utcDay(Date.now()));
  }, []);
  useFocusEffect(refresh);

  const k = useMemo(() => summarize(rows, at), [rows, at]);
  const w7 = useMemo(() => windowCounts(rows, at, 7), [rows, at]);
  const w30 = useMemo(() => windowCounts(rows, at, 30), [rows, at]);
  const w1 = useMemo(() => windowCounts(rows, at, 1), [rows, at]);
  const all = useMemo(() => totals(rows), [rows]);

  return (
    <Screen title="Gelir özeti" overline="Yönetici" back={ROUTES.settings} testID="screen-revenue">
      <Panel overline="Bu cihaz" title="Yalnız yerel sayaçlar" icon="shield">
        <Note>
          Bu ekran yalnız cihazdaki sayaçları gösterir. İsteğe bağlı analiz açılırsa günlük toplu sayaçlar geliştiriciye gönderilir. Gerçek gelir için App Store Connect ve AdMob raporlarına bak.
        </Note>
        <StatGrid>
          <Stat label="İlk açılış" value={k.firstOpen === null ? "—" : dayToIso(k.firstOpen)} hint={k.ageDays === null ? undefined : k.ageDays + " gün önce (UTC)"} />
          <Stat label="Bugün aktif" value={k.dau ? "Evet" : "Hayır"} tone={k.dau ? "good" : "neutral"} hint={"Son 7 gün: " + k.active7 + " · 30 gün: " + k.active30} />
        </StatGrid>
      </Panel>

      <Panel overline="Tutma (bu cihaz)" title="D1 · D7 · D30" icon="time">
        {[k.d1, k.d7, k.d30].map((r) => (
          <Row key={r.n} label={"D" + r.n} value={retentionText(r)} tone={r.eligible ? (r.retained ? "good" : "bad") : "neutral"} />
        ))}
        <Note>İlk açılıştan tam N gün sonraki UTC günü aktif olunduysa “Döndü” sayılır.</Note>
      </Panel>

      <Panel overline="Ödeme (olay sayısı)" title="Para değil, sayaç" icon="money">
        <Row label="Ödeme yapan (bu cihaz)" value={k.payer ? "1" : "0"} tone={k.payer ? "good" : "neutral"} />
        <Row label="Satın alma tamamlama oranı" value={pct(k.purchaseCompletionRate)} />
        <Row label="Reklam tamamlama oranı" value={pct(k.ads.completionRate)} last />
        {k.purchases.byProduct.map((p) => (
          <Row key={p.variant} label={"Satın alma · " + p.variant} value={String(p.count)} />
        ))}
        <Note tone="accent">{k.revenueNote}</Note>
      </Panel>

      <Section title="Olay tablosu" hint="Bugün · 7 gün · 30 gün · toplam (en fazla 400 gün)" />
      <Panel padded>
        {rows.length === 0 ? <Pill text="Henüz kayıt yok" /> : null}
        {EVENTS.map((e, i) => (
          <Row
            key={e}
            label={LABEL[e] ?? e}
            value={[w1[e] ?? 0, w7[e] ?? 0, w30[e] ?? 0, all[e] ?? 0].join(" · ")}
            last={i === EVENTS.length - 1}
          />
        ))}
      </Panel>
      <GameButton label="Yenile" variant="secondary" size="md" onPress={refresh} testID="revenue-refresh" />
    </Screen>
  );
}
