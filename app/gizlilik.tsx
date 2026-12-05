// Uygulama içi gizlilik özeti (PR #11 metni; tam politika web/gizlilik.html).
import { Screen } from "../src/design/Screen";
import { Note, Panel } from "../src/design/components";
import { telemetryAvailable } from "../src/monetization/analytics/firebase";
import { ROUTES } from "../src/game/advisor";

export default function Privacy() {
  return (
    <Screen title="Gizlilik politikası" overline="Özet" back={ROUTES.settings} testID="screen-privacy">
      <Panel overline="Oyun verilerin" icon="shield">
        <Note>Üretim, para, portföy, görev ve ses tercihlerin cihazında tutulur. Oyunu oynamak için kimlik, e-posta veya hesap gerekmez. Uygulama bu kayıtları geliştiriciye göndermez. Oyun içi sayaçlar (ör. günlük aktiflik) yalnız cihazda kalır, ağa gönderilmez.</Note>
      </Panel>
      {telemetryAvailable ? (
        <Panel overline="İsteğe bağlı analitik" icon="shield">
          <Note>Ayarlar’dan açarsan Google Firebase, uygulama kurulumuna ait teknik tanımlayıcılarla birlikte oturumları, oyun adımlarını, sanal kasa hareketlerini, reklam ve satın alma etkileşimlerini ve hata tanılamalarını işler. Şirket adı, oyun kaydı, ödeme bilgisi ve işlem kimliği gönderilmez. İzni Ayarlar’dan geri alabilirsin. Önceden gönderilmiş veriler için destek sayfasından silme talebinde bulunabilirsin.</Note>
        </Panel>
      ) : null}
      <Panel overline="Reklamlar" icon="shield">
        <Note>Ödüllü reklamlar tamamen isteğe bağlıdır ve yalnız sen istediğinde gösterilir. Reklamları Google AdMob sunar; Google reklam için cihaz ve reklam tanımlayıcılarını işleyebilir. Bölgene göre onay formu (UMP) ve iOS izleme izni (ATT) sorulur; reddedersen oyun aynı şekilde çalışır. Onayını Ayarlar ekranındaki reklam gizliliği seçeneğinden değiştirebilirsin.</Note>
      </Panel>
      <Panel overline="Satın almalar" icon="shield">
        <Note>Satın almalar Apple App Store (veya Google Play) tarafından işlenir; kart veya ödeme bilgilerini geliştirici görmez. Satın alma kayıtları işlem kimliğiyle yalnız cihazında tutulur. Kalıcı avantajlar “Satın alımları geri yükle” ile yeni cihazda geri alınabilir.</Note>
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
