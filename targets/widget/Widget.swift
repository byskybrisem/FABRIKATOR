import WidgetKit
import SwiftUI
import UIKit
import Security

// Uygulamanın (expo-secure-store) paylaşılan anahtarlık grubuna yazdığı özet.
let devTR = Locale.preferredLanguages.first?.lowercased().hasPrefix("tr") ?? true
func isTR(_ d: WData?) -> Bool { if let l = d?.lg { return l == "tr" }; return devTR }
func T(_ d: WData?, _ tr: String, _ en: String) -> String { isTR(d) ? tr : en }

struct WPlan: Codable {
  let n: String
  let f: String
  let m: Int
}

struct WData: Codable {
  let app: String
  let name: String
  let ac: String
  let date: String
  let plan: [WPlan?]
  let dd: [String]
  let kc: Int
  let goal: Int
  let pro: Int
  let proG: Int
  let ds: Int
  let st: Int
  let wt: Int
  var lg: String? = nil
}

enum WStore {
  static func load() -> WData? {
    let q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "sontekrar:no-auth",
      kSecAttrAccount as String: Data("widget".utf8),
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var out: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
    return try? JSONDecoder().decode(WData.self, from: d)
  }

  static let sample = WData(
    app: "Son Tekrar", name: "Eren", ac: "#e8432e", date: "", plan: [
      WPlan(n: T(nil, "Tüm vücut A", "Full body A"), f: T(nil, "Bacak", "Legs"), m: 35), nil,
      WPlan(n: T(nil, "Tüm vücut B", "Full body B"), f: T(nil, "Kalça", "Glutes"), m: 35), nil,
      WPlan(n: T(nil, "Tüm vücut C", "Full body C"), f: T(nil, "Kondisyon", "Conditioning"), m: 30), nil, nil,
    ], dd: [], kc: 850, goal: 2200, pro: 60, proG: 130, ds: 4, st: 12, wt: 3)
}

// Ekranda gösterilecek, o güne göre hesaplanmış durum.
struct WState {
  let d: WData
  let today: WPlan?
  let doneToday: Bool
  let ds: Int
  let st: Int
  let kc: Int
  let pro: Int
  let weekDone: Int
  let weekDots: [Int]  // 0 boş, 1 antrenman günü, 2 tamamlandı
  let nextName: String
  let nextWhen: String

  static let dayNamesTR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]
  static let dayNamesEN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

  init(_ d: WData, at date: Date) {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone.current
    let f = DateFormatter()
    f.calendar = cal
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd"
    let key = f.string(from: date)
    let wd = (cal.component(.weekday, from: date) + 5) % 7
    let plan: [WPlan?] = d.plan.count == 7 ? d.plan : [WPlan?](repeating: nil, count: 7)
    let same = d.date == key
    let done = d.dd.contains(key) || (same && d.st > 0 && d.ds >= d.st)
    var dots: [Int] = []
    var n = 0
    for i in 0..<7 {
      let day = cal.date(byAdding: .day, value: i - wd, to: date) ?? date
      let k = f.string(from: day)
      let ok = d.dd.contains(k) || (i == wd && done)
      if ok { n += 1 }
      dots.append(ok ? 2 : (plan[i] != nil ? 1 : 0))
    }
    var nn = ""
    var nw = ""
    for k in 1..<8 {
      if let p = plan[(wd + k) % 7] {
        nn = p.n
        nw = k == 1 ? T(d, "Yarın", "Tomorrow") : (isTR(d) ? WState.dayNamesTR : WState.dayNamesEN)[(wd + k) % 7]
        break
      }
    }
    self.d = d
    self.today = plan[wd]
    self.doneToday = done
    self.ds = same ? d.ds : 0
    self.st = same ? d.st : 0
    self.kc = same ? d.kc : 0
    self.pro = same ? d.pro : 0
    self.weekDone = n
    self.weekDots = dots
    self.nextName = nn
    self.nextWhen = nw
  }

  var restDay: Bool { today == nil }
  var title: String {
    if doneToday { return T(d, "Antrenman tamam", "Workout done") }
    if let t = today { return t.n }
    return T(d, "Dinlenme günü", "Rest day")
  }
  var subtitle: String {
    if let t = today, !doneToday {
      let mn = T(d, "dk", "min")
      let lc = Locale(identifier: isTR(d) ? "tr" : "en")
      return ds > 0 ? "\(ds)/\(st) set · \(t.m) \(mn)" : "\(t.m) \(mn) · \(T(d, "odak", "focus")): \(t.f.lowercased(with: lc))"
    }
    return nextName.isEmpty ? "" : "\(T(d, "Sıradaki", "Next")): \(isTR(d) ? nextWhen.lowercased(with: Locale(identifier: "tr")) : nextWhen)"
  }
}

struct Entry: TimelineEntry {
  let date: Date
  let d: WData?
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), d: WStore.sample) }

  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    completion(Entry(date: Date(), d: WStore.load() ?? WStore.sample))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let now = Date()
    let d = WStore.load()
    var entries = [Entry(date: now, d: d)]
    let cal = Calendar.current
    if let midnight = cal.nextDate(after: now, matching: DateComponents(hour: 0, minute: 0, second: 5), matchingPolicy: .nextTime) {
      entries.append(Entry(date: midnight, d: d))
    }
    let refresh = cal.date(byAdding: .minute, value: 30, to: now) ?? now
    completion(Timeline(entries: entries, policy: .after(refresh)))
  }
}

extension Color {
  init(hex: String) {
    var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.hasPrefix("#") { s.removeFirst() }
    var v: UInt64 = 0
    if s.count == 6, Scanner(string: s).scanHexInt64(&v) {
      self.init(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    } else {
      self.init(red: 0.91, green: 0.26, blue: 0.18)
    }
  }
}

struct Bar: View {
  let value: Double
  let color: Color
  var body: some View {
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Capsule().fill(color.opacity(0.2))
        Capsule().fill(color).frame(width: CGFloat(max(0, min(1, value))) * g.size.width)
      }
    }
    .frame(height: 6)
  }
}

struct WorkoutBlock: View {
  let s: WState
  let ac: Color
  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(s.restDay && !s.doneToday ? T(s.d, "BUGÜN", "TODAY") : (s.doneToday ? T(s.d, "BUGÜN ✓", "TODAY ✓") : T(s.d, "BUGÜNKÜ ANTRENMAN", "TODAY'S WORKOUT")))
        .font(.system(size: 10, weight: .bold))
        .foregroundStyle(ac)
      Text(s.title)
        .font(.system(size: 17, weight: .bold))
        .lineLimit(2)
        .minimumScaleFactor(0.8)
      Text(s.subtitle)
        .font(.system(size: 12))
        .foregroundStyle(.secondary)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
      if !s.restDay && !s.doneToday && s.st > 0 {
        Bar(value: Double(s.ds) / Double(s.st), color: ac).padding(.top, 2)
      }
    }
  }
}

struct WeekDots: View {
  let s: WState
  let ac: Color
  var body: some View {
    HStack(spacing: 5) {
      ForEach(0..<7, id: \.self) { i in
        Circle()
          .fill(s.weekDots[i] == 2 ? ac : Color.clear)
          .overlay(Circle().stroke(s.weekDots[i] == 0 ? Color.secondary.opacity(0.35) : ac, lineWidth: 1.5))
          .frame(width: 9, height: 9)
      }
    }
  }
}

struct EmptyView2: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Son Tekrar").font(.system(size: 15, weight: .bold))
      Text(T(nil, "Programını oluşturmak için uygulamayı aç.", "Open the app to build your program.")).font(.system(size: 12)).foregroundStyle(.secondary)
    }
  }
}

struct WidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    content.containerBackground(for: .widget) { Color(uiColor: .systemBackground) }
  }

  @ViewBuilder var content: some View {
    if let d = entry.d {
      let s = WState(d, at: entry.date)
      let ac = Color(hex: d.ac)
      switch family {
      case .accessoryCircular:
        Gauge(value: Double(min(s.weekDone, max(d.wt, 1))), in: 0...Double(max(d.wt, 1))) {
          Image(systemName: "figure.strengthtraining.traditional")
        } currentValueLabel: {
          Text("\(s.weekDone)/\(d.wt)")
        }
        .gaugeStyle(.accessoryCircularCapacity)
      case .accessoryRectangular:
        VStack(alignment: .leading, spacing: 1) {
          Text(s.title).font(.headline).lineLimit(1)
          Text(s.subtitle).font(.caption).lineLimit(1)
          Text("\(s.kc)/\(d.goal) kcal · \(T(d, "hafta", "week")) \(s.weekDone)/\(d.wt)").font(.caption).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      case .accessoryInline:
        Text(s.restDay || s.doneToday ? "\(s.title) · \(s.kc)/\(d.goal) kcal" : "\(T(d, "Bugün", "Today")): \(s.title) · \(s.today?.m ?? 0) \(T(d, "dk", "min"))")
      case .systemMedium:
        HStack(alignment: .top, spacing: 14) {
          VStack(alignment: .leading, spacing: 8) {
            WorkoutBlock(s: s, ac: ac)
            Spacer(minLength: 0)
            WeekDots(s: s, ac: ac)
            Text(T(d, "Bu hafta \(s.weekDone)/\(d.wt) antrenman", "This week \(s.weekDone)/\(d.wt) workouts")).font(.system(size: 11)).foregroundStyle(.secondary)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          VStack(alignment: .leading, spacing: 6) {
            Text(T(d, "BESLENME", "NUTRITION")).font(.system(size: 10, weight: .bold)).foregroundStyle(ac)
            Text("\(s.kc)").font(.system(size: 22, weight: .bold)) + Text(" / \(d.goal) kcal").font(.system(size: 11)).foregroundColor(.secondary)
            Bar(value: Double(s.kc) / Double(max(d.goal, 1)), color: ac)
            Text("Protein \(s.pro)/\(d.proG) g").font(.system(size: 11)).foregroundStyle(.secondary).padding(.top, 4)
            Bar(value: Double(s.pro) / Double(max(d.proG, 1)), color: Color(hex: "#4f8fd8"))
            Spacer(minLength: 0)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
      default:
        VStack(alignment: .leading, spacing: 6) {
          WorkoutBlock(s: s, ac: ac)
          Spacer(minLength: 0)
          Text("\(s.kc) / \(d.goal) kcal").font(.system(size: 11, weight: .semibold))
          Bar(value: Double(s.kc) / Double(max(d.goal, 1)), color: ac)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    } else {
      switch family {
      case .accessoryCircular:
        Image(systemName: "figure.strengthtraining.traditional")
      case .accessoryInline:
        Text("Son Tekrar")
      default:
        EmptyView2().frame(maxWidth: .infinity, alignment: .leading)
      }
    }
  }
}

struct SonTekrarWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SonTekrarWidget", provider: Provider()) { entry in
      WidgetView(entry: entry)
    }
    .configurationDisplayName("Son Tekrar")
    .description(T(nil, "Bugünkü antrenmanın, kalorin ve haftalık ilerlemen.", "Today's workout, your calories and weekly progress."))
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}

@main
struct SonTekrarWidgets: WidgetBundle {
  var body: some Widget {
    SonTekrarWidget()
  }
}
