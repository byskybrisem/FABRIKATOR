import UIKit

/// Çubuk çizgi yerine dolgulu "manken" insan çizimi: konik uzuvlar, gövde, boyun, baş, eller ve ayakkabılar.
/// (Android Figure.java birebir.)
final class Figure {
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    let q = Path()
    init() { p.setStyle(.FILL) }

    /// A'dan B'ye konik kapsül (yarıçap ra → rb)
    func limb(_ c: Canvas, _ ax: CGFloat, _ ay: CGFloat, _ ra: CGFloat, _ bx: CGFloat, _ by: CGFloat, _ rb: CGFloat, _ col: Int) {
        p.setColor(col)
        let dx = bx - ax, dy = by - ay
        let L = hypot(dx, dy)
        c.drawCircle(ax, ay, ra, p)
        c.drawCircle(bx, by, rb, p)
        if L < 0.5 { return }
        let nx = -dy / L, ny = dx / L
        q.reset()
        q.moveTo(ax + nx * ra, ay + ny * ra)
        q.lineTo(bx + nx * rb, by + ny * rb)
        q.lineTo(bx - nx * rb, by - ny * rb)
        q.lineTo(ax - nx * ra, ay - ny * ra)
        q.close()
        c.drawPath(q, p)
    }

    static func shade(_ col: Int, _ f: CGFloat) -> Int {
        let a = (col >> 24) & 0xFF
        let r = ji(CGFloat((col >> 16) & 255) * f)
        let g = ji(CGFloat((col >> 8) & 255) * f)
        let b = ji(CGFloat(col & 255) * f)
        return (a << 24) | (min(255, r) << 16) | (min(255, g) << 8) | min(255, b)
    }
    static let SKIN = 0xFFECBC91, SHIRT = 0xFFF28C38, SHORTS = 0xFF405C8A, SHOE = 0xFFEDE6DC, HAIR = 0xFF3B2A20

    static let OUT = 0xFF161210
    static func mix(_ a: Int, _ b: Int, _ f: CGFloat) -> Int {
        let ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255
        let br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255
        let r = ji(CGFloat(ar) + CGFloat(br - ar) * f)
        let g = ji(CGFloat(ag) + CGFloat(bg - ag) * f)
        let bl = ji(CGFloat(ab) + CGFloat(bb - ab) * f)
        return (a & 0xFF000000) | (r << 16) | (g << 8) | bl
    }

    /// kas şişkinlikli uzuv: a→orta(t)→b; pass 0 = dış çizgi, 1 = dolgu + ışık
    func seg(_ c: Canvas, _ ax: CGFloat, _ ay: CGFloat, _ bx: CGFloat, _ by: CGFloat, _ ra: CGFloat, _ rm: CGFloat, _ rb: CGFloat,
             _ col: Int, _ t: CGFloat, _ pass: Int, _ o: CGFloat, _ hi: Bool) {
        let mx = ax + (bx - ax) * t, my = ay + (by - ay) * t
        if pass == 0 {
            limb(c, ax, ay, ra + o, mx, my, rm + o, col)
            limb(c, mx, my, rm + o, bx, by, rb + o, col)
            return
        }
        limb(c, ax, ay, ra, mx, my, rm, col)
        limb(c, mx, my, rm, bx, by, rb, col)
        if !hi { return }
        let dx = bx - ax, dy = by - ay
        let L = hypot(dx, dy)
        if L < 0.5 { return }
        var nx = -dy / L, ny = dx / L
        if nx + ny > 0 { nx = -nx; ny = -ny }
        let h = Figure.mix(col, 0xFFFFFFFF, 0.28)
        let s: CGFloat = 0.45
        limb(c, ax + nx * ra * s, ay + ny * ra * s, ra * 0.38, mx + nx * rm * s, my + ny * rm * s, rm * 0.38, h)
        limb(c, mx + nx * rm * s, my + ny * rm * s, rm * 0.38, bx + nx * rb * s, by + ny * rb * s, rb * 0.3, h)
    }

    // ---------- gelişmiş yan görünüm illüstrasyonu (degrade ışık, kas kıvrımı, dış çizgi, yüz, ayakkabı)
    var K: CGFloat = 1, DR: CGFloat = 1
    let sp = Paint(Paint.ANTI_ALIAS_FLAG)
    let ov = RectF()
    static func sh(_ col: Int, _ f: CGFloat) -> Int { 0xFF000000 | (shade(col | 0xFF000000, f) & 0xFFFFFF) }
    static func between(_ a0: Double, _ sweep: Double, _ x: Double) -> Bool {
        let tp = 2 * Double.pi
        let d = ((x - a0).truncatingRemainder(dividingBy: tp) + tp).truncatingRemainder(dividingBy: tp)
        return d < sweep
    }
    func cap(_ q: Path, _ cx: CGFloat, _ cy: CGFloat, _ r: CGFloat, _ a0: Double, _ ux: Double, _ uy: Double) {
        ov.set(cx - r, cy - r, cx + r, cy + r)
        let au = atan2(uy, ux)
        let pos = Figure.between(a0, Double.pi, au)
        q.arcTo(ov, CGFloat(a0 * 180 / Double.pi), pos ? 180 : -180)
    }

    /// kaslı uzuv: bf ön, bb arka şişkinlik; lines = {f,o1,o2,w} iç kas çizgileri
    func seg(_ c: Canvas, _ ax: CGFloat, _ ay: CGFloat, _ bx: CGFloat, _ by: CGFloat, _ ra0: CGFloat, _ rb0: CGFloat, _ bf0: CGFloat, _ bb0: CGFloat,
             _ col: Int, _ t: CGFloat, _ dark: CGFloat, _ lines: [CGFloat]...) {
        let k = K
        let ra = ra0 * k, rb = rb0 * k, bf = bf0 * k, bb = bb0 * k
        let dx = bx - ax, dy = by - ay
        let L = max(0.001, hypot(dx, dy))
        let ux = dx / L, uy = dy / L
        var nx = -uy, ny = ux
        if nx * DR - ny * 0.2 < 0 { nx = -nx; ny = -ny }
        let mx = ax + dx * t, my = ay + dy * t, rm = ra + (rb - ra) * t
        let fwd = rm + bf, bck = rm + bb
        q.reset()
        q.moveTo(ax + nx * ra, ay + ny * ra)
        q.cubicTo(mx + nx * fwd - ux * L * 0.2, my + ny * fwd - uy * L * 0.2,
                  mx + nx * fwd + ux * L * 0.25, my + ny * fwd + uy * L * 0.25,
                  bx + nx * rb, by + ny * rb)
        cap(q, bx, by, rb, Double(atan2(ny, nx)), Double(ux), Double(uy))
        q.cubicTo(mx - nx * bck + ux * L * 0.25, my - ny * bck + uy * L * 0.25,
                  mx - nx * bck - ux * L * 0.2, my - ny * bck - uy * L * 0.2,
                  ax - nx * ra, ay - ny * ra)
        cap(q, ax, ay, ra, Double(atan2(-ny, -nx)), Double(-ux), Double(-uy))
        q.close()
        let lx: CGFloat = nx + ny < 0 ? nx : -nx
        let ly: CGFloat = nx + ny < 0 ? ny : -ny
        let gcols: [Int] = [Figure.sh(col, dark * 1.18), Figure.sh(col, dark), Figure.sh(col, dark * 0.72)]
        p.setShader(LinearGradient(mx + lx * rm, my + ly * rm, mx - lx * rm, my - ly * rm, gcols, [0, 0.45, 1], .CLAMP))
        p.setStyle(.FILL)
        c.drawPath(q, p)
        p.setShader(nil)
        sp.setStyle(.STROKE)
        sp.setColor(Figure.OUT)
        sp.setStrokeWidth(0.75 * k)
        sp.setStrokeJoin(.ROUND)
        sp.setStrokeCap(.ROUND)
        c.drawPath(q, sp)
        for l in lines {
            let f = l[0]
            let p1x = ax + dx * l[1] + nx * f * rm, p1y = ay + dy * l[1] + ny * f * rm
            let p2x = ax + dx * l[2] + nx * f * rm * 0.6, p2y = ay + dy * l[2] + ny * f * rm * 0.6
            q.reset()
            q.moveTo(p1x, p1y)
            q.quadTo((p1x + p2x) / 2 + nx * rm * 0.15, (p1y + p2y) / 2 + ny * rm * 0.15, p2x, p2y)
            sp.setColor((0xCC << 24) | (Figure.sh(col, dark * 0.6) & 0xFFFFFF))
            sp.setStrokeWidth(l[3] * k)
            c.drawPath(q, sp)
        }
    }

    func hand(_ c: Canvas, _ x: CGFloat, _ y: CGFloat, _ vx: CGFloat, _ vy: CGFloat, _ r: CGFloat, _ dark: CGFloat) {
        let k = K
        c.save()
        c.translate(x, y)
        c.rotate(atan2(vy, vx) * 180 / CGFloat.pi)
        c.scale(1.25, 1)
        ov.set(-r * k, -r * k, r * k, r * k)
        p.setStyle(.FILL)
        p.setColor(Figure.sh(Figure.SKIN, dark))
        c.drawOval(ov, p)
        sp.setColor(Figure.OUT)
        sp.setStrokeWidth(0.7 * k / 1.1)
        c.drawOval(ov, sp)
        c.restore()
    }

    /// yöne dönük spor ayakkabı: topuk ayak bileğinde, burun ayak ucuna doğru
    func shoe(_ c: Canvas, _ x: CGFloat, _ y: CGFloat, _ vx: CGFloat, _ vy: CGFloat, _ knx: CGFloat, _ kny: CGFloat, _ dark: CGFloat) {
        let k = K
        let an = atan2(Double(vy), Double(vx))
        c.save()
        c.translate(x, y)
        c.rotate(CGFloat(an * 180 / Double.pi))
        if -sin(an) * Double(knx - x) + cos(an) * Double(kny - y) > 0 { c.scale(1, -1) }
        q.reset()
        q.moveTo(-2.6 * k, -2.4 * k)
        q.cubicTo(-1 * k, -3.6 * k, 2 * k, -3.4 * k, 3.6 * k, -2.4 * k)
        q.cubicTo(6 * k, -1.8 * k, 8.6 * k, -1.2 * k, 8.8 * k, 0.6 * k)
        q.lineTo(8.8 * k, 1.9 * k)
        q.lineTo(-3 * k, 1.9 * k)
        q.cubicTo(-3.6 * k, 0.6 * k, -3.4 * k, -1.4 * k, -2.6 * k, -2.4 * k)
        q.close()
        p.setStyle(.FILL)
        p.setShader(LinearGradient(0, -3.4 * k, 0, 1.9 * k, Figure.sh(Figure.SHOE, dark * 1.05), Figure.sh(Figure.SHOE, dark * 0.8), .CLAMP))
        c.drawPath(q, p)
        p.setShader(nil)
        sp.setColor(Figure.OUT)
        sp.setStrokeWidth(0.7 * k)
        c.drawPath(q, sp)
        p.setColor(Figure.sh(Figure.SHIRT, dark))
        c.drawRect(-3.3 * k, 0.9 * k, 8.8 * k, 1.9 * k, p)
        sp.setStrokeWidth(0.5 * k)
        c.drawRect(-3.3 * k, 0.9 * k, 8.8 * k, 1.9 * k, sp)
        sp.setStrokeWidth(0.45 * k)
        for i in 0..<3 {
            let fi = CGFloat(i)
            c.drawLine((1 + fi * 1.3) * k, -2.9 * k + fi * 0.2 * k, (1.6 + fi * 1.3) * k, -1.7 * k + fi * 0.2 * k, sp)
        }
        q.reset()
        q.moveTo(-1.2 * k, -0.4 * k)
        q.quadTo(2 * k, 0.6 * k, 5.4 * k, -0.4 * k)
        sp.setColor(Figure.sh(Figure.SHIRT, dark))
        sp.setStrokeWidth(0.6 * k)
        c.drawPath(q, sp)
        c.restore()
    }

    /// "M x y C .. L .. Z" birim koordinatlı yol
    static func P(_ d: String) -> Path {
        let r = Path()
        let t = d.split(whereSeparator: { $0 == " " || $0 == "\n" || $0 == "\t" }).map(String.init)
        var i = 0
        while i < t.count {
            let o = t[i]; i += 1
            switch o {
            case "M": r.moveTo(f(t[i]), f(t[i + 1])); i += 2
            case "L": r.lineTo(f(t[i]), f(t[i + 1])); i += 2
            case "C": r.cubicTo(f(t[i]), f(t[i + 1]), f(t[i + 2]), f(t[i + 3]), f(t[i + 4]), f(t[i + 5])); i += 6
            case "Z": r.close()
            default: break
            }
        }
        return r
    }
    static func f(_ s: String) -> CGFloat { CGFloat(Double(s) ?? 0) }
    static var FACE: Path = Figure.P("M -4.6 3.2 C -6.4 1.5 -6.8 -1.5 -6.2 -3.5 C -5.6 -6.6 -2 -7.6 1.5 -7.2 C 4.2 -6.6 5.4 -4.6 5.2 -2.4 C 5.6 -2 5.6 -1.6 5.4 -1.2 C 5.8 -0.4 6.8 0.6 7.1 1.4 C 7.3 2 6.4 2.3 5.8 2.2 C 5.9 2.6 6.2 3 6 3.4 L 5.6 3.8 C 5.9 3.9 6 4.2 5.9 4.4 C 5.8 5.4 5.4 6 4.6 6 C 3 6 1.2 5.4 0.2 4.4 C -1.4 3.6 -3.2 3.6 -4.6 3.2 Z")
    static var EAR: Path = Figure.P("M -0.2 -1 C -1.8 -2 -3 -0.4 -2.6 1.2 C -2.4 2.8 -1 3.2 -0.3 2.4 C -0.6 1.4 -0.4 0 -0.2 -1 Z")
    static var EAR2: Path = Figure.P("M -0.9 -0.2 C -2 -0.4 -2 1.4 -1 1.8")
    static var HAIRP: Path = Figure.P("M -4.4 3 C -6.9 1 -7.2 -5 -3 -7.4 C 0.5 -9 5 -7.6 5.4 -3.6 C 4.2 -4.6 2.6 -4.4 1.6 -4 C 1 -2.8 1.1 -1.2 1.1 0.8 L 0.3 0.8 C 0 -1.2 -1.2 -1.9 -2.4 -1.4 C -3.2 -0.6 -3.1 1.6 -3 3 Z")
    static var SHINE: Path = Figure.P("M -3.6 -5.6 C -1.4 -6.6 1.2 -6.8 3.4 -5.8")
    static var EYE: Path = Figure.P("M 2.7 -0.3 C 3.2 -1.1 4.2 -1 4.6 -0.4 C 4 0.2 3.2 0.2 2.7 -0.3 Z")
    static var LID: Path = Figure.P("M 2.6 -0.5 C 3.2 -1.3 4.2 -1.2 4.7 -0.5")
    static var BROW: Path = Figure.P("M 2.5 -1.9 C 3.3 -2.5 4.4 -2.4 5 -1.9")
    static var NOS: Path = Figure.P("M 6 1.7 C 6.3 1.9 6.5 1.9 6.6 1.7")
    static var MOUTH: Path = Figure.P("M 4.9 3.75 C 5.2 3.95 5.5 3.9 5.65 3.8")

    /// yön ipucu: 0 ayak ucuna bak, 1 yüzüstü (yere bak), 2 sırtüstü (yukarı bak)
    var face = 0

    /// profil baş: boyun yönüne göre döner; yatayda yüz face'e göre yere/yukarı bakar
    func head(_ c: Canvas, _ x: CGFloat, _ y: CGFloat, _ nbx: CGFloat, _ nby: CGFloat) {
        let k = K
        var d = DR
        var ux = x - nbx, uy = y - nby
        let L = max(0.001, hypot(ux, uy))
        ux /= L; uy /= L
        let rot = atan2(Double(ux), Double(-uy))
        if abs(ux) > abs(uy) && face != 0 {
            let sg: Double = face == 1 ? 1 : -1
            d = sin(rot) * sg > 0 ? 1 : -1
        }
        let lx: CGFloat = -1.2 * d, ly: CGFloat = 4.4
        let cr = CGFloat(cos(rot)), sr = CGFloat(sin(rot))
        seg(c, nbx, nby, x + (lx * cr - ly * sr) * k, y + (lx * sr + ly * cr) * k, 2.9, 2.6, 0.3, 0.3, Figure.SKIN, 0.4, 0.88)
        c.save()
        c.translate(x, y)
        c.rotate(CGFloat(rot * 180 / Double.pi))
        c.scale(d * k, k)
        p.setStyle(.FILL)
        p.setShader(LinearGradient(-6, -6, 6, 6, Figure.sh(Figure.SKIN, 1.1), Figure.sh(Figure.SKIN, 0.82), .CLAMP))
        c.drawPath(Figure.FACE, p)
        p.setShader(nil)
        sp.setColor(Figure.OUT); sp.setStrokeWidth(0.75); c.drawPath(Figure.FACE, sp)
        p.setColor(0x40F27366); c.drawCircle(3.4, 2.4, 1.3, p)
        p.setColor(Figure.sh(Figure.SKIN, 0.9)); c.drawPath(Figure.EAR, p)
        sp.setStrokeWidth(0.5); c.drawPath(Figure.EAR, sp)
        sp.setColor(Figure.sh(Figure.SKIN, 0.6)); sp.setStrokeWidth(0.35); c.drawPath(Figure.EAR2, sp)
        p.setShader(LinearGradient(0, -9, 0, 3, Figure.sh(Figure.HAIR, 1.6), Figure.sh(Figure.HAIR, 0.8), .CLAMP))
        c.drawPath(Figure.HAIRP, p)
        p.setShader(nil)
        sp.setColor(Figure.OUT); sp.setStrokeWidth(0.65); c.drawPath(Figure.HAIRP, sp)
        sp.setColor(0x2EFFFFFF); sp.setStrokeWidth(0.6); c.drawPath(Figure.SHINE, sp)
        p.setColor(0xFFFFFFFF); c.drawPath(Figure.EYE, p)
        sp.setColor(Figure.OUT); sp.setStrokeWidth(0.3); c.drawPath(Figure.EYE, sp)
        p.setColor(0xFF3B291F); c.drawCircle(4, -0.45, 0.45, p)
        p.setColor(0xFFFFFFFF); c.drawCircle(4.12, -0.6, 0.14, p)
        sp.setStrokeWidth(0.45); c.drawPath(Figure.LID, sp)
        sp.setColor(Figure.HAIR); sp.setStrokeWidth(0.7); c.drawPath(Figure.BROW, sp)
        sp.setColor(Figure.sh(Figure.SKIN, 0.55)); sp.setStrokeWidth(0.3); c.drawPath(Figure.NOS, sp)
        sp.setColor(Figure.sh(Figure.SKIN, 0.45)); sp.setStrokeWidth(0.35); c.drawPath(Figure.MOUTH, sp)
        c.restore()
    }

    /// FormArt 12 noktalı yan görünüm (100'lük kutu, k ölçek, o kayma)
    func side(_ c: Canvas, _ P: [CGFloat], _ ox: CGFloat, _ oy: CGFloat, _ k: CGFloat) {
        var x = [CGFloat](repeating: 0, count: 12), y = [CGFloat](repeating: 0, count: 12)
        for i in 0..<12 { x[i] = ox + P[i * 2] * k; y[i] = oy + P[i * 2 + 1] * k }
        K = k
        DR = x[7] >= x[6] ? 1 : -1
        let D: CGFloat = 0.72
        var fv: [CGFloat] = [x[7] - x[6], y[7] - y[6]]
        if hypot(fv[0], fv[1]) < 1 { fv[0] = DR; fv[1] = 0 }
        let fy0: CGFloat = max(max(y[6], y[11]), max(y[3], y[9])) + 2.6 * k
        let fy: CGFloat = max(fy0, y[7] + 1.5 * k)
        var mnx = x[0], mxx = x[0]
        for v in x { mnx = min(mnx, v); mxx = max(mxx, v) }
        p.setStyle(.FILL)
        p.setColor(0x59000000)
        c.drawOval(mnx - 3 * k, fy - 1.6 * k, mxx + 3 * k, fy + 1.6 * k, p)
        let SKIN = Figure.SKIN, SHIRT = Figure.SHIRT, SHORTS = Figure.SHORTS
        // arka bacak ve kol
        seg(c, x[4], y[4], x[10], y[10], 4.4, 3.4, 0.9, 0.4, SHORTS, 0.4, D)
        var t = Figure.lerp(x[4], y[4], x[10], y[10], 0.62)
        seg(c, t[0], t[1], x[10], y[10], 3.5, 3.3, 0.5, 0.3, SKIN, 0.5, D)
        seg(c, x[10], y[10], x[11], y[11], 3.2, 2.1, 0.2, 1.2, SKIN, 0.3, D)
        shoe(c, x[11], y[11], fv[0], fv[1], x[10], y[10], D)
        seg(c, x[1], y[1], x[8], y[8], 3.4, 2.6, 0.6, 0.5, SKIN, 0.4, D)
        t = Figure.lerp(x[1], y[1], x[8], y[8], 0.5)
        seg(c, x[1], y[1], t[0], t[1], 3.6, 3.3, 0.6, 0.5, SHIRT, 0.5, D)
        seg(c, x[8], y[8], x[9], y[9], 2.5, 1.8, 0.5, 0.3, SKIN, 0.35, D)
        hand(c, x[9], y[9], x[9] - x[8], y[9] - y[8], 1.9, D)
        // gövde
        t = Figure.lerp(x[1], y[1], x[4], y[4], 0.8)
        seg(c, x[1], y[1], t[0], t[1], 6.4, 5.2, 1.6, 0.6, SHIRT, 0.3, 1, [0.35, 0.15, 0.42, 0.45])
        t = Figure.lerp(x[1], y[1], x[4], y[4], 0.72)
        seg(c, t[0], t[1], x[4], y[4], 5.3, 5.2, 0.4, 0.8, SHORTS, 0.5, 1)
        head(c, x[0], y[0], x[1], y[1])
        // ön bacak
        seg(c, x[4], y[4], x[5], y[5], 4.6, 3.5, 1.1, 0.4, SHORTS, 0.4, 1, [0.3, 0.3, 0.8, 0.45])
        t = Figure.lerp(x[4], y[4], x[5], y[5], 0.66)
        seg(c, t[0], t[1], x[5], y[5], 3.7, 3.4, 0.6, 0.3, SKIN, 0.5, 1)
        seg(c, x[5], y[5], x[6], y[6], 3.4, 2.2, 0.2, 1.3, SKIN, 0.3, 1, [-0.4, 0.15, 0.55, 0.4])
        shoe(c, x[6], y[6], fv[0], fv[1], x[5], y[5], 1)
        // ön kol
        seg(c, x[1], y[1], x[2], y[2], 3.6, 2.7, 0.8, 0.6, SKIN, 0.4, 1, [0.3, 0.35, 0.8, 0.4])
        t = Figure.lerp(x[1], y[1], x[2], y[2], 0.5)
        seg(c, x[1], y[1], t[0], t[1], 3.9, 3.5, 0.7, 0.6, SHIRT, 0.5, 1)
        seg(c, x[2], y[2], x[3], y[3], 2.7, 1.9, 0.6, 0.3, SKIN, 0.35, 1)
        hand(c, x[3], y[3], x[3] - x[2], y[3] - y[2], 2.0, 1)
    }
    static func lerp(_ ax: CGFloat, _ ay: CGFloat, _ bx: CGFloat, _ by: CGFloat, _ f: CGFloat) -> [CGFloat] {
        [ax + (bx - ax) * f, ay + (by - ay) * f]
    }

    /// MediaPipe 33 noktası (ekran koordinatlarında x[],y[],v[]) üstüne yarı saydam, çizgili ve gölgeli manken
    func pose(_ c: Canvas, _ x: [CGFloat], _ y: [CGFloat], _ v: [CGFloat], _ tint: Int, _ me: Bool) {
        var sw = hypot(x[11] - x[12], y[11] - y[12])
        if sw < 4 { sw = hypot(x[23] - x[24], y[23] - y[24]) }
        if sw < 4 { return }
        let a = me ? 0xD8 : 0x55
        let body = (a << 24) | (tint & 0xFFFFFF)
        let dark = (a << 24) | (Figure.shade(tint, 0.72) & 0xFFFFFF)
        let skin = (a << 24) | (Figure.SKIN & 0xFFFFFF)
        let out = ((me ? 0xAA : 0x33) << 24) | (Figure.OUT & 0xFFFFFF)
        var S: [[CGFloat]] = []
        var C: [Int] = []
        let Lg: [[Int]] = [[23, 25, 27, 31], [24, 26, 28, 32]]
        let A: [[Int]] = [[11, 13, 15], [12, 14, 16]]
        for s in 0..<2 {
            let col = s == 0 ? dark : body
            let l = Lg[s], r = A[s]
            if Figure.ok(v, l[0], l[1]) {
                S.append([x[l[0]], y[l[0]], x[l[1]], y[l[1]], sw * 0.17, sw * 0.18, sw * 0.12, 0.4]); C.append(col)
            }
            if Figure.ok(v, l[1], l[2]) {
                S.append([x[l[1]], y[l[1]], x[l[2]], y[l[2]], sw * 0.115, sw * 0.125, sw * 0.085, 0.3]); C.append(col)
                S.append([x[l[2]], y[l[2]], x[l[2]], y[l[2]], sw * 0.09, sw * 0.09, sw * 0.09, 0.4]); C.append(col)
            }
            let hl = s == 0 ? 29 : 30
            let shc = ((me ? 0xE0 : 0x66) << 24) | (Figure.SHOE & 0xFFFFFF)
            if v[l[2]] >= 0.2 {
                if v[hl] >= 0.2 && v[l[3]] >= 0.2 {
                    S.append([x[hl], y[hl], x[l[3]], y[l[3]], sw * 0.10, sw * 0.10, sw * 0.07, 0.5]); C.append(shc)
                } else {
                    let fx: CGFloat = v[l[3]] >= 0.2 ? x[l[3]] - x[l[2]] : (Figure.ok(v, 0, 11, 12) ? x[0] - (x[11] + x[12]) / 2 : 1)
                    let d: CGFloat = fx >= 0 ? 1 : -1
                    let bx: CGFloat = v[hl] >= 0.2 ? x[hl] : x[l[2]] - d * sw * 0.08
                    let by: CGFloat = (v[hl] >= 0.2 ? y[hl] : y[l[2]]) + sw * 0.04
                    S.append([bx, by, bx + d * sw * 0.45, by + sw * 0.02, sw * 0.10, sw * 0.10, sw * 0.07, 0.5]); C.append(shc)
                }
            }
            if s == 1 && Figure.ok(v, 11, 12, 23, 24) {
                let m1x = (x[11] + x[12]) / 2, m1y = (y[11] + y[12]) / 2
                let m2x = (x[23] + x[24]) / 2, m2y = (y[23] + y[24]) / 2
                S.append([m1x, m1y, m2x, m2y, sw * 0.5, sw * 0.42, sw * 0.4, 0.45]); C.append(body)
            }
            if Figure.ok(v, r[0], r[1]) {
                S.append([x[r[0]], y[r[0]], x[r[1]], y[r[1]], sw * 0.11, sw * 0.12, sw * 0.085, 0.45]); C.append(col)
            }
            if Figure.ok(v, r[1], r[2]) {
                S.append([x[r[1]], y[r[1]], x[r[2]], y[r[2]], sw * 0.085, sw * 0.09, sw * 0.065, 0.35]); C.append(col)
                S.append([x[r[2]], y[r[2]], x[r[2]], y[r[2]], sw * 0.08, sw * 0.08, sw * 0.08, 0.5]); C.append(skin)
            }
        }
        var hx: CGFloat = 0, hy: CGFloat = 0, hr: CGFloat = 0
        let hasHead = Figure.ok(v, 0, 11, 12)
        if hasHead {
            let mx = (x[11] + x[12]) / 2, my = (y[11] + y[12]) / 2
            S.insert([mx, my, x[0], y[0] + sw * 0.1, sw * 0.1, sw * 0.095, sw * 0.09, 0.5], at: 0); C.insert(skin, at: 0)
            hx = x[0]; hy = y[0]
            if Figure.ok(v, 7, 8) { hx = (x[7] + x[8]) / 2; hy = (y[7] + y[8]) / 2 }
            hr = sw * 0.32
        }
        let o = max(2, sw * 0.025)
        for g in S { seg(c, g[0], g[1], g[2], g[3], g[4], g[5], g[6], out, g[7], 0, o, false) }
        if hasHead { p.setColor(out); c.drawCircle(hx, hy, hr + o, p) }
        for i in 0..<S.count {
            let g = S[i]
            seg(c, g[0], g[1], g[2], g[3], g[4], g[5], g[6], C[i], g[7], 1, o, me)
        }
        if hasHead {
            p.setColor(skin); c.drawCircle(hx, hy, hr, p)
            p.setColor((a << 24) | (Figure.HAIR & 0xFFFFFF))
            c.drawArc(hx - hr, hy - hr, hx + hr, hy + hr * 0.8, 180, 180, false, p)
        }
    }
    static func ok(_ v: [CGFloat], _ i: Int...) -> Bool {
        for k in i { if v[k] < 0.3 { return false } }
        return true
    }
}
