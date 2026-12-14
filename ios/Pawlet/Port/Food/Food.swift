import UIKit
import PawletCore

/// Food.java: yerel yemek tablosu (yaklaşık porsiyon değerleri, TürKomp ve USDA ortalamalarından yuvarlanmış) + öğün kaydı + amaca göre öğün planı.
/// Hesaplar kuralla yapılır; yapay zekâ yalnızca açıklar. Satır: ad|porsiyon|kcal|protein|karb|yağ|tür
/// tür: k kahvaltı, c çorba, a ana yemek, e et/tavuk/balık, b tahıl/bakliyat, s sebze/salata, m ara öğün/meyve, t tatlı, i içecek
/// Swift farkları: Context düştü; getSharedPreferences("food",0) → Food.FOOD_SP (aynı app group, "food." öneki).
/// List<int[]> → [[Int]]. Plan hesapları Java float ile aynı sonuç için Float ile yapılır; sıralama Java gibi kararlı.
enum Food {
    static let DATA = [
        "Haşlanmış yumurta|1 adet (50 g)|78|6.3|0.6|5.3|k;Omlet (2 yumurta)|1 porsiyon|190|13|1|15|k;Menemen|1 porsiyon (200 g)|230|11|9|17|k;Sucuklu yumurta|1 porsiyon|330|18|2|28|k;",
        "Beyaz peynir|1 dilim (30 g)|80|5|0.5|6.5|k;Kaşar peyniri|1 dilim (30 g)|110|7.5|0.5|8.7|k;Lor peyniri|2 yemek kaşığı (50 g)|50|6|1.5|2|k;Zeytin (siyah)|5 adet (20 g)|55|0.4|1.2|5.5|k;",
        "Domates|1 orta (120 g)|22|1|4.7|0.2|s;Salatalık|1 orta (150 g)|23|1|5|0.2|s;Bal|1 tatlı kaşığı (10 g)|30|0|8|0|k;Reçel|1 tatlı kaşığı (15 g)|40|0|10|0|k;",
        "Tereyağı|1 tatlı kaşığı (10 g)|72|0.1|0|8|k;Tahin-pekmez|1 yemek kaşığı|95|2|10|5.5|k;Kaymak|1 yemek kaşığı (15 g)|80|0.5|0.5|8.5|k;Simit|1 adet (100 g)|300|10|55|5|k;",
        "Poğaça|1 adet (70 g)|260|6|28|14|k;Açma|1 adet (80 g)|300|6|35|15|k;Beyaz ekmek|1 dilim (25 g)|67|2.2|13|0.8|b;Tam buğday ekmeği|1 dilim (25 g)|60|2.8|10.5|0.9|b;",
        "Yulaf ezmesi|4 yemek kaşığı (40 g)|150|5|26|2.8|k;Sütlü yulaf|1 kase|260|11|38|7|k;Gözleme (peynirli)|1 adet|350|13|40|15|k;Pişi|1 adet|180|3.5|20|10|k;",
        "Mercimek çorbası|1 kase (250 ml)|150|8|22|3.5|c;Ezogelin çorbası|1 kase|160|7|24|4|c;Yayla çorbası|1 kase|140|5|17|6|c;Tavuk suyu çorba|1 kase|110|7|12|3.5|c;Domates çorbası|1 kase|120|3|15|5|c;İşkembe çorbası|1 kase|180|12|8|11|c;Tarhana çorbası|1 kase|130|4.5|19|4|c;",
        "Kuru fasulye|1 porsiyon (200 g)|260|14|36|7|a;Nohut yemeği|1 porsiyon (200 g)|280|13|38|8|a;Barbunya pilaki|1 porsiyon|220|9|28|8|a;Etli taze fasulye|1 porsiyon|190|10|12|11|a;Zeytinyağlı taze fasulye|1 porsiyon|150|3|14|9|s;",
        "Karnıyarık|1 adet|350|14|18|25|a;İmam bayıldı|1 adet|280|4|20|21|s;Musakka|1 porsiyon|330|14|16|24|a;Etli nohut|1 porsiyon|320|20|32|12|a;Türlü|1 porsiyon|200|7|20|10|a;",
        "Zeytinyağlı yaprak sarma|6 adet|240|4|32|11|s;Etli dolma (biber)|2 adet|300|14|28|15|a;Mantı|1 porsiyon (250 g)|480|20|55|20|a;İçli köfte|1 adet|200|8|20|10|a;Lahmacun|1 adet|270|12|36|9|a;",
        "Pide (kıymalı)|1 porsiyon|560|25|70|20|a;Döner (dürüm)|1 adet|550|30|55|23|a;İskender|1 porsiyon|750|38|50|43|a;Adana kebap|1 porsiyon (porsiyon et)|420|30|2|33|e;Izgara köfte|6 adet (150 g)|380|28|8|26|e;",
        "Tavuk göğsü ızgara|1 porsiyon (150 g)|250|46|0|6|e;Tavuk şiş|1 porsiyon|300|40|4|13|e;Tavuk sote|1 porsiyon|280|30|10|13|e;Fırın tavuk but|1 adet|290|28|0|19|e;Hamsi tava|1 porsiyon (150 g)|330|25|10|21|e;",
        "Levrek ızgara|1 porsiyon (200 g)|270|38|0|12|e;Somon ızgara|1 porsiyon (150 g)|310|33|0|19|e;Ton balığı (suyu süzülmüş)|1 kutu (120 g)|140|30|0|1.5|e;Kıyma (pişmiş)|100 g|250|26|0|16|e;Dana biftek|1 porsiyon (150 g)|330|42|0|18|e;",
        "Pirinç pilavı|1 porsiyon (150 g)|240|4|42|6|b;Bulgur pilavı|1 porsiyon (150 g)|180|5|33|3.5|b;Makarna (sade)|1 porsiyon (150 g)|220|7.5|43|1.5|b;Tam buğday makarna|1 porsiyon (150 g)|200|8|40|1.5|b;Kuskus|1 porsiyon|180|6|36|1|b;",
        "Haşlanmış patates|1 orta (150 g)|130|3|30|0.2|b;Patates kızartması|1 porsiyon (150 g)|430|5|50|23|b;Fırın patates|1 porsiyon|190|4|32|6|b;Haşlanmış mercimek|1 kase (150 g)|170|13|30|0.6|b;Haşlanmış nohut|1 kase (150 g)|245|13|41|4|b;",
        "Çoban salata|1 kase|90|2|8|6|s;Mevsim salata|1 kase|70|2|7|4|s;Kısır|1 porsiyon|220|5|33|8|s;Gavurdağı salata|1 kase|160|4|9|12|s;Cacık|1 kase|90|5|6|5|s;Haydari|2 yemek kaşığı|80|4|3|6|s;",
        "Ispanak yemeği|1 porsiyon|130|5|10|8|s;Zeytinyağlı pırasa|1 porsiyon|140|2|15|8|s;Közlenmiş sebze|1 porsiyon|110|3|12|6|s;Brokoli (haşlanmış)|1 kase (150 g)|50|4|10|0.5|s;",
        "Yoğurt (tam yağlı)|1 kase (200 g)|120|7|9|6.5|m;Yoğurt (yarım yağlı)|1 kase (200 g)|90|8|10|3|m;Süzme yoğurt|1 kase (150 g)|150|15|6|7|m;Ayran|1 bardak (250 ml)|75|4|5.5|4|i;Süt (yarım yağlı)|1 bardak (200 ml)|94|6.5|9.5|3.2|i;Kefir|1 bardak (200 ml)|110|7|9|5|i;",
        "Elma|1 orta (150 g)|80|0.4|21|0.3|m;Muz|1 orta (120 g)|105|1.3|27|0.4|m;Portakal|1 orta (150 g)|70|1.4|17|0.2|m;Mandalina|2 adet|70|1|17|0.4|m;Üzüm|1 kase (150 g)|100|1|27|0.2|m;Karpuz|1 dilim (300 g)|90|1.8|23|0.5|m;Çilek|1 kase (150 g)|50|1|12|0.5|m;",
        "Kuru kayısı|5 adet (40 g)|95|1.4|25|0.2|m;Hurma|3 adet (25 g)|70|0.6|19|0|m;Ceviz|3 tam (20 g)|130|3|2.8|13|m;Badem|15 adet (20 g)|115|4.2|4.3|10|m;Fındık|20 adet (20 g)|125|3|3.4|12|m;Fıstık ezmesi|1 yemek kaşığı (16 g)|95|4|3|8|m;Leblebi|1 avuç (30 g)|110|6|17|2|m;",
        "Protein bar|1 adet (50 g)|200|20|20|6|m;Whey protein (suyla)|1 ölçek (30 g)|120|24|3|1.5|i;Tost (kaşarlı)|1 adet|350|15|35|16|m;Bisküvi|4 adet (30 g)|140|2|21|5.5|t;Çikolata (sütlü)|1 küçük (30 g)|160|2.3|17|9|t;Bitter çikolata|2 kare (20 g)|110|1.6|9|8|t;",
        "Baklava|2 dilim (80 g)|340|5|40|18|t;Sütlaç|1 kase|240|7|38|7|t;Kazandibi|1 porsiyon|260|7|40|8|t;Künefe|1 porsiyon|520|12|55|28|t;Revani|1 dilim|300|4|50|9|t;Aşure|1 kase|280|6|55|4|t;Dondurma|2 top (100 g)|210|3.5|24|11|t;",
        "Çay (şekersiz)|1 bardak|2|0|0.4|0|i;Çay (1 şeker)|1 bardak|22|0|5.4|0|i;Türk kahvesi (şekersiz)|1 fincan|5|0.2|0.6|0.1|i;Filtre kahve|1 kupa|5|0.3|0|0|i;Latte|1 orta (350 ml)|190|10|18|7|i;Kola|1 kutu (330 ml)|140|0|35|0|i;Meyve suyu|1 bardak (200 ml)|90|0.5|21|0.2|i;Şalgam|1 bardak|20|0.5|4|0|i;Limonata|1 bardak|110|0|28|0|i",
    ].joined()
    private static let ROWS: [[String]] = DATA.components(separatedBy: ";").map { $0.components(separatedBy: "|") }
    static var N: [String] = ROWS.map { $0[0] }
    static var POR: [String] = ROWS.map { $0[1] }
    static var TYPE: [String] = ROWS.map { $0[6] }
    static var KC: [CGFloat] = ROWS.map { CGFloat(Float($0[2]) ?? 0) }
    static var PR: [CGFloat] = ROWS.map { CGFloat(Float($0[3]) ?? 0) }
    static var CA: [CGFloat] = ROWS.map { CGFloat(Float($0[4]) ?? 0) }
    static var FA: [CGFloat] = ROWS.map { CGFloat(Float($0[5]) ?? 0) }
    static var MEAL = ["Kahvaltı", "Öğle", "Akşam", "Ara öğün"]
    static var TYPE_N = ["k", "Kahvaltılık", "c", "Çorba", "a", "Ana yemek", "e", "Et, tavuk, balık", "b", "Tahıl ve bakliyat", "s", "Sebze ve salata", "m", "Ara öğün ve meyve", "t", "Tatlı", "i", "İçecek"]
    static func typeName(_ t: String) -> String {
        var i = 0
        while i < TYPE_N.count { if TYPE_N[i] == t { return TYPE_N[i + 1] }; i += 2 }
        return t
    }
    static func norm(_ s: String) -> String {
        var r = s.lowercased(with: Locale(identifier: "tr"))
        for (a, b) in [("ı", "i"), ("ğ", "g"), ("ü", "u"), ("ş", "s"), ("ö", "o"), ("ç", "c")] {
            r = r.replacingOccurrences(of: a, with: b)
        }
        return r
    }
    /// ada göre arama; boş sorgu tüm liste
    static func search(_ q: String) -> [Int] {
        var r: [Int] = []
        let s = norm(FoodRx.trim(q))
        for i in 0..<N.count where s.isEmpty || norm(N[i]).contains(s) { r.append(i) }
        return r
    }
    /// soru içinde geçen yemeği bulur (en uzun eşleşme)
    static func find(_ q: String) -> Int {
        let s = norm(q)
        var best = -1, bl = 0
        for i in 0..<N.count {
            let w = norm(FoodRx.replaceAll(N[i], "\\s*\\(.*\\)", ""))
            if w.utf16.count > bl && s.contains(w) { best = i; bl = w.utf16.count }
        }
        return best
    }
    static func info(_ i: Int) -> String {
        return N[i] + " · " + POR[i] + ": \(jround(KC[i])) kcal, protein " + fmt(PR[i]) + " g, karbonhidrat " + fmt(CA[i]) + " g, yağ " + fmt(FA[i]) + " g"
    }
    static func fmt(_ v: CGFloat) -> String {
        let f = Float(v)
        return f == Float(jround(CGFloat(f))) ? String(jround(CGFloat(f))) : String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), Double(f))
    }

    // ---------- öğün kaydı (gün başına, cihazda) ----------
    static let FOOD_SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "food.")
    static func sp() -> SharedPreferences { FOOD_SP }
    static func key() -> String { "log_\(Sport.day())" }
    /// kayıt: "yemekIndeksi:porsiyon(x10):öğün" virgüllü
    static func log() -> [[Int]] {
        var r: [[Int]] = []
        let s: String = sp().getString(key(), "")
        if s.isEmpty { return r }
        for e in s.components(separatedBy: ",") {
            let f = e.components(separatedBy: ":")
            guard f.count >= 3, let i = Int(f[0]), let x = Int(f[1]), let m = Int(f[2]) else { continue }
            if i >= 0 && i < N.count { r.append([i, x, m]) }
        }
        return r
    }
    static func save(_ l: [[Int]]) {
        var b = ""
        for e in l {
            if !b.isEmpty { b += "," }
            b += "\(e[0]):\(e[1]):\(e[2])"
        }
        sp().edit().putString(key(), b).apply()
        sync()
    }
    static func add(_ food: Int, _ x10: Int, _ meal: Int) { var l = log(); l.append([food, x10, meal]); save(l) }
    static func remove(_ idx: Int) { var l = log(); if idx >= 0 && idx < l.count { l.remove(at: idx); save(l) } }
    /// toplamlar: kcal, protein, karb, yağ
    static func totals() -> [CGFloat] {
        var t: [Float] = [0, 0, 0, 0]
        for e in log() {
            let m = Float(e[1]) / 10
            t[0] += Float(KC[e[0]]) * m; t[1] += Float(PR[e[0]]) * m; t[2] += Float(CA[e[0]]) * m; t[3] += Float(FA[e[0]]) * m
        }
        return t.map { CGFloat($0) }
    }
    /// eski hızlı kalori kaydıyla uyum: listeden gelen kalori + elle eklenen
    static func sync() { SharedPreferences.p.edit().putInt("d_kcal_food_\(Sport.day())", jround(totals()[0])).apply() }
    static func logged() -> Int { SharedPreferences.p.getInt("d_kcal_food_\(Sport.day())", 0) }

    // ---------- amaca göre günlük plan ----------
    /// öğün dağılımı: kahvaltı %25, öğle %35, akşam %30, ara %10
    static var SHARE: [CGFloat] = [0.25, 0.35, 0.30, 0.10]
    private static func cs(_ s: String) -> [Int] { s.unicodeScalars.map { Int($0.value) } }
    /// her öğün için tür sırası (Java char kodları)
    static var TEMPLATE: [[Int]] = [cs("kkksb"), cs("casb"), cs("ebsm"), cs("mm")]
    private static func ch0(_ s: String) -> Int { s.unicodeScalars.first.map { Int($0.value) } ?? 0 }
    /// Java List.sort (kararlı) + Float.compare karşılığı
    private static func stableSort(_ a: inout [Int], _ key: (Int) -> Float, _ desc: Bool) {
        let idx = a.enumerated().map { ($0.offset, $0.element) }
        let s = idx.sorted { x, y in
            let kx = key(x.1), ky = key(y.1)
            if kx != ky { return desc ? kx > ky : kx < ky }
            return x.0 < y.0
        }
        a = s.map { $0.1 }
    }
    /// gün tohumu ile tekrarlanabilir plan; hedef kalori ve protein önceliği (kas hedefinde et/yoğurt seçilir)
    static func plan(_ seed: Int) -> [[Int]] {
        let target = Diet.target(), goal = Diet.goal()
        var r = JavaRandom(seed &* 31 &+ goal)
        var out: [[Int]] = []
        for m in 0..<4 {
            let budget = Float(target) * Float(SHARE[m])
            var used: Float = 0
            var taken = Set<Int>()
            for t in TEMPLATE[m] {
                var cand: [Int] = []
                for i in 0..<N.count {
                    if ch0(TYPE[i]) != t || taken.contains(i) { continue }
                    if goal == 0 && (Float(KC[i]) > 420 || TYPE[i] == "t") { continue }
                    if goal == 4 && TYPE[i] == "t" && r.nextInt(Int(3)) > 0 { continue }
                    if N[i].contains("kızartma") || N[i].contains("Kola") { continue }
                    cand.append(i)
                }
                if cand.isEmpty { continue }
                if goal == 1 { stableSort(&cand, { Float(PR[$0]) / max(1, Float(KC[$0])) }, true) }
                else if goal == 2 { stableSort(&cand, { Float(CA[$0]) / max(1, Float(KC[$0])) }, true) }
                else if goal == 4 { stableSort(&cand, { Float(FA[$0]) / max(1, Float(KC[$0])) }, false) }
                let pick = cand[goal == 1 || goal == 2 || goal == 4 ? r.nextInt(min(goal == 4 ? 10 : 6, cand.count)) : r.nextInt(cand.count)]
                if used + Float(KC[pick]) > budget * 1.15 && used > 0 { continue }
                taken.insert(pick)
                used += Float(KC[pick])
                out.append([pick, 10, m])
            }
            // bütçe çok altındaysa porsiyonu artır
            if used > 0 && used < budget * 0.8 {
                let k = min(Float(2), budget / used)
                for j in 0..<out.count where out[j][2] == m { out[j][1] = jround(CGFloat(10 * k / 5)) * 5 }
            }
        }
        return out
    }
    static func planText(_ p: [[Int]]) -> String {
        var b = ""
        for m in 0..<4 {
            b += MEAL[m] + ": "
            var f = true
            for e in p where e[2] == m {
                if !f { b += ", " }
                f = false
                b += (e[1] == 10 ? "" : fmt(CGFloat(e[1]) / 10) + "x ") + N[e[0]]
            }
            b += ". "
        }
        return FoodRx.trim(b)
    }
    static func planKcal(_ p: [[Int]]) -> Int { var s: Float = 0; for e in p { s += Float(KC[e[0]]) * Float(e[1]) / 10 }; return jround(CGFloat(s)) }
    static func planProtein(_ p: [[Int]]) -> Int { var s: Float = 0; for e in p { s += Float(PR[e[0]]) * Float(e[1]) / 10 }; return jround(CGFloat(s)) }
}

/// Java regex/String yardımcıları (Beslenme dosyaları için; NSRegularExpression = ICU, Java ile uyumlu).
enum FoodRx {
    private static var cache: [String: NSRegularExpression] = [:]
    static func rx(_ p: String) -> NSRegularExpression? {
        if let r = cache[p] { return r }
        let r = try? NSRegularExpression(pattern: p)
        if let r = r { cache[p] = r }
        return r
    }
    /// Java String.split: sondaki boş parçalar atılır
    static func split(_ s: String, _ p: String) -> [String] {
        guard let r = rx(p) else { return [s] }
        let ns = s as NSString
        var out: [String] = []
        var last = 0
        for m in r.matches(in: s, range: NSRange(location: 0, length: ns.length)) {
            if m.range.length == 0 && m.range.location == 0 { continue }
            out.append(ns.substring(with: NSRange(location: last, length: m.range.location - last)))
            last = m.range.location + m.range.length
        }
        out.append(ns.substring(from: last))
        if s.isEmpty { return [""] }
        while let l = out.last, l.isEmpty { out.removeLast() }
        return out
    }
    static func replaceAll(_ s: String, _ p: String, _ w: String) -> String {
        guard let r = rx(p) else { return s }
        return r.stringByReplacingMatches(in: s, range: NSRange(location: 0, length: (s as NSString).length), withTemplate: w)
    }
    /// Java String.matches: tüm metin eşleşmeli
    static func matches(_ s: String, _ p: String) -> Bool {
        guard let r = rx("^(?:" + p + ")$") else { return false }
        return r.firstMatch(in: s, range: NSRange(location: 0, length: (s as NSString).length)) != nil
    }
    /// Java String.trim: baş/sondaki <= ' ' karakterler
    static func trim(_ s: String) -> String {
        var u = Array(s.unicodeScalars)
        while let f = u.first, f.value <= 32 { u.removeFirst() }
        while let l = u.last, l.value <= 32 { u.removeLast() }
        var r = ""
        r.unicodeScalars.append(contentsOf: u)
        return r
    }
}
