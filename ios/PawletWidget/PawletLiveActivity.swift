import WidgetKit
import SwiftUI
import ActivityKit

/// Android NativeIsland bildirimi (başlık, metin, ilerleme, sağdaki kısa metin) iOS Canlı Etkinlik olarak.
/// Yerleşim ve renkler uygulama içi genişlemiş adanın (IslandArt.expanded) karşılığı: solda hayvan başı,
/// ortada başlık (beyaz, kalın) + alt metin (0xFFB9BCC4) ve üstte kategori renginde kısa ışık,
/// sağda ilerleme halkası (iz 0x33FFFFFF, dolgu kategori rengi, içinde sağ metin; şarjda solunda şimşek)
/// ya da halka yoksa kategori renginde büyük sağ metin. Zemin siyah ada.
/// Kompakt: solda baş, sağda kısa metin (Android durum çubuğu çipi = setShortCriticalText).
struct PawletLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PawletActivityAttributes.self) { ctx in
            PawletLockView(s: ctx.state)
                .activityBackgroundTint(Color.black)
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { ctx in
            let s = ctx.state
            return DynamicIsland {
                // Kamera adası köşesine taşmasın: baş küçük ve gerekirse kameranın altına iner
                DynamicIslandExpandedRegion(.leading) {
                    PawletHead(size: 40, s: s)
                        .padding(.leading, 6)
                        .dynamicIsland(verticalPlacement: .belowIfTooWide)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PawletRightBlock(s: s, ring: 38)
                        .padding(.trailing, 6)
                        .dynamicIsland(verticalPlacement: .belowIfTooWide)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(s.title)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .id("t\(s.at)")
                        .transition(.push(from: .bottom))
                }
                // Alt metin tam genişlikte, iki satıra kadar (tek satırda kesiliyordu)
                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 6) {
                        Circle().fill(Color(argb: s.moodColor)).frame(width: 7, height: 7)
                        Text(s.sub)
                            .font(.system(size: 13))
                            .foregroundColor(Color(argb: 0xFFB9BCC4))
                            .lineLimit(2)
                            .minimumScaleFactor(0.85)
                            .multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 10)
                    .padding(.bottom, 2)
                    .id("b\(s.at)")
                    .transition(.opacity)
                }
            } compactLeading: {
                PawletHead(size: 24, s: s)
            } compactTrailing: {
                PawletCompactRight(s: s)
            } minimal: {
                if s.progress >= 0 {
                    PawletRing(s: s, size: 22, line: 2.5, showText: false)
                } else {
                    PawletHead(size: 22, s: s)
                }
            }
            .keylineTint(Color(argb: s.color))
        }
    }
}

// MARK: - parçalar

/// Uygulamanın App Group'a yazdığı hayvan başı (yoksa pati: Android bildirim ikonu ic_stat_paw)
struct PawletHead: View {
    let size: CGFloat
    var s: PawletActivityAttributes.ContentState? = nil
    var body: some View {
        Group {
            if let img = PawletFiles.image(PawletShared.headFile) {
                Image(uiImage: img)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: size, height: size)
            } else {
                Image(systemName: "pawprint.fill")
                    .resizable()
                    .scaledToFit()
                    .foregroundColor(.white)
                    .frame(width: size * 0.7, height: size * 0.7)
                    .frame(width: size, height: size)
            }
        }
        .clipped()
        // iOS Canlı Etkinlikte sürekli kare animasyonu yok; her güncellemede baş zıplayarak değişir
        .id(s.map { "h\($0.at)" } ?? "h")
        .transition(.push(from: .bottom).combined(with: .scale(scale: 0.7)))
    }
}

/// Başlık + alt metin; üstte kategori renginde kısa ışık (IslandArt: alpha 150)
struct PawletTitles: View {
    let s: PawletActivityAttributes.ContentState
    let titleSize: CGFloat
    let subSize: CGFloat
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            RoundedRectangle(cornerRadius: 1.5)
                .fill(Color(argb: s.color).opacity(150.0 / 255.0))
                .frame(width: titleSize * 1.55, height: 3)
            Text(s.title)
                .font(.system(size: titleSize, weight: .bold))
                .foregroundColor(.white)
                .lineLimit(1)
                .truncationMode(.tail)
            Text(s.sub)
                .font(.system(size: subSize))
                .foregroundColor(Color(argb: 0xFFB9BCC4))
                .lineLimit(1)
                .truncationMode(.tail)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// İlerleme halkası (IslandArt: -90°'den başlayan yay, yuvarlak uç)
struct PawletRing: View {
    let s: PawletActivityAttributes.ContentState
    let size: CGFloat
    let line: CGFloat
    let showText: Bool
    var body: some View {
        let pr = max(0, min(1, s.progress))
        ZStack {
            Circle()
                .stroke(Color(argb: 0x33FFFFFF), lineWidth: line)
            Circle()
                .trim(from: 0, to: CGFloat(pr))
                .stroke(Color(argb: s.color), style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(-90))
            if showText && !s.right.isEmpty {
                Text(s.right)
                    .font(.system(size: size * (s.right.count > 3 ? 0.26 : 0.31), weight: .bold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
        }
        .frame(width: size, height: size)
    }
}

/// Şarj şimşeği (IslandArt'taki altı köşeli şekil)
struct PawletBolt: Shape {
    func path(in r: CGRect) -> Path {
        // Android noktaları (h birimi): (0.03,-0.13) (-0.05,0.02) (0,0.02) (-0.03,0.13) (0.05,-0.02) (0,-0.02)
        let pts: [(CGFloat, CGFloat)] = [(0.03, -0.13), (-0.05, 0.02), (0, 0.02), (-0.03, 0.13), (0.05, -0.02), (0, -0.02)]
        var p = Path()
        for (i, q) in pts.enumerated() {
            let pt = CGPoint(x: r.minX + (q.0 + 0.05) / 0.10 * r.width, y: r.minY + (q.1 + 0.13) / 0.26 * r.height)
            if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
        }
        p.closeSubpath()
        return p
    }
}

/// Sağ blok: halka (+şarj şimşeği) ya da büyük sağ metin
struct PawletRightBlock: View {
    let s: PawletActivityAttributes.ContentState
    let ring: CGFloat
    var body: some View {
        if s.progress >= 0 {
            HStack(spacing: ring * 0.08) {
                if s.cat == "charge" {
                    PawletBolt()
                        .fill(Color(argb: s.color))
                        .frame(width: ring * 0.19, height: ring * 0.48)
                }
                PawletRing(s: s, size: ring, line: ring * 0.13, showText: true)
            }
        } else if !s.right.isEmpty {
            Text(s.right)
                .font(.system(size: ring * 0.5, weight: .bold))
                .foregroundColor(Color(argb: s.color))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .frame(minWidth: ring, minHeight: ring)
        }
    }
}

/// Kompakt sağ: kısa metin kategori renginde; metin yoksa halka
struct PawletCompactRight: View {
    let s: PawletActivityAttributes.ContentState
    var body: some View {
        if !s.right.isEmpty {
            Text(s.right)
                .font(.system(size: 14, weight: .bold))
                .foregroundColor(Color(argb: s.color))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: 52)
        } else if s.progress >= 0 {
            PawletRing(s: s, size: 20, line: 2.5, showText: false)
        } else {
            // sağ metin yoksa ruh hali yazısı (ör. "Acıktı"): kompakt ada boş kalmasın
            Text(s.moodText)
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundColor(Color(argb: s.moodColor))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: 60)
        }
    }
}

/// Kilit ekranı / bildirim görünümü: genişlemiş adanın aynısı
struct PawletLockView: View {
    let s: PawletActivityAttributes.ContentState
    var body: some View {
        HStack(spacing: 12) {
            PawletHead(size: 54, s: s)
            PawletTitles(s: s, titleSize: 16, subSize: 13)
            PawletRightBlock(s: s, ring: 46)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}
