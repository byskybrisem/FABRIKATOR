import UIKit

/// Kb.java: çevrimdışı koç bilgi tabanı. Genel kabul görmüş kılavuzlardan derlenmiş kısa bilgiler
/// (WHO 2020 Fiziksel Aktivite Kılavuzu, ACSM direnç antrenmanı önerileri, ISSN protein görüşü, EFSA su önerisi).
/// Tıbbi tavsiye değildir. Asistan bu bilgileri doğrudan cevap olarak ya da yerel modele bağlam olarak kullanır.
enum Kb {
    static var GOAL: [String] = ["Kilo vermek", "Kas kazanmak", "Kondisyon", "Esneklik", "Sağlıklı yaşam"]
    static var GOAL_I: [String] = ["🔥", "💪", "🫀", "🧘", "🌿"]
    // hedefe göre set × tekrar, dinlenme (sn)
    static var SETS: [Int] = [3, 4, 3, 2, 3]
    static var REPS: [Int] = [15, 10, 20, 10, 12]
    static var REST: [Int] = [40, 90, 30, 30, 60]
    static var PLAN_T: [String] = [
        "Yüksek tekrar, kısa dinlenme; haftada 3-5 gün, her gün hafif kalori açığı.",
        "Orta tekrar (8-12), kontrollü tempo; her kas grubunu haftada 2 kez çalıştır, yeterli protein al.",
        "Kısa dinlenmeli devre çalışma; haftada en az 150 dk orta tempo kardiyo.",
        "Yavaş ve tam hareket açıklığı; esneme pozlarında 20-30 sn kal, nefesini tutma.",
        "Haftada 150-300 dk orta aktivite ve 2 gün kuvvet; düzenli uyku ve su.",
    ]

    static func goal(_ ex: Int) -> Int { SharedPreferences.p.getInt("goal_\(ex)", -1) }
    static func setGoal(_ ex: Int, _ g: Int) { SharedPreferences.p.edit().putInt("goal_\(ex)", g).putInt("goal_last", g).apply() }
    static func lastGoal() -> Int { SharedPreferences.p.getInt("goal_last", 4) }

    static func plan(_ ex: Int, _ g0: Int) -> String {
        var g = g0
        if g < 0 { g = 4 }
        if Sport.REPS[ex] { return "\(SETS[g]) set × \(REPS[g]) tekrar · \(REST[g]) sn dinlenme" }
        let min = [30, 20, 25, 15, 20]
        return (ex == 3 ? "\([45, 60, 40, 30, 30][g]) sn × 3 tur" : "\(min[g]) dakika") + " · " + (g == 2 ? "tempo yüksek" : "rahat tempo")
    }

    // [anahtar kelimeler] -> bilgi
    static var F: [[String]] = [
        ["haftada|ne kadar|kaç dakika|günde|yeterli", "WHO: yetişkinler haftada 150-300 dk orta ya da 75-150 dk yüksek tempolu aktivite yapmalı; buna ek olarak haftada en az 2 gün kuvvet çalışması önerilir."],
        ["kas|hipertrofi|büyü|hacim", "Kas kazanmak için her kas grubunu haftada 2 kez, 3-4 set × 8-12 tekrar ve 60-90 sn dinlenmeyle çalış; ağırlığı ya da zorluğu kademeli artır (ACSM)."],
        ["güç|kuvvet|ağır", "Maksimal kuvvet için az tekrar (1-6), uzun dinlenme (2-3 dk) ve doğru teknik önemlidir."],
        ["dayanıklılık|kondisyon|nefes|kardiyo", "Dayanıklılık için 12-20+ tekrar, kısa dinlenme ve haftada en az 150 dk orta tempolu kardiyo iyi bir başlangıçtır."],
        ["kilo ver|zayıf|yağ yak|incel|diyet", "Kilo vermenin temeli kalori açığıdır: günlük ihtiyacından ~300-500 kcal az almak haftada yaklaşık 0,25-0,5 kg kayıp sağlar. Kuvvet antrenmanı kası korur."],
        ["kilo al|kilo almak|şişman değil|zayıfım", "Sağlıklı kilo almak için ihtiyacının ~250-500 kcal üstünde ye, protein al ve kuvvet antrenmanı yap."],
        ["protein", "Protein: düzenli egzersiz yapanlar için günde 1,4-2,0 g/kg önerilir; öğünlere 20-40 g olarak bölmek faydalıdır (ISSN 2017). Hareketsiz yetişkin için temel ihtiyaç 0,8 g/kg."],
        ["su|sıvı|içmeli", "Su: EFSA günlük toplam su alımını kadınlarda ~2,0 L, erkeklerde ~2,5 L olarak önerir (yiyeceklerden gelen dahil); antrenmanda terlediğin kadarını ek olarak iç."],
        ["karbonhidrat|ekmek|pirinç|makarna", "Karbonhidrat antrenman yakıtıdır; tam tahıllı, lifli kaynakları tercih et. Yoğun antrenman günlerinde biraz daha fazla alabilirsin."],
        ["yağ|zeytinyağ|avokado", "Sağlıklı yağlar (zeytinyağı, kuruyemiş, balık) günlük kalorinin yaklaşık %20-35'i olabilir; trans yağdan kaçın."],
        ["şeker|tatlı|abur", "Eklenmiş şekeri günlük kalorinin %10'unun altında tutmak önerilir (WHO); ideal olarak %5 altı."],
        ["uyku|dinlen|toparlan", "Yetişkinler için en az 7 saat uyku (AASM) toparlanma ve kas gelişimi için önemlidir; aynı kası art arda günlerde yormamaya çalış."],
        ["ısın|isinma|ısınma", "Antrenmandan önce 5-10 dk hafif kardiyo ve dinamik esneme yap; soğumada statik esneme ekle."],
        ["ağrı|sakat|acı|incin", "Keskin ağrı hissedersen hareketi bırak. Kalıcı ağrıda bir sağlık uzmanına danış; bu uygulama tıbbi tavsiye vermez."],
        ["squat|çömel", "Squat: ayaklar omuz genişliğinde, dizler ayak uçlarıyla aynı yönde, sırt dik; dizler en az 90°'ye insin, topuklar yerden kalkmasın."],
        ["şınav", "Şınav: eller omuz hizasında, vücut baştan topuğa düz; dirsekleri ~45° açıyla bük, göğüs yere yaklaşınca it."],
        ["plank", "Plank: dirsekler omuz altında, kalça ne düşük ne yüksek; karnını sık, normal nefes al. 20-30 sn ile başla."],
        ["mekik|karın", "Mekik: dizler bükülü, boynu çekme; karın kaslarıyla omuzlarını kaldır ve kontrollü in."],
        ["lunge", "Lunge: öne büyük adım, iki diz de yaklaşık 90°; ön diz ayak ucunu geçmesin, gövde dik."],
        ["burpee", "Burpee: çömel, plank pozisyonuna atla, geri gel ve zıpla; tempoyu tekniği bozmayacak şekilde ayarla."],
        ["koşu|koşmak", "Koşuya yeni başlıyorsan yürüyüş-koşu aralıklarıyla başla, haftalık mesafeyi %10'dan fazla artırma."],
        ["yoga|esneme|esnek", "Esneklik için haftada en az 2-3 gün, her pozda 20-30 sn kal; ağrı değil hafif gerginlik hissetmelisin."],
        ["boks", "Boks: gard yukarıda, çene kapalı; yumruğu omuzdan değil kalçayı döndürerek at, hemen gard pozisyonuna dön."],
        ["dambıl|biceps|ağırlık", "Dambıl curl: dirsekler gövdeye yakın, sallanmadan kaldır, 2-3 sn'de kontrollü indir."],
        ["kalori|kaç kalori|ihtiyaç", "Günlük kalori ihtiyacını Spor > Beslenme bölümünde boy, kilo, yaş ve aktiviteye göre hesaplayabilirsin (Mifflin-St Jeor)."],
        ["kahvaltı|öğün|ne yemeli|yemek", "Dengeli tabak: yarısı sebze/meyve, dörtte biri protein (yumurta, tavuk, baklagil, yoğurt), dörtte biri tam tahıl."],
    ]

    /// Java String.toLowerCase(new Locale("tr"))
    static func lowTr(_ s: String) -> String { s.lowercased(with: Locale(identifier: "tr")) }

    /// Java "a|b".split("\\|") ve s.contains(w) puanı (kararlı sıralama: puan azalan, sonra sıra)
    static func score(_ s: String, _ keys: String) -> Int {
        var k = 0
        for w in keys.components(separatedBy: "|") where !w.isEmpty && s.contains(w) { k += w.count }
        return k
    }

    /// soruya en çok uyan bilgiler (en fazla n)
    static func find(_ q: String, _ n: Int) -> [String] {
        let s = lowTr(q)
        var sc: [(Int, Int)] = []
        for i in 0..<F.count {
            let k = score(s, F[i][0])
            if k > 0 { sc.append((i, k)) }
        }
        sc.sort { $0.1 != $1.1 ? $0.1 > $1.1 : $0.0 < $1.0 }
        var r: [String] = []
        for i in 0..<min(n, sc.count) { r.append(F[sc[i].0][1]) }
        return r
    }
}
