import WidgetKit
import SwiftUI

/// Android CatWidget (widget.xml: tek ImageView, fitCenter; widget_info.xml: 4x2 hücre, 30 dk güncelleme).
/// Kart resmi uygulamada CatWidget.art(720,330) ile çizilip App Group'a yazılır; burada aynen gösterilir.
/// Dokununca uygulama açılır (Android: SplashActivity).
struct PawletCatEntry: TimelineEntry {
    let date: Date
    let image: UIImage?
}

struct PawletCatProvider: TimelineProvider {
    func placeholder(in context: Context) -> PawletCatEntry { PawletCatEntry(date: Date(), image: nil) }

    func getSnapshot(in context: Context, completion: @escaping (PawletCatEntry) -> Void) {
        completion(PawletCatEntry(date: Date(), image: PawletFiles.image(PawletShared.widgetFile)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PawletCatEntry>) -> Void) {
        let now = Date()
        let e = PawletCatEntry(date: now, image: PawletFiles.image(PawletShared.widgetFile))
        // Android updatePeriodMillis = 1800000
        completion(Timeline(entries: [e], policy: .after(now.addingTimeInterval(1800))))
    }
}

struct PawletCatWidgetView: View {
    let entry: PawletCatEntry

    var body: some View {
        Group {
            if let img = entry.image {
                Image(uiImage: img)
                    .resizable()
                    .interpolation(.high)
                    .antialiased(true)
                    .scaledToFit()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                // uygulama henüz resim yazmadı: kartın üst satırı
                VStack(alignment: .leading, spacing: 6) {
                    Text("PAWLET")
                        .font(.system(size: 11))
                        .foregroundColor(Color(argb: 0xFF8A8A93))
                    Text("Hayvanının durumu ve ihtiyaçları")
                        .font(.system(size: 17, weight: .medium))
                        .foregroundColor(Color(argb: 0xFFC9CDD4))
                }
                .padding(16)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
        }
        .containerBackground(for: .widget) { Color(argb: 0xF2151518) }
    }
}

struct PawletCatWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: PawletShared.widgetKind, provider: PawletCatProvider()) { entry in
            PawletCatWidgetView(entry: entry)
        }
        .configurationDisplayName("Pawlet")
        .description("Hayvanının durumu ve ihtiyaçları")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}
