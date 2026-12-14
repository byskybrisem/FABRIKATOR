import UIKit

/// Ui.java'nın birebir karşılığı (D = 1). Context parametreleri düştü.
enum Ui {
    // sıcak, "cozy" tema: krem kartlar, ahşap şeritler, mor vurgu
    static var BG = 0xFFF7EBD7, CARD = 0xFFFFF8EC, LINE = 0xFFEAD3AC, TILE = 0xFFFBEBD0, TEXT = 0xFF4A3424, SUB = 0xFF8A6E55, MUTED = 0xFFB89F82
    static var OK = 0xFF5DB35A, WARN = 0xFFE0A030, BAD = 0xFFE06B5E, ACC = 0xFF7C5CD8, ACC_D = 0xFF5B3FB4, ON_ACC = 0xFFFFFFFF
    static var BTN = 0xFFF8E4C2, BTNLINE = 0xFFD9B98A, BTN_D = 0xFFD4AE78
    static var WOOD = 0xFFD9A066, WOOD_D = 0xFFA8723E, GOLD = 0xFFF2C14E, CLAUDE = 0xFFD49A7E

    static var D: CGFloat = 1
    /// Java Ui.init(c)  (init Swift'te anahtar sözcük)
    static func init_() { D = 1; Theme.apply() }
    static func dp(_ v: CGFloat) -> Int { jround(v * D) }
    static func dp(_ v: Int) -> Int { jround(CGFloat(v) * D) }
    /// arka plana göre okunur yazı rengi
    static func on(_ bg: Int) -> Int { Theme.lum(bg) > 0.58 ? 0xFF2A2024 : 0xFFFFFFFF }

    static func bg(_ fill: Int, _ stroke: Int, _ r: CGFloat) -> GradientDrawable {
        let g = GradientDrawable()
        g.setColor(fill)
        g.setCornerRadius(dp(r))
        if stroke != 0 { g.setStroke(dp(1), stroke) }
        return g
    }

    static func text(_ s: String, _ sp: CGFloat, _ col: Int, _ medium: Bool) -> TextView {
        let t: TextView = GText()
        t.setText(s)
        t.setTextSize(sp)
        t.setTextColor(col)
        t.setTypeface(Typeface.create(medium ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL))
        return t
    }

    static func col() -> LinearLayout { let l = LinearLayout(); l.setOrientation(LinearLayout.VERTICAL); return l }
    static func row() -> LinearLayout {
        let l = LinearLayout(); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l
    }

    static func bg2(_ fill: Int, _ stroke: Int, _ r: CGFloat, _ sw: CGFloat) -> GradientDrawable {
        let g = bg(fill, 0, r)
        if stroke != 0 { g.setStroke(dp(sw), stroke) }
        return g
    }

    /// kabarık (3B) arka plan: altta koyu gölge, üstte yüz, üst kenarda ışık
    static func raised(_ face: Int, _ shade: Int, _ r: CGFloat) -> Drawable {
        let sh = bg(shade, 0, r)
        let fc = GradientDrawable(.TOP_BOTTOM, [RoomArt.sh(face, 0.12), face])
        fc.setCornerRadius(dp(r))
        let l = LayerDrawable([sh, fc])
        l.setLayerInset(1, 0, 0, 0, dp(3))
        return l
    }

    static func card(_ label: String?) -> LinearLayout {
        let l = col()
        l.setBackground(bg2(CARD, LINE, 22, 2))
        l.setPadding(dp(16), dp(14), dp(16), dp(16))
        l.setElevation(dp(2))
        let lp = LinearLayout.LayoutParams(-1, -2)
        lp.setMargins(dp(14), dp(8), dp(14), dp(8))
        l.setLayoutParams(lp)
        if let label = label {
            let t = ribbon(label)
            let tl = LinearLayout.LayoutParams(-2, -2)
            tl.bottomMargin = dp(10)
            l.addView(t, tl)
        }
        return l
    }

    /// ahşap etiket
    static func ribbon(_ s: String) -> TextView {
        let t = text(s, 13, on(WOOD), true)
        t.setBackground(raised(WOOD, WOOD_D, 12))
        t.setPadding(dp(12), dp(4), dp(12), dp(7))
        t.setShadowLayer(dp(1), 0, dp(1), 0x55000000)
        return t
    }

    static func btn(_ s: String, _ r: @escaping () -> Void) -> TextView {
        let b = text(s, 13.5, TEXT, true)
        b.setBackground(raised(BTN, BTN_D, 14))
        b.setPadding(dp(14), dp(9), dp(14), dp(12))
        b.setGravity(Gravity.CENTER)
        b.setOnClickListener { r() }
        b.setOnTouchListener(PRESS)
        return b
    }
    static func btn(_ s: String, _ r: Runnable) -> TextView { btn(s, { r.run() }) }

    static func primary(_ s: String, _ r: @escaping () -> Void) -> TextView {
        let b = btn(s, r)
        b.setBackground(raised(ACC, ACC_D, 16))
        b.setTextColor(ON_ACC)
        b.setTextSize(15)
        b.setPadding(dp(16), dp(11), dp(16), dp(14))
        return b
    }
    static func primary(_ s: String, _ r: Runnable) -> TextView { primary(s, { r.run() }) }

    static func sel(_ b: TextView, _ on: Bool) {
        if on { b.setBackground(raised(ACC, ACC_D, 14)); b.setTextColor(ON_ACC) }
    }

    static func dot(_ col: Int) -> View {
        let v = View()
        v.setBackground(bg(col, 0, 4))
        let lp = LinearLayout.LayoutParams(dp(8), dp(8))
        lp.setMargins(0, 0, dp(12), 0)
        v.setLayoutParams(lp)
        return v
    }

    static func sep() -> View {
        let v = View()
        v.setBackgroundColor(0xFFEFDDBF)
        v.setLayoutParams(LinearLayout.LayoutParams(-1, dp(1)))
        return v
    }

    static func tint(_ s: SeekBar) {
        s.setProgressTintList(ColorStateList.valueOf(ACC))
        s.setThumbTintList(ColorStateList.valueOf(ACC))
        s.setProgressBackgroundTintList(ColorStateList.valueOf(0xFFE6D3B3))
    }
    static func tint(_ s: Switch) {
        let st = [[android.R.attr.state_checked], []]
        s.setThumbTintList(ColorStateList(st, [0xFFFFFFFF, 0xFFFFFFFF]))
        s.setTrackTintList(ColorStateList(st, [ACC, 0xFFD9C4A3]))
    }

    static let PRESS: View.OnTouchListener = Press()

    /// hedef sürümde ekran kenardan kenara: sistem çubukları (güvenli alan) için boşluk bırak
    static func edge(_ root: UIView) {
        root.aw.edge = true
        awApplyEdge(root)
    }

    /// sayfa açılışı: kartlar sırayla yumuşakça belirir
    static func enter(_ g: ViewGroup) {
        for i in 0..<g.getChildCount() {
            let v = g.getChildAt(i)
            v.setAlpha(0)
            v.setTranslationY(dp(14))
            v.animate().alpha(1).translationY(0).setStartDelay(min(i, 8) * 45).setDuration(260)
                .setInterpolator(DecelerateInterpolator()).start()
        }
    }

    static func pop(_ v: UIView) {
        v.setScaleX(0.85)
        v.setScaleY(0.85)
        v.animate().scaleX(1).scaleY(1).setDuration(320).setInterpolator(OvershootInterpolator(2.2)).start()
    }
}

final class Press: View_OnTouchListener {
    func onTouch(_ v: UIView, _ e: MotionEvent) -> Bool {
        let a = e.getActionMasked()
        if a == MotionEvent.ACTION_DOWN {
            v.animate().scaleX(0.95).scaleY(0.95).setDuration(70).start()
        } else if a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL {
            v.animate().scaleX(1).scaleY(1).setDuration(160).setInterpolator(OvershootInterpolator(3)).start()
        }
        return false
    }
}

/// Glyph.java'daki GText: metni Glyph.apply'dan geçirir. Glyph portu `GText.transform`'u atar
/// (ör. `GText.transform = { Glyph.apply($0) }`); atanmazsa metin olduğu gibi gösterilir.
class GText: TextView {
    static var transform: ((String) -> NSAttributedString?)?
    override func setText(_ s: String) {
        if let f = GText.transform, let a = f(s) { super.setText(a) } else { super.setText(s) }
    }
}

/// Ui.edge: güvenli alan boşluğunu dolgu yapar (View olmayan görünümlerde de; ör. CanvasView).
func awApplyEdge(_ v: UIView) {
    var i = v.safeAreaInsets
    if v.window == nil {
        let w = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first
        i = w?.safeAreaInsets ?? .zero
    }
    v.setPadding(jround(i.left), jround(i.top), jround(i.right), jround(i.bottom))
}
