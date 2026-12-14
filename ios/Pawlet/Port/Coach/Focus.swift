import UIKit

// Focus.java: Pomodoro, odak ve mola sayacı. Adada canlı geri sayım gösterir. Spor sayacını da adada canlı tutar.
// Context (app) düştü: bitişte ödül/ses her zaman verilir.

enum Focus {
    static let h = Handler(Looper.getMainLooper())
    static var endAt = 0, total = 0
    static var brk = false

    static func running() -> Bool { endAt > JSys.currentTimeMillis() }
    static func left() -> Int { max(0, endAt - JSys.currentTimeMillis()) }
    static func start(_ min: Int, _ isBreak: Bool) {
        brk = isBreak; total = min * 60000; endAt = JSys.currentTimeMillis() + total
        Island.post("focus", isBreak ? Island.A_SLEEPY : Island.A_BELL, isBreak ? "Mola" : "Odaklanma", isBreak ? "Biraz dinlen" : "Telefonu bırak, işine odaklan",
                    Sport.fmt(total), 0xFF9FB4E8, 0, total + 1000, 0)
        kick()
    }
    static func stop() { endAt = 0; Ev() }
    private static func Ev() { if let e = Island.cur, e.cat == "focus" { Island.dismiss() } }

    static let tick: Runnable = Runnable {
        var again = false
        if Focus.endAt > 0 {
            if Focus.running() {
                Island.update("focus", nil, Sport.fmt(Focus.left()), 1 - CGFloat(Focus.left()) / CGFloat(max(1, Focus.total)))
                again = true
            } else {
                Focus.endAt = 0
                if !Focus.brk { Needs.addXp(10); Wellness.addFocus(Focus.total / 60000); Quests.inc("focus") }
                Coach.say(Focus.brk ? "Mola bitti. Hazırsan yeni tura başlayalım." : "Odak süresi tamam. Beş dakika mola ver.", Focus.brk ? Voice.MOTIVE : Voice.SAKIN)
                Island.post("focus", Island.A_STAR, Focus.brk ? "Mola bitti" : "Odak tamam!", Focus.brk ? "Hazırsan yeni tura başla" : "+10 XP · 5 dk mola ver", "✓", 0xFF8FD18A, 1, 6000, 0)
            }
        }
        if Sport.active >= 0 {
            Island.update("sport", Sport.REPS[Sport.active] ? "\(Sport.reps) tekrar" : (Sport.paused ? "Duraklatıldı" : "Devam ediyor"), Sport.fmt(Sport.elapsed()), -1)
            again = true
        }
        if again { Focus.h.postDelayed(Focus.tick, 1000) }
    }
    static func kick() { h.removeCallbacks(tick); h.post(tick) }
}
