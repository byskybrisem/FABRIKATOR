import UIKit

/// İnsan vücudu: MediaPipe 33 landmark indeksleri, açı hesapları ve egzersiz kuralları. Tüm değerler gerçek landmark verisinden.
/// (Android Body.java birebir; landmark dizisi p[i] = [x, y, görünürlük], normalize.)
enum Body {
    static let VIS: CGFloat = 0.6
    // 11/12 omuz, 13/14 dirsek, 15/16 bilek, 23/24 kalça, 25/26 diz, 27/28 ayak bileği, 29/30 topuk, 31/32 ayak ucu, 0 burun
    static var BONES: [[Int]] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32]]
    static var JOINTS: [Int] = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
    /// açı üçlüleri: 0 sol dirsek,1 sağ dirsek,2 sol kalça,3 sağ kalça,4 sol diz,5 sağ diz
    static var ANG: [[Int]] = [[11, 13, 15], [12, 14, 16], [11, 23, 25], [12, 24, 26], [23, 25, 27], [24, 26, 28]]
    static let GREEN = 0xFF66BB6A, YELLOW = 0xFFFFCA28, RED = 0xFFEF5350, GRAY = 0xFF9E9E9E

    static func ok(_ p: [[CGFloat]], _ t: [Int]) -> Bool { p[t[0]][2] >= VIS && p[t[1]][2] >= VIS && p[t[2]][2] >= VIS }
    private static func deg(_ r: Double) -> Double { r * 180 / Double.pi }

    /// b noktasındaki açı; normalize koordinatlar piksele çevrilir (en-boy oranı bozulmasın)
    static func angle(_ p: [[CGFloat]], _ a: Int, _ b: Int, _ c: Int, _ w: Int, _ h: Int) -> CGFloat {
        let ax = Double((p[a][0] - p[b][0]) * CGFloat(w)), ay = Double((p[a][1] - p[b][1]) * CGFloat(h))
        let cx = Double((p[c][0] - p[b][0]) * CGFloat(w)), cy = Double((p[c][1] - p[b][1]) * CGFloat(h))
        var d = deg(atan2(ay, ax) - atan2(cy, cx))
        d = abs(d)
        if d > 180 { d = 360 - d }
        return CGFloat(d)
    }
    static func cx(_ p: [[CGFloat]]) -> CGFloat { (p[23][0] + p[24][0] + p[11][0] + p[12][0]) / 4 }
    static func cy(_ p: [[CGFloat]]) -> CGFloat { (p[23][1] + p[24][1] + p[11][1] + p[12][1]) / 4 }
    static func reliable(_ p: [[CGFloat]]) -> Bool {
        var n = 0
        for i in [11, 12, 23, 24, 25, 26] where p[i][2] >= VIS { n += 1 }
        return n >= 4
    }
    static func counts(_ ex: Int) -> Bool { ex == 0 || ex == 1 || ex == 2 || ex == 4 || ex == 5 || ex == 6 || ex == 7 || ex == 10 || ex == 13 || ex == 15 }
    /// kamerayla analiz edilebilen branşlar (top/raket/bisiklet gibi nesne ve saha sporları hariç)
    static func camera(_ ex: Int) -> Bool { counts(ex) || ex == 3 || ex == 8 || ex == 9 || ex == 14 }
    /// daha net görünen taraftaki açı; görünmüyorsa -1
    static func best(_ p: [[CGFloat]], _ l: Int, _ r: Int, _ w: Int, _ h: Int) -> CGFloat {
        let a = ANG[l], b = ANG[r]
        let va = p[a[1]][2], vb = p[b[1]][2]
        if ok(p, a) && (!ok(p, b) || va >= vb) { return angle(p, a[0], a[1], a[2], w, h) }
        if ok(p, b) { return angle(p, b[0], b[1], b[2], w, h) }
        return -1
    }

    final class Eval {
        var col = [Int](repeating: Body.GREEN, count: 6)
        var msg: String?
        var rep = false, hold = false
        init() {}
        func color(_ j: Int) -> Int { col[j] }
        func warn() -> Bool {
            for v in col where v == Body.RED || v == Body.YELLOW { return true }
            return false
        }
    }

    /// iki eşikli tekrar sayacı: aşağı (low altı) sonra yukarı (high üstü) = 1 tekrar
    final class Counter {
        var down = false
        var reps = 0
        var ema: CGFloat = -1, base: CGFloat = -1
        var downAt = 0, lastRep = 0, holdMs = 0, holdAt = 0
        var bad = 0
        init() {}
        func reset() { down = false; reps = 0; ema = -1; bad = 0; base = -1; holdMs = 0; holdAt = 0 }
        func hold(_ on: Bool) {
            let n = JSys.currentTimeMillis()
            if on && holdAt > 0 { holdMs += min(500, n - holdAt) }
            holdAt = on ? n : 0
        }
        /// pozisyon uygun değilse çağrılır: yarım kalan tekrarı iptal eder
        func invalid() { down = false; ema = -1 }
        /// iki eşikli (histerezis), yumuşatılmış tekrar: önce low altına in, en az 250 ms kal, sonra high üstüne çık; iki tekrar arası en az 600 ms
        func step(_ a: CGFloat, _ low: CGFloat, _ high: CGFloat) -> Bool {
            if a < 0 {
                bad += 1
                if bad > 5 { invalid() }
                return false
            }
            bad = 0
            ema = ema < 0 ? a : ema * 0.6 + a * 0.4
            let n = JSys.currentTimeMillis()
            if !down && ema < low {
                down = true; downAt = n
            } else if down && ema > high {
                down = false
                if n - downAt >= 250 && n - lastRep >= 600 { lastRep = n; reps += 1; return true }
            }
            return false
        }
    }

    static func eval(_ ex: Int, _ p: [[CGFloat]], _ w: Int, _ h: Int, _ c: Counter) -> Eval {
        let e = Eval()
        if !reliable(p) { e.col = [Int](repeating: GRAY, count: 6); return e }
        switch ex {
        case 0: // Squat: diz açısı ile tekrar, gövde eğimi
            let k = best(p, 4, 5, w, h), lean = trunkLean(p, w, h)
            if lean > 65 { c.invalid(); e.msg = "Ayağa kalk, yüzün ya da yanın kameraya dönük olsun"; e.col = [Int](repeating: YELLOW, count: 6); break }
            if k < 0 { c.invalid(); e.msg = "Kalça, diz ve ayak bilekleri görünmeli"; break }
            e.rep = c.step(k, 100, 160)
            let lc = lean < 35 ? GREEN : lean < 50 ? YELLOW : RED
            e.col[2] = lc; e.col[3] = lc
            if k >= 0 { let kc = c.down ? (k < 60 ? YELLOW : GREEN) : GREEN; e.col[4] = kc; e.col[5] = kc }
            e.msg = lean >= 50 ? "Gövdeni dik tut" : c.down ? "Kalk" : "Çömel (diz < 100°)"
        case 1: // Şınav: yalnızca yatay plank pozisyonunda, vücut düz ve kol net görünürken sayar
            let line = bodyLine(p, w, h), horiz = trunkFromHorizontal(p, w, h), el = best(p, 0, 1, w, h)
            let bc = line < 0 ? GRAY : line > 160 ? GREEN : line > 145 ? YELLOW : RED
            e.col[2] = bc; e.col[3] = bc
            if horiz > 40 { c.invalid(); e.msg = "Şınav pozisyonuna geç: yere paralel ol, yandan çek"; e.col = [Int](repeating: YELLOW, count: 6); break }
            if line < 0 { c.invalid(); e.msg = "Omuz, kalça ve ayak bileği görünmeli"; break }
            if line < 145 { c.invalid(); e.msg = "Kalçanı hizala, vücudun düz olsun"; break }
            if el < 0 { e.msg = "Kolun net görünmüyor"; break }
            e.rep = c.step(el, 95, 150)
            e.msg = c.down ? "İt" : "Dirsekleri bük (< 95°)"
        case 4: // Lunge: ön diz
            let k = best(p, 4, 5, w, h)
            if trunkLean(p, w, h) > 45 { c.invalid(); e.msg = "Gövdeni dik tut"; break }
            if k < 0 { c.invalid(); e.msg = "Bacakların görünmeli"; break }
            e.rep = c.step(k, 105, 160)
            if c.down && k < 70 { e.col[4] = YELLOW; e.col[5] = YELLOW }
            e.msg = c.down ? "Kalk" : "Öne adım at, dizini bük"
        case 7: // Boks: gard (bilekler omuz hizasında) ve yumruk (dirsek açılması)
            let sh = (p[11][1] + p[12][1]) / 2
            let torso = abs((p[23][1] + p[24][1]) / 2 - sh)
            let gl = p[15][2] >= VIS && p[15][1] < sh + 0.35 * torso
            let gr = p[16][2] >= VIS && p[16][1] < sh + 0.35 * torso
            e.col[0] = gl ? GREEN : YELLOW; e.col[1] = gr ? GREEN : YELLOW
            let e0: CGFloat = ok(p, ANG[0]) ? angle(p, 11, 13, 15, w, h) : -1
            let e1: CGFloat = ok(p, ANG[1]) ? angle(p, 12, 14, 16, w, h) : -1
            let el = max(e0, e1)
            e.rep = c.step(el, 100, 155)
            let tilt = shoulderTilt(p, w, h)
            e.msg = !(gl && gr) ? "Gardını yukarı al" : tilt > 12 ? "Omuzlarını dengele" : "Gard iyi · yumruk at"
        case 8: // Yoga: omuz ve kalça hizası, denge
            let st = shoulderTilt(p, w, h), ht = hipTilt(p, w, h)
            let sc = st < 5 ? GREEN : st < 10 ? YELLOW : RED, hc = ht < 5 ? GREEN : ht < 10 ? YELLOW : RED
            e.col[0] = sc; e.col[1] = sc; e.col[2] = hc; e.col[3] = hc
            e.msg = (st < 5 && ht < 5) ? "Hizalı · nefesine odaklan" : "Omuz/kalça hizasını düzelt"
        case 2: // Mekik: sırtüstü, dizler bükülü; omuz-kalça-diz açısı kıvrılınca küçülür
            let hip = best(p, 2, 3, w, h), knee = best(p, 4, 5, w, h)
            if trunkFromHorizontal(p, w, h) > 60 && !c.down { c.invalid(); e.msg = "Sırtüstü uzan, yandan çek"; break }
            if hip < 0 { c.invalid(); e.msg = "Omuz, kalça ve diz görünmeli"; break }
            if knee >= 0 && knee > 130 { e.col[4] = YELLOW; e.col[5] = YELLOW; e.msg = "Dizlerini bük"; break }
            e.rep = c.step(hip, 100, 130)
            e.msg = c.down ? "Kontrollü in" : "Karnını sıkarak kalk"
        case 3: // Plank: yatay ve düz vücutta süre işler
            let line = bodyLine(p, w, h), hz = trunkFromHorizontal(p, w, h)
            let good = hz < 30 && line > 160
            let bc = line < 0 ? GRAY : line > 160 ? GREEN : line > 145 ? YELLOW : RED
            e.col[2] = bc; e.col[3] = bc
            e.hold = good
            c.hold(good)
            if hz >= 30 { e.msg = "Plank pozisyonuna geç, yandan çek" }
            else if line < 0 { e.msg = "Omuz, kalça ve ayak bileği görünmeli" }
            else if line <= 160 { e.msg = line < 145 ? "Kalçan düştü/kalktı, düzelt" : "Biraz daha düz" }
            else { e.msg = "Harika, böyle kal" }
        case 5: // Burpee: plank (yatay) → ayakta (dik) döngüsü
            let hz = trunkFromHorizontal(p, w, h)
            e.rep = c.step(hz, 35, 70)
            e.msg = c.down ? "Kalk ve zıpla" : "Çömel, plank pozisyonuna geç"
        case 6: // Jumping jack: kollar yukarı (kalça-omuz-bilek açısı büyük) → aşağı
            let l: CGFloat = ok(p, [23, 11, 15]) ? angle(p, 23, 11, 15, w, h) : -1
            let r: CGFloat = ok(p, [24, 12, 16]) ? angle(p, 24, 12, 16, w, h) : -1
            if l < 0 || r < 0 { c.invalid(); e.msg = "İki kolun da görünmeli"; break }
            let v = 180 - min(l, r)
            e.rep = c.step(v, 45, 130)
            let asym = abs(l - r) > 35
            e.col[0] = asym ? YELLOW : GREEN; e.col[1] = asym ? YELLOW : GREEN
            e.msg = asym ? "İki kolu birlikte kaldır" : c.down ? "Kolları indir, ayakları kapat" : "Zıpla, kolları başının üstüne"
        case 10: // Yerinde koşu / diz çekme: kalça-diz açısı küçülünce bir adım
            let lh: CGFloat = ok(p, ANG[2]) ? angle(p, 11, 23, 25, w, h) : -1
            let rh: CGFloat = ok(p, ANG[3]) ? angle(p, 12, 24, 26, w, h) : -1
            let v: CGFloat = lh < 0 ? rh : rh < 0 ? lh : min(lh, rh)
            if v < 0 { c.invalid(); e.msg = "Kalça ve dizler görünmeli"; break }
            if trunkLean(p, w, h) > 30 { e.msg = "Gövdeni dik tut"; e.col[2] = YELLOW; e.col[3] = YELLOW }
            e.rep = c.step(v, 125, 160)
            if e.msg == nil { e.msg = "Dizlerini kalça hizasına çek" }
        case 13: // İp atlama: kalça merkezinin taban seviyesinden yükselmesi
            let y = (p[23][1] + p[24][1]) / 2
            let torso = abs(y - (p[11][1] + p[12][1]) / 2)
            if p[23][2] < VIS || p[24][2] < VIS || torso < 0.02 { c.invalid(); e.msg = "Kalçan görünmeli"; break }
            c.base = c.base < 0 ? y : (y > c.base ? c.base * 0.9 + y * 0.1 : c.base * 0.995 + y * 0.005)
            let v = 100 - (c.base - y) / torso * 400
            e.rep = c.step(v, 85, 97)
            e.msg = "Ritmini koru, dizler hafif bükülü"
        case 15: // Dambıl curl: dirsek <60° → >150°, dirsek gövdeye yakın
            let el = best(p, 0, 1, w, h)
            if el < 0 { c.invalid(); e.msg = "Kolun yandan net görünmeli"; break }
            e.rep = c.step(el, 60, 150)
            e.msg = c.down ? "Kontrollü indir" : "Dirseği sabit tutarak kaldır"
        case 9, 14: // Pilates / esneme: hiza ve simetri
            let st = shoulderTilt(p, w, h), ht = hipTilt(p, w, h)
            let sc = st < 8 ? GREEN : st < 15 ? YELLOW : RED, hc = ht < 8 ? GREEN : ht < 15 ? YELLOW : RED
            e.col[0] = sc; e.col[1] = sc; e.col[2] = hc; e.col[3] = hc
            e.msg = (st < 8 && ht < 8) ? "Pozda 20-30 sn kal, nefes al" : "Omuz ve kalçanı dengele"
        default:
            e.msg = "Bu branşta kamera ile güvenilir analiz yok; süre takibi kullan"
        }
        for j in 0..<6 where !ok(p, ANG[j]) { e.col[j] = GRAY }
        return e
    }

    /// omuz ortası-kalça ortası çizgisinin dikeyle açısı
    static func trunkLean(_ p: [[CGFloat]], _ w: Int, _ h: Int) -> CGFloat {
        let dx = ((p[11][0] + p[12][0]) - (p[23][0] + p[24][0])) / 2 * CGFloat(w)
        let dy = ((p[11][1] + p[12][1]) - (p[23][1] + p[24][1])) / 2 * CGFloat(h)
        return CGFloat(deg(atan2(Double(abs(dx)), Double(abs(dy)))))
    }
    /// omuz-kalça çizgisinin yatayla açısı (0 = yere paralel)
    static func trunkFromHorizontal(_ p: [[CGFloat]], _ w: Int, _ h: Int) -> CGFloat {
        let dx = ((p[11][0] + p[12][0]) - (p[23][0] + p[24][0])) / 2 * CGFloat(w)
        let dy = ((p[11][1] + p[12][1]) - (p[23][1] + p[24][1])) / 2 * CGFloat(h)
        return CGFloat(deg(atan2(Double(abs(dy)), Double(max(0.001, abs(dx))))))
    }
    static func bodyLine(_ p: [[CGFloat]], _ w: Int, _ h: Int) -> CGFloat {
        let s = p[11][2] >= p[12][2] ? 11 : 12
        let hp = s + 12, a = s + 16
        if p[s][2] < VIS || p[hp][2] < VIS || p[a][2] < VIS { return -1 }
        return angle(p, s, hp, a, w, h)
    }
    static func shoulderTilt(_ p: [[CGFloat]], _ w: Int, _ h: Int) -> CGFloat { tilt(p, 11, 12, w, h) }
    static func hipTilt(_ p: [[CGFloat]], _ w: Int, _ h: Int) -> CGFloat { tilt(p, 23, 24, w, h) }
    static func tilt(_ p: [[CGFloat]], _ a: Int, _ b: Int, _ w: Int, _ h: Int) -> CGFloat {
        let dx = abs(p[a][0] - p[b][0]) * CGFloat(w), dy = abs(p[a][1] - p[b][1]) * CGFloat(h)
        return CGFloat(deg(atan2(Double(dy), Double(max(1, dx)))))
    }
}
