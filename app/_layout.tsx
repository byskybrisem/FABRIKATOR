import { Tabs } from "expo-router";
import { StatusBar, Text } from "react-native";
import { SessionProvider } from "../src/session";
import { c } from "../src/ui";
const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{glyph}</Text>
    );
  };
const tab = (title: string, glyph: string) => ({
  title,
  tabBarIcon: icon(glyph),
});
export default function Layout() {
  return (
    <SessionProvider>
      <StatusBar barStyle="light-content" />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: c.bg },
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.muted,
          tabBarStyle: {
            backgroundColor: c.bar,
            borderTopColor: c.line,
          },
          tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
        }}
      >
        <Tabs.Screen name="index" options={tab("Panel", "🏠")} />
        <Tabs.Screen name="fabrikam" options={tab("Fabrikam", "👷")} />
        <Tabs.Screen name="uretim" options={tab("Üretim", "⚙️")} />
        <Tabs.Screen name="depo" options={tab("Depo", "📦")} />
        <Tabs.Screen name="piyasa" options={tab("Piyasa", "🛒")} />
        <Tabs.Screen name="sirket" options={{ ...tab("Şirketim", "🏢"), tabBarButtonTestID: "tab-company" }} />
        <Tabs.Screen name="siparisler" options={{ href: null }} />
        <Tabs.Screen name="finans" options={{ href: null }} />
        <Tabs.Screen name="banka" options={{ href: null }} />
        <Tabs.Screen name="sanayi" options={{ href: null }} />
        <Tabs.Screen name="borsa" options={{ href: null }} />
        <Tabs.Screen name="hedefler" options={{ href: null }} />
        <Tabs.Screen name="ayarlar" options={{ href: null }} />
        <Tabs.Screen name="gizlilik" options={{ href: null }} />
      </Tabs>
    </SessionProvider>
  );
}
