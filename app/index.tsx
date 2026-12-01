import { Text, View } from "react-native";
import { router } from "expo-router";
import { Factory } from "../src/Factory";
import { Icon } from "../src/icons";
import { useAtolye } from "../src/session";
import { Action, Card, Line, Page, Progress, c, cash, s } from "../src/ui";
import { catalog } from "../src/catalog";
import { available, cycle, lotsOf, products, profit } from "../src/workshop";
import type { Game } from "../src/workshop";

type Step = {
  stage: "buy" | "start" | "collect" | "sell";
  title: string;
  text: string;
  label: string;
  path: string;
};
function nextStep(g: Game): Step {
  if (g.job)
    return {
      stage: "collect",
      title: "Üretim sürüyor",
      text: "Hat çalışıyor. Bitince mamuller depoya girer.",
      label: "Üretimi izle",
      path: "/uretim",
    };
  if (products.some((p) => available(g, p)))
    return {
      stage: "sell",
      title: "Satış zamanı",
      text: "Depoda ürün var. Toptancıya sat, kasayı büyüt.",
      label: "Toptancı teklifine git",
      path: "/piyasa",
    };
  if (!lotsOf(g, "chair"))
    return {
      stage: "buy",
      title: "Ham madde al",
      text: "Üretim için önce tahta ve bağlantı seti gerekir.",
      label: "Depoya git",
      path: "/depo",
    };
  if (!g.workers)
    return {
      stage: "start",
      title: "Çalışanı hatta ata",
      text: "Hat, çalışan olmadan çalışmaz.",
      label: "Fabrikam'a git",
      path: "/fabrikam",
    };
  return {
    stage: "start",
    title: "Üretimi başlat",
    text: "Malzeme ve çalışan hazır. Hattı çalıştır.",
    label: "Üretim emri ver",
    path: "/uretim",
  };
}
/** Yalnızca gösterim: oyunun durumundan türetilen hedefler; ödül veya kural eklemez. */
const goals: [string, (g: Game) => boolean][] = [
  ["İlk satışını yap", (g) => g.sold > 0],
  ["İkinci çalışanı al", (g) => g.staff >= 2],
  ["Makineyi 2. seviyeye çıkar", (g) => g.level >= 2],
  ["İlk müşteri siparişini teslim et", (g) => g.delivered > 0],
  ["Net kâra geç", (g) => profit(g) > 0],
];
export default function Dashboard() {
  const { g, now } = useAtolye();
  const step = nextStep(g);
  const job = g.jobProduct || "chair";
  const total = g.job
    ? cycle(
        g.level,
        Math.max(1, g.job / catalog[job].batch),
        g.workers || 1,
        job,
      )
    : 0;
  const left = Math.max(0, g.ready - now);
  const done = goals.filter(([, ok]) => ok(g)).length;
  const goal = goals.find(([, ok]) => !ok(g));
  const net = profit(g);
  return (
    <Page title="Ana Panel">
      <View style={s.hero}>
        <Text style={{ color: c.muted, fontWeight: "700" }}>KASA</Text>
        <Text style={s.big}>{cash(g.cash)}</Text>
        <Text style={{ color: net >= 0 ? c.good : c.bad, fontWeight: "700" }}>
          Net kâr {cash(net)}
        </Text>
        <Factory stage={step.stage} pulse={Math.floor(now / 500)} />
        {g.job ? (
          <View style={{ gap: 6 }}>
            <Progress value={total ? 1 - left / total : 0} />
            <Text style={{ color: c.muted }}>
              {g.job} {catalog[job].name.toLowerCase()} ·{" "}
              {Math.ceil(left / 1000)} sn kaldı
            </Text>
          </View>
        ) : null}
      </View>
      <View style={[s.card, { borderColor: c.accent }]}>
        <Text style={{ color: c.accent, fontWeight: "800", letterSpacing: 1 }}>
          SIRADAKİ ADIM
        </Text>
        <Text style={s.h1}>{step.title}</Text>
        <Text style={{ color: c.muted, fontSize: 15 }}>{step.text}</Text>
        <Action
          label={step.label}
          onPress={() => router.push(step.path as never)}
        />
      </View>
      <Card title={"Hedefler " + done + "/" + goals.length}>
        <Progress value={done / goals.length} color={c.good} />
        {goals.map(([name, ok]) => (
          <View
            key={name}
            style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Icon
              size={17}
              name={ok(g) ? "done" : name === goal?.[0] ? "next" : "todo"}
              color={ok(g) ? c.good : name === goal?.[0] ? c.accent : c.muted}
            />
            <Text
              style={{
                color: ok(g) ? c.good : name === goal?.[0] ? c.text : c.muted,
                fontWeight: name === goal?.[0] ? "800" : "500",
                fontSize: 15,
              }}
            >
              {name}
            </Text>
          </View>
        ))}
      </Card>
      <Card title="Atölye">
        <Line
          label="Personel"
          value={g.workers + " hatta · " + (g.staff - g.workers) + " boşta"}
        />
        <Line label="Makine seviyesi" value={g.level} />
        <Line label="Müşteri itibarı" value={g.rep} />
      </Card>
    </Page>
  );
}
