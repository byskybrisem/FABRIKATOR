import UIKit
#if canImport(FoundationModels)
import FoundationModels
#endif

/// LlamaNative.java karşılığı. Android'de llama.cpp köprüsüdür (src/main/cpp/pawlet_llm.cpp: GGUF yükle, LoRA tak/çıkar,
/// sohbet şablonlu istemle belirteç üret, her 2 belirteçte o ana kadarki UTF-8 metni geri çağır, stop/free).
/// iOS'ta llama.cpp henüz bağlı değil: aynı arayüz `LlamaEngine` protokolünün arkasında. Motorlar:
///  1) AppleEngine: iOS 26+ Apple FoundationModels (cihaz destekliyor ve Türkçe açıksa)
///  2) RuleEngine: Kb + AiPacks bilgilerinden kural tabanlı cevap (Android'deki model yokken verilen yedek cevap)
/// İleride llama.cpp eklenirse üçüncü bir motor olarak buraya takılır.
protocol LlamaEngine: AnyObject {
    var name: String { get }
    /// istem llama.cpp sohbet şablonuyla mı gelmeli (Llm.wrap)? Apple ve kural motoru düz metin ister.
    var templated: Bool { get }
    /// temel model (GGUF) dosyası gerekli mi
    var needsFile: Bool { get }
    func load(_ path: String, _ nCtx: Int) -> Int
    func lora(_ path: String) -> Int
    func gen(_ prompt: String, _ maxTok: Int, _ temp: CGFloat, _ cb: LlamaNative.Cb?) -> [Int8]?
    func stop()
    func free()
}

enum LlamaNative {
    static var ok = false
    static var err: String?
    private static var tried = false
    static var engine: LlamaEngine?
    private static let lk = NSLock()

    /// Java load(Context): motoru bir kez seçer
    static func load() -> Bool {
        lk.lock(); defer { lk.unlock() }
        if tried { return ok }
        tried = true
        if let a = appleEngine() { engine = a } else { engine = RuleEngine() }
        init_("")
        ok = engine != nil
        if !ok { err = "motor yok" }
        return ok
    }

    /// cihazda Apple'ın yerleşik modeli Türkçe kullanılabilir mi (indirme gerektirmez)
    static func systemModel() -> Bool { appleEngine() != nil }

    private static var appleCache: LlamaEngine?
    private static func appleEngine() -> LlamaEngine? {
        if let a = appleCache { return a }
        #if canImport(FoundationModels)
        if #available(iOS 26, *) {
            if AppleEngine.usable() {
                let a = AppleEngine()
                appleCache = a
                return a
            }
        }
        #endif
        return nil
    }

    static func init_(_ libDir: String) {}
    static func load(_ path: String, _ nCtx: Int) -> Int { engine?.load(path, nCtx) ?? 1 }
    static func lora(_ path: String) -> Int { engine?.lora(path) ?? 1 }
    /// cb nil olabilir; her birkaç belirteçte o ana kadarki metni UTF-8 bayt olarak verir
    static func gen(_ prompt: String, _ maxTok: Int, _ temp: CGFloat, _ cb: Cb?) -> [Int8]? {
        engine?.gen(prompt, maxTok, temp, cb)
    }
    typealias Cb = ([Int8]) -> Void
    static func str(_ b: [Int8]?) -> String? {
        guard let b = b else { return nil }
        return String(decoding: b.map { UInt8(bitPattern: $0) }, as: UTF8.self)
    }
    static func bytes(_ s: String) -> [Int8] { s.utf8.map { Int8(bitPattern: $0) } }
    static func stop() { engine?.stop() }
    static func free() { engine?.stop(); engine?.free() }
    static func templated() -> Bool { engine?.templated ?? true }
    static func needsFile() -> Bool { engine?.needsFile ?? true }
}

// MARK: - Kural tabanlı motor (Kb + AiPacks)

/// Model yokken Android'in verdiği cevabın aynısı: sorunun kategorisi paketteki bilgiler, yoksa Kb bilgileri.
final class RuleEngine: LlamaEngine {
    var name: String { "Pawlet kural motoru" }
    var templated: Bool { false }
    var needsFile: Bool { false }
    private var cat = -1
    func load(_ path: String, _ nCtx: Int) -> Int { 0 }
    /// takılan paket dosya adından kategori: lora_<tier>_<id>.gguf
    func lora(_ path: String) -> Int {
        cat = -1
        if path.isEmpty { return 0 }
        let n = (path as NSString).lastPathComponent
        for i in 0..<AiPacks.ID.count where n.hasSuffix("_" + AiPacks.ID[i] + ".gguf") { cat = i }
        return 0
    }
    func gen(_ prompt: String, _ maxTok: Int, _ temp: CGFloat, _ cb: LlamaNative.Cb?) -> [Int8]? {
        let q = RuleEngine.question(prompt)
        var f: [String] = []
        let k = cat >= 0 ? cat : AiPacks.route(q)
        if k >= 0 { f = AiPacks.facts(k, q, 2) }
        if f.isEmpty { f = Kb.find(q, 2) }
        if f.isEmpty, let b = RuleEngine.section(prompt, "Bilgiler: ", "\nSoru: "), !b.isEmpty {
            // uygulama verisi bağlamda varsa ondan ilk bilgi
            let kb = RuleEngine.section(b, "Koç bilgileri: ", nil) ?? ""
            if !pgTrimAI(kb).isEmpty { f = [pgTrimAI(kb)] }
        }
        let r = f.isEmpty
            ? "Bunu şu an tam cevaplayamıyorum. Kilo, beslenme, spor, uyku, odak ya da dostun hakkında sorabilirsin."
            : f.joined(separator: " ")
        let b = LlamaNative.bytes(r)
        cb?(b)
        return b
    }
    func stop() {}
    func free() { cat = -1 }

    /// istemdeki "Soru: ..." kısmı
    static func question(_ p: String) -> String {
        guard let r = p.range(of: "\nSoru: ", options: .backwards) else { return p }
        var q = String(p[r.upperBound...])
        for tag in ["<end_of_turn>", "<|eot_id|>"] { if let t = q.range(of: tag) { q = String(q[..<t.lowerBound]) } }
        return pgTrimAI(q)
    }
    static func section(_ s: String, _ from: String, _ to: String?) -> String? {
        guard let a = s.range(of: from) else { return nil }
        var t = String(s[a.upperBound...])
        if let to = to, let b = t.range(of: to) { t = String(t[..<b.lowerBound]) }
        return t
    }
}

func pgTrimAI(_ s: String) -> String { s.trimmingCharacters(in: .whitespacesAndNewlines) }

// MARK: - Apple FoundationModels motoru (iOS 26+)

#if canImport(FoundationModels)
@available(iOS 26, *)
final class AppleEngine: LlamaEngine {
    var name: String { "Apple Intelligence" }
    var templated: Bool { false }
    var needsFile: Bool { false }
    private var stopped = false
    private var task: Task<Void, Never>?

    static func usable() -> Bool {
        let m = SystemLanguageModel.default
        guard case .available = m.availability else { return false }
        return m.supportedLanguages.contains { $0.languageCode?.identifier == "tr" }
    }

    func load(_ path: String, _ nCtx: Int) -> Int { AppleEngine.usable() ? 0 : 1 }
    /// FoundationModels'e GGUF LoRA takılamaz; temel model kullanılır (kategori bilgisi zaten istemde)
    func lora(_ path: String) -> Int { 0 }

    func gen(_ prompt: String, _ maxTok: Int, _ temp: CGFloat, _ cb: LlamaNative.Cb?) -> [Int8]? {
        stopped = false
        let sem = DispatchSemaphore(value: 0)
        let out = OutBox()
        let opts = GenerationOptions(temperature: Double(temp), maximumResponseTokens: maxTok > 0 ? maxTok : 256)
        task = Task.detached { [weak self] in
            do {
                let session = LanguageModelSession()
                var last = ""
                let stream = session.streamResponse(to: prompt, options: opts)
                for try await snap in stream {
                    if self?.stopped ?? true { break }
                    last = snap.content
                    cb?(LlamaNative.bytes(last))
                }
                out.s = last
            } catch {
                out.s = nil
            }
            sem.signal()
        }
        sem.wait()
        task = nil
        return out.s.map { LlamaNative.bytes($0) }
    }
    private final class OutBox: @unchecked Sendable { var s: String? }
    func stop() { stopped = true; task?.cancel() }
    func free() { stop() }
}
#endif
