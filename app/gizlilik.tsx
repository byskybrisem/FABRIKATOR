// Uygulama içi gizlilik özeti (PR #11 metni; tam politika web/gizlilik.html).
import { Screen } from "../src/design/Screen";
import { Note, Panel } from "../src/design/components";
import { ROUTES } from "../src/game/advisor";

export default function Privacy() {
  return (
    <Screen title="Gizlilik politikası" overline="Özet" back={ROUTES.settings} testID="screen-privacy">
      <Panel overline="Oyun verilerin" icon="shield">
        <Note>Üretim, para, portföy, görev ve ses tercihlerin cihazında tutulur. Oyunu oynamak için kimlik, e-posta veya hesap gerekmez. Uygulama bu kayıtları geliştiriciye göndermez. Oyun kaydı cihazda kalır. İzin vermediğin sürece analitik sayaçları gönderilmez.</Note>
      </Panel>
      <Panel overline="İsteğe bağlı oyun analizi" icon="shield">
        <Note>İsteğe bağlı oyun analizi: açık onayınızla günlük üretim, satış, mağaza, ödüllü reklam ve satın alma olay sayıları, oturum sayısı, yaklaşık ön planda oynama süresi ve son etkinlik zamanının yanı sıra uygulama sürümü ve build numarası, platform, güncelleme kanalı, güncelleme kimliğinin kısaltması, LiveOps yapılandırma sürümü, ilerleme kademesi, nakit kovası, ürün ve makine kullanım sayıları, kazanç ve harcama kategorileri, teknik hata kodları ve olay akışı Cloudflare üzerinde geliştiriciye iletilir. Günlük rastgele kimlik ertesi UTC günü yenilenir; günler arasında eşleştirilmez. Hesap, reklam/cihaz kimliği, oyun kayıt dosyası, ödeme işlem kimliği ve serbest metin gönderilmez. Ağ hizmeti bağlantı için IP adresini işler; analitik veritabanı IP saklamaz. Analitik verileri 30 gün tutulur. Ayarlar’dan paylaşımı kapatmak yeni gönderimleri durdurur ve onayı geri çektiğiniz günün verileri silinir; kalan kayıtlar 30 gün sonunda silinir. Oyun izin vermeden de aynı çalışır. Canlı oyun yapılandırması (LiveOps) isteği onay gerektirmeden yapılır, ancak kimlik içermez; yalnız uygulama sürümü, platform ve kanal gönderilir. Uygulama, hata düzeltmeleri için Expo (EAS Update) sunucularından güncelleme indirebilir; bu istekte sürüm, platform, kanal ve çalışma zamanı sürümü ile ağ gereği IP adresi Expo sunucularına ulaşır. Oyun kaydınız cihazda kalır ve güncellemeden etkilenmez.</Note>
      </Panel>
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
