import UIKit
import HealthKit

// Health.java: Health Connect → HealthKit. Günlük adım ve uyku (yalnız okuma), son 7 gün; veriler cihazda kalır. Lite'ta açık.
// Farklar: izin isteği HKHealthStore.requestAuthorization; sonuç MainActivity.onRequestPermissionsResult(REQ,…) ile
// Android'deki gibi bildirilir. HealthKit okuma reddini gizlediği için granted() = izin penceresi gösterildi ("hk_ok").
// Uyku: dün 18:00 → bugün 14:00 arası "uykuda" örnekleri (çakışmalar birleştirilir; hiç yoksa "yatakta").
// Kart metinlerinde "Health Connect" → "Apple Sağlık".

enum Health {
    static let P_STEPS = "android.permission.health.READ_STEPS", P_SLEEP = "android.permission.health.READ_SLEEP"
    static let REQ = 4731
    static let store = HKHealthStore()
    static func sp() -> SharedPreferences { SharedPreferences.p }
    static func supported() -> Bool { HKHealthStore.isHealthDataAvailable() }
    static func granted() -> Bool { supported() && sp().getBoolean("hk_ok", false) }
    static func sleepOk() -> Bool { supported() && sp().getBoolean("hk_ok", false) }
    static func types() -> Set<HKObjectType> {
        var s = Set<HKObjectType>()
        if let t = HKObjectType.quantityType(forIdentifier: .stepCount) { s.insert(t) }
        if let t = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { s.insert(t) }
        return s
    }
    static func connect(_ a: MainActivity) {
        if !supported() { a.toast("Apple Sağlık bu cihazda kullanılamıyor"); return }
        store.requestAuthorization(toShare: nil, read: types()) { ok, _ in
            DispatchQueue.main.async {
                if ok { sp().edit().putBoolean("hk_ok", true).apply() }
                let r = ok ? 0 : -1
                a.onRequestPermissionsResult(REQ, [P_STEPS, P_SLEEP], [r, r])
            }
        }
    }
    static func steps(_ day: Int) -> Int { sp().getInt("hc_steps_\(day)", -1) }
    static func sleep(_ day: Int) -> CGFloat { sp().getFloat("hc_sleep_\(day)", -1) }
    static func avgSteps() -> Int {
        let d = Sport.day()
        var s = 0, k = 0
        for i in 1...7 { let v = steps(d - i); if v > 0 { s += v; k += 1 } }
        return k == 0 ? 0 : s / k
    }
    static func avgSleep() -> CGFloat {
        let d = Sport.day()
        var s: CGFloat = 0
        var k = 0
        for i in 0..<7 { let v = sleep(d - i); if v > 0 { s += v; k += 1 } }
        return k == 0 ? 0 : s / CGFloat(k)
    }

    /** son 7 günü okuyup önbelleğe yazar; bitince done çalışır (ana iş parçacığında) */
    static func sync(_ done: (() -> Void)?) {
        if !granted() { done?(); return }
        guard let stepT = HKObjectType.quantityType(forIdentifier: .stepCount),
              let sleepT = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { done?(); return }
        let cal = Calendar.current
        let today = cal.startOfDay(for: Date())
        var left = 8
        let fin: () -> Void = {
            left -= 1
            if left == 0 {
                sp().edit().putLong("hc_sync", JSys.currentTimeMillis()).apply()
                done?()
            }
        }
        for i in 0..<7 {
            let dd = cal.date(byAdding: .day, value: -i, to: today) ?? today
            let dayIdx = Sport.day() - i
            let end = i == 0 ? Date() : (cal.date(byAdding: .day, value: 1, to: dd) ?? Date())
            let pr = HKQuery.predicateForSamples(withStart: dd, end: end, options: .strictStartDate)
            let q = HKStatisticsQuery(quantityType: stepT, quantitySamplePredicate: pr, options: .cumulativeSum) { _, r, _ in
                let v = r?.sumQuantity()?.doubleValue(for: HKUnit.count())
                DispatchQueue.main.async {
                    if let v = v { sp().edit().putInt("hc_steps_\(dayIdx)", Int(v)).apply() }
                    fin()
                }
            }
            store.execute(q)
        }
        // uyku: dün 18:00 → bugün 14:00 arası, bugünün kaydı olarak
        if sleepOk() {
            let yest = cal.date(byAdding: .day, value: -1, to: today) ?? today
            let st = cal.date(bySettingHour: 18, minute: 0, second: 0, of: yest) ?? yest
            let en = cal.date(bySettingHour: 14, minute: 0, second: 0, of: today) ?? today
            let d0 = Sport.day()
            let pr = HKQuery.predicateForSamples(withStart: st, end: en, options: [])
            let q = HKSampleQuery(sampleType: sleepT, predicate: pr, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                let cs = (res ?? []).compactMap { $0 as? HKCategorySample }
                let asleep = Set(HKCategoryValueSleepAnalysis.allAsleepValues.map { $0.rawValue })
                var sec = total(cs.filter { asleep.contains($0.value) }, st, en)
                if sec <= 0 { sec = total(cs.filter { $0.value == HKCategoryValueSleepAnalysis.inBed.rawValue }, st, en) }
                DispatchQueue.main.async {
                    if sec > 0 { sp().edit().putFloat("hc_sleep_\(d0)", CGFloat(sec / 3600)).apply() }
                    fin()
                }
            }
            store.execute(q)
        } else {
            fin()
        }
    }
    /** örneklerin [st,en] içinde kalan, çakışmaları birleştirilmiş toplam süresi (sn) */
    private static func total(_ cs: [HKCategorySample], _ st: Date, _ en: Date) -> Double {
        let iv = cs.map { (max($0.startDate, st), min($0.endDate, en)) }.filter { $0.0 < $0.1 }.sorted { $0.0 < $1.0 }
        var sum = 0.0
        var cur: (Date, Date)? = nil
        for x in iv {
            if let c = cur, x.0 <= c.1 {
                cur = (c.0, max(c.1, x.1))
            } else {
                if let c = cur { sum += c.1.timeIntervalSince(c.0) }
                cur = x
            }
        }
        if let c = cur { sum += c.1.timeIntervalSince(c.0) }
        return sum
    }

    /** Java String.format(tr,"%,d").replace(',','.') */
    static func grp(_ n: Int) -> String {
        let s = String(abs(n))
        var out = ""
        for (i, ch) in s.enumerated() {
            if i > 0 && (s.count - i) % 3 == 0 { out.append(".") }
            out.append(ch)
        }
        return (n < 0 ? "-" : "") + out
    }

    /** Ana sayfa / Spor için kısa kart */
    static func card(_ a: MainActivity, _ into: LinearLayout) {
        let c = Ui.card("❤️ Adım ve uyku")
        if !supported() {
            c.addView(Pages.line(a, "Apple Sağlık bu cihazda kullanılamıyor.", 12.5, Ui.SUB, false))
            into.addView(c, Pages.cardLp())
            return
        }
        if !granted() {
            c.addView(Pages.line(a, "Telefonundaki adım ve uyku verilerini Apple Sağlık'tan okuyalım; koç planını buna göre ayarlar. Veriler cihazından çıkmaz.", 13, Ui.SUB, false))
            c.addView(Ui.primary("Apple Sağlık'a bağlan", { connect(a) }))
            into.addView(c, Pages.cardLp())
            return
        }
        let d = Sport.day()
        let st = steps(d)
        let sl = sleep(d)
        c.addView(Pages.line(a, "👣 Bugün " + (st < 0 ? "—" : grp(st)) + " adım · 😴 Dün gece " + (sl < 0 ? "—" : Food.fmt(CGFloat(jround(sl * 10)) / 10) + " saat"), 15, Ui.TEXT, true))
        let av = avgSteps()
        if av > 0 {
            c.addView(Pages.line(a, "Son 7 gün ortalaması: \(av) adım" + (avgSleep() > 0 ? " · " + Food.fmt(CGFloat(jround(avgSleep() * 10)) / 10) + " saat uyku" : ""), 12.5, Ui.SUB, false))
        }
        if JSys.currentTimeMillis() - sp().getLong("hc_sync", 0) > 15 * 60000 {
            sync({ if a.curTab == Pages.SPORT { a.render() } })
        }
        into.addView(c, Pages.cardLp())
    }
    static func ctx() -> String {
        if !granted() { return "" }
        let st = steps(Sport.day())
        let sl = sleep(Sport.day())
        return (st >= 0 ? " bugün \(st) adım," : "") + (sl > 0 ? " dün gece " + Food.fmt(CGFloat(jround(sl * 10)) / 10) + " saat uyku," : "")
    }
}
