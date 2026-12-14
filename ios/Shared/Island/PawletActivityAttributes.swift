import Foundation
import ActivityKit

// Uygulama ve widget uzantısının ikisi de derler. Uygulamadaki Android adlı tiplerle
// (Island, Mood, Color...) çakışmasın diye adlar "Pawlet" ile başlar; SwiftUI kullanılmaz.

/// Canlı Etkinlik (Dynamic Island / kilit ekranı) verisi. Android NativeIsland bildiriminin
/// (başlık, metin, ilerleme, sağdaki kısa metin) ve IslandArt.expanded çiziminin karşılığı.
struct PawletActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// Island.CAT kategorisi ("charge", "hunger"...)
        var cat: String
        var title: String
        var sub: String
        /// sağdaki kısa metin (Android setShortCriticalText); boşsa yok
        var right: String
        /// kategori rengi (ARGB Int)
        var color: Int
        /// 0...1; negatifse ilerleme halkası yok
        var progress: Double
        /// Island.A_* canlandırma türü
        var anim: Int
        /// ruh hali (Mood.get), metni ve rengi
        var mood: Int
        var moodText: String
        var moodColor: Int
        /// güncelleme zamanı (ms): hayvan başı resmi yeniden okunsun
        var at: Int
    }
    var name: String = "Pawlet"
}

/// Uygulama ile widget arasında paylaşılan App Group verisinin adları.
enum PawletShared {
    static let appGroup = "group.com.pawlet.islandpet"
    /// SharedPreferences.p anahtar öneki (AndroidRuntime.swift ile aynı)
    static let prefsPrefix = "p."
    /// WidgetKit tür adı (WidgetCenter.reloadTimelines(ofKind:))
    static let widgetKind = "PawletWidget"
    /// ana ekran widget'ının resmi: Android CatWidget.art(720,330) kartının tamamı (1.5x piksel)
    static let widgetFile = "widget_card.png"
    /// Canlı Etkinlik için küçük hayvan başı (60x60 nokta, 2x piksel)
    static let headFile = "island_head.png"
    /// widget resminin yazıldığı zaman (ms), SharedPreferences.p anahtarı (önek olmadan)
    static let K_AT = "w_at"

    static func containerURL() -> URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup)
    }
    static func fileURL(_ name: String) -> URL? { containerURL()?.appendingPathComponent(name) }
}
