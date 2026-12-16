import UIKit
import ActivityKit
import UserNotifications
import WidgetKit

/// Android NativeIsland karşılığı: yerel ada = iOS Canlı Etkinlik (Dynamic Island + kilit ekranı).
/// Android'deki bildirim kanalı ve Intent iOS'ta yok; settings() uygulama ayarlarını açar.
/// Farklar: supported() bildirim iznini şart koşmaz (Canlı Etkinlik izinsiz çalışır);
/// süreli olaylar (şarj dışı) Android'deki setTimeoutAfter gibi max(4 sn, süre+2 sn) sonra kapanır
/// (uygulama askıdaysa ilk açılışta). Bildirimin küçük ikonu yerine hayvan başı resmi gösterilir.
/// `Activity` modülde Android Activity sınıfı olduğu için her yerde `ActivityKit.Activity` yazılır.
enum NativeIsland {
    static let CH = "island_live"
    static let ID = 4711

    private static var notifCache = false
    private static var endWork: DispatchWorkItem?

    /// Bildirim izni (önbellekten; her çağrıda arka planda yenilenir)
    static func notifAllowed() -> Bool {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            let ok = s.authorizationStatus == .authorized || s.authorizationStatus == .provisional
                || s.authorizationStatus == .ephemeral
            DispatchQueue.main.async { NativeIsland.notifCache = ok }
        }
        return notifCache
    }

    /// iOS 17'de Canlı Etkinlik API'si her zaman var (Android: Android 16+)
    static func promotedApi() -> Bool { true }

    /// Kullanıcı Canlı Etkinliklere izin veriyor mu
    static func canPromote() -> Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    static func supported() -> Bool { canPromote() }

    /// Android channel(): iOS'ta kanal yok
    static func channel() {}

    static func show(_ e: Island.Ev) {
        if !canPromote() { return }
        // olaydaki yüz ifadesiyle küçük baş resmi (IslandArt.expanded ile aynı göz/ağız)
        var eye = 3, mouth = 0
        switch e.anim {
        case Island.A_EAT: eye = 0; mouth = 1
        case Island.A_HUNGRY: eye = 2
        case Island.A_HAPPY, Island.A_COIN, Island.A_STAR: eye = 3; mouth = 1
        case Island.A_BELL: eye = 3
        case Island.A_SLEEPY: eye = 1
        default: eye = 3
        }
        CatWidget.head(eye, mouth)
        let st = Mood.get()
        let state = PawletActivityAttributes.ContentState(
            cat: e.cat, title: e.title, sub: e.sub, right: e.right, color: e.color,
            progress: Double(e.progress), anim: e.anim, mood: st, moodText: Mood.TXT[st], moodColor: Mood.COL[st],
            at: JSys.currentTimeMillis())
        let ongoing = e.cat == "charge" || e.cat == IDLE
        let timeout = ongoing ? 0 : max(4000, e.dur + 2000)
        let stale: Date? = ongoing ? nil : Date().addingTimeInterval(Double(timeout) / 1000)
        let content = ActivityContent(state: state, staleDate: stale, relevanceScore: e.cat == IDLE ? 50 : 100)
        endWork?.cancel(); endWork = nil
        Task { @MainActor in
            do {
                let list = ActivityKit.Activity<PawletActivityAttributes>.activities
                if let a = list.first {
                    await a.update(content)
                    for extra in list.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
                } else {
                    _ = try ActivityKit.Activity<PawletActivityAttributes>.request(
                        attributes: PawletActivityAttributes(), content: content, pushType: nil)
                }
            } catch {
                Crash.log("yerel ada", error)
            }
        }
        if timeout > 0 {
            let w = DispatchWorkItem { NativeIsland.endWork = nil; NativeIsland.idle(true) }
            endWork = w
            DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(timeout), execute: w)
        }
    }

    /// iOS farkı: Android'de ada kaplaması uygulama dışında da hep görünür. iOS'ta bunun karşılığı,
    /// olay yokken de açık kalan "dostun" Canlı Etkinliği (ruh hali + baş). Olay bitince buna döner.
    /// Başlatma yalnız uygulama öndeyken olur; arka planda yalnız güncellenir.
    static let IDLE = "mood"
    private static var lastIdle = -1
    static func idleOn() -> Bool {
        let m = Island.mode()
        return Island.on() && canPromote() && (m == 0 || m == 2 || m == 3)
    }
    static func idle(_ force: Bool = false) {
        if !idleOn() {
            if lastIdle >= 0 || !ActivityKit.Activity<PawletActivityAttributes>.activities.isEmpty { lastIdle = -1; cancel() }
            return
        }
        if endWork != nil { return }   // bir olay gösteriliyor; bitince buraya dönülür
        if let c = Island.cur, c.cat == "charge", Mood.charging() { return }   // şarj etkinliği sürüyor
        let st = Mood.get()
        let none = ActivityKit.Activity<PawletActivityAttributes>.activities.isEmpty
        if !force && st == lastIdle && !none { return }
        lastIdle = st
        let sp = SharedPreferences.p
        let name = sp.getString("pet_name", "") ?? ""
        let spc = sp.getInt("species", 0)
        let e = Island.Ev()
        e.cat = IDLE
        e.title = name.isEmpty ? Toon.SPECIES[max(0, min(Toon.SPECIES.count - 1, spc))] : name
        let u = Mood.until(st)
        e.sub = Mood.TXT[st] + (u.isEmpty ? "" : " · " + u)
        e.right = ""
        e.color = Mood.COL[st]; e.progress = -1; e.dur = 0
        switch st {
        case 0, 5, 6: e.anim = Island.A_SLEEPY
        case 2: e.anim = Island.A_EAT
        case 3: e.anim = Island.A_HAPPY
        case 4, 7: e.anim = Island.A_HUNGRY
        default: e.anim = Island.A_BELL
        }
        show(e)
    }

    /// şarj çıkarıldı gibi süreli olmayan olay bitti: dostun etkinliğine dön
    static func endEvent() { endWork?.cancel(); endWork = nil; idle(true) }

    static func cancel() {
        endWork?.cancel(); endWork = nil
        Task {
            for a in ActivityKit.Activity<PawletActivityAttributes>.activities {
                await a.end(nil, dismissalPolicy: .immediate)
            }
        }
    }

    /// Uygulamanın iOS ayarlarını açar (Canlı Etkinlik ve bildirim izinleri orada)
    static func settings() {
        guard let u = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(u)
    }
}

/// Android CatWidget karşılığı. Android'deki gibi kartın tamamı (arka plan, hayvan, ruh hali,
/// ihtiyaç çubukları) tek resim olarak çizilir; widget uzantısı bu PNG'yi fitCenter gösterir.
/// Farklar: resim App Group klasörüne yazılır ve WidgetCenter yenilenir (RemoteViews yok);
/// Instagram/TikTok satırı yok (iOS'ta kullanım sayacı yok); widget eklenmemiş olsa da çizilir
/// (iOS'ta widget eklenince uygulamayı uyandıramaz); 1.5x piksel çizilir.
enum CatWidget {
    static func refresh() {
        let b = art(720, 330)
        write(b, PawletShared.widgetFile)
        SharedPreferences.p.edit().putLong(PawletShared.K_AT, JSys.currentTimeMillis()).apply()
        WidgetCenter.shared.reloadTimelines(ofKind: PawletShared.widgetKind)
    }

    static func art(_ W: Int, _ H: Int) -> Bitmap {
        let S: CGFloat = 1.5
        let b = Bitmap.createBitmap(ji(CGFloat(W) * S), ji(CGFloat(H) * S), .ARGB_8888)
        let k = Canvas(b)
        k.scale(S, S)
        let Wf = CGFloat(W), Hf = CGFloat(H)
        let p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.setColor(0xF2151518); k.drawRoundRect(0, 0, Wf, Hf, 44, 44, p)
        p.setStyle(.STROKE); p.setStrokeWidth(2); p.setColor(0xFF26262B); k.drawRoundRect(1, 1, Wf - 1, Hf - 1, 44, 44, p)
        p.setStyle(.FILL)
        let st = Mood.get()
        let ps = Toon.pose(1.2, Mood.asleep(st) ? 1 : st == 5 ? 2 : st == 3 ? 3 : 0, st == 4 ? 1 : 0, 0)
        ps.lie = Mood.asleep(st)
        ps.shadow = false
        p.setColor(0xFF0F0F12); k.drawCircle(146, Hf / 2 + 6, 124, p)
        Pet.draw(k, 146, Hf / 2 + 102, Pet.pixel() ? 220 : 212, ps)
        if Mood.asleep(st) {
            p.setColor(0xFFA8B8D0); p.setTextSize(30); k.drawText("z", 236, Hf / 2 - 60, p)
            p.setTextSize(22); k.drawText("z", 258, Hf / 2 - 88, p)
        }
        p.setTextSize(22); p.setColor(0xFF8A8A93); p.setTypeface(Typeface.DEFAULT)
        let x: CGFloat = 300
        k.drawText("PAWLET", x, 58, p)
        p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); p.setTextSize(44); p.setColor(Mood.COL[st])
        k.drawText(Mood.TXT[st], x, 108, p)
        p.setTypeface(Typeface.DEFAULT); p.setTextSize(22); p.setColor(0xFF8A8A93)
        let u = Mood.until(st)
        k.drawText((u.isEmpty ? "" : u + " · ") + "pil %\(Mood.bat())", x, 142, p)
        let nm = ["Tokluk", "Neşe", "Enerji"]
        let v: [CGFloat] = [Needs.food, Needs.fun, Needs.energy]
        var y: CGFloat = 184
        for i in 0..<3 {
            p.setColor(0xFF8A8A93); p.setTextSize(20); k.drawText(nm[i], x, y, p)
            let bx = x + 90, bw = Wf - 36 - bx
            p.setColor(0xFF24242A); k.drawRoundRect(bx, y - 12, bx + bw, y - 2, 5, 5, p)
            p.setColor(Needs.color(v[i])); k.drawRoundRect(bx, y - 12, bx + max(10, bw * v[i] / 100), y - 2, 5, 5, p)
            y += 32
        }
        // Android: "Instagram N Reels · TikTok N video" satırı (y+8). iOS'ta kullanım sayacı yok.
        return b
    }

    /// Canlı Etkinlik için küçük baş (PetView.drawPill'deki baş çizimi, H = 60)
    static func head(_ eye: Int, _ mouth: Int) {
        let S: CGFloat = 2, H: CGFloat = 60
        let b = Bitmap.createBitmap(ji(H * S), ji(H * S), .ARGB_8888)
        let k = Canvas(b)
        k.scale(S, S)
        let sz = H * 0.94
        let ps = Toon.pose(1.2, eye, mouth, 0)
        ps.head = true
        ps.shadow = false
        Pet.draw(k, H / 2, H / 2 + sz * 0.49, Pet.pixel() ? sz * 1.05 : sz, ps)
        write(b, PawletShared.headFile)
    }

    private static func write(_ b: Bitmap, _ name: String) {
        guard let url = PawletShared.fileURL(name), let data = b.uiImage()?.pngData() else { return }
        do { try data.write(to: url, options: .atomic) } catch { Crash.log("widget", error) }
    }
}
