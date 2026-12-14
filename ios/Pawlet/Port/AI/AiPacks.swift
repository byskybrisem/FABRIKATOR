import UIKit

/// AiPacks.java: Pawlet yapay zekâ kategorileri. Temel sohbet modeli (Llm) + kategoriye özel uzman paketleri.
/// Paket: bilgi tabanı + koç talimatı (JSON). Uygulamaya gömülü kopyalar Resources/ai-packs/ altında;
/// indirilen daha yeni sürüm Application Support/files/packs/ altına yazılır. Satın alma çağrıları 5. adımda.
enum AiPacks {
    static var ID: [String] = ["fit", "beslenme", "odak", "uyku", "dost"]
    static var NAME: [String] = ["Pawlet Fit", "Pawlet Beslenme", "Pawlet Odak", "Pawlet Uyku", "Pawlet Dost"]
    static var DESC: [String] = ["Spor koçu: plan, teknik, motivasyon", "Diyet ve beslenme koçu", "Ders, odak ve verimlilik", "Uyku düzeni ve rahatlama", "Evcil dost ve bakım rehberi"]
    static var ICON: [String] = ["🏋", "🥗", "🎯", "🌙", "🐾"]
    static let BASE = "https://raw.githubusercontent.com/Pawlet1-0/pawletcodeps/main/ai-packs/"
    static let SKU_ALL = "cat_all"
    static func sku(_ i: Int) -> String { "cat_" + ID[i] }
    static let PRICE_ONE = "50 TL/yıl", PRICE_ALL = "150 TL/yıl"

    static func sp() -> SharedPreferences { SharedPreferences.p }
    static func onboarded() -> Bool { sp().getInt("ai_free", -1) >= 0 }
    static func free() -> Int { sp().getInt("ai_free", -1) }
    static func subs() -> Set<String> { sp().getStringSet("subs", Set<String>()) }
    static func owned(_ i: Int) -> Bool { i == free() || Tier.at(1) }

    static func file(_ i: Int) -> URL {
        let d = Llm.filesDir().appendingPathComponent("packs", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        return d.appendingPathComponent(ID[i] + ".json")
    }
    static func installed(_ i: Int) -> Bool { Llm.len(file(i)) > 10 || bundled(i) }
    /// uygulamaya gömülü paket (Android assets/ai-packs). XcodeGen klasörü düzleştirirse kökte de aranır.
    static func bundleUrl(_ i: Int) -> URL? {
        Bundle.main.url(forResource: ID[i], withExtension: "json", subdirectory: "ai-packs")
            ?? Bundle.main.url(forResource: ID[i], withExtension: "json")
    }
    static func bundled(_ i: Int) -> Bool { bundleUrl(i) != nil }

    static var busy = false
    static func download(_ i: Int, _ done: @escaping (String?) -> Void) {
        if busy { return }
        busy = true
        guard let url = URL(string: BASE + ID[i] + ".json") else { busy = false; done("Geçersiz adres"); return }
        var rq = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        rq.httpMethod = "GET"
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 20
        let ses = URLSession(configuration: cfg)
        ses.dataTask(with: rq) { data, resp, error in
            var err: String? = nil
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            if let e = error {
                err = e.localizedDescription
            } else if code != 200 {
                err = "HTTP \(code)"
            } else if let d = data {
                if ((try? JSONSerialization.jsonObject(with: d)) as? [String: Any]) == nil {
                    err = "Geçersiz paket"
                } else {
                    do { try d.write(to: file(i), options: .atomic) } catch { err = error.localizedDescription }
                }
            } else {
                err = "Boş cevap"
            }
            ses.finishTasksAndInvalidate()
            lock.lock(); cache[i] = nil; lock.unlock()
            DispatchQueue.main.async {
                busy = false
                done(err)
            }
        }.resume()
    }

    static func delete(_ i: Int) {
        try? FileManager.default.removeItem(at: file(i))
        lock.lock(); cache[i] = nil; lock.unlock()
    }

    /// Java HashMap (null değerler de önbelleğe alınır). Arka plan iş parçacığından da okunur.
    static var cache: [Int: [String: Any]?] = [:]
    static let lock = NSRecursiveLock()

    private static func readJson(_ u: URL) -> [String: Any]? {
        guard let d = try? Data(contentsOf: u) else { return nil }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
    }
    private static func optInt(_ o: [String: Any], _ k: String) -> Int { (o[k] as? NSNumber)?.intValue ?? 0 }
    private static func optString(_ o: [String: Any]?, _ k: String) -> String {
        guard let v = o?[k] else { return "" }
        if let s = v as? String { return s }
        if v is NSNull { return "" }
        return "\(v)"
    }

    static func pack(_ i: Int) -> [String: Any]? {
        lock.lock(); defer { lock.unlock() }
        if let c = cache[i] { return c }
        var o: [String: Any]? = nil
        let f = file(i)
        let exists = FileManager.default.fileExists(atPath: f.path)
        if exists { o = readJson(f) } else if let b = bundleUrl(i) { o = readJson(b) }
        if exists, let b = bundleUrl(i), let bo2 = readJson(b) {
            if o == nil || optInt(bo2, "version") > optInt(o!, "version") { o = bo2 }
        }
        cache[i] = o
        return o
    }

    private static func factList(_ p: [String: Any]?) -> [[String: Any]]? { p?["facts"] as? [[String: Any]] }

    /// sorunun hangi kategoriye ait olduğunu tahmin eder: anahtar kelime eşleşmesi en yüksek kurulu paket; yoksa -1
    static func route(_ q: String) -> Int {
        let s = Kb.lowTr(q)
        var best = -1, bs = 0
        for i in 0..<ID.count {
            if !owned(i) || !installed(i) { continue }
            var sc = 0
            guard let f = factList(pack(i)) else { continue }
            for j in 0..<f.count { sc += Kb.score(s, optString(f[j], "k")) }
            if sc > bs { bs = sc; best = i }
        }
        return best
    }

    static func facts(_ i: Int, _ q: String, _ n: Int) -> [String] {
        var r: [String] = []
        guard let f = factList(pack(i)) else { return r }
        let s = Kb.lowTr(q)
        var sc: [(Int, Int)] = []
        for j in 0..<f.count {
            let k = Kb.score(s, optString(f[j], "k"))
            if k > 0 { sc.append((j, k)) }
        }
        sc.sort { $0.1 != $1.1 ? $0.1 > $1.1 : $0.0 < $1.0 }
        for j in 0..<min(n, sc.count) { r.append(optString(f[sc[j].0], "t")) }
        return r
    }

    static func system(_ i: Int) -> String {
        guard let p = pack(i) else { return "" }
        return optString(p, "system")
    }
}
