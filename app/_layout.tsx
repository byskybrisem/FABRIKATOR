import { Tabs } from "expo-router";
import { StatusBar } from "react-native";
import { Icon, type IconName } from "../src/icons";
import { SessionProvider } from "../src/session";
import { c } from "../src/ui";
const icon = (glyph: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={glyph} color={focused ? c.accent : c.muted} size={22} />;
  };
const tab = (title: string, glyph: IconName) => ({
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
        <Tabs.Screen name="index" options={tab("Panel", "panel")} />
        <Tabs.Screen name="fabrikam" options={tab("Fabrikam", "factory")} />
        <Tabs.Screen name="uretim" options={tab("Üretim", "gear")} />
        <Tabs.Screen name="depo" options={tab("Depo", "crate")} />
        <Tabs.Screen name="piyasa" options={tab("Piyasa", "market")} />
        <Tabs.Screen name="sirket" options={tab("Şirketim", "office")} />
        <Tabs.Screen name="siparisler" options={{ href: null }} />
        <Tabs.Screen name="finans" options={{ href: null }} />
        <Tabs.Screen name="banka" options={{ href: null }} />
      </Tabs>
    </SessionProvider>
  );
}
