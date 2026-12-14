import UIKit

/// Piksel hayvan çizim ekranı (Android EditorActivity.java)
/// Notlar: Java `repeat` Swift'te anahtar sözcük → `repeat_`. GridView iç sınıfı `EditorActivity.GridView` (sahibine zayıf bağ).
/// iOS dokunuşunda geçmiş noktalar (getHistoricalX) yok; Bresenham çizgisi aradaki pikselleri yine doldurur.
/// Ads.maybeInter atlandı (reklam). Uzun basış dinleyicisi Java'daki gibi true dönmez (iOS imzası Void).
final class EditorActivity: Activity {
    var sp: SharedPreferences = SharedPreferences.p
    var grid: GridView!
    var color = 1
    var tool = 0
    var mirror = true
    var undo: [String] = []
    var tools: LinearLayout!
    var pal: LinearLayout!
    var mirrorB: TextView!
    static var TOOLS = ["Kalem", "Silgi", "Kova"]

    override func onCreate(_ b: Bundle?) {
        super.onCreate(b); Ui.init_(); sp = SharedPreferences.p
        getWindow().setStatusBarColor(Ui.BG); getWindow().setNavigationBarColor(Ui.BG)
        let root = Ui.col(); root.setBackgroundColor(Ui.BG); Ui.edge(root); Pix.loadPal()
        let top = Ui.row(); top.setPadding(Ui.dp(18), Ui.dp(14), Ui.dp(18), Ui.dp(8))
        let ttl = Ui.text("Hayvanını çiz", 20, Ui.TEXT, true); top.addView(ttl, LinearLayout.LayoutParams(0, -2, 1))
        top.addView(Ui.btn("Kapat", { [weak self] in self?.finish() })); root.addView(top)
        let hint = Ui.text("Gözleri sağdaki göz renkleri (12-15. kutular) ile boya → göz kırpar, uyur. Bir renk kutusuna uzun bas → kendi rengini seç.", 12.5, Ui.SUB, false)
        hint.setPadding(Ui.dp(18), 0, Ui.dp(18), Ui.dp(10)); root.addView(hint)
        var data: String? = sp.getString("custom", nil)
        if data == nil || data!.count != Pix.EW * Pix.EH { data = Pix.template() }
        grid = GridView(self, data ?? EditorActivity.repeat_(".", Pix.EW * Pix.EH))
        let gl = LinearLayout.LayoutParams(-1, 0, 1); gl.setMargins(Ui.dp(12), 0, Ui.dp(12), 0); root.addView(grid, gl)
        tools = Ui.row(); tools.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(12), 0); root.addView(tools)
        pal = Ui.row()
        let hs = HorizontalScrollView(); hs.setHorizontalScrollBarEnabled(false); hs.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(12), 0); hs.addView(pal); root.addView(hs)
        let act = Ui.row(); act.setPadding(Ui.dp(12), Ui.dp(14), Ui.dp(12), 0)
        add(act, Ui.btn("Geri al", { [weak self] in
            guard let self = self else { return }
            if !self.undo.isEmpty { self.grid.set(self.undo.removeLast()) }
        }))
        add(act, Ui.btn("Temizle", { [weak self] in
            guard let self = self else { return }
            self.push(); self.grid.set(EditorActivity.repeat_(".", Pix.EW * Pix.EH))
        }))
        add(act, Ui.btn("Şablon", { [weak self] in
            guard let self = self else { return }
            self.push()
            let s0 = self.sp.getInt("species", 0)
            self.sp.edit().putInt("species", s0 == 6 ? 0 : s0).apply(); Pix.invalidate()
            self.grid.set(Pix.template())
            self.sp.edit().putInt("species", s0).apply(); Pix.invalidate()
        }))
        let save = Ui.btn("Kaydet", { [weak self] in
            guard let self = self else { return }
            let d = self.grid.data()
            if Pix.decode(d) == nil { Toast.makeText("Önce bir şey çiz", Toast.LENGTH_SHORT).show(); return }
            self.sp.edit().putString("custom", d).putInt("species", 6).putInt("style", 1).apply()
            Pet.invalidate(); CatWidget.refresh(); Toast.makeText("Hayvanın kaydedildi!", Toast.LENGTH_SHORT).show(); self.finish()
        })
        save.setBackground(Ui.bg(Ui.ACC, 0, 10)); save.setTextColor(Ui.ON_ACC); add(act, save); root.addView(act)
        setContentView(root); buildPal(); refreshTools()
    }

    static func repeat_(_ c: Character, _ n: Int) -> String { String(repeating: String(c), count: max(0, n)) }
    func add(_ r: LinearLayout, _ v: UIView) {
        let lp = LinearLayout.LayoutParams(0, -2, 1); lp.setMargins(Ui.dp(4), 0, Ui.dp(4), 0); r.addView(v, lp)
    }
    func push() { undo.append(grid.data()); if undo.count > 40 { undo.remove(at: 0) } }

    func refreshTools() {
        tools.removeAllViews()
        for i in 0..<3 {
            let k = i
            let b = Ui.btn(EditorActivity.TOOLS[i], { [weak self] in self?.tool = k; self?.refreshTools() })
            if k == tool { b.setBackground(Ui.bg(Ui.ACC, 0, 10)); b.setTextColor(Ui.ON_ACC) }
            add(tools, b)
        }
        mirrorB = Ui.btn(mirror ? "Ayna: açık" : "Ayna: kapalı", { [weak self] in
            guard let self = self else { return }
            self.mirror = !self.mirror; self.refreshTools()
        })
        if mirror { mirrorB.setTextColor(Ui.OK) }
        add(tools, mirrorB)
        updateSel()
    }

    var sws: [SwatchView]?
    func updateSel() { if let s = sws { for i in 0..<s.count { s[i].sel(i == color && tool != 1) } } }
    func buildPal() {
        pal.removeAllViews()
        var arr: [SwatchView] = []
        for i in 0..<Pix.EDIT.count {
            let k = i
            let v = SwatchView(Pix.EDIT[i], Pix.EDIT[i], k == color && tool != 1)
            arr.append(v)
            v.setOnClickListener { [weak self] in
                guard let self = self else { return }
                self.color = k
                if self.tool == 1 { self.tool = 0; self.refreshTools() } else { self.updateSel() }
            }
            v.setOnLongClickListener { [weak self] in
                guard let self = self else { return }
                self.color = k; self.updateSel(); self.pickColor(k)
            }
            let lp = LinearLayout.LayoutParams(Ui.dp(38), Ui.dp(38)); lp.setMargins(0, 0, Ui.dp(6), 0); pal.addView(v, lp)
        }
        sws = arr
    }
    func cur() -> Character { tool == 1 ? "." : Character(String(color, radix: 16)) }

    func pickColor(_ k: Int) {
        let hv = HsvView(Pix.EDIT[k])
        let box = Ui.col(); box.setPadding(Ui.dp(18), Ui.dp(8), Ui.dp(18), 0); box.addView(hv, LinearLayout.LayoutParams(-1, Ui.dp(240)))
        AlertDialog.Builder(android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Renk seç").setView(box)
            .setPositiveButton("Tamam", { [weak self] _, _ in
                Pix.EDIT[k] = hv.color(); Pix.savePal(); Pix.invalidate(); self?.grid.invalidate(); self?.buildPal()
            })
            .setNeutralButton("Varsayılan", { [weak self] _, _ in
                Pix.EDIT[k] = Pix.EDIT_DEF[k]; Pix.savePal(); Pix.invalidate(); self?.grid.invalidate(); self?.buildPal()
            })
            .setNegativeButton("Vazgeç", nil).show()
    }

    /// piksel ızgarası
    final class GridView: CanvasView {
        weak var a: EditorActivity?
        var d: [Character]
        let p = Paint()
        var lastX = -1, lastY = -1
        let NONE = Int(Int32.min)

        init(_ a: EditorActivity, _ s: String) { self.a = a; d = Array(s); super.init(frame: .zero) }
        required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

        var mirror: Bool { a?.mirror ?? false }
        func set(_ s: String) { d = Array(s); invalidate() }
        func data() -> String { String(d) }
        func cell() -> CGFloat { min(CGFloat(getWidth()) / CGFloat(Pix.EW), CGFloat(getHeight()) / CGFloat(Pix.EH)) }

        override func onDraw(_ c: Canvas) {
            let s = cell(), ox = (CGFloat(getWidth()) - s * CGFloat(Pix.EW)) / 2, oy = (CGFloat(getHeight()) - s * CGFloat(Pix.EH)) / 2
            for y in 0..<Pix.EH {
                for x in 0..<Pix.EW {
                    let i = y * Pix.EW + x
                    let ch: Character = i < d.count ? d[i] : "."
                    let col = ch == "." ? (((x + y) % 2 == 0) ? 0xFF17171B : 0xFF1D1D22) : Pix.EDIT[max(0, min(Pix.EDIT.count - 1, ch.hexDigitValue ?? 0))]
                    p.setColor(col)
                    c.drawRect(ox + CGFloat(x) * s, oy + CGFloat(y) * s, ox + CGFloat(x + 1) * s, oy + CGFloat(y + 1) * s, p)
                }
            }
            p.setColor(0x22FFFFFF)
            for x in 0...Pix.EW { c.drawRect(ox + CGFloat(x) * s, oy, ox + CGFloat(x) * s + 1, oy + CGFloat(Pix.EH) * s, p) }
            for y in 0...Pix.EH { c.drawRect(ox, oy + CGFloat(y) * s, ox + CGFloat(Pix.EW) * s, oy + CGFloat(y) * s + 1, p) }
            if mirror { p.setColor(0x55C9CDD4); c.drawRect(ox + CGFloat(Pix.EW) * s / 2 - 1, oy, ox + CGFloat(Pix.EW) * s / 2 + 1, oy + CGFloat(Pix.EH) * s, p) }
        }

        override func onTouchEvent(_ e: MotionEvent) -> Bool {
            let s = cell(); if s <= 0 { return true }
            let ox = (CGFloat(getWidth()) - s * CGFloat(Pix.EW)) / 2, oy = (CGFloat(getHeight()) - s * CGFloat(Pix.EH)) / 2
            let act = e.getActionMasked()
            guard let a = a else { return true }
            if act == MotionEvent.ACTION_DOWN { getParent()?.requestDisallowInterceptTouchEvent(true); a.push(); lastX = NONE; lastY = NONE }
            if act != MotionEvent.ACTION_DOWN && act != MotionEvent.ACTION_MOVE { return true }
            let ch = a.cur(); var changed = false
            if a.tool == 2 {
                if act == MotionEvent.ACTION_DOWN {
                    let x = ji(floor((e.getX() - ox) / s)), y = ji(floor((e.getY() - oy) / s))
                    if x >= 0 && y >= 0 && x < Pix.EW && y < Pix.EH { fill(x, y, ch); if mirror { fill(Pix.EW - 1 - x, y, ch) }; changed = true }
                }
            } else {
                changed = line(ji(floor((e.getX() - ox) / s)), ji(floor((e.getY() - oy) / s)), ch) || changed
            }
            if changed { invalidate() }
            return true
        }

        func line(_ x: Int, _ y: Int, _ ch: Character) -> Bool {
            if lastX == NONE { lastX = x; lastY = y; return plot(x, y, ch) }
            if x == lastX && y == lastY { return false }
            var c = false
            var x0 = lastX, y0 = lastY
            let dx = abs(x - x0), dy = -abs(y - y0), sx = x0 < x ? 1 : -1, sy = y0 < y ? 1 : -1
            var err = dx + dy
            while true {
                if plot(x0, y0, ch) { c = true }
                if x0 == x && y0 == y { break }
                let e2 = 2 * err
                if e2 >= dy { err += dy; x0 += sx }
                if e2 <= dx { err += dx; y0 += sy }
            }
            lastX = x; lastY = y; return c
        }
        func plot(_ x: Int, _ y: Int, _ ch: Character) -> Bool {
            if x < 0 || y < 0 || x >= Pix.EW || y >= Pix.EH { return false }
            var c = false
            let i = y * Pix.EW + x
            if i < d.count && d[i] != ch { d[i] = ch; c = true }
            if mirror { let j = y * Pix.EW + (Pix.EW - 1 - x); if j < d.count && d[j] != ch { d[j] = ch; c = true } }
            return c
        }
        func fill(_ x: Int, _ y: Int, _ ch: Character) {
            let from = d[y * Pix.EW + x]; if from == ch { return }
            var q: [(Int, Int)] = [(x, y)]
            var h = 0
            while h < q.count {
                let (X, Y) = q[h]; h += 1
                if X < 0 || Y < 0 || X >= Pix.EW || Y >= Pix.EH { continue }
                if d[Y * Pix.EW + X] != from { continue }
                d[Y * Pix.EW + X] = ch
                q.append((X + 1, Y)); q.append((X - 1, Y)); q.append((X, Y + 1)); q.append((X, Y - 1))
            }
        }
    }
}

/// HSV renk seçici: üstte doygunluk/parlaklık karesi, altta renk tonu şeridi, sağda önizleme
final class HsvView: CanvasView {
    var hsv: [CGFloat] = [0, 0, 0]
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    var drag = 0

    init(_ col: Int) { super.init(frame: .zero); Color.colorToHSV(col, &hsv) }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    func color() -> Int { Color.HSVToColor(hsv) }

    override func onDraw(_ c: Canvas) {
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D, bar = 26 * d, gap = 12 * d, sq = H - bar - gap, sw = W - 70 * d
        p.setShader(LinearGradient(0, 0, sw, 0, 0xFFFFFFFF, Color.HSVToColor([hsv[0], 1, 1]), .CLAMP)); c.drawRoundRect(0, 0, sw, sq, 10 * d, 10 * d, p)
        p.setShader(LinearGradient(0, 0, 0, sq, 0x00000000, 0xFF000000, .CLAMP)); c.drawRoundRect(0, 0, sw, sq, 10 * d, 10 * d, p)
        var hues = [Int](repeating: 0, count: 7)
        for i in 0..<7 { hues[i] = Color.HSVToColor([CGFloat(i) * 60, 1, 1]) }
        p.setShader(LinearGradient(0, 0, W, 0, hues, nil, .CLAMP)); c.drawRoundRect(0, sq + gap, W, H, 8 * d, 8 * d, p); p.setShader(nil)
        p.setColor(color()); c.drawRoundRect(sw + 14 * d, 0, W, sq, 10 * d, 10 * d, p)
        p.setStyle(.STROKE); p.setStrokeWidth(3 * d); p.setColor(0xFFFFFFFF); c.drawCircle(hsv[1] * sw, (1 - hsv[2]) * sq, 9 * d, p)
        let hx = hsv[0] / 360 * W; c.drawRoundRect(hx - 4 * d, sq + gap - 3 * d, hx + 4 * d, H + 3 * d, 3 * d, 3 * d, p); p.setStyle(.FILL)
    }

    override func onTouchEvent(_ e: MotionEvent) -> Bool {
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()), d = Ui.D, bar = 26 * d, gap = 12 * d, sq = H - bar - gap, sw = W - 70 * d
        getParent()?.requestDisallowInterceptTouchEvent(true)
        if e.getActionMasked() == MotionEvent.ACTION_DOWN { drag = e.getY() > sq + gap / 2 ? 2 : 1 }
        if drag == 1 { hsv[1] = max(0, min(1, e.getX() / sw)); hsv[2] = 1 - max(0, min(1, e.getY() / sq)) }
        else { hsv[0] = max(0, min(359.9, e.getX() / W * 360)) }
        invalidate(); return true
    }
}
