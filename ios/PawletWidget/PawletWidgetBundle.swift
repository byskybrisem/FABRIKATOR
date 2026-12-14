import WidgetKit
import SwiftUI

/// Pawlet widget uzantısı: ana ekran widget'ı (Android CatWidget) + Canlı Etkinlik (Android NativeIsland).
/// Uzantı uygulama kodunu görmez: yalnız App Group'taki PNG'leri ve PawletActivityAttributes'u kullanır.
@main
struct PawletWidgetBundle: WidgetBundle {
    var body: some Widget {
        PawletCatWidget()
        PawletLiveActivity()
    }
}

// MARK: - ortak yardımcılar

extension Color {
    /// Android ARGB Int renk (0xAARRGGBB)
    init(argb c: Int) {
        let a = Double((c >> 24) & 0xFF) / 255, r = Double((c >> 16) & 0xFF) / 255
        let g = Double((c >> 8) & 0xFF) / 255, b = Double(c & 0xFF) / 255
        self.init(.sRGB, red: r, green: g, blue: b, opacity: a)
    }
}

enum PawletFiles {
    /// App Group klasöründeki resmi okur (uygulama yazmadıysa nil)
    static func image(_ name: String) -> UIImage? {
        guard let url = PawletShared.fileURL(name) else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
}
