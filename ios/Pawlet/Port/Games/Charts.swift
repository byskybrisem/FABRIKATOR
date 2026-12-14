import UIKit

/// Basit, yumuşak sütun grafiği (kullanım istatistikleri) ve mini oyun kartı resmi. (Android Charts.java)
/// Not: Java String[] lab içindeki null kontrolü düştü ([String], boş metin çizilmez).
final class BarChart: CanvasView {
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    var v: [CGFloat] = []
    var lab: [String] = []
    var hi = -1
    var grow: CGFloat = 0

    func set(_ v: [CGFloat], _ lab: [String], _ hi: Int) { self.v = v; self.lab = lab; self.hi = hi; grow = 0; invalidate() }

    override func onDraw(_ c: Canvas) {
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D, bot = H - 22 * d, top = 8 * d
        var mx: CGFloat = 1
        for x in v { mx = max(mx, x) }
        grow = min(1, grow + 0.06)
        p.setColor(0x22A8723E)
        for i in 0...3 { let y = bot - (bot - top) * CGFloat(i) / 3; c.drawRect(0, y, W, y + d, p) }
        let n = max(1, v.count); let slot = W / CGFloat(n), bw = min(slot * 0.62, 26 * d)
        for i in 0..<v.count {
            let x = slot * CGFloat(i) + slot / 2
            let h = (bot - top) * v[i] / mx * (1 - pow(1 - grow, 3))
            p.setShader(LinearGradient(0, bot - h, 0, bot, i == hi ? 0xFF9C7CF0 : 0xFFB9A4F0, i == hi ? 0xFF6B4CC8 : 0xFF8C74D8, .CLAMP))
            c.drawRoundRect(x - bw / 2, bot - max(h, 3 * d), x + bw / 2, bot, 6 * d, 6 * d, p); p.setShader(nil)
            if lab.count > i && !lab[i].isEmpty && (n <= 7 || i % 5 == 0 || i == n - 1) {
                p.setColor(i == hi ? Ui.TEXT : Ui.SUB); p.setTextSize(11.5 * d); p.setTextAlign(.CENTER); c.drawText(lab[i], x, H - 5 * d, p); p.setTextAlign(.LEFT)
            }
        }
        if grow < 1 { postInvalidateOnAnimation() }
    }
}

/// Mini oyun kartının resmi
final class GameTile: CanvasView {
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    let g: Int
    var head: Bitmap?
    let t0 = JSys.currentTimeMillis()

    init(_ g: Int) { self.g = g; super.init(frame: .zero); head = Pet.icon(Pet.species()) }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    override func onDraw(_ c: Canvas) {
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D, t = CGFloat(JSys.currentTimeMillis() - t0) / 1000
        let sky: [[Int]] = [[0xFF9FD3F2, 0xFFDDF1FB], [0xFFB8C8F5, 0xFFF3E6FF], [0xFF7FA2E0, 0xFFB9CFF5], [0xFFA8DDB5, 0xFFE8F7DA]]
        let clip = Path(); clip.addRoundRect(0, 0, W, H, 18 * d, 18 * d, .CW); c.save(); c.clipPath(clip)
        p.setShader(LinearGradient(0, 0, 0, H, sky[g][0], sky[g][1], .CLAMP)); c.drawRect(0, 0, W, H, p); p.setShader(nil)
        if g != 2 { p.setColor(0xFF8BC77A); c.drawOval(-W * 0.2, H * 0.72, W * 1.2, H * 1.3, p) }
        let s = H * 0.5
        switch g {
        case 0:
            IslandArt.ball(c, p, W * 0.72, H * 0.3 + abs(sin(t * 3)) * H * 0.08, H * 0.12, t * 200)
            IslandArt.coin(c, p, W * 0.3, H * 0.22, H * 0.07, abs(cos(t * 3)))
        case 1:
            let cols = [0xFFE57373, 0xFF64B5F6, 0xFFFFB74D, 0xFF81C784]
            for i in 0..<4 {
                let fi = CGFloat(i)
                let x = W * (0.15 + fi * 0.23), y = H * (0.3 + CGFloat(i % 2) * 0.12) + sin(t * 2 + fi) * H * 0.04
                p.setColor(cols[i]); c.drawOval(x - H * 0.08, y - H * 0.1, x + H * 0.08, y + H * 0.1, p)
            }
        case 2:
            for i in 0..<2 {
                let fi = CGFloat(i)
                let rot: CGFloat = i == 0 ? -12 : 12
                c.save(); c.rotate(rot, W * (0.32 + fi * 0.36), H * 0.45)
                p.setColor(0xFFFFF8EC); c.drawRoundRect(W * (0.2 + fi * 0.36), H * 0.18, W * (0.44 + fi * 0.36), H * 0.72, 8 * d, 8 * d, p)
                p.setColor(0xFF7C5CD8); IslandArt.heart(c, p, W * (0.32 + fi * 0.36), H * 0.42, H * 0.08); c.restore()
            }
        case 3:
            p.setColor(0xFF8A5A36); c.drawRoundRect(W * 0.62, H * 0.55, W * 0.74, H * 0.82, 6 * d, 6 * d, p)
        default: break
        }
        if let head = head, g != 2 {
            let hx = g == 3 ? W * 0.3 : W * 0.5, hy = H * 0.62 - (g == 3 ? abs(sin(t * 3)) * H * 0.15 : 0)
            c.drawBitmap(head, nil, RectF(hx - s / 2, hy - s / 2, hx + s / 2, hy + s / 2), nil)
        }
        c.restore(); postInvalidateDelayed(50)
    }
}
