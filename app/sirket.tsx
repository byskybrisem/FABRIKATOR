import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import { useAtolye } from "../src/session";
import { Card, Line, Page, c, cash, s } from "../src/ui";
import { debt, profit } from "../src/workshop";
const items = [
  ["Siparişler", "/siparisler", "Müşteri teklifleri, teslimler"],
  ["Finans", "/finans", "Kâr, zarar, hareketler"],
  ["Banka", "/banka", "Hesap, kredi notu, kurgusal kredi"],
] as const;
export default function Company() {
  const { g } = useAtolye();
  return (
    <Page title="Şirketim">
      <Card title="Özet">
        <Line label="Net kâr" value={cash(profit(g))} />
        <Line label="Banka hesabı" value={cash(g.bank)} />
        <Line label="Kredi borcu" value={cash(debt(g))} />
      </Card>
      {items.map(([name, path, hint]) => (
        <Pressable
          key={path}
          accessibilityRole="button"
          style={s.card}
          onPress={() => router.push(path)}
        >
          <Text style={s.h2}>{name} ›</Text>
          <Text style={{ color: c.muted }}>{hint}</Text>
        </Pressable>
      ))}
    </Page>
  );
}
