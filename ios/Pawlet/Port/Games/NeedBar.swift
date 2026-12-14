import UIKit

/// Yumuşak dolan ihtiyaç çubuğu (Android NeedBar.java). which: 0 tokluk, 1 neşe, 2 enerji, 3 temizlik
final class NeedBar: CanvasView {
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    var shown: CGFloat = -1
    var which: Int
    var label: String

    init(_ which: Int, _ label: String) { self.which = which; self.label = label; super.init(frame: .zero) }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    func val() -> CGFloat { which == 0 ? Needs.food : (which == 1 ? Needs.fun : (which == 2 ? Needs.energy : Needs.clean)) }

    override func onDraw(_ c: Canvas) {
        let v = val(); if shown < 0 { shown = 0 }
        shown += (v - shown) * 0.12
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D
        p.setTextSize(12.5 * d)
        let pct = "\(jround(v))%"
        var lab = label
        let room = W - p.measureText(pct) - 6 * d
        if p.measureText(lab) > room { if let sp = lab.firstIndex(of: " "), sp != lab.startIndex { lab = String(lab[..<sp]) } }
        while lab.count > 1 && p.measureText(lab) > room { lab = String(lab.dropLast()) }
        p.setColor(Ui.SUB); c.drawText(lab, 0, 13 * d, p); p.setTextAlign(.RIGHT); p.setColor(Ui.TEXT); c.drawText(pct, W, 13 * d, p); p.setTextAlign(.LEFT)
        let y = H - 8 * d
        p.setColor(0x22000000); c.drawRoundRect(0, y, W, y + 6 * d, 3 * d, 3 * d, p)
        p.setColor(Needs.color(v)); c.drawRoundRect(0, y, max(6 * d, W * shown / 100), y + 6 * d, 3 * d, 3 * d, p)
        if abs(v - shown) > 0.2 { postInvalidateOnAnimation() } else { postInvalidateDelayed(1000) }
    }
}
