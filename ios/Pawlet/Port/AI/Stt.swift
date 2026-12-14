import UIKit
import AVFoundation
import Speech

/// Stt.java: Türkçe sesli soru. Android'de Whisper base (sherpa-onnx) cihazda; iOS'ta Speech framework
/// SFSpeechRecognizer (tr-TR). Cihaz destekliyorsa tanıma cihazda yapılır. Paket indirilmez, ses kaydı saklanmaz.
enum Stt {
    static let URL_ = "https://huggingface.co/Ali787/pawlet-models/resolve/main/pawlet-stt-whisper-base.zip", SIZE = "~160 MB"
    static var busy = false, rec = false
    static var progress = -1
    static var r: SFSpeechRecognizer?
    static let h = Handler(Looper.getMainLooper())
    private static var cur: Session?

    static func dir() -> URL { Llm.filesDir().appendingPathComponent("stt_whisper", isDirectory: true) }
    static func get() -> SFSpeechRecognizer? {
        if r == nil { r = SFSpeechRecognizer(locale: Locale(identifier: "tr-TR")) }
        return r
    }
    /// Türkçe tanıyıcı bu cihazda var
    static func ready() -> Bool { get() != nil }
    /// mikrofon izni var ve konuşma tanıma reddedilmemiş (ilk kullanımda listen izin ister)
    static func micOk() -> Bool {
        let st = SFSpeechRecognizer.authorizationStatus()
        return AVCaptureDevice.authorizationStatus(for: .audio) == .authorized && st != .denied && st != .restricted
    }
    static func delete() { r = nil; Voice.del(dir()) }
    /// Android'de Whisper paketini indirir; iOS'ta sistem tanıyıcısı kullanıldığı için hemen hazır
    static func download(_ done: @escaping (String?) -> Void) {
        if busy { return }
        let e: String? = ready() ? nil : "Bu cihazda Türkçe konuşma tanıma yok"
        DispatchQueue.main.async { done(e) }
    }

    private static func auth(_ k: @escaping (Bool) -> Void) {
        switch SFSpeechRecognizer.authorizationStatus() {
        case .authorized: k(true)
        case .notDetermined: SFSpeechRecognizer.requestAuthorization { s in DispatchQueue.main.async { k(s == .authorized) } }
        default: k(false)
        }
    }

    /// en fazla 10 sn dinler (stop() ile erken biter), metni döndürür; hata/boşsa nil
    static func listen(_ onStart: @escaping () -> Void, _ done: @escaping (String?) -> Void) {
        if rec { return }
        rec = true
        auth { ok in
            guard ok, let rr = get(), rec else { rec = false; done(nil); return }
            let s = Session(rr, done)
            cur = s
            if !s.start() { cur = nil; rec = false; done(nil); return }
            onStart()
        }
    }
    static func stop() {
        rec = false
        cur?.endAudio()
    }

    /// tek dinleme oturumu (AVAudioEngine → SFSpeechAudioBufferRecognitionRequest)
    final class Session {
        let rr: SFSpeechRecognizer
        let done: (String?) -> Void
        let engine = AVAudioEngine()
        let req = SFSpeechAudioBufferRecognitionRequest()
        var task: SFSpeechRecognitionTask?
        var last: String?
        var finished = false
        var ended = false
        var t0 = 0, t1 = 0

        init(_ rr: SFSpeechRecognizer, _ done: @escaping (String?) -> Void) { self.rr = rr; self.done = done }

        func start() -> Bool {
            let s = AVAudioSession.sharedInstance()
            do {
                try s.setCategory(.record, mode: .measurement, options: [.duckOthers])
                try s.setActive(true, options: .notifyOthersOnDeactivation)
            } catch { return false }
            req.shouldReportPartialResults = true
            if rr.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
            let input = engine.inputNode
            let fmt = input.outputFormat(forBus: 0)
            if fmt.sampleRate <= 0 || fmt.channelCount == 0 { return false }
            let rq = req
            input.installTap(onBus: 0, bufferSize: 1024, format: fmt) { buf, _ in rq.append(buf) }
            engine.prepare()
            do { try engine.start() } catch { input.removeTap(onBus: 0); return false }
            t0 = JSys.currentTimeMillis()
            task = rr.recognitionTask(with: req) { [weak self] result, error in
                let txt = result?.bestTranscription.formattedString
                let fin = result?.isFinal ?? false
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    if let t = txt { self.last = t }
                    if fin || error != nil { self.finish() }
                }
            }
            // 10 sn sınırı
            DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in self?.endAudio() }
            return true
        }

        func endAudio() {
            if ended { return }
            ended = true
            t1 = JSys.currentTimeMillis()
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
            req.endAudio()
            // son sonuç gelmezse elde olanla bitir
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.finish() }
        }

        func finish() {
            if finished { return }
            if !ended { endAudio() }
            finished = true
            task?.cancel()
            task = nil
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            var txt: String? = (t1 - t0) > 500 ? last : nil
            if let t = txt { txt = pgTrimAI(t); if txt!.isEmpty { txt = nil } }
            Stt.rec = false
            if Stt.cur === self { Stt.cur = nil }
            done(txt)
        }
    }
}
