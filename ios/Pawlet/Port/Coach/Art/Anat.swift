import UIKit

/// Yanlış formda büyüteç içinde anatomi: kas lifi yırtılması, bağ kopması, disk fıtığı, tendon zorlanması, kemikte stres çatlağı.
/// Birim koordinat (±11), g=0 sağlam → 1 hasar. Görsel kodla çizilir. (Android Anat.java birebir.)
enum Anat {
    static let NONE = 0, MUS = 1, LIG = 2, DISC = 3, TEN = 4, BONE = 5
    static var NAME: [String] = ["", "Kas yırtığı", "Bağ kopması", "Disk fıtığı", "Tendon zorlanması", "Stres çatlağı"]
    static let BN = 0xFFF1E6C8, BO = 0xFF5D4E37, FIB = 0xFFEF9A9A, LG = 0xFFF8E1E8, TN = 0xFFF5F5F0, DS = 0xFF90CAF9, NV = 0xFFFFD54F
    static var J: [CGFloat] = [0.4, -0.3, 0.7, -0.6, 0.2, 0.5, -0.4]
    static var f: Paint = { let x = Paint(Paint.ANTI_ALIAS_FLAG); x.setStyle(.FILL); return x }()
    static var s: Paint = {
        let x = Paint(Paint.ANTI_ALIAS_FLAG)
        x.setStyle(.STROKE); x.setStrokeCap(.ROUND); x.setStrokeJoin(.ROUND)
        return x
    }()
    static var r = RectF()
    static var q = Path()

    static func ln(_ c: Canvas, _ col: Int, _ w: CGFloat, _ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) {
        s.setColor(col); s.setStrokeWidth(w); c.drawLine(x0, y0, x1, y1, s)
    }
    static func rr(_ c: Canvas, _ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat, _ rd: CGFloat, _ fc: Int, _ sc: Int, _ w: CGFloat) {
        r.set(x0, y0, x1, y1); f.setColor(fc); c.drawRoundRect(r, rd, rd, f)
        if w > 0 { s.setColor(sc); s.setStrokeWidth(w); c.drawRoundRect(r, rd, rd, s) }
    }
    static func ov(_ c: Canvas, _ cx: CGFloat, _ cy: CGFloat, _ rx: CGFloat, _ ry: CGFloat, _ fc: Int, _ sc: Int, _ w: CGFloat) {
        r.set(cx - rx, cy - ry, cx + rx, cy + ry); f.setColor(fc); c.drawOval(r, f)
        if w > 0 { s.setColor(sc); s.setStrokeWidth(w); c.drawOval(r, s) }
    }
    static func cl(_ v: CGFloat) -> CGFloat { max(0, min(1, v)) }

    /// büyüteç: merkez, yarıçap (px), tür, hasar
    static func inset(_ c: Canvas, _ cx: CGFloat, _ cy: CGFloat, _ R: CGFloat, _ kind: Int, _ g: CGFloat) {
        if kind <= 0 { return }
        f.setColor(0xFF14161E); c.drawCircle(cx, cy, R, f)
        c.save()
        q.reset(); q.addCircle(cx, cy, R, .CW); c.clipPath(q)
        c.translate(cx, cy); c.scale(R / 11.5, R / 11.5)
        switch kind {
        case MUS: mus(c, g)
        case LIG: lig(c, g)
        case DISC: disc(c, g)
        case TEN: ten(c, g)
        default: bone(c, g)
        }
        c.restore()
        s.setColor(0xFFEF5350); s.setStrokeWidth(max(2, R * 0.05)); c.drawCircle(cx, cy, R, s)
    }

    static func mus(_ c: Canvas, _ g: CGFloat) {
        let gap = cl((g - 0.5) * 2) * 3.2
        ov(c, 0, 0, 9, 4.05, 0xFF8E1B1B, 0, 0)
        for j in 0..<7 {
            let y = CGFloat(-3 + j)
            let yy = y / 4.2
            let w: CGFloat = 8.6 * sqrt(max(0, 1 - yy * yy))
            let jg: CGFloat = gap > 0 ? J[j] * 1.3 : 0
            ln(c, 0xFFB71C1C, 1.05, -w, y, -gap + jg, y)
            ln(c, 0xFFB71C1C, 1.05, gap + jg * 0.7, y, w, y)
            ln(c, FIB, 0.3, -w + 0.4, y - 0.2, -gap + jg - 0.2, y - 0.2)
            ln(c, FIB, 0.3, gap + jg * 0.7 + 0.2, y - 0.2, w - 0.4, y - 0.2)
        }
        ln(c, TN, 1.6, -10, 0, -8.4, 0)
        ln(c, TN, 1.6, 8.4, 0, 10, 0)
        if gap > 0 {
            f.setColor(0x88D32F2F); c.drawCircle(0, 0, gap * 1.1, f)
            f.setColor(0xFFD32F2F)
            c.drawCircle(0, 4.8 + gap, 0.5, f)
            c.drawCircle(0.7, 6 + gap, 0.4, f)
            c.drawCircle(-0.6, 6.6 + gap * 1.3, 0.45, f)
        }
    }

    static func lig(_ c: Canvas, _ g: CGFloat) {
        let a = cl(g) * 14
        let sn = g > 0.6
        let fr = cl((g - 0.6) / 0.4)
        rr(c, -2.8, -11, 2.8, -3, 1.2, BN, BO, 0.35)
        ov(c, -1.5, -2.6, 2.3, 2.3, BN, BO, 0.35)
        ov(c, 1.5, -2.6, 2.3, 2.3, BN, BO, 0.35)
        rr(c, -2.4, -8, 2.4, -3.2, 1, BN, 0, 0)
        c.save()
        c.rotate(a, 3.8, 1.4)
        rr(c, -4, 0.6, 4, 2.8, 1, BN, BO, 0.35)
        rr(c, -2.5, 2.2, 2.5, 11, 1, BN, BO, 0.35)
        rr(c, -3.6, 0.9, 3.6, 2.7, 0.8, BN, 0, 0)
        c.restore()
        let an = Double(a) * Double.pi / 180
        let lx = CGFloat(3.8 + (-8.1) * cos(an) - 3.6 * sin(an))
        let ly = CGFloat(1.4 + (-8.1) * sin(an) + 3.6 * cos(an))
        let tx: CGFloat = -3.9, ty: CGFloat = -5.5
        for i in 0..<4 {
            let o = (CGFloat(i) - 1.5) * 0.45
            if !sn {
                ln(c, LG, 0.5, tx + o, ty, lx + o, ly)
                ln(c, 0xFFD81B60, 0.15, tx + o, ty, lx + o, ly)
            } else {
                let cut: CGFloat = 0.45 + J[i] * 0.15
                let mx = tx + (lx - tx) * cut, my = ty + (ly - ty) * cut, rt = fr * 1.6
                ln(c, LG, 0.5, tx + o, ty, mx + o - 0.3, my - rt - abs(J[i]))
                ln(c, LG, 0.5, mx + o + 0.3, my + rt + abs(J[i + 1]), lx + o, ly)
            }
        }
        if sn {
            f.setColor(0x99D32F2F)
            c.drawCircle(tx + (lx - tx) * 0.45 - 0.5, (ty + ly) / 2, 1.5 * fr + 0.3, f)
        }
    }

    static func vert(_ c: Canvas, _ y: CGFloat, _ ang: CGFloat) {
        c.save(); c.translate(0, y); c.rotate(ang)
        rr(c, -4.5, -1.8, 4.5, 1.8, 0.9, BN, BO, 0.35)
        rr(c, 4.2, -1, 7, 0.8, 0.6, BN, BO, 0.3)
        c.restore()
    }
    static func disc(_ c: Canvas, _ g: CGFloat) {
        let a = g * 9, b = g * 2.8
        ov(c, 0, -3.6, 4.4, 1.41, DS, 0xFF1E5A8A, 0.3)
        ov(c, b * 0.2, 3.6, 4.4, 4.4 * (0.32 + 0.05 * g), DS, 0xFF1E5A8A, 0.3)
        if b > 0.2 { ov(c, 4.2 + b * 0.4, 3.6, b * 0.75, b * 0.52, 0xFFE57373, 0xFFB71C1C, 0.3) }
        vert(c, -7.2, -a * 0.5); vert(c, 0, 0); vert(c, 7.2, a)
        q.reset(); q.moveTo(8.4, -11); q.cubicTo(8.4, 0, 8.4 + b * 1.1, 3.6, 8.4 + b * 0.1, 11)
        s.setColor(NV); s.setStrokeWidth(0.9); c.drawPath(q, s)
        if b > 1.5 {
            let al = ji(0x90 * cl((b - 1.5) / 1.3))
            f.setColor((al << 24) | 0xFFEB3B)
            c.drawCircle(8.4 + b * 0.8, 3.6, 1.6, f)
        }
    }

    static func ten(_ c: Canvas, _ g: CGFloat) {
        let fr = cl((g - 0.55) / 0.45)
        rr(c, -5, 4.5, 5, 11, 1.4, BN, BO, 0.35)
        q.reset(); q.moveTo(-4.5, -11); q.cubicTo(-4.8, -6, -2, -3, -1.4, -1); q.lineTo(1.4, -1); q.cubicTo(2, -3, 4.8, -6, 4.5, -11); q.close()
        f.setColor(0xFFB71C1C); c.drawPath(q, f)
        s.setColor(0xFF5D1010); s.setStrokeWidth(0.35); c.drawPath(q, s)
        for i in -3..<4 { let fi = CGFloat(i); ln(c, FIB, 0.25, fi * 0.9, -10.5, fi * 0.3, -1.6) }
        for i in 0..<5 {
            let x: CGFloat = -1.2 + CGFloat(i) * 0.6
            let br = (i == 0 || i == 4 || i == 1) && fr > 0
            if !br {
                ln(c, TN, 0.55, x, -1.2, x * 1.1, 4.8)
            } else {
                let m: CGFloat = 1.4 + J[i]
                ln(c, TN, 0.55, x, -1.2, x - fr * 0.6, m - fr * 1.2)
                ln(c, TN, 0.55, x * 1.1 + fr * 0.6, m + fr * 1.4, x * 1.1, 4.8)
            }
        }
        if g > 0.3 {
            let al = ji(0x60 * g)
            f.setColor((al << 24) | 0xFF5252)
            c.drawCircle(0, 1.8, 2.6 * g, f)
        }
    }

    static func bone(_ c: Canvas, _ g: CGFloat) {
        rr(c, -1.8, -9, 1.8, 9, 1.4, BN, BO, 0.35)
        ov(c, 0, -9.5, 3.2, 1.9, BN, BO, 0.35)
        ov(c, 0, 9.5, 2.8, 1.7, BN, BO, 0.35)
        let L = cl(g / 0.8) * 5.2
        let px: [CGFloat] = [-1.8, -0.9, 0, 0.9, 1.8], py: [CGFloat] = [1.2, 0.2, 1.6, 0.5, 1.6]
        if L > 0 {
            q.reset(); q.moveTo(px[0], py[0])
            var acc: CGFloat = 0
            for i in 0..<4 {
                let d = hypot(px[i + 1] - px[i], py[i + 1] - py[i])
                let t = cl((L - acc) / d)
                if t > 0 { q.lineTo(px[i] + (px[i + 1] - px[i]) * t, py[i] + (py[i + 1] - py[i]) * t) }
                acc += d
            }
            let al = ji(0x70 * cl(g))
            f.setColor((al << 24) | 0xFF5252); c.drawCircle(0, 1, 2.6, f)
            s.setColor(0xFF3E2723); s.setStrokeWidth(0.5); c.drawPath(q, s)
        }
        let ph = (g * 3).truncatingRemainder(dividingBy: 1)
        for i in 0..<3 {
            let x = CGFloat(-3 + i * 3), y = 8.6 - ph * 2.4
            ln(c, 0xFFFF8A80, 0.5, x, y + 2.2, x, y)
            ln(c, 0xFFFF8A80, 0.5, x, y, x - 0.7, y + 0.8)
            ln(c, 0xFFFF8A80, 0.5, x, y, x + 0.7, y + 0.8)
        }
    }
}
