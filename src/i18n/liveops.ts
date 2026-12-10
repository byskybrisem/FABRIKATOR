// LiveOps arayüz metinleri (Türkçe). Sunucudan gelen başlık/açıklama olduğu gibi gösterilir.
export const liveops = {
  banner: { events: "Etkinlikler", announcements: "Duyurular" },
  kind: { event: "Etkinlik", campaign: "Kampanya" },
  special: "Özel sipariş",
  specialNote: "Süreli özel sipariş: yüksek primli, bir kez teslim edilir. Pazarlığa kapalıdır.",
  remaining: {
    soon: "Az kaldı",
    minutes: (m: number) => m + " dk kaldı",
    hours: (h: number, m: number) => h + " sa" + (m ? " " + m + " dk" : "") + " kaldı",
    days: (d: number, h: number) => d + " gün" + (h ? " " + h + " sa" : "") + " kaldı",
  },
} as const;
