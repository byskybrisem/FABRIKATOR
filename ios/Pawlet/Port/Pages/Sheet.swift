import UIKit

/// Sheet.java: temalı alt sayfa. Tüm AlertDialog'lar uygulamanın koyu-sıcak temasında, alttan kayarak açılır.
/// Java `new Sheet(ctx)` → `Sheet()`. `full`/`sheet` Activity parametresini korur; ek olarak Activity'siz sürüm de var.
final class Sheet: AlertDialog.Builder {
    init() { super.init(android.R.style.Theme_DeviceDefault_Dialog_Alert) }

    override func create() -> AlertDialog {
        let d = super.create()
        d.setOnShowListener { x in Sheet.style(x) }
        return d
    }

    static func top(_ fill: Int) -> GradientDrawable {
        let g = GradientDrawable()
        g.setColor(fill)
        let r = CGFloat(Ui.dp(28))
        g.setCornerRadii([r, r, r, r, 0, 0, 0, 0])
        g.setStroke(Ui.dp(1), Ui.LINE)
        return g
    }

    static func style(_ d: Dialog) {
        guard let w = d.getWindow() else { return }
        w.setBackgroundDrawable(top(Ui.CARD))
        w.setGravity(Gravity.BOTTOM)
        w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        w.setDimAmount(0.45)
        w.setWindowAnimations(android.R.style.Animation_InputMethod)
        let lp = w.getAttributes()
        lp.horizontalMargin = 0
        w.setAttributes(lp)
        let dv = w.getDecorView()
        dv.setPadding(Ui.dp(8), Ui.dp(10), Ui.dp(8), Ui.dp(14))
        if let g = dv as? ViewGroup {
            for i in 0..<g.getChildCount() { paint(g.getChildAt(i)) }
        }
        dv.setBackground(top(Ui.CARD))
        w.setBackgroundDrawable(top(Ui.CARD))
    }

    /// başlık, liste ve düğmeleri tema renklerine boyar
    static func paint(_ v: UIView) {
        if let b = v as? Button {
            b.setTextColor(Ui.ACC)
            b.setAllCaps(false)
            b.setTextSize(15)
            b.setBackground(nil)
        } else if let t = v as? TextView {
            if !(t is EditText) && !(t is GText) {
                // Glyph.apply: GText.transform (Glyph portu atar)
                if let f = GText.transform, let g = f(t.getText()) { t.setText(g) }
            }
            let title = t.getId() == android.R.id.title || t.getId() == Resources_alertTitle(t)
            t.setTextColor(title ? Ui.TEXT : Ui.TEXT)
            if title {
                t.setTextSize(19)
                t.setTypeface(Typeface.DEFAULT_BOLD)
            }
        }
        if let l = v as? ListView {
            l.setDivider(ColorDrawable(Ui.LINE))
            l.setDividerHeight(1)
            l.setSelector(ColorDrawable(0x22FFFFFF))
            l.setOnHierarchyChangeListener(ViewGroup.SimpleHierarchyListener({ _, c in
                Sheet.paint(c)
                if let tv = c as? TextView {
                    tv.setTextSize(16)
                    c.setMinimumHeight(Ui.dp(54))
                }
            }, { _, _ in }))
        }
        if let g = v as? ViewGroup {
            if !(v is ListView) { g.setBackground(nil) }
            for i in 0..<g.getChildCount() { paint(g.getChildAt(i)) }
        }
    }

    static func Resources_alertTitle(_ v: UIView) -> Int { v.getResources().getIdentifier("alertTitle", "id", "android") }

    /// tam ekran temalı pencere (tarifler, karşılama)
    static func full(_ a: Activity, _ content: UIView) -> Dialog { full(content) }
    static func full(_ content: UIView) -> Dialog {
        let d = Dialog(android.R.style.Theme_DeviceDefault_NoActionBar)
        d.setContentView(content)
        if let w = d.getWindow() {
            w.setBackgroundDrawable(GradientDrawable(.TOP_BOTTOM, Theme.grad))
            w.setWindowAnimations(android.R.style.Animation_Translucent)
            w.setStatusBarColor(Theme.grad[0])
            w.setNavigationBarColor(Theme.grad[Theme.grad.count - 1])
        }
        return d
    }

    /// özel içerikli alt sayfa
    static func sheet(_ a: Activity, _ content: UIView) -> Dialog { sheet(content) }
    static func sheet(_ content: UIView) -> Dialog {
        let d = Dialog(android.R.style.Theme_DeviceDefault_Dialog_NoActionBar)
        let box = Ui.col()
        let handle = View()
        handle.setBackground(Ui.bg(Ui.MUTED, 0, 3))
        let hl = LinearLayout.LayoutParams(Ui.dp(42), Ui.dp(5))
        hl.gravity = Gravity.CENTER_HORIZONTAL
        hl.setMargins(0, Ui.dp(10), 0, Ui.dp(6))
        box.addView(handle, hl)
        box.addView(content, LinearLayout.LayoutParams(-1, -2))
        d.setContentView(box)
        if let w = d.getWindow() {
            w.setBackgroundDrawable(top(Ui.CARD))
            w.setGravity(Gravity.BOTTOM)
            w.setLayout(-1, -2)
            w.setDimAmount(0.45)
            w.setWindowAnimations(android.R.style.Animation_InputMethod)
        }
        d.setCanceledOnTouchOutside(true)
        return d
    }
}
