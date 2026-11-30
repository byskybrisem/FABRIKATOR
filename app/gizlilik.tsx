import { Text } from "react-native";
import { Card, Page, s } from "../src/ui";
export default function Privacy() {
  return <Page title="Gizlilik politikası">
    <Card title="Oyun verilerin"><Text style={s.label}>Üretim, para, portföy, görev ve ses tercihlerin cihazında tutulur. Oyunu oynamak için kimlik, e-posta veya hesap gerekmez. Uygulama bu kayıtları geliştiriciye göndermez.</Text></Card>
    <Card title="Verilerini yönet"><Text style={s.label}>Ayarlar ve yardım ekranında Yeni oyuna başla seçeneği ilerlemeyi onayından sonra sıfırlar. Cihazın uygulama verilerini kaldırdığında yerel kayıtlar ve tercihler de kaldırılır. İşletim sistemi yedekleri cihazının ayarlarına bağlıdır.</Text></Card>
    <Card title="Destek ve bağlantılar"><Text style={s.label}>Destek bağlantısı GitHub’ı açar. Orada yazdığın bildirim herkese açık olabilir. Kişisel bilgi paylaşma. Harici hizmetin kendi gizlilik koşulları geçerlidir.</Text></Card>
  </Page>;
}
