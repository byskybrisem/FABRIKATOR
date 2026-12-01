// Uygulama içi gizlilik özeti (PR #11 metni; tam politika web/gizlilik.html).
import { Screen } from "../src/design/Screen";
import { Note, Panel } from "../src/design/components";
import { ROUTES } from "../src/game/advisor";

export default function Privacy() {
  return (
    <Screen title="Gizlilik politikası" overline="Özet" back={ROUTES.settings} testID="screen-privacy">
      <Panel overline="Oyun verilerin" icon="shield">
        <Note>Üretim, para, portföy, görev ve ses tercihlerin cihazında tutulur. Oyunu oynamak için kimlik, e-posta veya hesap gerekmez. Uygulama bu kayıtları geliştiriciye göndermez.</Note>
      </Panel>
      <Panel overline="Verilerini yönet" icon="settings">
        <Note>Ayarlar ekranındaki “Yeni oyuna başla” seçeneği ilerlemeyi açık onayından sonra sıfırlar. Cihazın uygulama verilerini kaldırdığında yerel kayıtlar ve tercihler de kaldırılır. İşletim sistemi yedekleri cihazının ayarlarına bağlıdır.</Note>
      </Panel>
      <Panel overline="Destek ve bağlantılar" icon="info">
        <Note>Destek ve gizlilik sayfaları tarayıcıda açılır. Harici hizmetlerin kendi gizlilik koşulları geçerlidir. Destek talebinde kişisel bilgi paylaşma.</Note>
      </Panel>
    </Screen>
  );
}
