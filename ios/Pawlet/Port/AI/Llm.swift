import UIKit

/// Llm.java: çevrimdışı koç. Android'de bir temel model (Pawlet Lite ya da Pro, GGUF) bir kez iner; her kategori kendi küçük
/// LoRA paketini ayrıca indirir ve soru o kategoriye aitse temel modelin üstüne takılır. Sohbet cihazdan çıkmaz.
/// iOS farkı: motor LlamaNative'in arkasındaki protokoldür (Apple FoundationModels ya da kural motoru); llama.cpp bağlı değil.
/// Apple'ın yerleşik modeli varsa indirme gerekmeden ready() true döner. İndirme/silme/ilerleme kodu Java ile aynıdır.
enum Llm {
    static var T: [String] = ["lite", "pro"]
    static var TNAME: [String] = ["Pawlet Lite", "Pawlet Pro"]
    static var TSIZE: [String] = ["~770 MB", "~1,9 GB"]
    static var TBASE: [String] = ["Gemma 3 1B", "Llama 3.2 3B"]
    static var TDESC: [String] = ["Hızlı ve hafif, her telefonda çalışır.", "Daha akıllı ve ayrıntılı cevaplar; 6 GB+ RAM'li güçlü telefonlar için."]
    static let PACK_SIZE = "~25-50 MB", NAME = "Pawlet koç modelleri", NEED = "en az 3 GB RAM (Pro için 6 GB)"
    static let BASE = "https://huggingface.co/Ali787/pawlet-models/resolve/main/"
    static let PRO_MIN_MB = 5500, PRO_REC_MB = 7500
    static func baseUrl(_ t: Int) -> String { BASE + "pawlet-" + T[t] + ".gguf" }
    static func loraUrl(_ t: Int, _ i: Int) -> String { BASE + "pawlet-" + T[t] + "-" + AiPacks.ID[i] + ".gguf" }

    static var busy = false
    static var progress = -1, busyCat = -2, busyTier = -1, pickCat = -1
    static var loadedTier = -1
    static let h = Handler(Looper.getMainLooper())
    /// Java getSharedPreferences("llm",0)
    static func sp() -> SharedPreferences { SharedPreferences(SharedPreferences.p.d, "llm.") }

    /// seçili temel model; Pro bu cihazda gizliyse Lite
    static func tier() -> Int {
        let t = sp().getInt("tier", 0)
        return t == 1 && (!proShown() || !Tier.paid()) ? 0 : t
    }
    static func setTier(_ t: Int) { sp().edit().putInt("tier", t).apply() }
    /// Pro 5,5 GB altı RAM'de gizlenir, 7,5 GB üstünde önerilir
    static func proShown() -> Bool { Int(PoseModel.ramMb()) >= PRO_MIN_MB }
    static func proRecommended() -> Bool { Int(PoseModel.ramMb()) >= PRO_REC_MB }

    /// Android getFilesDir(): Application Support/files (yedeklemeye dahil değil)
    static func filesDir() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory())
        var d = base.appendingPathComponent("files", isDirectory: true)
        if !FileManager.default.fileExists(atPath: d.path) {
            try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
            var rv = URLResourceValues()
            rv.isExcludedFromBackup = true
            try? d.setResourceValues(rv)
        }
        return d
    }
    /// Java File.length(): yoksa 0
    static func len(_ f: URL) -> Int {
        guard let at = try? FileManager.default.attributesOfItem(atPath: f.path) else { return 0 }
        return (at[.size] as? NSNumber)?.intValue ?? 0
    }
    static func del(_ f: URL) { try? FileManager.default.removeItem(at: f) }
    static func part(_ f: URL) -> URL { URL(fileURLWithPath: f.path + ".part") }

    static func baseFile(_ t: Int) -> URL { filesDir().appendingPathComponent("llm_" + T[t] + ".gguf") }
    static func loraFile(_ t: Int, _ i: Int) -> URL { filesDir().appendingPathComponent("lora_" + T[t] + "_" + AiPacks.ID[i] + ".gguf") }
    static func baseReady(_ t: Int) -> Bool { len(baseFile(t)) > 100_000_000 }
    static func loraReady(_ t: Int, _ i: Int) -> Bool { len(loraFile(t, i)) > 1_000_000 }
    /// soru cevaplanabilir mi: seçili temel model kurulu ya da Apple'ın yerleşik modeli kullanılabilir
    static func ready() -> Bool { legacy(); return baseReady(tier()) || LlamaNative.systemModel() }
    static func ready(_ i: Int) -> Bool { ready() }
    /// eski MediaPipe .task modelleri artık kullanılmıyor; yer açmak için silinir
    static func legacy() {
        guard let fs = try? FileManager.default.contentsOfDirectory(atPath: filesDir().path) else { return }
        for n in fs where n.hasPrefix("llm") && n.hasSuffix(".task") { del(filesDir().appendingPathComponent(n)) }
    }
    /// Android'de yalnız arm64-v8a; her iOS cihazı arm64
    static func supported() -> Bool { true }
    static func ramOk() -> Bool { Int(PoseModel.ramMb()) >= 3000 }

    private static let lk = NSRecursiveLock()
    static func close() {
        lk.lock(); defer { lk.unlock() }
        if loadedTier >= 0 { LlamaNative.free(); loadedTier = -1 }
    }
    static func deleteBase(_ t: Int) {
        if loadedTier == t { close() }
        del(baseFile(t))
        del(part(baseFile(t)))
    }
    static func deleteLora(_ t: Int, _ i: Int) {
        if loadedTier == t { close() }
        del(loraFile(t, i))
    }
    static func delete(_ i: Int) { deleteLora(tier(), i) }

    private static func main(_ f: @escaping () -> Void) { DispatchQueue.main.async(execute: f) }
    private static func errText(_ e: Error) -> String {
        if let x = e as? LlmError { return x.m }
        return e.localizedDescription
    }
    struct LlmError: Error { let m: String; init(_ m: String) { self.m = m } }

    /// temel model (cat=-1) ya da kategori paketi indirir; yarıda kalırsa kaldığı yerden devam eder
    static func download(_ t: Int, _ cat: Int, _ done: @escaping (String?) -> Void) {
        if busy { return }
        if t == 1 && !Tier.paid() { done("Pawlet Pro modeli Pro üyelikle indirilir"); return }
        busy = true; busyCat = cat; busyTier = t; progress = 0
        let file = "pawlet-" + T[t] + (cat < 0 ? "" : "-" + AiPacks.ID[cat]) + ".gguf"
        let url = cat < 0 ? baseUrl(t) : (Guard.on() ? Guard.url(file) : loraUrl(t, cat))
        let dst = cat < 0 ? baseFile(t) : loraFile(t, cat)
        let min = cat < 0 ? 100_000_000 : 1_000_000
        let pack = cat >= 0 && Guard.on()
        DispatchQueue.global(qos: .utility).async {
            var err: String? = nil
            let tmp = part(dst)
            do {
                let have = len(tmp)
                var hd: [String: String] = [:]
                if pack { hd = try Guard.sign(cat, file) }
                var f = Fetch.run(url, have, hd, tmp, { p in progress = p })
                if f.code == 416 { del(tmp); f = Fetch.run(url, 0, hd, tmp, { p in progress = p }) }
                if let e = f.err, f.code == 0 { throw LlmError(e) }
                if f.code == 401 || f.code == 403 {
                    let m = String(data: f.errBody, encoding: .utf8) ?? ""
                    throw LlmError("Paket açılamadı: " + Llm.errField(m))
                }
                if f.code != 200 && f.code != 206 { throw LlmError(f.code == 404 ? "Bu model henüz yayınlanmadı" : "HTTP \(f.code)") }
                if let e = f.err { throw LlmError(e) }
                let total = f.total
                let l = len(tmp)
                if l < min || (total > 0 && l != total) { throw LlmError("Dosya eksik, tekrar dene (kaldığı yerden devam eder)") }
                if loadedTier == t { close() }
                del(dst)
                do { try FileManager.default.moveItem(at: tmp, to: dst) } catch { throw LlmError("Kaydedilemedi") }
            } catch {
                err = errText(error)
            }
            let e = err
            main {
                busy = false; busyCat = -2; busyTier = -1; progress = -1
                done(e)
            }
        }
    }

    /// Java m.replaceAll(".*\"error\":\"([^\"]*)\".*","$1")
    static func errField(_ m: String) -> String {
        guard let re = try? NSRegularExpression(pattern: "\"error\":\"([^\"]*)\""),
              let r = re.firstMatch(in: m, range: NSRange(m.startIndex..., in: m)),
              let g = Range(r.range(at: 1), in: m) else { return m }
        return String(m[g])
    }

    /// Guard.java karşılığı (Llm içinde; ücretli paketler sunucudan alım kanıtıyla iner).
    /// iOS'ta Play Integrity yok: X-Integrity gönderilmez; sunucunun iOS alımını (App Store) doğrulaması gerekir.
    enum Guard {
        static let PACK_SERVER = "https://pawlet-packs.pawlet.workers.dev"
        static let PREMIUM_ID = "pawlet_premium"
        static func on() -> Bool { PACK_SERVER.count > 0 }
        static func url(_ file: String) -> String { PACK_SERVER + "/pack/" + file }
        /// kategori paketini açan alım: önce katman aboneliği, sonra kategori, tümü, premium; yoksa seçilen ücretsiz paket
        static func proof(_ cat: Int) -> [String]? {
            let p = SharedPreferences.p
            for s in ["pawlet_ultra", "pawlet_max", "pawlet_pro", AiPacks.sku(cat), AiPacks.SKU_ALL, PREMIUM_ID] {
                if let t = p.getString("tok_" + s, nil as String?), Tier.paid() { return [s, t] }
            }
            if cat == AiPacks.free() { return ["free", install()] }
            return nil
        }
        /// ücretsiz paket için cihaza özel sabit kimlik (sunucu her kimliğe tek ücretsiz paket verir)
        static func install() -> String {
            let p = SharedPreferences.p
            if let s = p.getString("inst", nil as String?) { return s }
            let s = UUID().uuidString.lowercased()
            p.edit().putString("inst", s).apply()
            return s
        }
        /// istek başlıkları
        static func sign(_ cat: Int, _ file: String) throws -> [String: String] {
            guard let pr = proof(cat) else { throw LlmError("Bu paket için abonelik gerekli") }
            return ["X-Sku": pr[0], "X-Purchase-Token": pr[1]]
        }
    }

    /// HttpURLConnection karşılığı: Range ile kaldığı yerden devam, yönlendirmede başlıkları korur, .part dosyasına akıtır
    final class Fetch: NSObject, URLSessionDataDelegate {
        var code = 0
        var total = -1
        var got = 0
        var have: Int
        var err: String?
        var errBody = Data()
        let tmp: URL
        let headers: [String: String]
        let prog: (Int) -> Void
        private var fh: FileHandle?
        private let sem = DispatchSemaphore(value: 0)

        init(_ have: Int, _ headers: [String: String], _ tmp: URL, _ prog: @escaping (Int) -> Void) {
            self.have = have; self.headers = headers; self.tmp = tmp; self.prog = prog
        }

        /// eşzamanlı çalışır (arka plan iş parçacığından çağır)
        static func run(_ url: String, _ from: Int, _ headers: [String: String], _ tmp: URL, _ prog: @escaping (Int) -> Void) -> Fetch {
            let f = Fetch(from, headers, tmp, prog)
            guard let u = URL(string: url) else { f.err = "Geçersiz adres"; return f }
            var rq = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60)
            if from > 0 { rq.setValue("bytes=\(from)-", forHTTPHeaderField: "Range") }
            for (k, v) in headers { rq.setValue(v, forHTTPHeaderField: k) }
            let cfg = URLSessionConfiguration.default
            cfg.timeoutIntervalForRequest = 60
            cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
            let ses = URLSession(configuration: cfg, delegate: f, delegateQueue: nil)
            ses.dataTask(with: rq).resume()
            f.sem.wait()
            ses.finishTasksAndInvalidate()
            return f
        }

        func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                        newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
            var r = request
            if have > 0 { r.setValue("bytes=\(have)-", forHTTPHeaderField: "Range") }
            // imzalı istek başlıkları yalnız aynı sunucuya gider (Java'da openPack yönlendirme izlemez)
            if request.url?.host == task.originalRequest?.url?.host { for (k, v) in headers { r.setValue(v, forHTTPHeaderField: k) } }
            completionHandler(r)
        }

        func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
                        completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
            code = (response as? HTTPURLResponse)?.statusCode ?? 0
            if code == 200 || code == 206 {
                let append = code == 206 && have > 0
                if !append { have = 0 }
                total = Int(response.expectedContentLength)
                if total > 0 { total += have }
                got = have
                if !append || !FileManager.default.fileExists(atPath: tmp.path) {
                    FileManager.default.createFile(atPath: tmp.path, contents: nil)
                }
                fh = try? FileHandle(forWritingTo: tmp)
                if append { fh?.seekToEndOfFile() }
                if fh == nil { err = "Kaydedilemedi"; completionHandler(.cancel); return }
                completionHandler(.allow)
            } else if code == 401 || code == 403 {
                completionHandler(.allow)
            } else {
                completionHandler(.cancel)
            }
        }

        func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
            if code == 200 || code == 206 {
                fh?.write(data)
                got += data.count
                if total > 0 { prog(got * 100 / total) }
            } else {
                errBody.append(data)
            }
        }

        func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
            try? fh?.close()
            fh = nil
            if let e = error as NSError?, !(e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled) {
                if err == nil { err = e.localizedDescription }
            }
            sem.signal()
        }
    }

    /// dosyadan .gguf: pickCat=-1 ise seçili temel model, değilse o kategorinin paketi
    static func importFrom(_ uri: Uri, _ done: @escaping (String?) -> Void) {
        if busy { return }
        if pickCat >= 0 && Guard.on() { done("Koç paketleri yalnızca uygulama içinden indirilebilir"); return }
        busy = true
        let i = pickCat, t = tier()
        busyCat = i
        DispatchQueue.global(qos: .utility).async {
            var err: String? = nil
            let dst = i < 0 ? baseFile(t) : loraFile(t, i)
            let tmp = part(dst)
            if let src = uri.url {
                let scoped = src.startAccessingSecurityScopedResource()
                del(tmp)
                do { try FileManager.default.copyItem(at: src, to: tmp) } catch { err = error.localizedDescription }
                if scoped { src.stopAccessingSecurityScopedResource() }
            } else {
                err = "Dosya açılamadı"
            }
            if err == nil {
                var mg = Data()
                if let fh = try? FileHandle(forReadingFrom: tmp) { mg = fh.readData(ofLength: 4); try? fh.close() }
                if String(data: mg, encoding: .ascii) != "GGUF" {
                    err = "Geçersiz model dosyası (.gguf olmalı)"
                } else {
                    if loadedTier == t { close() }
                    del(dst)
                    do { try FileManager.default.moveItem(at: tmp, to: dst) } catch { err = "Kaydedilemedi" }
                }
            }
            if err != nil { del(tmp) }
            let e = err
            main {
                busy = false; busyCat = -2
                done(e)
            }
        }
    }

    /// seçili temel modeli yükler ve kategori paketini takar (yoksa çıkarır)
    static func prepare(_ cat: Int) throws {
        lk.lock(); defer { lk.unlock() }
        let t = tier()
        if !LlamaNative.load() { throw LlmError("yerel kütüphane yüklenemedi: " + (LlamaNative.err ?? "")) }
        if loadedTier != t {
            close()
            let path = LlamaNative.needsFile() || baseReady(t) ? baseFile(t).path : ""
            let rc = LlamaNative.load(path, 2048)
            if rc != 0 { throw LlmError("model açılamadı (kod \(rc), \(len(baseFile(t)) / 1048576) MB)") }
            loadedTier = t
        }
        let lr = LlamaNative.lora(cat >= 0 && loraReady(t, cat) ? loraFile(t, cat).path : "")
        if lr != 0 {
            lastErr = "koç paketi takılamadı (kod \(lr)), temel model kullanılıyor"
            _ = LlamaNative.lora("")
        }
    }

    /// eğitimdeki istem şablonu (training/train_lora.py) ile birebir aynı
    static func wrap(_ t: Int, _ u: String) -> String {
        t == 0 ? "<bos><start_of_turn>user\n" + u + "<end_of_turn>\n<start_of_turn>model\n"
            : "<|begin_of_text|><|start_header_id|>user<|end_header_id|>\n\n" + u + "<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n\n"
    }
    static var lastErr: String?

    /// llama.cpp tek bağlam: istekler sırayla çalışır (Java'daki yerel mutex)
    private static let q = DispatchQueue(label: "pawlet.llm")

    static func ask(_ context: String, _ q: String, _ done: @escaping (String?) -> Void) { askAs(-1, nil, context, q, nil, done) }
    static func ask(_ context: String, _ q: String, _ partial: ((String) -> Void)?, _ done: @escaping (String?) -> Void) { askAs(-1, nil, context, q, partial, done) }
    static func askAs(_ cat: Int, _ role: String?, _ context: String, _ q: String, _ done: @escaping (String?) -> Void) { askAs(cat, role, context, q, nil, done) }
    static func askAs(_ cat: Int, _ role: String?, _ context: String, _ q: String, _ partial: ((String) -> Void)?, _ done: @escaping (String?) -> Void) {
        let tone = Mind.toneRule()
        Llm.q.async {
            var r: String? = nil
            do {
                if !ready() { throw LlmError("model yok") }
                try prepare(cat)
                let u = (role != nil && !role!.isEmpty ? role! : "Sen Pawlet uygulamasının koçusun.") + tone
                    + " Kuralların: duyguyu kısaca yansıt, emir verme, seçenek sun, en fazla bir soru sor, asla utandırma. En fazla 3 kısa cümle, doğal Türkçe. Sayıları yalnız bilgilerden al, uydurma.\nBilgiler: "
                    + context + "\nSoru: " + q
                var last = 0
                var cb: LlamaNative.Cb? = nil
                if let partial = partial {
                    cb = { b in
                        let now = JSys.currentTimeMillis()
                        if now - last < 350 { return }
                        last = now
                        if let p = cleanPartial(LlamaNative.str(b)) { main { partial(p) } }
                    }
                }
                let prompt = LlamaNative.templated() ? wrap(tier(), u) : u
                guard let raw = LlamaNative.str(LlamaNative.gen(prompt, 160, 0.3, cb)) else { throw LlmError("model cevap üretemedi (decode hatası)") }
                r = clean(raw)
                if r == nil {
                    throw LlmError("model boş/geçersiz cevap verdi: \"" + String(raw.prefix(80)).replacingOccurrences(of: "\n", with: " ") + "\"")
                }
                lastErr = nil
            } catch {
                r = nil
                lastErr = errText(error)
                NSLog("PawletLLM ask: %@", lastErr ?? "")
            }
            let s = r
            main { done(s) }
        }
    }

    /// üretimi durdurur
    static func stop() { LlamaNative.stop() }

    private static func re(_ s: String, _ pattern: String, _ with: String) -> String {
        guard let r = try? NSRegularExpression(pattern: pattern) else { return s }
        return r.stringByReplacingMatches(in: s, range: NSRange(s.startIndex..., in: s), withTemplate: with)
    }
    /// Java r.split("(?<=[.!?])\\s+") (sondaki boş parçalar atılır)
    private static func sentences(_ s: String) -> [String] {
        guard let r = try? NSRegularExpression(pattern: "(?<=[.!?])\\s+") else { return [s] }
        var out: [String] = []
        var start = s.startIndex
        for m in r.matches(in: s, range: NSRange(s.startIndex..., in: s)) {
            guard let g = Range(m.range, in: s) else { continue }
            out.append(String(s[start..<g.lowerBound]))
            start = g.upperBound
        }
        out.append(String(s[start...]))
        while let l = out.last, l.isEmpty, out.count > 1 { out.removeLast() }
        return out
    }

    /// akış sırasında gösterilecek ara metin
    static func cleanPartial(_ r0: String?) -> String? {
        guard var r = r0 else { return nil }
        for tag in ["<end_of_turn>", "<start_of_turn>", "<eos>", "<|eot_id|>", "<|"] {
            if let i = r.range(of: tag) { r = String(r[..<i.lowerBound]) }
        }
        r = pgTrimAI(r.replacingOccurrences(of: "**", with: ""))
        return r.count < 2 ? nil : r + " ▍"
    }

    /// model çıktısını düzeltir: şablon etiketleri, talimat yankısı, uzunluk. Kullanılamazsa nil.
    static func clean(_ r0: String?) -> String? {
        guard var r = r0 else { return nil }
        for tag in ["<end_of_turn>", "<start_of_turn>", "<eos>", "<|eot_id|>", "<|start_header_id|>", "<|end_of_text|>"] {
            if let i = r.range(of: tag) { r = String(r[..<i.lowerBound]) }
        }
        r = pgTrimAI(re(r.replacingOccurrences(of: "**", with: ""), "(?m)^(model|assistant)\\s*\\n", ""))
        let low = Kb.lowTr(r)
        if r.count < 2 || low.hasPrefix("sen pawlet") || low.hasPrefix("bilgiler:") || low.contains("<|") { return nil }
        let ss = sentences(r)
        if ss.count > 4 { r = ss[0] + " " + ss[1] + " " + ss[2] + " " + ss[3] }
        return r
    }
}
