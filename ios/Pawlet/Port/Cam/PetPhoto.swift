import UIKit

/// PetPhoto.java: fotoğraftan piksel dost. Yapay zekâ (cihazda) hayvanı arka plandan ayırır, sonra 24×22 piksele indirilir,
/// renkler 10'a düşürülür, kontur ve gözler eklenir.
/// iOS farkları:
/// - Ayırma Segment.run ile yerleşik Vision maskesiyle yapılır, model dosyası yok: ready() her zaman true,
///   bu yüzden Java'daki "model indir" penceresi (ve URL/model()) gösterilmez; pick doğrudan galeriyi açar.
///   download() uyumluluk için hemen done(nil) çağırır.
/// - Fotoğraf Uri'den (PHPicker'ın geçici dosyası) UIImage ile okunur, yönü uygulanmış hâliyle en fazla `max` piksele küçültülür.
/// - convert Java'da Object[] dönerdi → (ızgara, palet) demeti; hiç piksel yoksa (Java'da IndexOutOfBounds) hata fırlatır.
/// - preview'daki ImageView alt sınıfı → PixView (CanvasView, filtresiz bitmap çizimi).
enum PetPhoto {
    static let REQ = 7311

    /// Vision yerleşik: her zaman hazır
    static func ready() -> Bool { true }

    static func pick(_ a: MainActivity) {
        if !Tier.at(2) { Tier.need(a, 2, "Fotoğrafından piksel dost"); return }
        a.startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), REQ)
    }

    /// Android'de segmentasyon modelini indirirdi; iOS'ta gerek yok.
    static func download(_ done: @escaping (String?) -> Void) { DispatchQueue.main.async { done(nil) } }

    struct Fail: Error, CustomStringConvertible {
        let description: String
        init(_ s: String) { description = s }
    }

    /// galeriden dönen fotoğrafı işler ve önizleme gösterir
    static func onResult(_ a: MainActivity, _ uri: Uri) {
        a.toast("Fotoğraf işleniyor…")
        DispatchQueue.global(qos: .userInitiated).async {
            var grid: String? = nil
            var pal: [Int]? = nil
            var err: String? = nil
            do {
                let b = try PetPhoto.load(uri, 512)
                var wh = [0, 0]
                var m: [Bool]? = PetPhoto.ready() ? Segment.run(b, &wh) : nil
                if m == nil { wh[0] = 64; wh[1] = 64; m = PetPhoto.simpleMask(b, 64) }
                let r = try PetPhoto.convert(b, m ?? [], wh[0], wh[1])
                grid = r.0; pal = r.1
            } catch {
                err = "\(error)"; Crash.log("foto", error)
            }
            let g = grid, e = err, p = pal
            DispatchQueue.main.async {
                guard let g = g, let p = p else { a.toast("Olmadı: " + (e ?? "")); return }
                PetPhoto.preview(a, g, p)
            }
        }
    }

    static func load(_ u: Uri, _ max: Int) throws -> Bitmap {
        guard let url = u.url, let data = try? Data(contentsOf: url), let img = UIImage(data: data) else { throw Fail("resim okunamadı") }
        let w = img.size.width, h = img.size.height
        if w < 1 || h < 1 { throw Fail("resim okunamadı") }
        let s = min(1, CGFloat(max) / Swift.max(w, h))
        let tw = Swift.max(1, ji(w * s)), th = Swift.max(1, ji(h * s))
        let b = Bitmap.createBitmap(tw, th, .ARGB_8888)
        UIGraphicsPushContext(b.ctx)
        img.draw(in: CGRect(x: 0, y: 0, width: CGFloat(tw), height: CGFloat(th)))
        UIGraphicsPopContext()
        return b
    }

    /// model yoksa: kenar renginden taşma doldurma ile arka planı ayır
    static func simpleMask(_ src: Bitmap, _ n: Int) -> [Bool] {
        let s = Bitmap.createScaledBitmap(src, n, n, true)
        var px = [Int](repeating: 0, count: n * n); s.getPixels(&px, 0, n, 0, 0, n, n)
        var bg = [Bool](repeating: false, count: n * n)
        var q: [Int] = []; var qi = 0
        for i in 0..<n { q.append(i); q.append((n - 1) * n + i); q.append(i * n); q.append(i * n + n - 1) }
        while qi < q.count {
            let i = q[qi]; qi += 1
            if bg[i] { continue }
            bg[i] = true
            let x = i % n, y = i / n
            let nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
            for p in nb {
                if p[0] < 0 || p[1] < 0 || p[0] >= n || p[1] >= n { continue }
                let j = p[1] * n + p[0]
                if !bg[j] && dist(px[i], px[j]) < 26 * 26 * 3 { q.append(j) }
            }
        }
        var m = [Bool](repeating: false, count: n * n); var cnt = 0
        for i in 0..<(n * n) { m[i] = !bg[i]; if m[i] { cnt += 1 } }
        if cnt < n * n / 20 {
            m = [Bool](repeating: false, count: n * n)
            for y in (n / 8)..<(n * 7 / 8) { for x in (n / 8)..<(n * 7 / 8) { m[y * n + x] = true } }
        }
        return m
    }
    static func dist(_ a: Int, _ b: Int) -> Int {
        let r = Color.red(a) - Color.red(b), g = Color.green(a) - Color.green(b), bl = Color.blue(a) - Color.blue(b)
        return r * r + g * g + bl * bl
    }

    /// maske + fotoğraf → (ızgara dizgisi, 16 renk palet)
    static func convert(_ b: Bitmap, _ m: [Bool], _ mw: Int, _ mh: Int) throws -> (String, [Int]) {
        let W = Pix.EW, H = Pix.EH
        if mw < 1 || mh < 1 || m.count < mw * mh { throw Fail("maske eksik") }
        var x0 = mw, y0 = mh, x1 = -1, y1 = -1
        for y in 0..<mh { for x in 0..<mw where m[y * mw + x] { x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y) } }
        if x1 < 0 { x0 = 0; y0 = 0; x1 = mw - 1; y1 = mh - 1 }
        let bw = CGFloat(x1 - x0 + 1), bh = CGFloat(y1 - y0 + 1)
        let sc = min(CGFloat(W - 2) / bw, CGFloat(H - 2) / bh)
        let tw = max(1, jround(bw * sc)), th = max(1, jround(bh * sc))
        let ox = (W - tw) / 2, oy = H - 1 - th
        var col = [Int](repeating: 0, count: W * H)
        var on = [Bool](repeating: false, count: W * H)
        let fx = CGFloat(b.getWidth()) / CGFloat(mw), fy = CGFloat(b.getHeight()) / CGFloat(mh)
        for ty in 0..<th {
            for tx in 0..<tw {
                let mx0 = CGFloat(x0) + CGFloat(tx) / sc, my0 = CGFloat(y0) + CGFloat(ty) / sc
                let mx1 = CGFloat(x0) + CGFloat(tx + 1) / sc, my1 = CGFloat(y0) + CGFloat(ty + 1) / sc
                var hit = 0, tot = 0
                var r = 0, g = 0, bl = 0
                let stepY = max(0.5, (my1 - my0) / 6), stepX = max(0.5, (mx1 - mx0) / 6)
                var yy = my0
                while yy < my1 {
                    var xx = mx0
                    while xx < mx1 {
                        let mxi = min(mw - 1, ji(xx)), myi = min(mh - 1, ji(yy))
                        tot += 1
                        if m[myi * mw + mxi] {
                            hit += 1
                            let p = b.getPixel(min(b.getWidth() - 1, ji(xx * fx)), min(b.getHeight() - 1, ji(yy * fy)))
                            r += Color.red(p); g += Color.green(p); bl += Color.blue(p)
                        }
                        xx += stepX
                    }
                    yy += stepY
                }
                let i = (oy + ty) * W + ox + tx
                if i >= 0 && i < W * H && hit > 0 && hit * 2 >= tot { on[i] = true; col[i] = Color.rgb(r / hit, g / hit, bl / hit) }
            }
        }
        // k-ortalama ile 10 renk (palet 1..10)
        var ids: [Int] = []
        for i in 0..<(W * H) where on[i] { ids.append(i) }
        if ids.isEmpty { throw Fail("dost bulunamadı") }
        let K = min(10, max(1, ids.count))
        var cen = [Int](repeating: 0, count: K)
        ids.sort { lum(col[$0]) < lum(col[$1]) }
        for k in 0..<K { cen[k] = col[ids[min(ids.count - 1, ji((CGFloat(k) + 0.5) * CGFloat(ids.count) / CGFloat(K)))]] }
        var asg = [Int](repeating: 0, count: W * H)
        for _ in 0..<10 {
            var acc = [[Int]](repeating: [0, 0, 0, 0], count: K)
            for i in ids {
                var best = 0, bd = Int.max
                for k in 0..<K { let d = dist(col[i], cen[k]); if d < bd { bd = d; best = k } }
                asg[i] = best
                acc[best][0] += Color.red(col[i]); acc[best][1] += Color.green(col[i]); acc[best][2] += Color.blue(col[i]); acc[best][3] += 1
            }
            for k in 0..<K where acc[k][3] > 0 { cen[k] = Color.rgb(acc[k][0] / acc[k][3], acc[k][1] / acc[k][3], acc[k][2] / acc[k][3]) }
        }
        var pal = Pix.EDIT_DEF
        for k in 0..<K { pal[1 + k] = pop(cen[k]) }
        var g = [Character](repeating: ".", count: W * H)
        for i in ids { g[i] = Character(String(1 + asg[i], radix: 16)) }
        // gözler: üst yarıda, ortanın iki yanındaki en koyu noktalar
        var top = H, bot = 0
        for i in ids { top = min(top, i / W); bot = max(bot, i / W) }
        let cx = ox + tw / 2
        var avg: CGFloat = 0
        for i in ids { avg += lum(col[i]) }
        avg /= CGFloat(max(1, ids.count))
        var eye = [0, 0]
        for s in 0..<2 {
            var bl: CGFloat = 9; eye[s] = -1
            var y = top + 1
            while CGFloat(y) <= CGFloat(top) + CGFloat(bot - top) * 0.55 {
                var x = s == 0 ? ox + 1 : cx + 1
                let xe = s == 0 ? cx : ox + tw - 1
                while x < xe {
                    let i = y * W + x
                    if i >= 0 && i < W * H && on[i] && abs(x - cx) >= 1 {
                        let l = lum(col[i]); if l < bl { bl = l; eye[s] = i }
                    }
                    x += 1
                }
                y += 1
            }
            if bl > avg * 0.6 { eye[s] = -1 }
        }
        if eye[0] < 0 || eye[1] < 0 {
            let ey = top + max(2, ji(CGFloat(bot - top) * 0.3))
            eye[0] = ey * W + cx - max(2, tw / 5); eye[1] = ey * W + cx + max(2, tw / 5) - 1
        }
        for e in eye {
            if e < 0 || e >= W * H || !on[e] { continue }
            g[e] = "d"
            if e - W >= 0 && on[e - W] { g[e - W] = "b" }
            if e + 1 < W * H && on[e + 1] && (e + 1) % W != 0 { g[e + 1] = "b" }
        }
        // dış kontur
        var o = g
        for y in 0..<H {
            for x in 0..<W {
                let i = y * W + x
                if g[i] != "." { continue }
                var near = false
                for d in [[1, 0], [-1, 0], [0, 1], [0, -1]] {
                    let xx = x + d[0], yy = y + d[1]
                    if xx >= 0 && yy >= 0 && xx < W && yy < H && g[yy * W + xx] != "." { near = true }
                }
                if near { o[i] = "0" }
            }
        }
        return (String(o), pal)
    }
    static func lum(_ c: Int) -> CGFloat { (0.3 * CGFloat(Color.red(c)) + 0.59 * CGFloat(Color.green(c)) + 0.11 * CGFloat(Color.blue(c))) / 255 }
    /// piksel sanatı için doygunluğu hafif artır
    static func pop(_ c: Int) -> Int {
        var h = [CGFloat](repeating: 0, count: 3)
        Color.colorToHSV(c, &h)
        h[1] = min(1, h[1] * 1.18); h[2] = min(1, h[2] * 1.04)
        return Color.HSVToColor(h)
    }

    /// Java'daki onDraw'ı ezilen ImageView: bitmap filtresiz (keskin piksel) çizilir
    final class PixView: CanvasView {
        let bm: Bitmap
        let p = Paint()
        init(_ bm: Bitmap) { self.bm = bm; super.init(frame: .zero); p.setFilterBitmap(false) }
        required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }
        override func onDraw(_ c: Canvas) { c.drawBitmap(bm, nil, RectF(0, 0, CGFloat(getWidth()), CGFloat(getHeight())), p) }
    }

    static func preview(_ a: MainActivity, _ grid: String, _ pal: [Int]) {
        let l = Ui.col(); l.setPadding(Ui.dp(18), Ui.dp(6), Ui.dp(18), Ui.dp(14))
        l.addView(Ui.text("Piksel dostun hazır!", 20, Ui.TEXT, true)); l.addView(Ui.text("Kaydet ve odasında gör. İstersen çizim ekranında piksel piksel düzeltebilirsin.", 13, Ui.SUB, false))
        let bm = Bitmap.createBitmap(Pix.EW, Pix.EH, .ARGB_8888)
        var idx = 0
        for ch in grid {
            if ch != ".", let k = Int(String(ch), radix: 16), k >= 0 && k < pal.count { bm.setPixel(idx % Pix.EW, idx / Pix.EW, pal[k]) }
            idx += 1
        }
        let iv = PixView(bm)
        iv.setBackground(Ui.bg(0xFF2A2430, 0, 18))
        let il = LinearLayout.LayoutParams(Ui.dp(240), Ui.dp(220)); il.gravity = Gravity.CENTER_HORIZONTAL; il.setMargins(0, Ui.dp(14), 0, Ui.dp(14)); l.addView(iv, il)
        var d: Dialog? = nil
        let r = Ui.row()
        let save: () -> Void = {
            let e = a.sp.edit().putString("custom", grid).putInt("species", 6).putInt("style", 1)
            var b = ""
            for i in 0..<16 { if i > 0 { b += "," }; b += String(UInt32(truncatingIfNeeded: pal[i]), radix: 16) }
            e.putString("epal", b).apply(); Pix.loadPal(); Pet.invalidate(); CatWidget.refresh()
        }
        r.addView(Ui.btn("✏️ Düzenle", { save(); d?.dismiss(); a.startActivity(Intent(EditorActivity.self)) }), a.wlp(0))
        r.addView(Ui.primary("✓ Kaydet", { save(); d?.dismiss(); a.toast("Yeni dostun odasında 🐾"); a.render() }), a.wlp(1)); l.addView(r)
        d = Sheet.sheet(a, l); d?.show()
    }
}
