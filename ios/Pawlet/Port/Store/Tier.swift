import UIKit
import Security

/// Tier.java: üyelik katmanları Lite (ücretsiz, süre sınırlı) · Pro · Max · Ultra. İlk 3 gün deneme: Pro özellikleri açık,
/// kullanım süreleri Lite sınırlarında.
/// iOS farkları:
/// - Abonelikler App Store'dan (StoreKit 2, bkz. Billing). SKU dizisi Android adlarını korur (pawlet_pro…); iOS ürün kimliği
///   SKU + "_aylik" / "_yillik" (Billing.pid). Yerel "subs" kümesi de Android SKU adlarıyla tutulur, get() aynen çalışır.
/// - BuildConfig yok: PACK_SERVER ve ENT_PUBKEY build.gradle'daki değerlerle sabit (ENT_PUBKEY şu an boş → yerel mod).
///   verified() = Guard.on() (PACK_SERVER dolu) && ENT_PUBKEY dolu. Doğrulamalı modda /entitlement JWT'si Security ile
///   RS256 doğrulanır, "pkg" paket adı (iOS'ta bundle id, Android ile aynı com.pawlet.islandpet) ve en fazla 14 gün önbellek.
/// - Integer.MAX_VALUE → INF (2147483647); Java'nın "sınırsız" denetimi aynı kalır.
/// - paywall alt notu App Store'a göre yazıldı ve App Store kuralı gereği "Satın alımları geri yükle" düğmesi eklendi.
enum Tier {
    static var NAME = ["Lite", "Pro", "Max", "Ultra"]
    static var SKU: [String?] = [nil, "pawlet_pro", "pawlet_max", "pawlet_ultra"]
    static var ICON = ["🌱", "⭐", "💎", "👑"]
    static var MONTH = [0, 199, 299, 399], YEAR = [0, 1990, 2990, 3990]
    static var COLOR = [0xFF8FB996, 0xFFF28C38, 0xFF7FA7C9, 0xFFF2C14E]
    static var FEAT: [[String]] = [
        ["Pawlet Lite yapay zekâ ve 1 uzman koç", "Kamera: günde 15 dk, haftada 60 dk", "Sohbet: günde 30 dk, haftada 90 dk", "Reklamlı, animasyonsuz"],
        ["Reklamsız, sınırsız kamera ve sohbet", "Tüm uzman koçlar", "Pawlet Pro yapay zekâ", "Tüm ada animasyonları ve sesli koç"],
        ["Pro'daki her şey", "Fotoğrafından piksel dost", "Tüm eşyalar, temalar ve ortamlar", "Yeni koçlara erken erişim"],
        ["Max'taki her şey", "Sunucu sürümüne ilk erişim (3 ay içinde)", "En büyük Pawlet modeli", "Öncelikli destek"]]
    static let CAM_DAY = 15, CAM_WEEK = 60, CHAT_DAY = 30, CHAT_WEEK = 90
    static let INF = 2147483647
    /// build.gradle BuildConfig.PACK_SERVER / ENT_PUBKEY ile aynı (ENT_PUBKEY: X.509 SubjectPublicKeyInfo, Base64)
    static let PACK_SERVER = "https://pawlet-packs.pawlet.workers.dev"
    static let ENT_PUBKEY = ""
    static let DAY = 86400000

    static func sp() -> SharedPreferences { SharedPreferences.p }
    /// sunucu-doğrulamalı mod açık mı: paket sunucusu + gömülü public key varsa katman yalnızca imzalı entitlement'tan okunur
    static func verified() -> Bool { !PACK_SERVER.isEmpty && !ENT_PUBKEY.isEmpty }
    static func get() -> Int {
        if verified() { // yerel 'subs'/'premium' güvenilmez; yalnızca sunucunun imzaladığı katman geçerli (en fazla 14 gün çevrimdışı)
            return JSys.currentTimeMillis() < sp().getLong("ent_until", 0) ? sp().getInt("ent_tier", 0) : 0
        }
        let s = sp().getStringSet("subs", Set<String>())
        for i in stride(from: 3, through: 1, by: -1) { if let k = SKU[i], s.contains(k) { return i } }
        if sp().getBoolean("premium", false) || s.contains("cat_all") { return 1 }
        return 0
    }
    /// sunucudan imzalı katmanı doğrula ve önbelleğe al; imza/paket tutmazsa hiçbir şey yazma. Arka planda çalışır.
    static func verify() {
        if !verified() { return }
        guard let pr = Billing.tierProof() else { return }
        Task.detached {
            if let jwt = await Billing.entitlement(pr[0], pr[1]) { Tier.accept(jwt) }
        }
    }
    /// JWT (RS256) imzasını ENT_PUBKEY ile doğrular; geçerliyse ent_tier / ent_until yazar
    static func accept(_ jwt: String) {
        let pt = jwt.components(separatedBy: ".")
        if pt.count != 3 { return }
        guard let key = rsaKey(ENT_PUBKEY), let sig = b64url(pt[2]), let body = b64url(pt[1]) else { return }
        let signed = Data((pt[0] + "." + pt[1]).utf8)
        var err: Unmanaged<CFError>?
        if !SecKeyVerifySignature(key, .rsaSignatureMessagePKCS1v15SHA256, signed as CFData, sig as CFData, &err) { return }
        guard let o = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] else { return }
        let pkg = Bundle.main.bundleIdentifier ?? "com.pawlet.islandpet"
        if (o["pkg"] as? String) != pkg { return }
        let t = (o["tier"] as? NSNumber)?.intValue ?? 0
        let now = JSys.currentTimeMillis()
        var exp = ((o["exp"] as? NSNumber)?.intValue ?? 0) * 1000
        exp = min(exp, now + 14 * DAY)
        if t >= 1 && exp > now { sp().edit().putInt("ent_tier", t).putLong("ent_until", exp).apply() }
    }
    static func b64url(_ s: String) -> Data? {
        var t = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while t.count % 4 != 0 { t += "=" }
        return Data(base64Encoded: t)
    }
    /// X.509 SubjectPublicKeyInfo (Android X509EncodedKeySpec) ya da PKCS#1 → SecKey
    static func rsaKey(_ b64: String) -> SecKey? {
        guard let d = Data(base64Encoded: b64, options: .ignoreUnknownCharacters), !d.isEmpty else { return nil }
        let bytes = [UInt8](d)
        let pkcs1 = spkiToPkcs1(bytes) ?? bytes
        let attrs: [String: Any] = [kSecAttrKeyType as String: kSecAttrKeyTypeRSA, kSecAttrKeyClass as String: kSecAttrKeyClassPublic]
        var err: Unmanaged<CFError>?
        return SecKeyCreateWithData(Data(pkcs1) as CFData, attrs as CFDictionary, &err)
    }
    struct Tlv { let tag: Int, len: Int, start: Int }
    static func tlv(_ b: [UInt8], _ at: Int) -> Tlv? {
        if at < 0 || at + 2 > b.count { return nil }
        let tag = Int(b[at])
        var len = Int(b[at + 1]), s = at + 2
        if len & 0x80 != 0 {
            let n = len & 0x7F
            if n == 0 || n > 4 || s + n > b.count { return nil }
            len = 0
            for k in 0..<n { len = (len << 8) | Int(b[s + k]) }
            s += n
        }
        if s + len > b.count { return nil }
        return Tlv(tag: tag, len: len, start: s)
    }
    /// SEQUENCE { SEQUENCE { OID, NULL }, BIT STRING { 0, RSAPublicKey } } → RSAPublicKey
    static func spkiToPkcs1(_ b: [UInt8]) -> [UInt8]? {
        guard let outer = tlv(b, 0), outer.tag == 0x30 else { return nil }
        guard let alg = tlv(b, outer.start), alg.tag == 0x30 else { return nil }
        guard let bits = tlv(b, alg.start + alg.len), bits.tag == 0x03, bits.len > 1, b[bits.start] == 0 else { return nil }
        return Array(b[(bits.start + 1)..<(bits.start + bits.len)])
    }

    static func paid() -> Bool { get() >= 1 }
    static func first() -> Int {
        var f = sp().getLong("first_open", 0)
        if f == 0 { f = JSys.currentTimeMillis(); sp().edit().putLong("first_open", f).apply() }
        return f
    }
    static func trial() -> Bool { !verified() && !paid() && JSys.currentTimeMillis() - first() < 3 * DAY }
    static func trialDaysLeft() -> Int {
        Int(max(0, ceil(Double(3 * DAY - (JSys.currentTimeMillis() - first())) / 86400000.0)))
    }
    /// özellik açık mı: Pro özellikleri denemede de açık. Yerel-saat denemesi yalnızca sunucusuz (yerel) modda.
    static func at(_ t: Int) -> Bool { get() >= t || (t == 1 && !verified() && trial()) }

    // ---------- süre sınırları (saniye)
    static func k(_ kind: String, _ d: Int) -> String { "use_" + kind + "_\(d)" }
    static func usedDay(_ kind: String) -> Int { sp().getInt(k(kind, Sport.day()), 0) }
    static func usedWeek(_ kind: String) -> Int {
        var t = 0; let d = Sport.day()
        for i in 0..<7 { t += sp().getInt(k(kind, d - i), 0) }
        return t
    }
    static func add(_ kind: String, _ sec: Int) {
        if sec <= 0 || sec > 6 * 3600 { return }
        let key = k(kind, Sport.day()); sp().edit().putInt(key, sp().getInt(key, 0) + sec).apply()
    }
    /// kalan saniye; ücretli üyelikte sınırsız (INF)
    static func left(_ kind: String) -> Int {
        if paid() { return INF }
        let dl = (kind == "cam" ? CAM_DAY : CHAT_DAY) * 60, wl = (kind == "cam" ? CAM_WEEK : CHAT_WEEK) * 60
        return max(0, min(dl - usedDay(kind), wl - usedWeek(kind)))
    }
    static func allow(_ kind: String) -> Bool { left(kind) > 0 }
    static var chatStart = 0
    static func enterChat() { if chatStart == 0 { chatStart = JSys.currentTimeMillis() } }
    static func leaveChat() { if chatStart > 0 { add("chat", (JSys.currentTimeMillis() - chatStart) / 1000); chatStart = 0 } }
    static func fmt(_ sec: Int) -> String { sec == INF ? "sınırsız" : "\(sec / 60) dk" }

    /// String.format(new Locale("tr"),"%,d",n).replace(',','.') → binlik ayıracı nokta
    static func grp(_ n: Int) -> String {
        var s = String(abs(n)), out = ""
        while s.count > 3 { out = "." + String(s.suffix(3)) + out; s = String(s.dropLast(3)) }
        return (n < 0 ? "-" : "") + s + out
    }

    // ---------- fiyat listesi
    static var yearly = true
    static func paywall(_ a: MainActivity, _ reason: String?) {
        let root = Ui.col(); Ui.edge(root)
        var d: Dialog? = nil
        let sv = ScrollView(); let l = Ui.col(); l.setPadding(Ui.dp(16), Ui.dp(12), Ui.dp(16), Ui.dp(24)); sv.addView(l); root.addView(sv, LinearLayout.LayoutParams(-1, 0, 1))
        let hd = Ui.row(); let t = Ui.text("Pawlet üyelikleri", 24, Ui.TEXT, true); hd.addView(t, LinearLayout.LayoutParams(0, -2, 1)); hd.addView(Ui.btn("✕", { d?.dismiss() })); l.addView(hd)
        if let rs = reason {
            let r = Ui.text(rs, 14, Ui.TEXT, false); r.setBackground(Ui.bg(Ui.TILE, 0, 14)); r.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
            let rl = LinearLayout.LayoutParams(-1, -2); rl.topMargin = Ui.dp(10); l.addView(r, rl)
        }
        let cur = get()
        l.addView(Onboard.lbl("Şu anki planın: " + ICON[cur] + " " + NAME[cur] + (trial() ? " · deneme (\(trialDaysLeft()) gün kaldı)" : "")))
        let seg = Ui.row(); let mo = Recipes.chip("Aylık", !yearly), ye = Recipes.chip("Yıllık · 2 ay bedava", yearly); mo.setGravity(Gravity.CENTER); ye.setGravity(Gravity.CENTER)
        mo.setOnClickListener { Tier.yearly = false; d?.dismiss(); Tier.paywall(a, reason) }
        ye.setOnClickListener { Tier.yearly = true; d?.dismiss(); Tier.paywall(a, reason) }
        seg.addView(mo, a.wlp(0)); seg.addView(ye, a.wlp(1)); l.addView(seg)
        let bl = Billing.get()
        for i in 0..<4 {
            let k = i; let c = Ui.col(); let on = i == cur
            c.setBackground(Ui.bg2(Ui.CARD, on ? COLOR[i] : Ui.LINE, 20, on ? 2.5 : 1.5)); c.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14))
            let h = Ui.row(); h.addView(Ui.text(ICON[i] + " Pawlet " + NAME[i], 19, Ui.TEXT, true), LinearLayout.LayoutParams(0, -2, 1))
            var pr: String
            if let p = i == 0 ? "Ücretsiz" : bl.tierPrice(SKU[i], yearly) { pr = p + (yearly ? "/yıl" : "/ay") }
            else { pr = yearly ? grp(YEAR[i]) + " TL/yıl" : "\(MONTH[i]) TL/ay" }
            let p = Ui.text(pr, 15, COLOR[i], true); h.addView(p); c.addView(h)
            if i > 0 && yearly { c.addView(Ui.text("2 ay bedava · aylık \(jround(CGFloat(YEAR[i]) / 12)) TL'ye gelir", 11.5, Ui.SUB, false)) }
            if i == 1 {
                let b = Ui.text("EN POPÜLER", 10.5, 0xFF1E1612, true); b.setBackground(Ui.bg(COLOR[1], 0, 8)); b.setPadding(Ui.dp(8), Ui.dp(2), Ui.dp(8), Ui.dp(2))
                let bl2 = LinearLayout.LayoutParams(-2, -2); bl2.topMargin = Ui.dp(4); c.addView(b, bl2)
            }
            for f in FEAT[i] { let ft = Ui.text("✓ " + f, 13.5, Ui.TEXT, false); ft.setPadding(0, Ui.dp(3), 0, 0); c.addView(ft) }
            if i > 0 && i != cur {
                let b = Ui.primary(i < cur ? "Bu plana geç" : "Pawlet " + NAME[i] + "'ya geç", { bl.buyTier(a, Tier.SKU[k], Tier.yearly) })
                let bp = LinearLayout.LayoutParams(-1, -2); bp.topMargin = Ui.dp(10); c.addView(b, bp)
            } else if i == cur && i > 0 { c.addView(Ui.text("✓ Aktif", 14, Ui.OK, true)) }
            let cl = LinearLayout.LayoutParams(-1, -2); cl.topMargin = Ui.dp(12); l.addView(c, cl)
        }
        // iOS: App Store kuralı gereği geri yükleme düğmesi (Android'de yok)
        let rb = Ui.btn("Satın alımları geri yükle", { bl.restoreAll(a) })
        let rbl = LinearLayout.LayoutParams(-1, -2); rbl.topMargin = Ui.dp(12); l.addView(rb, rbl)
        l.addView(Ui.text("\nAbonelikler App Store üzerinden alınır, her dönem otomatik yenilenir ve Ayarlar > Apple Hesabı > Abonelikler'den istediğin an iptal edilebilir. İptal edersen dönem sonuna kadar kullanmaya devam edersin. Fiyatlara vergiler dahildir.", 11.5, Ui.MUTED, false))
        d = Sheet.full(a, root); d?.show()
    }

    /// süre bittiğinde: kilitlemeden nazik mesaj; fiyat listesi günde en fazla bir kez kendiliğinden açılır
    static func limit(_ a: MainActivity, _ kind: String) {
        let what = kind == "cam" ? "kamera" : "sohbet"
        let msg = "Bugünkü " + what + " süren doldu. Yarın yenilenir 🌙 İstersen Pro ile sınırsız devam edebilirsin."
        let key = "pw_\(Sport.day())"
        if !sp().getBoolean(key, false) { sp().edit().putBoolean(key, true).apply(); paywall(a, msg) }
        else { Toast.makeText(msg, Toast.LENGTH_LONG).show() }
    }
    /// kilitli özellik: kısa açıklama + plan listesi
    static func need(_ a: MainActivity, _ t: Int, _ what: String) { paywall(a, what + " Pawlet " + NAME[t] + " ile açılır.") }
    /// denemenin bitmesine 1 gün kala bir kez nazik hatırlatma
    static func remind(_ a: MainActivity) {
        if paid() || !trial() || trialDaysLeft() > 1 || sp().getBoolean("trial_rem", false) { return }
        sp().edit().putBoolean("trial_rem", true).apply()
        Toast.makeText("Deneme süren yarın bitiyor. Lite ücretsiz devam eder; istersen planlara Profil'den bakabilirsin 🐾", Toast.LENGTH_LONG).show()
    }
    /// profilde üyelik kartı
    static func card(_ a: MainActivity) -> UIView {
        let cur = get(); let c = Ui.card("Üyelik"); let h = Ui.row()
        h.addView(Ui.text(ICON[cur] + " Pawlet " + NAME[cur] + (trial() ? " · deneme \(trialDaysLeft()) gün" : ""), 18, Ui.TEXT, true), LinearLayout.LayoutParams(0, -2, 1)); c.addView(h)
        if !paid() { c.addView(Pages.line(a, "📷 Kamera: bugün " + fmt(left("cam")) + " kaldı · 💬 Sohbet: bugün " + fmt(left("chat")) + " kaldı", 13, Ui.SUB, false)) }
        else { c.addView(Pages.line(a, "Reklamsız, sınırsız kamera ve sohbet. Teşekkürler! 🐾", 13, Ui.SUB, false)) }
        let bl = LinearLayout.LayoutParams(-1, -2); bl.topMargin = Ui.dp(10)
        c.addView(cur < 3 ? Ui.primary("Planları gör", { Tier.paywall(a, nil) }) : Ui.btn("Planları gör", { Tier.paywall(a, nil) }), bl)
        return c
    }
}
