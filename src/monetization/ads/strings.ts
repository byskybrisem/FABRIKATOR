// Reklam arayüzü metinleri (src/i18n/tr.ts'e dokunmamak için burada tutulur).
export const adText = {
  unavailable: "Reklam bu cihazda şu an kullanılamıyor.",
  starting: "Reklam servisi hazırlanıyor. Birkaç saniye sonra tekrar dene.",
  loading: "Reklam yükleniyor. Birkaç saniye sonra tekrar dene.",
  loadFailed: "Reklam şu an yüklenemedi. Biraz sonra tekrar dene.",
  busy: "Bir reklam zaten açık.",
  dismissed: "Reklam sonuna kadar izlenmedi; ödül verilmedi ve hakkın düşmedi.",
  showError: "Reklam gösterilemedi; ödül verilmedi ve hakkın düşmedi.",
  noResponse: "Reklam yanıt vermedi; ödül verilmedi.",
  duplicate: "Bu ödül zaten verildi.",
  grantFailed: "Ödül verilemedi.",
  // Düğme ve açıklamalar
  watch: "Reklam izle",
  preparing: "Hazırlanıyor",
  off: "Reklam kullanılamıyor",
  left: (n: number, cap: number) => n + "/" + cap + " hak",
  disclosure: "Kısa bir reklam izlersin. Ödül, reklamı sonuna kadar izlersen verilir. İstediğin zaman vazgeçebilirsin.",
  rewardTitle: "Ödül alındı",
  failTitle: "Ödül verilmedi",
  // Ayarlar
  privacyOptions: "Reklam gizliliği seçenekleri",
  privacyOptionsHint: "Reklam onayı tercihlerini görüntüle veya değiştir.",
  // Kapı kuralları
  gate: {
    kindCap: "Bu ödülün bugünkü hakkı doldu.",
    total: "Bugünkü reklam ödülü sınırına ulaşıldı.",
    gap: "Çok hızlı. Birkaç saniye sonra tekrar dene.",
    login: "Önce günlük giriş ödülünü al.",
    doubled: "Günlük ödül bugün zaten ikiye katlandı.",
    tasks: "Önce bir görev ödülü al.",
    boost: "Üretim bonusu zaten yeterince uzun.",
    noJob: "Hızlandırılacak ve en az 3 dakikası kalan bir iş yok.",
    midnight: "Gün sonuna çok az kaldı; yarın tekrar dene.",
  },
} as const;
