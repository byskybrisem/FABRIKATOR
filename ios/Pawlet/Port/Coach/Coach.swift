import UIKit
import AVFoundation

// Coach.java: sesli koç. Seçili Pawlet sesi (Asena/Börü, duygu tonlu) ya da telefonun Türkçe sesi; ikisi de internetsiz.
// Android TextToSpeech → AVSpeechSynthesizer (tr-TR). Java init(c) → init_() (init Swift'te anahtar sözcük).

enum Coach {
    static var tts: AVSpeechSynthesizer?
    static var ok = false
    static var lastMsg = 0
    static var lastText: String?

    static func on() -> Bool { SharedPreferences.p.getBoolean("coach", true) }
    static func init_() {
        if tts != nil || !on() { return }
        tts = AVSpeechSynthesizer()
        ok = AVSpeechSynthesisVoice(language: "tr-TR") != nil
    }
    static func say(_ s: String?) { say(s, Voice.NESELI) }
    /** tone: Voice.NESELI, MOTIVE, SAKIN, SEFKAT, HEYECAN */
    static func say(_ s: String?, _ tone: Int) {
        guard on(), let s = s else { return }
        if Voice.speak(s, tone) { return }
        fallback(s)
    }
    static func fallback(_ s: String) {
        if !on() { return }
        init_()
        if ok, let t = tts {
            // QUEUE_FLUSH
            if t.isSpeaking { t.stopSpeaking(at: .immediate) }
            let u = AVSpeechUtterance(string: s)
            u.voice = AVSpeechSynthesisVoice(language: "tr-TR")
            t.speak(u)
        }
    }
    /** aynı uyarıyı sık tekrarlamaz */
    static func hint(_ s: String?) {
        let n = JSys.currentTimeMillis()
        guard let s = s else { return }
        if (s == lastText && n - lastMsg < 8000) || n - lastMsg < 3000 { return }
        lastMsg = n; lastText = s
        say(s)
    }
    static func shutdown() {
        if let t = tts { t.stopSpeaking(at: .immediate); tts = nil; ok = false }
    }
    static func status() -> String {
        let v = Voice.selected()
        if v >= 0 { return Voice.NAME[v] + " sesi hazır" }
        return tts == nil ? "Kapalı" : ok ? "Türkçe ses hazır" : "Türkçe ses bulunamadı (Ayarlar > Erişilebilirlik > Seslendirilen İçerik > Sesler)"
    }
}
