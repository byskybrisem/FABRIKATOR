import UIKit

// Measure.java: ölçü takibi (bel/kalça, Lite) ve ilerleme fotoğrafları (Pro). Fotoğraflar yalnız uygulamanın kendi klasöründe durur.
// getSharedPreferences("body",0) → Measure.SP ("body." öneki); getFilesDir()/progress → Application Support/progress.
// File → URL. BitmapFactory yerine UIImage (küçük önizleme: preparingThumbnail; Java inSampleSize=4).

enum Measure {
    static let REQ = 4741
    static let SP = SharedPreferences(UserDefaults(suiteName: "group.com.pawlet.islandpet") ?? .standard, "body.")
    static func sp() -> SharedPreferences { SP }
    static func dir() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first ?? URL(fileURLWithPath: NSTemporaryDirectory())
        let d = base.appendingPathComponent("progress", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        return d
    }
    /** [gün, bel, kalça] eskiden yeniye */
    static func list() -> [[CGFloat]] {
        var l: [[CGFloat]] = []
        let s = sp()
        let pre = s.prefix + "m_"
        for (k, val) in s.d.dictionaryRepresentation() where k.hasPrefix(pre) {
            let v = String(describing: val).components(separatedBy: ",")
            guard v.count >= 2, let day = Int(String(k.dropFirst(pre.count))), let w = Double(v[0]), let h = Double(v[1]) else { continue }
            l.append([CGFloat(day), CGFloat(w), CGFloat(h)])
        }
        l.sort { $0[0] < $1[0] }
        return l
    }
    static func date(_ day: Int) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "tr")
        f.dateFormat = "dd MMM"
        return f.string(from: Date(timeIntervalSince1970: Double(day) * 86400))
    }
    static func card(_ a: MainActivity, _ into: LinearLayout) {
        let c = Ui.card("📏 Ölçüler ve ilerleme")
        let l = list()
        if l.isEmpty {
            c.addView(Pages.line(a, "Tartı her zaman tüm hikâyeyi anlatmaz. Haftada bir bel ve kalça ölçünü gir; yağ kaybını daha iyi görürsün.", 13, Ui.SUB, false))
        } else {
            let f = l[0], z = l[l.count - 1]
            c.addView(Pages.line(a, "Bel " + Food.fmt(z[1]) + " cm · Kalça " + Food.fmt(z[2]) + " cm", 15, Ui.TEXT, true))
            if l.count > 1 {
                c.addView(Pages.line(a, "Başlangıçtan beri: bel " + sign(z[1] - f[1]) + " cm, kalça " + sign(z[2] - f[2]) + " cm", 13, (z[1] - f[1]) <= 0 ? Ui.OK : Ui.SUB, false))
            }
            let whr = z[1] / max(1, z[2]), cm = CGFloat(a.sp.getInt("d_cm", 170))
            let male = a.sp.getBoolean("d_male", true)
            let us = Locale(identifier: "en_US_POSIX")
            c.addView(Pages.line(a, "Bel/kalça oranı " + String(format: "%.2f", locale: us, Double(whr)) + (whr < (male ? 0.90 : 0.85) ? " · sağlıklı aralıkta" : " · bel çevresini azaltmak iyi gelir")
                + " · bel/boy " + String(format: "%.2f", locale: us, Double(z[1] / cm)), 12, Ui.SUB, false))
        }
        let r = Ui.row()
        r.setPadding(0, Ui.dp(10), 0, 0)
        r.addView(Ui.primary("📏 Ölçü gir", { measure(a) }), a.wlp(0))
        r.addView(Ui.btn("📸 Fotoğraflar" + (Tier.at(1) ? "" : " 🔒"), { photos(a) }), a.wlp(1))
        c.addView(r)
        into.addView(c, Pages.cardLp())
    }
    static func sign(_ v: CGFloat) -> String { (v > 0 ? "+" : "") + Food.fmt(CGFloat(jround(v * 10)) / 10) }
    static func measure(_ a: MainActivity) {
        let l = list()
        let last: [CGFloat]? = l.isEmpty ? nil : l[l.count - 1]
        let w = Onboard.num(last == nil ? 80 : jround(last![1])), h = Onboard.num(last == nil ? 100 : jround(last![2]))
        let f = Ui.col()
        f.setPadding(Ui.dp(20), Ui.dp(8), Ui.dp(20), 0)
        let r = Ui.row()
        r.addView(Onboard.field("Bel (cm)", w), a.wlp(0))
        r.addView(Onboard.field("Kalça (cm)", h), a.wlp(1))
        f.addView(r)
        f.addView(Ui.text("Bel: göbek deliği hizasından, nefes verdikten sonra. Kalça: en geniş yerden. Hep aynı saatte ölç.", 12, Ui.SUB, false))
        Sheet().setTitle("Bugünkü ölçülerin").setView(f).setPositiveButton("Kaydet", { _, _ in
            let bw = Onboard.v(w, 0), bh = Onboard.v(h, 0)
            if bw < 40 || bw > 200 || bh < 50 || bh > 220 { a.toast("Ölçüleri kontrol et"); return }
            sp().edit().putString("m_\(Sport.day())", "\(bw),\(bh)").apply()
            Needs.addXp(5)
            if let last = last, CGFloat(bw) < last[1] { a.toast("Bel " + Food.fmt(last[1] - CGFloat(bw)) + " cm inceldi, harika! 🎉") } else { a.toast("Kaydedildi 📏") }
            a.render()
        }).setNegativeButton("Vazgeç", nil).show()
    }

    // ---------- fotoğraflar (Pro)
    static func files() -> [URL] {
        let fs = (try? FileManager.default.contentsOfDirectory(at: dir(), includingPropertiesForKeys: nil)) ?? []
        return fs.sorted { $0.lastPathComponent < $1.lastPathComponent }
    }
    static func photos(_ a: MainActivity) {
        if !Tier.at(1) { Tier.need(a, 1, "İlerleme fotoğrafları"); return }
        let l = Ui.col()
        l.setPadding(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(18))
        let sv = ScrollView()
        sv.addView(l)
        var dg: Dialog? = nil
        l.addView(Ui.text("📸 İlerleme fotoğrafları", 21, Ui.TEXT, true))
        l.addView(Ui.text("Yalnızca bu telefonda, uygulamanın içinde saklanır; galeriye ya da internete gitmez. Hep aynı ışıkta, aynı açıdan çek.", 12.5, Ui.SUB, false))
        let l2 = files()
        if l2.count >= 2 {
            l.addView(Habit.pad(Ui.text("İlk ve son", 15, Ui.TEXT, true)))
            let cmp = Ui.row()
            cmp.addView(thumb(a, l2[0], 220), a.wlp(0))
            cmp.addView(thumb(a, l2[l2.count - 1], 220), a.wlp(1))
            l.addView(cmp)
        }
        let g = GridLayout()
        g.setColumnCount(3)
        for f in l2.reversed() {
            let t = thumb(a, f, 120)
            t.setOnLongClickListener {
                _ = Sheet().setTitle("Fotoğraf silinsin mi?").setPositiveButton("Sil", { _, _ in
                    try? FileManager.default.removeItem(at: f)
                    dg?.dismiss()
                    photos(a)
                }).setNegativeButton("Vazgeç", nil).show()
            }
            let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(GridLayout.UNDEFINED, 1))
            gl.width = 0
            gl.setMargins(Ui.dp(3), Ui.dp(3), Ui.dp(3), Ui.dp(3))
            g.addView(t, gl)
        }
        l.addView(g)
        if l2.isEmpty { l.addView(Habit.pad(Ui.text("Henüz fotoğraf yok.", 13, Ui.MUTED, false))) }
        let bl = LinearLayout.LayoutParams(-1, -2)
        bl.topMargin = Ui.dp(12)
        l.addView(Ui.primary("Fotoğraf ekle", {
            dg?.dismiss()
            a.startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), REQ)
        }), bl)
        l.addView(Ui.text("Silmek için fotoğrafa uzun bas.", 11.5, Ui.MUTED, false))
        dg = Sheet.sheet(a, sv)
        dg?.show()
    }
    static func thumb(_ a: MainActivity, _ f: URL, _ hdp: Int) -> FrameLayout {
        let fr = FrameLayout()
        let iv = ImageView()
        iv.setScaleType(.CENTER_CROP)
        if let b = UIImage(contentsOfFile: f.path) {
            // Java inSampleSize=4
            let small = b.preparingThumbnail(of: CGSize(width: max(1, b.size.width / 4), height: max(1, b.size.height / 4)))
            iv.imageView.image = small ?? b
        }
        iv.setClipToOutline(true)
        iv.setBackground(Ui.bg(Ui.TILE, 0, 14))
        fr.addView(iv, FrameLayout.LayoutParams(-1, Ui.dp(hdp)))
        let n = f.lastPathComponent.replacingOccurrences(of: ".jpg", with: "")
        let d = Int(n.components(separatedBy: "_")[0]) ?? 0
        let t = Ui.text(date(d), 11, 0xFFFFFFFF, true)
        t.setBackground(Ui.bg(0x88000000, 0, 8))
        t.setPadding(Ui.dp(6), Ui.dp(2), Ui.dp(6), Ui.dp(2))
        let tl = FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START)
        tl.setMargins(Ui.dp(6), 0, 0, Ui.dp(6))
        fr.addView(t, tl)
        return fr
    }
    static func onResult(_ a: MainActivity, _ u: Uri) {
        DispatchQueue.global(qos: .userInitiated).async {
            var err: String? = nil
            do {
                guard let url = u.url else { throw MeasureError.msg("resim okunamadı") }
                let data = try Data(contentsOf: url)
                guard let b0 = UIImage(data: data) else { throw MeasureError.msg("resim okunamadı") }
                var b = b0
                let pw = b.size.width * b.scale, ph = b.size.height * b.scale
                let k = min(1, 1280 / max(pw, ph))
                let fmt = UIGraphicsImageRendererFormat()
                fmt.scale = 1
                let sz = CGSize(width: k < 1 ? CGFloat(jround(pw * k)) : pw, height: k < 1 ? CGFloat(jround(ph * k)) : ph)
                b = UIGraphicsImageRenderer(size: sz, format: fmt).image { _ in b0.draw(in: CGRect(origin: .zero, size: sz)) }
                let f = dir().appendingPathComponent("\(Sport.day())_\(JSys.currentTimeMillis() % 100000).jpg")
                guard let jpg = b.jpegData(compressionQuality: 0.85) else { throw MeasureError.msg("kaydedilemedi") }
                try jpg.write(to: f)
            } catch let MeasureError.msg(m) {
                err = m
            } catch {
                err = error.localizedDescription
            }
            let e = err
            DispatchQueue.main.async {
                a.toast(e == nil ? "Fotoğraf kaydedildi 📸" : "Kaydedilemedi: " + (e ?? ""))
                if e == nil { photos(a) }
            }
        }
    }
    enum MeasureError: Error { case msg(String) }
}
