import UIKit
import Vision
import CoreVideo

/// PoseModel.java → Apple Vision (VNDetectHumanBodyPoseRequest).
/// iOS farkları:
/// - Android'de MediaPipe Pose Landmarker modeli (~5,5 MB) bir kez indiriliyordu. iOS'ta vücut takibi
///   sistemin içinde (Vision), indirme gerekmez: ready() her zaman true, download() hemen başarıyla döner,
///   delete() bir şey yapmaz. Java'daki URL sabiti (MediaPipe adresi) kullanılmadığı için yok.
/// - detect(): Vision'ın 19 eklemini Body.eval / Figure.pose'un beklediği MediaPipe 33 nokta dizisine çevirir:
///   p[i] = [x, y, görünürlük]; x,y 0..1 normalize, başlangıç sol üst (Vision sol alt → y = 1 - y).
///   Görünürlük = Vision confidence (0..1). Vision'da olmayan noktalar (göz iç/dış köşesi, ağız, el, topuk,
///   ayak ucu) en yakın eklemin konumunu alır, görünürlüğü 0'dır.
enum PoseModel {
    static let SIZE = "~5,5 MB", RAM = "en az 3 GB RAM önerilir"
    static var busy = false

    /// Java File; iOS'ta model dosyası yok (Vision yerleşik). Çağrı yerleri derlensin diye yol döner.
    static func file() -> URL {
        let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first ?? FileManager.default.temporaryDirectory
        return d.appendingPathComponent("pose_landmarker_lite.task")
    }
    /// Vision yerleşik: her zaman hazır
    static func ready() -> Bool { true }
    static func delete() {}
    static func ramMb() -> Int { Int(ProcessInfo.processInfo.physicalMemory / 1048576) }
    /// Android'de arka planda indirirdi; iOS'ta indirilecek bir şey yok, done(nil) ana iş parçacığında çağrılır.
    static func download(_ done: @escaping (String?) -> Void) {
        if busy { return }
        DispatchQueue.main.async { done(nil) }
    }

    // MARK: - Vision → MediaPipe 33 nokta

    /// MediaPipe indeksi ← Vision eklemi
    static let MAP: [(Int, VNHumanBodyPoseObservation.JointName)] = [
        (0, .nose), (2, .leftEye), (5, .rightEye), (7, .leftEar), (8, .rightEar),
        (11, .leftShoulder), (12, .rightShoulder), (13, .leftElbow), (14, .rightElbow),
        (15, .leftWrist), (16, .rightWrist), (23, .leftHip), (24, .rightHip),
        (25, .leftKnee), (26, .rightKnee), (27, .leftAnkle), (28, .rightAnkle)]
    /// Vision'da karşılığı olmayan noktalar: [hedef, kaynak] (konum kopyalanır, görünürlük 0)
    static let COPY: [[Int]] = [[1, 2], [3, 2], [4, 5], [6, 5], [9, 0], [10, 0],
                                [17, 15], [19, 15], [21, 15], [18, 16], [20, 16], [22, 16],
                                [29, 27], [31, 27], [30, 28], [32, 28]]

    /// Dik (yönü .up) piksel tamponunda en fazla `max` kişinin 33 noktalı iskeleti. Arka planda çağrılır.
    static func detect(_ pb: CVPixelBuffer, _ max: Int) -> [[[CGFloat]]] {
        let req = VNDetectHumanBodyPoseRequest()
        let h = VNImageRequestHandler(cvPixelBuffer: pb, orientation: .up, options: [:])
        do { try h.perform([req]) } catch { return [] }
        guard let obs = req.results else { return [] }
        var out: [[[CGFloat]]] = []
        for o in obs {
            if out.count >= max { break }
            if let a = convert(o) { out.append(a) }
        }
        return out
    }

    /// tek gözlem → 33×3 dizi; yeterli eklem yoksa nil (MediaPipe'ın en az %50 algılama güveni yerine)
    static func convert(_ o: VNHumanBodyPoseObservation) -> [[CGFloat]]? {
        guard let pts = try? o.recognizedPoints(.all) else { return nil }
        var a = [[CGFloat]](repeating: [0, 0, 0], count: 33)
        var have = [Bool](repeating: false, count: 33)
        var n = 0
        for (i, j) in MAP {
            guard let p = pts[j], p.confidence > 0 else { continue }
            a[i] = [p.location.x, 1 - p.location.y, CGFloat(p.confidence)]
            have[i] = true
            if p.confidence >= 0.3 { n += 1 }
        }
        if n < 3 { return nil }
        // eksik ana eklemler: boyun / kök (kalça ortası) konumuna yerleştir, görünürlük 0
        let neck: [CGFloat]? = pts[.neck].flatMap { (q: VNRecognizedPoint) -> [CGFloat]? in q.confidence > 0 ? [q.location.x, 1 - q.location.y] : nil }
        let root: [CGFloat]? = pts[.root].flatMap { (q: VNRecognizedPoint) -> [CGFloat]? in q.confidence > 0 ? [q.location.x, 1 - q.location.y] : nil }
        for (i, _) in MAP where !have[i] {
            let src: [CGFloat]?
            if i >= 23 { src = root ?? neck } else { src = neck ?? root }
            let s = src ?? [0.5, 0.5]
            a[i] = [s[0], s[1], 0]
        }
        for c in COPY { a[c[0]] = [a[c[1]][0], a[c[1]][1], 0] }
        return a
    }
}
