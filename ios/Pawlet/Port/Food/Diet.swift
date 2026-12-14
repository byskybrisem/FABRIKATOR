import UIKit

/// Diet.java: beslenme: Mifflin-St Jeor ile günlük kalori, hedefe göre makrolar, su ve günlük kalori/su kaydı. Veriler cihazda.
/// Swift farkı: Context düştü; tüm metotlar parametresiz (sp() = SharedPreferences.p). Hesaplar Java float ile aynı sonuç için Float.
enum Diet {
    static var ACT = ["Hareketsiz", "Az hareketli", "Orta", "Çok hareketli", "Sporcu"]
    static var ACT_F: [CGFloat] = [1.2, 1.375, 1.55, 1.725, 1.9]
    static func sp() -> SharedPreferences { SharedPreferences.p }
    static func has() -> Bool { sp().getInt("d_kg", 0) > 0 }
    static func bmr() -> Int {
        let s = sp()
        let kg = Float(s.getInt("d_kg", 70)), cm = Float(s.getInt("d_cm", 170)), age = Float(s.getInt("d_age", 25))
        let sx: Float = s.getBoolean("d_male", true) ? 5 : -161
        let v: Float = 10 * kg + 6.25 * cm - 5 * age + sx
        return jround(CGFloat(v))
    }
    static func tdee() -> Int {
        let f = Float(ACT_F[max(0, min(4, sp().getInt("d_act", 2)))])
        return jround(CGFloat(Float(bmr()) * f))
    }
    static func goal() -> Int { sp().getInt("d_goal", Kb.lastGoal()) }
    /// hedef kalori: kilo verme -400, kas +300, diğerleri koruma
    static func target() -> Int {
        if Program.active() { return jround(CGFloat(Float(Program.kcal()) / 10)) * 10 }
        let g = goal(), t = tdee()
        return g == 0 ? max(bmr(), t - 400) : g == 1 ? t + 300 : g == 2 ? t + 150 : g == 3 ? t - 100 : t
    }
    static func protein() -> Int {
        if Program.active() { return Program.protein() }
        let kg = sp().getInt("d_kg", 70)
        let g = goal()
        let m: Float = g == 1 ? 1.8 : g == 0 ? 1.6 : g == 2 ? 1.5 : g == 3 ? 1.2 : 1.3
        return jround(CGFloat(Float(kg) * m))
    }
    /// yağ payı amaca göre: kondisyonda karbonhidrat ağırlıklı, kas için orta, esneklik/sağlıkta dengeli
    static var FAT: [CGFloat] = [0.28, 0.25, 0.22, 0.30, 0.30]
    static func fat() -> Int {
        let f = Float(FAT[Program.active() ? 0 : max(0, min(4, goal()))])
        return jround(CGFloat(Float(target()) * f / 9))
    }
    static func carb() -> Int { max(0, jround(CGFloat(Float(target() - protein() * 4 - fat() * 9) / 4))) }
    static func waterMl() -> Int { sp().getBoolean("d_male", true) ? 2500 : 2000 }
    static func k(_ n: String) -> String { n + "_\(Sport.day())" }
    static func manual() -> Int { sp().getInt(k("d_kcal"), 0) }
    static func eaten() -> Int { manual() + Food.logged() }
    static func glasses() -> Int { sp().getInt(k("d_wat"), 0) }
    static func addKcal(_ n: Int) { sp().edit().putInt(k("d_kcal"), max(0, manual() + n)).apply() }
    static func addGlass(_ n: Int) {
        sp().edit().putInt(k("d_wat"), max(0, glasses() + n)).apply()
        if n > 0 { Quests.inc("water") }
    }
    static func bmi() -> String {
        let s = sp()
        let m = Float(s.getInt("d_cm", 170)) / 100
        let b = Float(s.getInt("d_kg", 70)) / (m * m)
        let t = b < 18.5 ? "zayıf" : b < 25 ? "normal" : b < 30 ? "fazla kilolu" : "obez"
        return String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), Double(b)) + " (" + t + ")"
    }
    static func summary() -> String {
        if !has() { return "beslenme profili yok" }
        let lg = Food.log()
        var b: String = "hedef " + Kb.GOAL[goal()]
        b += ", günlük \(target()) kcal, protein \(protein()) g, bugün \(eaten()) kcal ve \(glasses()) bardak su"
        if !lg.isEmpty { b += ", bugün yenenler: " + Food.planText(lg) }
        b += "; " + Wellness.summary()
        return b
    }
}
