import UIKit
import PawletCore

/// Mini oyunlar: 0 Top Yakalama, 1 Balon Patlatma, 2 Bellek, 3 Zıplama (Android GameActivity.java)
/// Notlar: GameView.open → open_ (Swift `open` erişim anahtar sözcüğü). Java `new Random()` → rastgele tohumlu JavaRandom. GameView.onDraw'daki try/catch (Crash.log) Swift'te yok
/// (çizim hata atmaz). Java'daki Iterator.remove döngüleri dizin döngüsüyle aynı sırada çalışır.
/// Başlatma: `startActivity(Intent(GameActivity.self).putExtra("g", g))` ya da `startActivity(GameActivity(g))`.
final class GameActivity: Activity {
    static var NAME = ["Top Yakalama", "Balon Patlatma", "Bellek Oyunu", "Zıplama"]
    static var DESC = ["Düşen altın ve yıldızları yakala, dikenli toplardan kaç", "Balonları patlat, altın balon 3 kat puan", "Kartları ezberle, eşleştir; 3 seviye, kombo puanı", "Dokun ve engellerin üstünden zıpla"]

    convenience init(_ g: Int) { self.init(); getIntent().putExtra("g", g) }

    override func onCreate(_ b: Bundle?) {
        super.onCreate(b); Ui.init_(); Crash.install()
        let g = getIntent().getIntExtra("g", 0)
        let v = GameView(g); Ui.edge(v); setContentView(v)
    }
    static func best(_ g: Int) -> Int { SharedPreferences.p.getInt("hs_\(g)", 0) }
    static func bestAll() -> Int { var m = 0; for i in 0..<4 { m = max(m, best(i)) }; return m }
}

final class GameView: CanvasView {
    let g: Int
    let p = Paint(Paint.ANTI_ALIAS_FLAG)
    var R = JavaRandom(Int.random(in: Int.min...Int.max))
    var last = 0
    var T: CGFloat = 0
    var score = 0, lives = 3
    var started = false, over = false
    var petX: CGFloat = -1, petY: CGFloat = 0, vy: CGFloat = 0
    var left: CGFloat = 45
    var obj: [[CGFloat]] = []
    var spawn: CGFloat = 0
    var reward = 0
    // bellek
    var cards: [Int] = [], open_: [Bool] = [], matched: [Bool] = []
    var first = -1, second = -1, moves = 0, pairs = 0, lvl = 0, combo = 0
    var flipBack: CGFloat = 0, peek: CGFloat = 0
    var faces: [Bitmap]?
    var COLS = 4, ROWS = 3
    static var EMO = ["🍎", "🐟", "🦴", "🧶", "🍓", "🌸", "🎈", "🍪", "⭐", "❤️", "🍩", "🌈"]

    init(_ g: Int) {
        self.g = g
        super.init(frame: .zero)
        last = JSys.currentTimeMillis()
        if g == 2 { deal() }
        if g == 2 { left = 999 }
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    func deal() {
        COLS = 4; ROWS = lvl == 0 ? 3 : (lvl == 1 ? 4 : 5)
        let n = COLS * ROWS
        cards = [Int](repeating: 0, count: n)
        _ = R.nextInt(12) // Java: int base=R.nextInt(12) (kullanılmıyor; rastgele dizisi aynı kalsın)
        for i in 0..<n { cards[i] = i / 2 }
        var i = n - 1
        while i > 0 { let j = R.nextInt(i + 1), t = cards[i]; cards[i] = cards[j]; cards[j] = t; i -= 1 }
        open_ = [Bool](repeating: false, count: n); matched = [Bool](repeating: false, count: n)
        if faces == nil { var f: [Bitmap] = []; for k in 0..<6 { f.append(Toon.headFor(k)) }; faces = f }
        peek = lvl == 0 ? 3.5 : (lvl == 1 ? 3 : 2.5)
        combo = 0
    }
    func d() -> CGFloat { Ui.D }

    override func onDraw(_ c: Canvas) {
        let now = JSys.currentTimeMillis(); let dt = min(0.05, CGFloat(now - last) / 1000); last = now
        if started { T += dt; if !over { if g != 2 { left -= dt; if left <= 0 { end() } } } }
        let W = CGFloat(getWidth()), H = CGFloat(getHeight()); bg(c, W, H)
        switch g {
        case 0: catchG(c, W, H, dt)
        case 1: balloon(c, W, H, dt)
        case 2: memory(c, W, H, dt)
        default: jump(c, W, H, dt)
        }
        hud(c, W, H)
        if !started { banner(c, W, H, GameActivity.NAME[g], GameActivity.DESC[g] + "\n\nBaşlamak için dokun") }
        else if over { banner(c, W, H, "Skor \(score)", "+\(reward) altın · En iyi \(GameActivity.best(g))\n\nTekrar için dokun · Çıkmak için geri") }
        postInvalidateOnAnimation()
    }

    func bg(_ c: Canvas, _ W: CGFloat, _ H: CGFloat) {
        p.setShader(LinearGradient(0, 0, 0, H, 0xFF9FD3F2, 0xFFFFF1D6, .CLAMP)); c.drawRect(0, 0, W, H, p); p.setShader(nil)
        p.setColor(0xFFFFFFFF); p.setAlpha(200)
        for i in 0..<3 {
            let x = (T * 12 + CGFloat(i) * W / 2.5).truncatingRemainder(dividingBy: W + 200) - 100, y = H * (0.12 + CGFloat(i) * 0.08)
            c.drawOval(x, y, x + 120 * d(), y + 34 * d(), p); c.drawOval(x + 30 * d(), y - 16 * d(), x + 90 * d(), y + 20 * d(), p)
        }
        p.setAlpha(255)
        p.setColor(0xFF8BC77A); c.drawOval(-W * 0.3, H * 0.86, W * 0.7, H * 1.2, p); p.setColor(0xFF7AB86A); c.drawOval(W * 0.3, H * 0.88, W * 1.3, H * 1.25, p)
    }

    func hud(_ c: Canvas, _ W: CGFloat, _ H: CGFloat) {
        let y = 24 * d(); p.setColor(0xEEFFF8EC); c.drawRoundRect(12 * d(), 12 * d(), W - 12 * d(), y + 34 * d(), 20 * d(), 20 * d(), p)
        p.setColor(0xFF4A3424); p.setTextSize(17 * d()); p.setTypeface(Typeface.DEFAULT_BOLD); c.drawText("Skor \(score)", 28 * d(), y + 18 * d(), p)
        p.setTextAlign(.RIGHT)
        let r = g == 2 ? "Hamle \(moves)" : "\(max(0, ji(ceil(left)))) sn"
        c.drawText(r, W - 28 * d(), y + 18 * d(), p); p.setTextAlign(.LEFT)
        if g == 0 { p.setColor(0xFFE0647A); for i in 0..<max(0, lives) { IslandArt.heart(c, p, W / 2 + CGFloat(i - 1) * 24 * d(), y + 10 * d(), 8 * d()) } }
        p.setTypeface(Typeface.DEFAULT)
    }

    func banner(_ c: Canvas, _ W: CGFloat, _ H: CGFloat, _ t: String, _ s: String) {
        p.setColor(0x88000000); c.drawRect(0, 0, W, H, p)
        let bw = W * 0.82, bh = 210 * d(), l = (W - bw) / 2, tp = H * 0.32
        p.setColor(0xFFFFF8EC); c.drawRoundRect(l, tp, l + bw, tp + bh, 26 * d(), 26 * d(), p)
        p.setColor(0xFFE3CBA4); p.setStyle(.STROKE); p.setStrokeWidth(3 * d()); c.drawRoundRect(l, tp, l + bw, tp + bh, 26 * d(), 26 * d(), p); p.setStyle(.FILL)
        p.setTextAlign(.CENTER); p.setColor(0xFF4A3424); p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(26 * d()); c.drawText(t, W / 2, tp + 52 * d(), p)
        p.setTypeface(Typeface.DEFAULT); p.setTextSize(15 * d()); p.setColor(0xFF8A6E55)
        var yy = tp + 90 * d()
        for line in s.components(separatedBy: "\n") { c.drawText(line, W / 2, yy, p); yy += 22 * d() }
        p.setTextAlign(.LEFT)
    }

    func pet(_ c: Canvas, _ x: CGFloat, _ bot: CGFloat, _ size: CGFloat, _ face: CGFloat, _ walk: Bool, _ eye: Int) {
        let ps = Toon.pose(T, eye, eye == 3 ? 1 : 0, 0); ps.face = face
        if walk { ps.walk = T * 4 }
        Pet.draw(c, x, bot, size, ps, self)
    }

    // ---- 0: top yakalama
    var tx: CGFloat = -1, burst: CGFloat = -9
    func catchG(_ c: Canvas, _ W: CGFloat, _ H: CGFloat, _ dt: CGFloat) {
        let bot = H * 0.9, size = min(W * 0.28, 150 * d())
        if petX < 0 { petX = W / 2 }
        if started && !over {
            spawn -= dt
            if spawn <= 0 {
                spawn = max(0.35, 1.0 - T * 0.012)
                let k = R.nextFloat()
                let kind: CGFloat = k < 0.18 ? 3 : (k < 0.3 ? 2 : (k < 0.45 ? 1 : 0))
                let x: CGFloat = 24 * d() + R.nextFloat() * (W - 48 * d())
                let sp: CGFloat = (160 + T * 4 + R.nextFloat() * 80) * d()
                obj.append([kind, x, -30 * d(), sp])
            }
        }
        var i = 0
        while i < obj.count {
            if started && !over { obj[i][2] += obj[i][3] * dt }
            let o = obj[i]; let r = 16 * d()
            if o[2] > bot - size * 0.9 && o[2] < bot - size * 0.3 && abs(o[1] - petX) < size * 0.45 {
                obj.remove(at: i)
                if o[0] == 3 { lives -= 1; burst = T; if lives <= 0 { end() } } else { score += o[0] == 2 ? 30 : (o[0] == 1 ? 20 : 10) }
                continue
            }
            if o[2] > H { obj.remove(at: i); continue }
            if o[0] == 0 { IslandArt.coin(c, p, o[1], o[2], r, abs(cos(T * 4 + o[1]))) }
            else if o[0] == 1 { p.setColor(0xFFFFD24A); IslandArt.star(c, p, o[1], o[2], r * 1.2) }
            else if o[0] == 2 { p.setColor(0xFFF08AA8); IslandArt.heart(c, p, o[1], o[2], r) }
            else {
                p.setColor(0xFF4A4A55); c.drawCircle(o[1], o[2], r, p)
                for s in 0..<8 {
                    let a = Double(s) * Double.pi / 4 + Double(T)
                    c.drawCircle(o[1] + CGFloat(cos(a)) * r * 1.1, o[2] + CGFloat(sin(a)) * r * 1.1, r * 0.3, p)
                }
            }
            i += 1
        }
        pet(c, petX, bot, size, tx > petX ? 1 : -1, abs(tx - petX) > 4, T - burst < 0.6 ? 2 : 0)
        if started && !over && tx >= 0 { petX += (tx - petX) * min(1, dt * 12) }
    }

    // ---- 1: balon
    func balloon(_ c: Canvas, _ W: CGFloat, _ H: CGFloat, _ dt: CGFloat) {
        let cols = [0xFFE57373, 0xFF64B5F6, 0xFF81C784, 0xFFFFB74D, 0xFFBA68C8]
        if started && !over {
            spawn -= dt
            if spawn <= 0 {
                spawn = max(0.3, 0.8 - T * 0.01)
                let gold = R.nextFloat() < 0.12
                let kind: CGFloat = gold ? -1 : CGFloat(R.nextInt(5))
                let x: CGFloat = 30 * d() + R.nextFloat() * (W - 60 * d())
                let sp: CGFloat = (110 + T * 3 + R.nextFloat() * 60) * d()
                let ph: CGFloat = R.nextFloat() * 6
                obj.append([kind, x, H + 40 * d(), sp, ph, 0])
            }
        }
        var i = 0
        while i < obj.count {
            if obj[i][5] > 0 {
                obj[i][5] += dt
                let o = obj[i]
                if o[5] > 0.35 { obj.remove(at: i); continue }
                p.setColor(0xFFFFFFFF); p.setAlpha(ji(255 * (1 - o[5] / 0.35)))
                for s in 0..<6 {
                    let a = Double(s) * Double.pi / 3
                    c.drawCircle(o[1] + CGFloat(cos(a)) * o[5] * 120 * d(), o[2] + CGFloat(sin(a)) * o[5] * 120 * d(), 4 * d(), p)
                }
                p.setAlpha(255)
                i += 1; continue
            }
            if started && !over { obj[i][2] -= obj[i][3] * dt }
            let o = obj[i]
            if o[2] < -60 * d() { obj.remove(at: i); continue }
            let x = o[1] + sin(T * 2 + o[4]) * 8 * d(), y = o[2], r = 26 * d()
            p.setStyle(.STROKE); p.setStrokeWidth(1.5 * d()); p.setColor(0x99665544)
            c.drawLine(x, y + r * 1.2, x + sin(T * 3 + o[4]) * 6 * d(), y + r * 2.6, p); p.setStyle(.FILL)
            let col = o[0] < 0 ? 0xFFF2C14E : cols[ji(o[0])]
            p.setShader(RadialGradient(x - r * 0.35, y - r * 0.4, r * 1.4, RoomArt.sh(col, 0.4), RoomArt.sh(col, -0.2), .CLAMP))
            c.drawOval(x - r, y - r * 1.2, x + r, y + r * 1.2, p); p.setShader(nil)
            p.setColor(RoomArt.sh(col, -0.25))
            let k = Path(); k.moveTo(x - 5 * d(), y + r * 1.28); k.lineTo(x + 5 * d(), y + r * 1.28); k.lineTo(x, y + r * 1.15); k.close(); c.drawPath(k, p)
            i += 1
        }
        pet(c, W / 2, H * 0.93, min(W * 0.24, 130 * d()), 1, false, T - burst < 0.5 ? 3 : 0)
    }

    // ---- 2: bellek
    func mg(_ W: CGFloat, _ H: CGFloat) -> [CGFloat] {
        let top = 110 * d(), gap = 10 * d()
        let cw = (W - gap * CGFloat(COLS + 1)) / CGFloat(COLS)
        let chh = min(cw * 1.25, (H - top - 40 * d() - gap * CGFloat(ROWS + 1)) / CGFloat(ROWS))
        return [top, gap, cw, chh]
    }
    func memory(_ c: Canvas, _ W: CGFloat, _ H: CGFloat, _ dt: CGFloat) {
        let m = mg(W, H); let top = m[0], gap = m[1], cw = m[2], chh = m[3]; let n = cards.count
        p.setTextAlign(.CENTER); p.setColor(0xFF4A3424); p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(15 * d())
        let head = peek > 0 && started ? "Ezberle! \(ji(ceil(peek)))" : "Seviye \(lvl + 1)/3" + (combo > 1 ? " · Kombo x\(combo)" : "")
        c.drawText(head, W / 2, top - 14 * d(), p); p.setTypeface(Typeface.DEFAULT); p.setTextAlign(.LEFT)
        if started && !over && peek > 0 { peek -= dt }
        if flipBack > 0 {
            flipBack -= dt
            if flipBack <= 0 {
                if first >= 0 && first < n { open_[first] = false }
                if second >= 0 && second < n { open_[second] = false }
                first = -1; second = -1
            }
        }
        for i in 0..<n {
            let x = gap + CGFloat(i % COLS) * (cw + gap), y = top + CGFloat(i / COLS) * (chh + gap)
            let up = open_[i] || matched[i] || (started && peek > 0)
            p.setColor(up ? 0xFFFFF8EC : 0xFF8C6ED8); c.drawRoundRect(x, y, x + cw, y + chh, 14 * d(), 14 * d(), p)
            p.setStyle(.STROKE); p.setStrokeWidth(2.5 * d()); p.setColor(up ? (matched[i] ? 0xFF8FD18A : 0xFFE3CBA4) : 0xFF6B50B8)
            c.drawRoundRect(x, y, x + cw, y + chh, 14 * d(), 14 * d(), p); p.setStyle(.FILL)
            let mx = x + cw / 2, my = y + chh / 2, s = min(cw, chh) * 0.36
            if !up { p.setColor(0x55FFFFFF); IslandArt.heart(c, p, mx, my - s * 0.2, s * 0.5); continue }
            let f = cards[i]
            if f < 6 {
                if let fs = faces, f < fs.count { c.drawBitmap(fs[f], nil, RectF(mx - s * 1.1, my - s * 1.1, mx + s * 1.1, my + s * 1.1), nil) }
            } else {
                p.setTextAlign(.CENTER); p.setTextSize(s * 1.5); c.drawText(GameView.EMO[f - 6], mx, my + s * 0.5, p); p.setTextAlign(.LEFT)
            }
        }
    }
    func tapMemory(_ x: CGFloat, _ y: CGFloat) {
        let m = mg(CGFloat(getWidth()), CGFloat(getHeight())); let top = m[0], gap = m[1], cw = m[2], chh = m[3]
        if peek > 0 { return }
        let col = ji((x - gap) / (cw + gap)), row = ji((y - top) / (chh + gap))
        if y < top || col < 0 || col >= COLS || row < 0 || row >= ROWS || flipBack > 0 { return }
        let i = row * COLS + col
        if i >= cards.count || open_[i] || matched[i] { return }
        open_[i] = true
        if first < 0 { first = i; return }
        second = i; moves += 1
        if cards[first] == cards[second] {
            matched[first] = true; matched[second] = true; first = -1; second = -1; pairs += 1; combo += 1; score += 100 * combo
            if pairs == cards.count / 2 {
                score += max(0, 300 + lvl * 200 - moves * 10)
                if lvl < 2 {
                    lvl += 1; pairs = 0; moves = 0; first = -1; second = -1; deal()
                    Island.post("reward", Island.A_COIN, "Seviye atladın!", "Bellek · seviye \(lvl + 1)", "", 0xFFF2C14E, -1, 2500, 0)
                } else { end() }
            }
        } else { flipBack = 0.8; combo = 0 }
    }

    // ---- 3: zıplama
    var py: CGFloat = 0, pvy: CGFloat = 0
    var ground = true
    func jump(_ c: Canvas, _ W: CGFloat, _ H: CGFloat, _ dt: CGFloat) {
        let gy = H * 0.86, size = min(W * 0.22, 120 * d()), px = W * 0.22, spd = (260 + T * 6) * d()
        if started && !over {
            pvy += 2400 * d() * dt; py += pvy * dt
            if py >= 0 { py = 0; pvy = 0; ground = true }
            score = ji(T * 10) + bonus
            spawn -= dt
            if spawn <= 0 {
                spawn = 0.9 + R.nextFloat() * 0.9 - min(0.5, T * 0.01)
                if R.nextFloat() < 0.3 {
                    let oy: CGFloat = gy - size * (1.1 + R.nextFloat() * 0.4)
                    obj.append([1, W + 30 * d(), oy])
                } else {
                    let h: CGFloat = CGFloat(28 + R.nextInt(18)) * d()
                    obj.append([0, W + 30 * d(), gy, h])
                }
            }
        }
        p.setColor(0xFFB58A62); c.drawRect(0, gy, W, gy + 6 * d(), p); p.setColor(0x33000000)
        var gx = -(T * spd).truncatingRemainder(dividingBy: 40 * d())
        while gx < W { c.drawRect(gx, gy + 6 * d(), gx + 20 * d(), gy + 9 * d(), p); gx += 40 * d() }
        var i = 0
        while i < obj.count {
            if started && !over { obj[i][1] -= spd * dt }
            let o = obj[i]
            if o[1] < -60 * d() { obj.remove(at: i); continue }
            if o[0] == 0 {
                let h = o[3]
                p.setShader(LinearGradient(0, gy - h, 0, gy, 0xFF9A6A44, 0xFF6B4A30, .CLAMP))
                c.drawRoundRect(o[1] - 14 * d(), gy - h, o[1] + 14 * d(), gy, 6 * d(), 6 * d(), p); p.setShader(nil)
                p.setColor(0xFFC9A27A); c.drawOval(o[1] - 12 * d(), gy - h - 4 * d(), o[1] + 12 * d(), gy - h + 6 * d(), p)
                if started && !over && abs(o[1] - px) < size * 0.32 && -py < h - 6 * d() { end() }
            } else {
                IslandArt.coin(c, p, o[1], o[2], 13 * d(), abs(cos(T * 5 + o[1])))
                if abs(o[1] - px) < size * 0.4 && abs(gy + py - size * 0.5 - o[2]) < size * 0.6 { obj.remove(at: i); bonus += 25; continue }
            }
            i += 1
        }
        pet(c, px, gy + py, size, 1, ground && started && !over, over ? 2 : 0)
    }
    var bonus = 0

    var overAt: CGFloat = 0
    func end() {
        if over { return }
        over = true; overAt = T
        let sp = SharedPreferences.p
        if score > sp.getInt("hs_\(g)", 0) { sp.edit().putInt("hs_\(g)", score).apply() }
        reward = min(150, score / 10); Coins.add(reward); Needs.addXp(8); Needs.play(); Quests.add("game", 1, false); Quests.add("score", score, true)
        Island.post("reward", Island.A_COIN, "Oyun ödülü", GameActivity.NAME[g] + " · \(score) puan", "+\(reward)", 0xFFF2C14E, -1, 5000, 0)
    }
    func restart() {
        obj.removeAll(); score = 0; lives = 3; T = 0; over = false; started = true; left = g == 2 ? 999 : 45; bonus = 0; py = 0; pvy = 0
        moves = 0; pairs = 0; first = -1; second = -1; flipBack = 0; burst = -9; lvl = 0
        if g == 2 { deal() }
    }

    override func onTouchEvent(_ e: MotionEvent) -> Bool {
        let a = e.getActionMasked(); let x = e.getX(), y = e.getY()
        if a == MotionEvent.ACTION_DOWN {
            if !started { restart(); return true }
            if over { if T - overAt > 0.8 || g == 2 { restart() }; return true }
            if g == 1 {
                var i = obj.count - 1
                while i >= 0 {
                    let o = obj[i]
                    if o[5] == 0 && hypot(x - o[1], y - o[2]) < 36 * d() { obj[i][5] = 0.001; score += o[0] < 0 ? 30 : 10; burst = T; break }
                    i -= 1
                }
            } else if g == 2 { tapMemory(x, y) }
            else if g == 3 { if py > -2 * d() { pvy = -900 * d(); ground = false } }
        }
        if g == 0 { tx = x }
        return true
    }
}
