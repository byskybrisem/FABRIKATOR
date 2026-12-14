import UIKit
import AVFoundation

/// Voice.java: koçun Türkçe sesleri. Android'de Piper/VITS paketi (~65 MB) sherpa-onnx ile cihazda çalışır; iki ses
/// (Asena, Börü) × 5 duygu tonu. iOS'ta sherpa-onnx yok: AVSpeechSynthesizer (tr-TR) kullanılır, paket indirilmez.
/// Asena = Türkçe kadın sesi, Börü = Türkçe erkek sesi (cihazda yoksa var olan Türkçe ses); ton = hız + perde.
/// Seçili ses yoksa (-1) Coach telefonun varsayılan sesine döner.
enum Voice {
    static var ID: [String] = ["luna", "max"]
    static var NAME: [String] = ["Asena", "Börü"]
    static var DESC: [String] = ["Sıcak, samimi kadın sesi", "Enerjik, samimi erkek sesi"]
    static let SIZE = "~65 MB", BASE = "https://huggingface.co/Ali787/pawlet-models/resolve/main/"
    /// duygu tonları (Android'de paket içindeki konuşmacı kimlikleri)
    static let NESELI = 0, MOTIVE = 1, SAKIN = 2, SEFKAT = 3, HEYECAN = 4
    static var TONE: [String] = ["Neşeli", "Motive edici", "Sakin", "Şefkatli", "Heyecanlı"]

    static var busy = false
    static var progress = -1, busyId = -1
    static var tts: AVSpeechSynthesizer?
    static var loaded = -1
    static var gen = 0
    static let h = Handler(Looper.getMainLooper())

    static func url(_ i: Int) -> String { BASE + "pawlet-voice-pawlet.zip" }
    static func dir(_ i: Int) -> URL { Llm.filesDir().appendingPathComponent("voice_pawlet", isDirectory: true) }

    /// cihazdaki Türkçe sesler (en kaliteli önce)
    static func trVoices() -> [AVSpeechSynthesisVoice] {
        let vs = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.lowercased().hasPrefix("tr") }
        return vs.sorted { $0.quality.rawValue > $1.quality.rawValue }
    }
    /// iOS'ta ses paketi = sistemin Türkçe sesi
    static func ready() -> Bool { !trVoices().isEmpty }
    static func ready(_ i: Int) -> Bool { ready() }

    /// seçili ses: -1 = telefonun sesi
    static func selected() -> Int {
        let v = SharedPreferences.p.getInt("voice", -1)
        return v >= 0 && v < ID.count && ready(v) ? v : -1
    }
    static func select(_ i: Int) { SharedPreferences.p.edit().putInt("voice", i).apply() }
    static func supported() -> Bool { true }

    static func delete(_ i: Int) { release(); del(dir(i)) }
    static func del(_ f: URL) { try? FileManager.default.removeItem(at: f) }
    static func release() {
        stopTrack()
        tts = nil
        loaded = -1
    }

    /// Android'de zip indirip açar. iOS'ta indirilecek bir şey yok: Türkçe sistem sesi varsa hemen hazır.
    static func download(_ i: Int, _ done: @escaping (String?) -> Void) {
        if busy { return }
        let e: String? = ready() ? nil : "Telefonda Türkçe ses yok. Ayarlar > Erişilebilirlik > Seslendirilen İçerik > Sesler > Türkçe'den bir ses indir."
        DispatchQueue.main.async { done(e) }
    }

    static func load(_ i0: Int) -> Bool {
        let i = 0
        if loaded == i && tts != nil { return true }
        release()
        if !ready() { return false }
        tts = AVSpeechSynthesizer()
        loaded = i
        return true
    }

    /// v=0 kadın, v=1 erkek sesi tercih edilir
    static func voice(_ v: Int) -> AVSpeechSynthesisVoice? {
        let vs = trVoices()
        let want: AVSpeechSynthesisVoiceGender = v == 0 ? .female : .male
        return vs.first { $0.gender == want } ?? vs.first ?? AVSpeechSynthesisVoice(language: "tr-TR")
    }

    /// seslendirir; çalan önceki konuşmayı keser. false = bu ses kullanılamadı (çağıran telefonun sesine döner)
    @discardableResult
    static func speak(_ text: String, _ tone: Int) -> Bool {
        let v = selected()
        if v < 0 || !supported() { return false }
        gen += 1
        stopTrack()
        if !load(v) { return false }
        guard let tts = tts else { return false }
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        try? s.setActive(true)
        let u = AVSpeechUtterance(string: text)
        u.voice = voice(v)
        let speed: Float = tone == SAKIN ? 0.9 : tone == HEYECAN ? 1.08 : 1
        u.rate = min(AVSpeechUtteranceMaximumSpeechRate, max(AVSpeechUtteranceMinimumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * speed))
        let pitch: [Float] = [1.1, 1.05, 0.95, 1.0, 1.15]
        u.pitchMultiplier = tone >= 0 && tone < pitch.count ? pitch[tone] : 1
        // Börü biraz daha pes (cihazda yalnız tek Türkçe ses olduğunda da ayırt edilsin)
        if v == 1 { u.pitchMultiplier *= 0.9 }
        u.volume = 1
        tts.speak(u)
        return true
    }

    static func stopTrack() {
        if let t = tts, t.isSpeaking { t.stopSpeaking(at: .immediate) }
    }
}
