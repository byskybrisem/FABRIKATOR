import UIKit

// NavIcon.java: alt menü için tek tip çizgi ikonlar (ev, dambıl, pati, sohbet, kişi). Renk seçili duruma göre değişir.

final class NavIcon: CanvasView {
    let k: Int
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    let path = Path()
    var color = 0xFFB9A592
    var fill = false
    var anim = -1

    init(_ k: Int) {
        self.k = k
        super.init(frame: .zero)
        p.setStrokeCap(.ROUND)
        p.setStrokeJoin(.ROUND)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    func set(_ col: Int, _ filled: Bool) {
        let was = fill
        color = col
        fill = filled
        if filled && !was { anim = JSys.currentTimeMillis() }
        invalidate()
    }

    override func onDraw(_ c: Canvas) {
        let w = CGFloat(getWidth()), h = CGFloat(getHeight()), s = min(w, h) / 24, ox = (w - 24 * s) / 2, oy = (h - 24 * s) / 2
        c.save(); c.translate(ox, oy); c.scale(s, s)
        let now = JSys.currentTimeMillis()
        let e: CGFloat = anim < 0 ? 1 : min(1, CGFloat(now - anim) / 520)
        let live = e < 1 || (fill && (k == 2 || k == 3))
        let b = CGFloat(sin(Double.pi * Double(e))) * (1 - e * 0.6)
        if k == 2 && fill {
            let br = 1 + 0.06 * CGFloat(sin(Double(now) / 380.0))
            c.scale(br, br, 12, 12)
        } else if e < 1 {
            c.translate(0, -3.2 * b)
            c.scale(1 + 0.22 * b, 1 + 0.22 * b, 12, 12)
            if k == 1 { c.rotate(-18 * CGFloat(sin(2 * Double.pi * Double(e))) * (1 - e), 12, 12) }
            if k == 4 { c.rotate(10 * CGFloat(sin(2 * Double.pi * Double(e))) * (1 - e), 12, 20) }
        }
        if live { postInvalidateOnAnimation() }
        p.setColor(color); p.setStrokeWidth(2); p.setStyle(.STROKE); path.reset()
        switch k {
        case 0:
            path.moveTo(3, 11); path.lineTo(12, 3.5); path.lineTo(21, 11); path.moveTo(5.5, 9.5); path.lineTo(5.5, 20); path.lineTo(18.5, 20); path.lineTo(18.5, 9.5)
            path.moveTo(10, 20); path.lineTo(10, 14.5); path.lineTo(14, 14.5); path.lineTo(14, 20)
        case 1:
            path.moveTo(7, 12); path.lineTo(17, 12); c.drawRoundRect(3.5, 7.5, 7, 16.5, 1.5, 1.5, p); c.drawRoundRect(17, 7.5, 20.5, 16.5, 1.5, 1.5, p)
            path.moveTo(2, 10); path.lineTo(2, 14); path.moveTo(22, 10); path.lineTo(22, 14)
        case 2:
            p.setStyle(.FILL); c.drawOval(7, 12.5, 17, 21, p); c.drawOval(3, 8, 7, 12.5, p); c.drawOval(17, 8, 21, 12.5, p); c.drawOval(7, 3.5, 11, 8.5, p); c.drawOval(13, 3.5, 17, 8.5, p)
        case 3:
            path.addRoundRect(RectF(3, 4, 21, 16.5), 5, 5, .CW); path.moveTo(8, 16.5); path.lineTo(7, 20.5); path.lineTo(12, 16.5)
            if fill {
                p.setStyle(.FILL)
                for d in 0..<3 {
                    let ph = CGFloat((Double(now) / 650.0 - Double(d) * 0.22).truncatingRemainder(dividingBy: 1.0))
                    let dy: CGFloat = ph < 0.35 ? -1.6 * CGFloat(sin(Double.pi * Double(ph) / 0.35)) : 0
                    c.drawCircle(8.5 + CGFloat(d) * 3.5, 10.3 + dy, 1.2, p)
                }
                p.setStyle(.STROKE)
            }
        default:
            c.drawCircle(12, 8, 4, p); path.moveTo(4, 20.5); path.cubicTo(4, 15.5, 8, 13.5, 12, 13.5); path.cubicTo(16, 13.5, 20, 15.5, 20, 20.5)
        }
        if fill && k != 2 && k != 3 { p.setAlpha(60); p.setStyle(.FILL); c.drawPath(path, p); p.setAlpha(255); p.setStyle(.STROKE) }
        c.drawPath(path, p); c.restore()
    }
}
