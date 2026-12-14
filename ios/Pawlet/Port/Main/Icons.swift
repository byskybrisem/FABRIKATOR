import UIKit

// Icons.java: ana ekran simgesini seçilen hayvana göre değiştirir (6 hazır simge).
// iOS farkı: activity-alias yerine UIApplication.setAlternateIconName("L<s>"). Simge yalnız Info.plist'te
// CFBundleIcons > CFBundleAlternateIcons altında "L<s>" tanımlıysa değiştirilir; 0 = ana simge.
// iOS arka plandayken simge değişimini reddedebilir; hata Crash.log'a yazılır.

enum Icons {
    static func apply() {
        let sp = SharedPreferences.p
        var s = sp.getBoolean("iconPet", true) ? sp.getInt("species", 0) : 0
        if s < 0 || s > 5 || !Store.has("sp_\(s)") { s = 0 }
        if sp.getInt("iconCur", 0) == s { return }
        let app = UIApplication.shared
        if !app.supportsAlternateIcons { return }
        let name: String? = s == 0 ? nil : "L\(s)"
        if let n = name, !declared(n) { return }
        let target = s
        app.setAlternateIconName(name) { err in
            if let err = err { Crash.log("simge", err) } else { SharedPreferences.p.edit().putInt("iconCur", target).apply() }
        }
    }

    private static func declared(_ n: String) -> Bool {
        guard let icons = Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any],
              let alt = icons["CFBundleAlternateIcons"] as? [String: Any] else { return false }
        return alt[n] != nil
    }
}
