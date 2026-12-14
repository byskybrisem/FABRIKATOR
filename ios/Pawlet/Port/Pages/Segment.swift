import UIKit
import Vision
import CoreVideo

/// Segment.java: cihazda yapay zekâ ile hayvanı arka plandan ayırır. Sonuç: w*h maske (true = hayvan) ya da nil.
/// Android'de MediaPipe DeepLab v3 modeli (PetPhoto.model) kullanılıyordu; iOS 17'de yerleşik Vision
/// "ön plan nesnesi" maskesi (VNGenerateForegroundInstanceMaskRequest) kullanılır, model dosyası gerekmez.
/// Java'daki `int[] wh` çıktı dizisi → `inout [Int]` (çağrı: `Segment.run(b, &wh)`).
enum Segment {
    static func run(_ b: Bitmap, _ wh: inout [Int]) -> [Bool]? {
        guard let cg = b.makeImage() else { return nil }
        do {
            let req = VNGenerateForegroundInstanceMaskRequest()
            let handler = VNImageRequestHandler(cgImage: cg, options: [:])
            try handler.perform([req])
            guard let r = req.results?.first else { return nil }
            let m = r.instanceMask
            CVPixelBufferLockBaseAddress(m, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(m, .readOnly) }
            let w = CVPixelBufferGetWidth(m), h = CVPixelBufferGetHeight(m)
            guard let base = CVPixelBufferGetBaseAddress(m) else { return nil }
            let row = CVPixelBufferGetBytesPerRow(m)
            let bb = base.assumingMemoryBound(to: UInt8.self)
            var out = [Bool](repeating: false, count: w * h)
            var n = 0
            for y in 0..<h {
                for x in 0..<w {
                    let k = Int(bb[y * row + x])
                    let i = y * w + x
                    out[i] = k != 0 && k != 255
                    if out[i] { n += 1 }
                }
            }
            if wh.count < 2 { wh = [0, 0] }
            wh[0] = w
            wh[1] = h
            return n > w * h / 50 ? out : nil
        } catch {
            Crash.log("segment", error)
            return nil
        }
    }
}
