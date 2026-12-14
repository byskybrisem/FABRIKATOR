import UIKit

// Glyph.java: Pawlet simge seti. Metindeki emojiler aynı çizgi stilinde çizilmiş vektör simgelere çevrilir
// (metnin rengini alır). Tanınmayan emoji metinden çıkarılır. Tüm Ui.text yazıları GText üzerinden geçer.
// iOS farkları:
// - Android ReplacementSpan yerine NSTextAttachment alt sınıfı (Glyph.Span). Yazı boyu ve rengi eki çizen
//   TextKit'ten (öznitelikler / textStorage) okunur; bulunamazsa satır yüksekliğinden kestirilir ve simge
//   şablon (template) resim olarak metin rengini alır.
// - GText sınıfı Ui.swift'te; `Glyph.install()` GText.transform'u bağlar (SplashActivity ve PawletApp çağırır).
// - apply her zaman NSAttributedString döndürür; emoji yoksa `needs` false olur ve GText düz metni kullanır.
// - `draw` Java'daki synchronized yerine NSLock kullanır.

enum Glyph {
    static var MAP: [UInt32: String] = [:]
    private static var built = false

    static func m(_ key: String, _ emojis: String) {
        for u in emojis.unicodeScalars { MAP[u.value] = key }
    }

    private static func build() {
        if built { return }
        built = true
        m("check", "✓✔✅"); m("x", "✕✗❌✖"); m("lock", "🔒"); m("coin", "🪙💰"); m("target", "🎯"); m("moon", "🌙🌗"); m("sun", "☀🌅🌈"); m("star", "⭐★✳✨"); m("fire", "🔥")
        m("camera", "📷📸"); m("clock", "⏱⏰"); m("heart", "♥❤💕🤍🫀🙏"); m("bolt", "⚡🚀🔌🪫"); m("chat", "💬"); m("search", "🔍👀"); m("gear", "⚙🧰"); m("spark", "🎉🦋💃🙈👋🤧🌀🎨🪢🧪❄🎈🎭")
        m("run", "🏃🤸🚴🏀⚽"); m("walk", "🚶👣🧘"); m("chart", "📊📈"); m("game", "🎮🧶"); m("ruler", "📏📐"); m("brain", "🤖🧠🤔"); m("calendar", "🗓📅"); m("warn", "⚠"); m("stop", "⏹"); m("pause", "⏸")
        m("mic", "🎤"); m("cart", "🛒🧺"); m("bag", "🛍"); m("book", "📖📋"); m("pencil", "✏✎"); m("dumbbell", "🏋💪🦵🥊"); m("paw", "🐾🦴🐱🐶🐰🦊🐹🐻🐨🦝🐺🐿🐭🐑🐯🐼🐧🐣🐟🍖")
        m("drop", "💧🛁"); m("leaf", "🌿🥗🥬🥦🍃🌾🌸🎋🌴🥒🫑🥕🥔🍆"); m("gift", "🎁"); m("bulb", "💡"); m("trophy", "🏆🏅"); m("home", "🏠🏝🧱"); m("user", "👤👩👨"); m("plus", "➕"); m("flag", "🚩")
        m("speaker", "🔊🎵♪♫"); m("bell", "🔔"); m("scale", "⚖"); m("smile", "😊😄🤗🙆😴🥱👅"); m("phone", "📱📵"); m("refresh", "🔄"); m("up", "⬆"); m("sleep", "💤")
        m("apple", "🍎🍓🍊🍌🍇🍉🍑🍅🫒"); m("meat", "🍗🥩🍢🥙🌯🍔"); m("fish", "🍣"); m("bread", "🫓🥐🍞🥯🥟🧆🥪"); m("cheese", "🧀🧈"); m("cup", "☕🍵🥤🧃🥛")
        m("bowl", "🥣🍲🍚🍝🥘🍜🍳"); m("dish", "🍽🍴"); m("egg", "🥚"); m("cake", "🍮🍰🍨🍩🍫🍪🍯"); m("nut", "🥜🌰🫘")
    }

    static func emoji(_ cp: UInt32) -> Bool {
        (cp >= 0x1F000 && cp <= 0x1FAFF) || (cp >= 0x2600 && cp <= 0x27BF) || cp == 0x2B50 || cp == 0x2B06 || cp == 0x2B07 || (cp >= 0x2190 && cp <= 0x21FF)
            || (cp >= 0x23E9 && cp <= 0x23FA) || cp == 0x2605 || cp == 0x2714 || cp == 0x2716 || cp == 0x2713 || cp == 0x2717 || cp == 0x2795 || cp == 0x23F1 || cp == 0x23F0
    }
    static func skip(_ cp: UInt32) -> Bool { cp == 0xFE0F || cp == 0x200D || (cp >= 0x1F3FB && cp <= 0x1F3FF) }

    /// GText'in çağırdığı kurulum: emoji içeren metinler simgeli metne çevrilir.
    static func install() {
        build()
        GText.transform = { s in Glyph.needs(s) ? Glyph.apply(s) : nil }
    }

    /// metinde çevrilecek (emoji ya da birleştirici) karakter var mı
    static func needs(_ s: String) -> Bool {
        for u in s.unicodeScalars where emoji(u.value) || skip(u.value) { return true }
        return false
    }

    /// emojileri simgeye çevirir; hiç emoji yoksa aynı metni (biçimsiz) döndürür
    static func apply(_ s: String) -> NSAttributedString {
        build()
        if s.isEmpty || !needs(s) { return NSAttributedString(string: s) }
        let t = Array(s.unicodeScalars)
        let b = NSMutableAttributedString()
        var plain = ""
        func flush() { if !plain.isEmpty { b.append(NSAttributedString(string: plain)); plain = "" } }
        func len() -> Int { b.length + (plain as NSString).length }
        func lastIsSpace() -> Bool {
            if !plain.isEmpty { return plain.unicodeScalars.last?.value == 32 }
            if b.length == 0 { return false }
            return (b.string as NSString).character(at: b.length - 1) == 32
        }
        var i = 0
        while i < t.count {
            let cp = t[i].value
            if skip(cp) { i += 1; continue }
            if emoji(cp) {
                let key = MAP[cp]
                i += 1
                while i < t.count && skip(t[i].value) { i += 1 }
                // ZWJ ile birleşik emojinin geri kalanını yut
                while i < t.count && emoji(t[i].value) && len() > 0 && t[i - 1].value == 0x200D { i += 1 }
                guard let k = key else {
                    while i < t.count && t[i].value == 32 && (len() == 0 || lastIsSpace()) { i += 1 }
                    continue
                }
                flush()
                b.append(NSAttributedString(attachment: Span(k)))
                continue
            }
            plain.unicodeScalars.append(t[i])
            i += 1
        }
        flush()
        return b
    }

    /// toast gibi yerler için: emojileri tamamen çıkar
    static func strip(_ s: String) -> String {
        var o = String.UnicodeScalarView()
        for u in s.unicodeScalars where !emoji(u.value) && !skip(u.value) { o.append(u) }
        var r = String(o)
        while r.contains("  ") { r = r.replacingOccurrences(of: "  ", with: " ") }
        return r.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    static func strip(_ s: String?) -> String? { s.map { strip($0) } }

    /// metin yalnız simgelerden (ve boşluktan) mı oluşuyor
    static func only(_ s: NSAttributedString?) -> Bool {
        guard let s = s, s.length > 0 else { return false }
        var any = false
        s.enumerateAttribute(.attachment, in: NSRange(location: 0, length: s.length)) { v, _, _ in if v is Span { any = true } }
        if !any { return false }
        for u in s.string.unicodeScalars {
            if u.value != 0xFFFC && !CharacterSet.whitespacesAndNewlines.contains(u) { return false }
        }
        return true
    }
    static func only(_ s: String) -> Bool { false }

    // MARK: - Span (Android ReplacementSpan karşılığı)

    final class Span: NSTextAttachment {
        let key: String
        private var lastPt: CGFloat = 14
        init(_ k: String) {
            key = k
            super.init(data: nil, ofType: nil)
        }
        required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

        private static func attrs(_ tc: NSTextContainer?, _ i: Int) -> [NSAttributedString.Key: Any]? {
            guard let ts = tc?.layoutManager?.textStorage, i >= 0, i < ts.length else { return nil }
            return ts.attributes(at: i, effectiveRange: nil)
        }
        private func pointSize(_ font: UIFont?, _ lineH: CGFloat) -> CGFloat {
            if let f = font { lastPt = f.pointSize; return f.pointSize }
            if lineH > 1 && lineH < 400 { lastPt = lineH / 1.193 }
            return lastPt
        }
        /// Android getSize: genişlik round(ts*1.12)+round(ts*0.12); simge metnin ortasına hizalı
        private func bounds(_ font: UIFont?, _ lineH: CGFloat) -> CGRect {
            let pt = pointSize(font, lineH)
            let f = font ?? UIFont.systemFont(ofSize: pt)
            let sz = pt * 1.12
            let w = CGFloat(jround(sz) + jround(pt * 0.12))
            return CGRect(x: 0, y: (f.ascender + f.descender) / 2 - sz / 2, width: w, height: sz)
        }
        private func render(_ b: CGRect, _ color: UIColor?) -> UIImage? {
            let w = max(1, b.width), h = max(1, b.height)
            let col = color.map { Glyph.argb($0) } ?? 0xFF000000
            let img = UIGraphicsImageRenderer(size: CGSize(width: w, height: h)).image { ctx in
                let c = Canvas(ctx.cgContext, w, h)
                Glyph.draw(c, key, 0, 0, h, col)
            }
            return color == nil ? img.withRenderingMode(.alwaysTemplate) : img
        }

        // TextKit 1 (UILabel / NSLayoutManager)
        override func attachmentBounds(for textContainer: NSTextContainer?, proposedLineFragment lineFrag: CGRect, glyphPosition position: CGPoint, characterIndex charIndex: Int) -> CGRect {
            let a = Span.attrs(textContainer, charIndex)
            return bounds(a?[.font] as? UIFont, lineFrag.height)
        }
        override func image(forBounds imageBounds: CGRect, textContainer: NSTextContainer?, characterIndex charIndex: Int) -> UIImage? {
            let a = Span.attrs(textContainer, charIndex)
            return render(imageBounds, a?[.foregroundColor] as? UIColor)
        }

        // TextKit 2
        override func attachmentBounds(for attributes: [NSAttributedString.Key: Any], location: NSTextLocation, textContainer: NSTextContainer?, proposedLineFragment: CGRect, position: CGPoint) -> CGRect {
            bounds(attributes[.font] as? UIFont, proposedLineFragment.height)
        }
        override func image(for bounds: CGRect, attributes: [NSAttributedString.Key: Any], location: NSTextLocation, textContainer: NSTextContainer?) -> UIImage? {
            render(bounds, attributes[.foregroundColor] as? UIColor)
        }
    }

    static func argb(_ c: UIColor) -> Int {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        if !c.getRed(&r, green: &g, blue: &b, alpha: &a) {
            var w: CGFloat = 0
            if c.getWhite(&w, alpha: &a) { r = w; g = w; b = w } else { return 0xFF000000 }
        }
        func q(_ v: CGFloat) -> Int { max(0, min(255, jround(v * 255))) }
        return Color.argb(q(a), q(r), q(g), q(b))
    }

    // MARK: - çizim (24×24 ızgara)

    static let P: Paint = {
        let p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.setStrokeCap(.ROUND)
        p.setStrokeJoin(.ROUND)
        return p
    }()
    static let Q = Path()
    private static let lock = NSLock()

    static func line(_ c: Canvas, _ v: CGFloat...) {
        var i = 0
        while i + 3 < v.count { c.drawLine(v[i], v[i + 1], v[i + 2], v[i + 3], P); i += 2 }
    }
    static func fill() { P.setStyle(.FILL) }
    static func stroke() { P.setStyle(.STROKE) }

    /// 24×24 ızgarada çizer
    static func draw(_ c: Canvas, _ k: String, _ x: CGFloat, _ y: CGFloat, _ size: CGFloat, _ col: Int) {
        lock.lock()
        defer { lock.unlock() }
        c.save(); c.translate(x, y); c.scale(size / 24, size / 24); P.setColor(col); P.setStrokeWidth(2); stroke(); Q.reset()
        switch k {
        case "check": line(c, 5, 12.5, 10, 17.5, 10, 17.5, 19, 7)
        case "x": line(c, 6, 6, 18, 18); line(c, 18, 6, 6, 18)
        case "lock": c.drawRoundRect(5, 11, 19, 21, 2.5, 2.5, P); Q.moveTo(8, 11); Q.lineTo(8, 8); Q.cubicTo(8, 3, 16, 3, 16, 8); Q.lineTo(16, 11); c.drawPath(Q, P); fill(); c.drawCircle(12, 16, 1.4, P)
        case "coin": c.drawCircle(12, 12, 8.5, P); P.setStrokeWidth(1.6); c.drawCircle(12, 12, 5, P); line(c, 12, 9.5, 12, 14.5)
        case "target": c.drawCircle(12, 12, 8.5, P); c.drawCircle(12, 12, 4.8, P); fill(); c.drawCircle(12, 12, 1.6, P)
        case "moon": fill(); Q.addCircle(12, 12, 8.5, .CW); let o = Path(); o.addCircle(16.5, 8.5, 7, .CW); Q.op(o, .DIFFERENCE); c.drawPath(Q, P)
        case "sun":
            c.drawCircle(12, 12, 4, P)
            for i in 0..<8 { let a = Double(i) * Double.pi / 4; line(c, CGFloat(12 + cos(a) * 7), CGFloat(12 + sin(a) * 7), CGFloat(12 + cos(a) * 9.5), CGFloat(12 + sin(a) * 9.5)) }
        case "star": star(c, 12, 12.5, 9.5, 4.2, 5); fill(); P.setAlpha(70); c.drawPath(Q, P)
        case "spark": star(c, 12, 12, 9, 2.6, 4); fill(); P.setAlpha(90); c.drawPath(Q, P); P.setAlpha(255); c.drawCircle(19, 5, 1.3, P); c.drawCircle(5, 18.5, 1.1, P)
        case "fire":
            Q.moveTo(12, 2.8); Q.cubicTo(16.5, 7.5, 19, 10.5, 18.5, 15); Q.cubicTo(18, 19, 15, 21.2, 12, 21.2); Q.cubicTo(8, 21.2, 5.5, 18.5, 5.5, 15); Q.cubicTo(5.5, 12, 7.5, 10, 8.8, 8)
            Q.cubicTo(9.3, 10.2, 10.3, 11.2, 11.5, 11.5); Q.cubicTo(11, 8.5, 11, 5.5, 12, 2.8); c.drawPath(Q, P); fill(); P.setAlpha(70); c.drawPath(Q, P)
        case "camera": c.drawRoundRect(3, 7, 21, 19.5, 3, 3, P); c.drawCircle(12, 13.2, 3.6, P); line(c, 8.5, 7, 10, 4.5, 10, 4.5, 14, 4.5, 14, 4.5, 15.5, 7)
        case "clock": c.drawCircle(12, 13, 8, P); line(c, 12, 13, 12, 9); line(c, 12, 13, 15, 15); line(c, 10, 2.5, 14, 2.5)
        case "heart": Q.moveTo(12, 20.5); Q.cubicTo(5, 15.5, 2.5, 12, 3.5, 8); Q.cubicTo(4.5, 4.5, 9.5, 3.5, 12, 7.5); Q.cubicTo(14.5, 3.5, 19.5, 4.5, 20.5, 8); Q.cubicTo(21.5, 12, 19, 15.5, 12, 20.5); fill(); c.drawPath(Q, P)
        case "bolt": Q.moveTo(13.5, 2.5); Q.lineTo(5, 13.5); Q.lineTo(11, 13.5); Q.lineTo(10, 21.5); Q.lineTo(19, 10); Q.lineTo(13, 10); Q.close(); c.drawPath(Q, P); fill(); P.setAlpha(80); c.drawPath(Q, P)
        case "chat": Q.addRoundRect(RectF(3, 4, 21, 16.5), 5, 5, .CW); c.drawPath(Q, P); line(c, 8, 16.5, 7, 20.5, 7, 20.5, 12, 16.5); fill(); c.drawCircle(8.5, 10.3, 1.2, P); c.drawCircle(12, 10.3, 1.2, P); c.drawCircle(15.5, 10.3, 1.2, P)
        case "search": c.drawCircle(10.5, 10.5, 6.5, P); line(c, 15.3, 15.3, 20.5, 20.5)
        case "gear":
            c.drawCircle(12, 12, 3, P); c.drawCircle(12, 12, 7, P)
            for i in 0..<8 { let a = Double(i) * Double.pi / 4; line(c, CGFloat(12 + cos(a) * 7), CGFloat(12 + sin(a) * 7), CGFloat(12 + cos(a) * 9.6), CGFloat(12 + sin(a) * 9.6)) }
        case "run": c.drawCircle(14.5, 4.5, 2, P); line(c, 13.5, 8, 10.5, 14, 10.5, 14, 6, 16); line(c, 10.5, 14, 14, 16.5, 14, 16.5, 13, 21); line(c, 12.5, 9, 8, 10.5); line(c, 13, 9, 17, 12)
        case "walk": c.drawCircle(12.5, 4.5, 2, P); line(c, 12.5, 8, 11.5, 14, 11.5, 14, 9, 21); line(c, 11.5, 14, 14.5, 17, 14.5, 17, 15, 21); line(c, 12.3, 9, 9, 12); line(c, 12.5, 9, 15.5, 12)
        case "chart": line(c, 4, 20.5, 20, 20.5); c.drawRoundRect(5.5, 12, 8.5, 20.5, 1, 1, P); c.drawRoundRect(10.5, 7, 13.5, 20.5, 1, 1, P); c.drawRoundRect(15.5, 10, 18.5, 20.5, 1, 1, P)
        case "game": c.drawRoundRect(2.5, 7, 21.5, 18, 5.5, 5.5, P); line(c, 7.5, 10.5, 7.5, 14.5); line(c, 5.5, 12.5, 9.5, 12.5); fill(); c.drawCircle(15.5, 11, 1.2, P); c.drawCircle(17.5, 14, 1.2, P)
        case "ruler":
            c.save(); c.rotate(-45, 12, 12); c.drawRoundRect(2, 8.5, 22, 15.5, 1.5, 1.5, P)
            for i in 0..<5 { let xx = 5.5 + CGFloat(i) * 3.3; line(c, xx, 8.5, xx, i % 2 == 0 ? 12.5 : 11) }
            c.restore()
        case "brain":
            c.drawRoundRect(6, 6, 18, 18, 3, 3, P)
            for i in 0..<3 { let v = 9 + CGFloat(i) * 3; line(c, v, 3, v, 6); line(c, v, 18, v, 21); line(c, 3, v, 6, v); line(c, 18, v, 21, v) }
            fill(); c.drawCircle(12, 12, 2, P)
        case "calendar": c.drawRoundRect(3.5, 5, 20.5, 20.5, 2.5, 2.5, P); line(c, 3.5, 10, 20.5, 10); line(c, 8, 3, 8, 7); line(c, 16, 3, 16, 7); fill(); c.drawCircle(8.5, 14.5, 1.1, P); c.drawCircle(12, 14.5, 1.1, P); c.drawCircle(15.5, 14.5, 1.1, P)
        case "warn": Q.moveTo(12, 3.5); Q.lineTo(21.5, 20); Q.lineTo(2.5, 20); Q.close(); c.drawPath(Q, P); line(c, 12, 9.5, 12, 14); fill(); c.drawCircle(12, 17, 1.2, P)
        case "stop": fill(); c.drawRoundRect(6, 6, 18, 18, 2.5, 2.5, P)
        case "pause": fill(); c.drawRoundRect(6.5, 5, 10, 19, 1.5, 1.5, P); c.drawRoundRect(14, 5, 17.5, 19, 1.5, 1.5, P)
        case "mic": c.drawRoundRect(9, 3, 15, 14, 3, 3, P); Q.moveTo(5.5, 11); Q.cubicTo(5.5, 19, 18.5, 19, 18.5, 11); c.drawPath(Q, P); line(c, 12, 17.5, 12, 21)
        case "cart": line(c, 2.5, 4, 5, 4, 5, 4, 7.5, 15.5, 7.5, 15.5, 18, 15.5, 18, 15.5, 20.5, 7.5, 20.5, 7.5, 6, 7.5); c.drawCircle(9, 19.5, 1.5, P); c.drawCircle(16.5, 19.5, 1.5, P)
        case "bag": c.drawRoundRect(4, 8, 20, 21, 2.5, 2.5, P); Q.moveTo(8.5, 10.5); Q.lineTo(8.5, 7); Q.cubicTo(8.5, 2.5, 15.5, 2.5, 15.5, 7); Q.lineTo(15.5, 10.5); c.drawPath(Q, P)
        case "book": Q.moveTo(12, 6.5); Q.cubicTo(9.5, 4.5, 6, 4.5, 3, 5.5); Q.lineTo(3, 19); Q.cubicTo(6, 18, 9.5, 18, 12, 20); Q.cubicTo(14.5, 18, 18, 18, 21, 19); Q.lineTo(21, 5.5); Q.cubicTo(18, 4.5, 14.5, 4.5, 12, 6.5); Q.lineTo(12, 20); c.drawPath(Q, P)
        case "pencil": Q.moveTo(4, 20); Q.lineTo(5, 15.5); Q.lineTo(15.5, 5); Q.lineTo(19, 8.5); Q.lineTo(8.5, 19); Q.close(); c.drawPath(Q, P); line(c, 13, 7.5, 16.5, 11)
        case "dumbbell": line(c, 7, 12, 17, 12); c.drawRoundRect(3.5, 7.5, 7, 16.5, 1.5, 1.5, P); c.drawRoundRect(17, 7.5, 20.5, 16.5, 1.5, 1.5, P); line(c, 2, 10, 2, 14); line(c, 22, 10, 22, 14)
        case "paw": fill(); c.drawOval(7, 12.5, 17, 21, P); c.drawOval(3, 8, 7, 12.5, P); c.drawOval(17, 8, 21, 12.5, P); c.drawOval(7, 3.5, 11, 8.5, P); c.drawOval(13, 3.5, 17, 8.5, P)
        case "drop": Q.moveTo(12, 3); Q.cubicTo(15, 7.5, 18.5, 11, 18.5, 14.5); Q.cubicTo(18.5, 18.5, 15.5, 21, 12, 21); Q.cubicTo(8.5, 21, 5.5, 18.5, 5.5, 14.5); Q.cubicTo(5.5, 11, 9, 7.5, 12, 3); c.drawPath(Q, P); fill(); P.setAlpha(70); c.drawPath(Q, P)
        case "leaf": Q.moveTo(5, 19); Q.cubicTo(4, 10, 10, 4, 20, 4); Q.cubicTo(20, 14, 14, 20, 5, 19); c.drawPath(Q, P); line(c, 5, 19, 14, 10); fill(); P.setAlpha(70); c.drawPath(Q, P)
        case "gift": c.drawRoundRect(3.5, 9, 20.5, 13, 1.5, 1.5, P); c.drawRoundRect(5, 13, 19, 21, 1.5, 1.5, P); line(c, 12, 9, 12, 21); Q.moveTo(12, 9); Q.cubicTo(9, 3, 5, 6, 8.5, 9); Q.moveTo(12, 9); Q.cubicTo(15, 3, 19, 6, 15.5, 9); c.drawPath(Q, P)
        case "bulb": Q.moveTo(9, 17); Q.cubicTo(9, 14, 6, 12.5, 6, 9); Q.cubicTo(6, 5.5, 8.7, 3, 12, 3); Q.cubicTo(15.3, 3, 18, 5.5, 18, 9); Q.cubicTo(18, 12.5, 15, 14, 15, 17); Q.close(); c.drawPath(Q, P); line(c, 9.5, 20.5, 14.5, 20.5)
        case "trophy":
            Q.moveTo(7, 4); Q.lineTo(17, 4); Q.lineTo(17, 9); Q.cubicTo(17, 13, 14.5, 15, 12, 15); Q.cubicTo(9.5, 15, 7, 13, 7, 9); Q.close(); c.drawPath(Q, P); line(c, 12, 15, 12, 19); line(c, 8, 20.5, 16, 20.5)
            Q.reset(); Q.moveTo(7, 6); Q.cubicTo(3, 6, 3, 11, 7.5, 11.5); Q.moveTo(17, 6); Q.cubicTo(21, 6, 21, 11, 16.5, 11.5); c.drawPath(Q, P)
        case "home": line(c, 3, 11, 12, 3.5, 12, 3.5, 21, 11); line(c, 5.5, 9.5, 5.5, 20, 5.5, 20, 18.5, 20, 18.5, 20, 18.5, 9.5); line(c, 10, 20, 10, 14.5, 10, 14.5, 14, 14.5, 14, 14.5, 14, 20)
        case "user": c.drawCircle(12, 8, 4, P); Q.moveTo(4, 20.5); Q.cubicTo(4, 15.5, 8, 13.5, 12, 13.5); Q.cubicTo(16, 13.5, 20, 15.5, 20, 20.5); c.drawPath(Q, P)
        case "plus": line(c, 12, 5, 12, 19); line(c, 5, 12, 19, 12)
        case "flag": line(c, 5, 21, 5, 3.5); Q.moveTo(5, 4); Q.lineTo(18, 4); Q.lineTo(15, 8.5); Q.lineTo(18, 13); Q.lineTo(5, 13); c.drawPath(Q, P)
        case "speaker": Q.moveTo(4, 9.5); Q.lineTo(8, 9.5); Q.lineTo(13, 5); Q.lineTo(13, 19); Q.lineTo(8, 14.5); Q.lineTo(4, 14.5); Q.close(); c.drawPath(Q, P); Q.reset(); Q.moveTo(16.5, 8.5); Q.cubicTo(18.5, 10.5, 18.5, 13.5, 16.5, 15.5); c.drawPath(Q, P)
        case "bell": Q.moveTo(6, 17); Q.lineTo(6, 11); Q.cubicTo(6, 7, 8.5, 4.5, 12, 4.5); Q.cubicTo(15.5, 4.5, 18, 7, 18, 11); Q.lineTo(18, 17); Q.close(); c.drawPath(Q, P); line(c, 4, 17, 20, 17); line(c, 10.5, 20.5, 13.5, 20.5)
        case "scale": line(c, 12, 4, 12, 20); line(c, 7, 20, 17, 20); line(c, 4, 7, 20, 7); Q.moveTo(4, 7); Q.lineTo(2, 13); Q.cubicTo(3, 15, 5, 15, 6, 13); Q.close(); Q.moveTo(20, 7); Q.lineTo(18, 13); Q.cubicTo(19, 15, 21, 15, 22, 13); Q.close(); c.drawPath(Q, P)
        case "smile": c.drawCircle(12, 12, 8.5, P); Q.moveTo(8.5, 14); Q.cubicTo(10, 16.5, 14, 16.5, 15.5, 14); c.drawPath(Q, P); fill(); c.drawCircle(9, 10, 1.2, P); c.drawCircle(15, 10, 1.2, P)
        case "sleep": line(c, 4, 6, 10, 6, 10, 6, 4, 13, 4, 13, 10, 13); line(c, 13, 11, 18, 11, 18, 11, 13, 17, 13, 17, 18, 17)
        case "phone": c.drawRoundRect(7, 2.5, 17, 21.5, 2.5, 2.5, P); line(c, 10.5, 18.5, 13.5, 18.5)
        case "refresh": c.drawArc(5, 5, 19, 19, -60, 290, false, P); line(c, 17, 3.5, 18.8, 7.4, 18.8, 7.4, 14.8, 8)
        case "up": line(c, 12, 20, 12, 5); line(c, 6, 11, 12, 5, 12, 5, 18, 11)
        case "apple": c.drawCircle(12, 13.5, 7.5, P); line(c, 12, 6, 12.5, 3); Q.moveTo(12.5, 5); Q.cubicTo(14, 3, 17, 3, 17.5, 4.5); Q.cubicTo(16, 6, 13.5, 6, 12.5, 5); c.drawPath(Q, P)
        case "meat": c.drawOval(4, 3.5, 16, 14.5, P); line(c, 13, 13, 18, 18); c.drawCircle(19, 17.5, 1.7, P); c.drawCircle(17.5, 19.5, 1.7, P)
        case "fish": Q.moveTo(3, 12); Q.cubicTo(7, 6, 14, 6, 17, 12); Q.cubicTo(14, 18, 7, 18, 3, 12); c.drawPath(Q, P); line(c, 17, 12, 21, 8.5, 21, 8.5, 21, 15.5, 21, 15.5, 17, 12); fill(); c.drawCircle(7.5, 11, 1, P)
        case "bread": Q.moveTo(5, 20); Q.lineTo(5, 11); Q.cubicTo(2.5, 10, 2.5, 5, 7, 5); Q.lineTo(17, 5); Q.cubicTo(21.5, 5, 21.5, 10, 19, 11); Q.lineTo(19, 20); Q.close(); c.drawPath(Q, P)
        case "cheese": Q.moveTo(3, 18); Q.lineTo(3, 11); Q.lineTo(14, 5); Q.lineTo(21, 11); Q.lineTo(21, 18); Q.close(); c.drawPath(Q, P); line(c, 3, 11, 21, 11); c.drawCircle(8, 14.5, 1.3, P); c.drawCircle(15, 15, 1.6, P)
        case "cup":
            Q.moveTo(4, 8); Q.lineTo(16, 8); Q.lineTo(15, 19); Q.cubicTo(14.8, 20, 14, 20.5, 13, 20.5); Q.lineTo(7, 20.5); Q.cubicTo(6, 20.5, 5.2, 20, 5, 19); Q.close(); c.drawPath(Q, P)
            Q.reset(); Q.moveTo(16, 10); Q.cubicTo(20.5, 10, 20.5, 15.5, 15.5, 15.5); c.drawPath(Q, P); line(c, 8, 3, 8, 5.5); line(c, 12, 3, 12, 5.5)
        case "bowl": Q.moveTo(3, 11); Q.lineTo(21, 11); Q.cubicTo(21, 16.5, 17, 20, 12, 20); Q.cubicTo(7, 20, 3, 16.5, 3, 11); c.drawPath(Q, P); Q.reset(); Q.moveTo(9, 8); Q.cubicTo(8, 6.5, 10, 5.5, 9, 4); Q.moveTo(14, 8); Q.cubicTo(13, 6.5, 15, 5.5, 14, 4); c.drawPath(Q, P)
        case "dish": c.drawCircle(13, 13, 7.5, P); c.drawCircle(13, 13, 4, P); line(c, 3, 3.5, 3, 10); line(c, 1.8, 3.5, 1.8, 7.5); line(c, 4.2, 3.5, 4.2, 7.5); line(c, 3, 10, 3, 21)
        case "egg": Q.moveTo(12, 3); Q.cubicTo(16, 3, 19, 10, 19, 14); Q.cubicTo(19, 18.5, 16, 21, 12, 21); Q.cubicTo(8, 21, 5, 18.5, 5, 14); Q.cubicTo(5, 10, 8, 3, 12, 3); c.drawPath(Q, P)
        case "cake": c.drawRoundRect(4, 11, 20, 20.5, 2, 2, P); Q.moveTo(4, 14.5); Q.cubicTo(6.5, 16.5, 9, 12.5, 12, 14.5); Q.cubicTo(15, 16.5, 17.5, 12.5, 20, 14.5); c.drawPath(Q, P); line(c, 12, 11, 12, 7); fill(); c.drawOval(11, 3.5, 13, 6.5, P)
        case "nut": c.drawOval(5, 6, 19, 20, P); Q.moveTo(5.5, 11); Q.cubicTo(9, 9, 15, 9, 18.5, 11); c.drawPath(Q, P); line(c, 12, 6, 12, 3)
        default: fill(); c.drawCircle(12, 12, 3, P)
        }
        P.setAlpha(255); c.restore()
    }

    static func star(_ c: Canvas, _ cx: CGFloat, _ cy: CGFloat, _ ro: CGFloat, _ ri: CGFloat, _ n: Int) {
        Q.reset()
        for i in 0..<(n * 2) {
            let a = -Double.pi / 2 + Double(i) * Double.pi / Double(n)
            let r = i % 2 == 0 ? ro : ri
            let px = CGFloat(Double(cx) + cos(a) * Double(r)), py = CGFloat(Double(cy) + sin(a) * Double(r))
            if i == 0 { Q.moveTo(px, py) } else { Q.lineTo(px, py) }
        }
        Q.close()
        c.drawPath(Q, P)
    }
}
