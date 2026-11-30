import { router } from "expo-router";
import { Alert, Linking, Text } from "react-native";
import { useAtolye } from "../src/session";
import { Action, Card, Page, s } from "../src/ui";
export default function Settings() {
  const { reset } = useAtolye();
  function confirm() {
    Alert.alert("Yeni atölye başlatılsın mı?", "Bu cihazdaki ilerleme ve hareket defteri silinecek. Yeni oyuna 150.000 TL ile başlayacaksın.", [
      {text:"Vazgeç", style:"cancel"}, {text:"Kaydı sıfırla", style:"destructive", onPress:reset}
    ]);
  }
  return <Page title="Ayarlar ve yardım">
    <Card title="İlk üretim">
      <Text style={s.label}>Depodan bir sandalye partisi için malzeme al. Fabrikam ekranında çalışanı hatta ata. Üretimden ilk partiyi başlat. Hazır sandalyeleri Piyasada sat ve Hedeflerden ilk sevkiyat ödülünü al.</Text>
    </Card>
    <Card title="Çevrimdışı kayıt ve gizlilik">
      <Text style={s.label}>Atölyen ve oyun tercihlerin cihazda saklanır. Temel oyun hesap açmadan ve internet olmadan çalışır. Uygulamanın verilerini silmek yerel kaydı kaldırır.</Text>
      <Action label="Gizlilik politikasını aç" onPress={()=>router.push("/gizlilik")}/>
      <Action label="Destek ve hata bildirimi" onPress={()=>open("https://github.com/byskybrisem/FABRIKATOR/issues")}/>
      <Action label="Yeni oyuna başla" onPress={confirm}/>
    </Card>
  </Page>;
}
function open(url:string) {
  void Linking.openURL(url).catch(()=>Alert.alert("Bağlantı açılamadı","İnternet bağlantını kontrol et."));
}
