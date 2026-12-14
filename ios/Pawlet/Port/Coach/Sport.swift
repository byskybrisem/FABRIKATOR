import UIKit

// Sport.java: spor antrenmanı, süre ve tekrar sayacı (elle). Veriler cihazda, SharedPreferences "p" içinde.
// Context parametreleri düştü.

enum Sport {
    static let NAME = ["Squat", "Şınav", "Mekik", "Plank", "Lunge", "Burpee", "Jumping Jack", "Boks", "Yoga", "Pilates", "Koşu", "Yürüyüş", "Bisiklet", "İp atlama", "Esneme", "Dambıl", "Basketbol", "Futbol"]
    static let ICON = ["🏋", "💪", "🔥", "🧱", "🦵", "⚡", "✳", "🥊", "🧘", "🤸", "🏃", "🚶", "🚴", "🪢", "🙆", "🏋", "🏀", "⚽"]
    static let REPS = [true, true, true, false, true, true, true, true, false, false, true, false, false, true, false, true, false, false]
    static var active = -1, reps = 0
    static var startMs = 0, pausedMs = 0, pauseAt = 0
    static var paused = false

    static func start(_ i: Int) {
        active = i; reps = 0; startMs = JSys.currentTimeMillis(); pausedMs = 0; paused = false
        Coach.say(NAME[i] + " başladı. Hadi!", Voice.MOTIVE)
        Island.post("sport", Island.A_HAPPY, ICON[i] + " " + NAME[i], "Antrenman başladı", "0:00", 0xFF6FBF73, -1, 6 * 3600000, 0)
        Focus.kick()
    }
    static func elapsed() -> Int {
        if active < 0 { return 0 }
        let n = paused ? pauseAt : JSys.currentTimeMillis()
        return max(0, n - startMs - pausedMs)
    }
    static func togglePause() {
        if active < 0 { return }
        if paused { pausedMs += JSys.currentTimeMillis() - pauseAt; paused = false } else { pauseAt = JSys.currentTimeMillis(); paused = true }
    }
    static func rep() { if active >= 0 && !paused { reps += 1 } }
    static func fmt(_ ms: Int) -> String {
        let s = ms / 1000
        return "\(s / 60):" + (s % 60 < 10 ? "0" : "") + "\(s % 60)"
    }
    static func day() -> Int { JSys.currentTimeMillis() / 86400000 }
    static func finish() {
        if active < 0 { return }
        if let e = Island.cur, e.cat == "sport" { Island.dismiss() }
        let ms = elapsed()
        let min = max(ms >= 30000 ? 1 : 0, jround(Double(ms) / 60000.0))
        let sp = SharedPreferences.p
        let k = "sp_d_\(day())"
        sp.edit().putInt(k, sp.getInt(k, 0) + min).putString("sp_last", NAME[active]).putLong("sp_last_ms", ms)
            .putInt("sp_last_reps", reps).putLong("sp_last_at", JSys.currentTimeMillis()).apply()
        if min > 0 { Needs.addXp(Swift.min(30, 2 + min)); Quests.inc("sport") }
        Coach.say("Antrenman bitti. " + (REPS[active] && reps > 0 ? "\(reps) tekrar yaptın. " : "") + "Harika iş!", Voice.HEYECAN)
        Island.post("sport", Island.A_STAR, "Antrenman bitti", NAME[active] + (REPS[active] ? " · \(reps) tekrar" : ""), fmt(ms), 0xFF6FBF73, -1, 4000, 0)
        active = -1; paused = false
    }
    static func minutesOn(_ d: Int) -> Int { SharedPreferences.p.getInt("sp_d_\(d)", 0) }
    static func week() -> Int {
        var t = 0
        let d = day()
        for i in 0..<7 { t += minutesOn(d - i) }
        return t
    }
    static func last() -> String? {
        let sp = SharedPreferences.p
        let nn: String? = sp.getString("sp_last", nil)
        guard let n = nn else { return nil }
        let r = sp.getInt("sp_last_reps", 0)
        return n + " · " + fmt(sp.getLong("sp_last_ms", 0)) + (r > 0 ? " · \(r) tekrar" : "")
    }
}
