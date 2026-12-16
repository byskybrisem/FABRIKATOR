import { AwaySheet, TutorialCoach } from "../src/design/TutorialCoach";
import { useEffect, useRef, useState } from "react";
import { StatusBar, View } from "react-native";
import { Tabs, router } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../src/session";
import { PrefsProvider, usePrefs } from "../src/prefs";
import { FeedbackProvider } from "../src/feedback/FeedbackProvider";
import { IapProvider } from "../src/monetization/IapProvider";
import { AdsProvider } from "../src/monetization/AdsProvider";
import { AnalyticsProvider } from "../src/monetization/AnalyticsProvider";
import { LiveOpsProvider } from "../src/liveops/LiveOpsProvider";
import { OtaProvider } from "../src/ota/OtaProvider";
import { GameTabBar } from "../src/design/TabBar";
import { MainMenu } from "../src/design/MainMenu";
import { sceneGate } from "../src/scene/sceneGate";
import { AudioDirector } from "../src/audio/AudioDirector";
import { color, font } from "../src/design/tokens";
import { useLanguage } from "../src/i18n/react";

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Lisans: SIL Open Font License 1.1 (assets/fonts/OFL.txt). */
const FONTS = {
  [font.display]: require("../assets/fonts/BarlowCondensed-ExtraBold.ttf"),
  [font.title]: require("../assets/fonts/BarlowCondensed-Bold.ttf"),
  [font.label]: require("../assets/fonts/BarlowCondensed-SemiBold.ttf"),
  [font.body]: require("../assets/fonts/Barlow-Regular.ttf"),
  [font.medium]: require("../assets/fonts/Barlow-Medium.ttf"),
  [font.semibold]: require("../assets/fonts/Barlow-SemiBold.ttf"),
  [font.bold]: require("../assets/fonts/Barlow-Bold.ttf"),
};

/**
 * Alt ekranlar: özel sekme çubuğu yalnız beş ana bölümü çizer, bunlar üst sekmeyi aktif
 * gösterir. `href: null` kullanılmaz: expo-router 58'de rotayı tamamen erişilemez yapar.
 */
const HIDDEN = ["fabrikam", "depo", "piyasa", "siparisler", "finans", "banka", "ayarlar", "urun", "sanayi", "borsa", "hedefler", "gizlilik", "gelir", "katalog", "kalem", "hatlar", "tedarik", "kurumsal", "tesisler", "arazi", "lojistik", "enerji", "ekonomi", "yatirim", "ticaret", "rakipler", "holding", "megaprojeler", "raporlar", "gelisim", "etkinlikler", "pazar", "fuar", "luks"];

export default function Layout() {
  const [loaded, failed] = useFonts(FONTS);
  useEffect(() => {
    if (loaded || failed) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, failed]);
  if (!loaded && !failed) return null;
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <SessionProvider>
          <AnalyticsProvider>
            <FeedbackProvider>
              <LiveOpsProvider>
                <IapProvider>
                  <AdsProvider>
                    <OtaProvider>
                      <GameShell />
                    </OtaProvider>
                  </AdsProvider>
                </IapProvider>
              </LiveOpsProvider>
            </FeedbackProvider>
          </AnalyticsProvider>
        </SessionProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}

function GameShell() {
  const { reduceMotion } = usePrefs();
  // Açılış menüsü her soğuk açılışta bir kez gösterilir.
  const [entered, setEntered] = useState(false);
  // Açılış menüsü açıkken arkadaki 3B sahne kurulmaz/çizilmez.
  useEffect(() => sceneGate.set(!entered), [entered]);
  // Dil değişince ekranlar yeni dille yeniden kurulur (gezinme sıfırlanır); ayarlara dönülür.
  const lang = useLanguage();
  const firstLang = useRef(lang);
  const inGame = useRef(entered);
  useEffect(() => {
    inGame.current = entered;
  }, [entered]);
  useEffect(() => {
    if (firstLang.current === lang) return;
    firstLang.current = lang;
    // Açılış ekranındaki dil düğmesinden değişirse menüde kalınır; oyundan değişirse ayarlara dönülür.
    if (inGame.current) router.navigate("/ayarlar");
  }, [lang]);
  return (
    <>
            <StatusBar barStyle="light-content" />
            <View key={lang} style={{ flex: 1, backgroundColor: color.bg }}>
              <Tabs
                backBehavior="history"
                tabBar={(props) => <GameTabBar {...props} />}
                screenOptions={{
                  headerShown: false,
                  sceneStyle: { backgroundColor: color.bg },
                  animation: reduceMotion ? "none" : "fade",
                }}
              >
                <Tabs.Screen name="index" />
                <Tabs.Screen name="uretim" />
                <Tabs.Screen name="sirket" />
                <Tabs.Screen name="gorevler" />
                <Tabs.Screen name="magaza" />
                {HIDDEN.map((name) => (
                  <Tabs.Screen key={name} name={name} />
                ))}
              </Tabs>
              <AudioDirector menuOpen={!entered} />
              {!entered ? (
                <MainMenu
                  onEnter={() => setEntered(true)}
                  onSettings={() => {
                    setEntered(true);
                    router.navigate("/ayarlar");
                  }}
                />
              ) : null}
              {entered ? <TutorialCoach /> : null}
              {entered ? <AwaySheet /> : null}
            </View>
    </>
  );
}
