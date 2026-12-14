import UIKit

// SplashActivity.java: açılış ekranı (logo, yükleme çubuğu, yürüyen hayvan, ipucu) → 2.2 sn sonra MainActivity.
// iOS farkları: Activity kök kaptaysa (ActivityHost) MainActivity aynı kapta yerine konur ve Android'deki
// fade_in/fade_out geçişi anlık görüntüyle 0.3 sn çapraz geçiş olarak yapılır. Glyph.install() burada da çağrılır.

final class SplashActivity: Activity {
    override func onCreate(_ b: Bundle?) {
        super.onCreate(b)
        Ui.init_()
        Glyph.install()
        let v = LoadView(self)
        Ui.edge(v)
        setContentView(v)
    }

    /// Android: startActivity(MainActivity) + finish() + overridePendingTransition(fade_in, fade_out)
    func toMain() {
        let n = MainActivity()
        if let c = parent as? ActivityContainer {
            let snap = view.snapshotView(afterScreenUpdates: false)
            c.replace(n)
            if let snap = snap {
                snap.frame = c.view.bounds
                c.view.addSubview(snap)
                n.view.alpha = 0
                UIView.animate(withDuration: 0.3, animations: {
                    n.view.alpha = 1
                    snap.alpha = 0
                }, completion: { _ in snap.removeFromSuperview() })
            }
        } else {
            startActivity(Intent(MainActivity.self))
            finish()
        }
    }
}

final class LoadView: CanvasView {
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    let t0 = JSys.currentTimeMillis()
    var done = false
    static let TIPS = ["Adaya dokun → hayvanının paneli açılır", "Adaya basılı tut → yerini ayarla", "Odayı düzenle, eşyaları sürükle", "Benim hayvanım: kendin çiz ya da parçalardan yap"]
    let tip = JSys.currentTimeMillis() / 1000 % LoadView.TIPS.count
    weak var owner: SplashActivity?

    init(_ a: SplashActivity) {
        owner = a
        super.init(frame: .zero)
        setBackgroundColor(Ui.BG)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    override func onDraw(_ c: Canvas) {
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D
        let t = CGFloat(JSys.currentTimeMillis() - t0) / 1000
        var prog = min(1, t / 1.9)
        prog = 1 - (1 - prog) * (1 - prog)
        let a = min(1, t / 0.4)
        p.setAlpha(ji(255 * a))
        p.setTextAlign(.CENTER); p.setColor(Ui.TEXT); p.setAlpha(ji(255 * a)); p.setTextSize(30 * d); p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
        c.drawText("Pawlet", W / 2, H * 0.30, p)
        p.setTypeface(Typeface.DEFAULT); p.setColor(Ui.SUB); p.setAlpha(ji(255 * a)); p.setTextSize(14 * d)
        c.drawText("ekranındaki minik dost", W / 2, H * 0.30 + 26 * d, p)
        let bw = W * 0.72, bx = (W - bw) / 2, by = H * 0.58, tip2 = bx + bw * prog
        p.setColor(0xFFE6D3B3); c.drawRoundRect(bx, by, bx + bw, by + 6 * d, 3 * d, 3 * d, p)
        p.setColor(Ui.ACC); c.drawRoundRect(bx, by, max(bx + 6 * d, tip2), by + 6 * d, 3 * d, 3 * d, p)
        let s = bw * 0.28, cx = max(bx + s * 0.4, tip2 - s * 0.3)
        let ps = Toon.pose(t, 0, 0, 0); ps.walk = t * 2.6; ps.face = 1; ps.shadow = false
        p.setColor(0x99000000); c.drawOval(cx - s * 0.28, by - 3 * d, cx + s * 0.28, by + 2 * d, p)
        Pet.draw(c, cx, by + 1 * d, s, ps)
        p.setColor(Ui.SUB); p.setTextSize(13 * d); c.drawText(LoadView.TIPS[tip], W / 2, by + 48 * d, p); p.setTextAlign(.LEFT)
        if t > 2.2 && !done {
            done = true
            DispatchQueue.main.async { [weak self] in self?.owner?.toMain() }
            return
        }
        postInvalidateOnAnimation()
    }
}
