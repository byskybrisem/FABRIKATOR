import UIKit

// Android denetimleri ve çizilebilirleri: TextView, Button, EditText, ImageView, ProgressBar, SeekBar,
// CompoundButton/Switch/CheckBox, Drawable ailesi, ColorStateList, interpolatörler, ViewPropertyAnimator,
// ObjectAnimator ve yardımcı metin türleri.

// MARK: - Metin yardımcıları

typealias CharSequence = String
typealias Editable = String

extension String {
    func toString() -> String { self }
}

extension Paint {
    static let UNDERLINE_TEXT_FLAG = 8
    static let STRIKE_THRU_TEXT_FLAG = 16
    static let FAKE_BOLD_TEXT_FLAG = 32
}

enum TextUtils {
    enum TruncateAt { case START, MIDDLE, END, MARQUEE }
    static func isEmpty(_ s: String?) -> Bool { s?.isEmpty ?? true }
    static func join(_ sep: String, _ parts: [String]) -> String { parts.joined(separator: sep) }
}
typealias TruncateAt = TextUtils.TruncateAt

enum InputType {
    static let TYPE_NULL = 0
    static let TYPE_CLASS_TEXT = 1
    static let TYPE_CLASS_NUMBER = 2
    static let TYPE_CLASS_PHONE = 3
    static let TYPE_TEXT_FLAG_CAP_SENTENCES = 0x4000
    static let TYPE_TEXT_FLAG_CAP_WORDS = 0x2000
    static let TYPE_TEXT_FLAG_MULTI_LINE = 0x20000
    static let TYPE_TEXT_FLAG_NO_SUGGESTIONS = 0x80000
    static let TYPE_TEXT_VARIATION_EMAIL_ADDRESS = 0x20
    static let TYPE_TEXT_VARIATION_PASSWORD = 0x80
    static let TYPE_TEXT_VARIATION_VISIBLE_PASSWORD = 0x90
    static let TYPE_NUMBER_FLAG_SIGNED = 0x1000
    static let TYPE_NUMBER_FLAG_DECIMAL = 0x2000
    static let TYPE_NUMBER_VARIATION_PASSWORD = 0x10
}

enum EditorInfo {
    static let IME_NULL = 0
    static let IME_ACTION_NONE = 1
    static let IME_ACTION_GO = 2
    static let IME_ACTION_SEARCH = 3
    static let IME_ACTION_SEND = 4
    static let IME_ACTION_NEXT = 5
    static let IME_ACTION_DONE = 6
}

final class KeyEvent {
    static let ACTION_DOWN = 0, ACTION_UP = 1
    static let KEYCODE_ENTER = 66, KEYCODE_BACK = 4
    let action: Int, keyCode: Int
    init(_ action: Int, _ keyCode: Int) { self.action = action; self.keyCode = keyCode }
    func getAction() -> Int { action }
    func getKeyCode() -> Int { keyCode }
}

class InputFilter {}
final class InputFilter_LengthFilter: InputFilter {
    let max: Int
    init(_ max: Int) { self.max = max }
    func getMax() -> Int { max }
}
extension InputFilter { typealias LengthFilter = InputFilter_LengthFilter }

/// Java anonim TextWatcher → bu protokolü benimseyen sınıf ya da `SimpleTextWatcher { s in ... }`.
protocol TextWatcher: AnyObject {
    func beforeTextChanged(_ s: CharSequence, _ start: Int, _ count: Int, _ after: Int)
    func onTextChanged(_ s: CharSequence, _ start: Int, _ before: Int, _ count: Int)
    func afterTextChanged(_ s: Editable)
}
extension TextWatcher {
    func beforeTextChanged(_ s: CharSequence, _ start: Int, _ count: Int, _ after: Int) {}
    func onTextChanged(_ s: CharSequence, _ start: Int, _ before: Int, _ count: Int) {}
    func afterTextChanged(_ s: Editable) {}
}
final class SimpleTextWatcher: TextWatcher {
    let f: (String) -> Void
    init(_ f: @escaping (String) -> Void) { self.f = f }
    func afterTextChanged(_ s: Editable) { f(s) }
}

// MARK: - ColorStateList

final class ColorStateList {
    let states: [[Int]]
    let colors: [Int]
    init(_ states: [[Int]], _ colors: [Int]) { self.states = states; self.colors = colors }
    static func valueOf(_ c: Int) -> ColorStateList { ColorStateList([[]], [c]) }
    func getDefaultColor() -> Int {
        if let i = states.firstIndex(where: { $0.isEmpty }), i < colors.count { return colors[i] }
        return colors.first ?? 0xFF000000
    }
    func getColorForState(_ state: [Int], _ def: Int) -> Int {
        for (i, s) in states.enumerated() where i < colors.count {
            if s.allSatisfy({ x in x < 0 ? !state.contains(-x) : state.contains(x) }) { return colors[i] }
        }
        return def
    }
    /// İşaretli/işaretsiz renkler (Switch, CheckBox)
    func checked(_ on: Bool) -> Int {
        getColorForState(on ? [android.R.attr.state_checked] : [], getDefaultColor())
    }
}

// MARK: - Drawable

class Drawable {
    private(set) var alphaV = 255
    weak var host: UIView?
    weak var parentDrawable: Drawable?
    var boundsRect = CGRect.zero

    init() {}

    func setAlpha(_ a: Int) { alphaV = max(0, min(255, a)); invalidateSelf() }
    func getAlpha() -> Int { alphaV }
    func setBounds(_ l: Int, _ t: Int, _ r: Int, _ b: Int) { boundsRect = CGRect(x: l, y: t, width: r - l, height: b - t) }
    func getIntrinsicWidth() -> Int { -1 }
    func getIntrinsicHeight() -> Int { -1 }
    func getPaddingInsets() -> AWPad? { nil }
    func mutate() -> Drawable { self }
    func setTint(_ c: Int) {}
    func setTintList(_ c: ColorStateList?) {}
    func setFilterBitmap(_ b: Bool) {}
    func setDither(_ b: Bool) {}
    func setCallback(_ v: UIView?) { host = v }

    /// Görünüm arka planı için yol (gölge ve kırpma).
    func outlinePath(_ r: CGRect) -> CGPath { CGPath(rect: r, transform: nil) }

    /// `into` katmanına (koordinat: into'nun kendi uzayı) bu çizilebiliri `r` dikdörtgeninde katman olarak kurar.
    func buildLayers(_ into: CALayer, _ r: CGRect, _ alpha: CGFloat) {}

    /// Canvas'a çizim (CanvasView.onDraw içinden).
    func draw(_ c: Canvas) {
        let r = boundsRect
        guard r.width > 0, r.height > 0 else { return }
        let l = CALayer()
        l.frame = CGRect(origin: .zero, size: r.size)
        buildLayers(l, l.bounds, 1)
        c.ctx.saveGState()
        c.ctx.translateBy(x: r.minX, y: r.minY)
        l.render(in: c.ctx)
        c.ctx.restoreGState()
    }

    func invalidateSelf() {
        if let h = host { h.awBackgroundChanged() } else { parentDrawable?.invalidateSelf() }
    }

    var opacityFactor: CGFloat { CGFloat(alphaV) / 255 }
}

final class ColorDrawable: Drawable {
    private var color: Int
    init(_ c: Int) { color = c; super.init() }
    override convenience init() { self.init(0) }
    func getColor() -> Int { color }
    func setColor(_ c: Int) { color = c; invalidateSelf() }
    override func buildLayers(_ into: CALayer, _ r: CGRect, _ alpha: CGFloat) {
        let l = CALayer()
        l.frame = r
        l.backgroundColor = Color.cg(color)
        l.opacity = Float(alpha * opacityFactor)
        into.addSublayer(l)
    }
}

/// Ayrı köşe yarıçaplarıyla yuvarlak dikdörtgen yolu.
func awRoundRectPath(_ r: CGRect, _ tl: CGFloat, _ tr: CGFloat, _ br: CGFloat, _ bl: CGFloat) -> CGPath {
    let m = max(0, min(r.width, r.height) / 2)
    let a = min(max(0, tl), m), b = min(max(0, tr), m), c = min(max(0, br), m), d = min(max(0, bl), m)
    let p = CGMutablePath()
    p.move(to: CGPoint(x: r.minX + a, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX - b, y: r.minY))
    if b > 0 { p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY + b), radius: b) }
    p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - c))
    if c > 0 { p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.maxY), tangent2End: CGPoint(x: r.maxX - c, y: r.maxY), radius: c) }
    p.addLine(to: CGPoint(x: r.minX + d, y: r.maxY))
    if d > 0 { p.addArc(tangent1End: CGPoint(x: r.minX, y: r.maxY), tangent2End: CGPoint(x: r.minX, y: r.maxY - d), radius: d) }
    p.addLine(to: CGPoint(x: r.minX, y: r.minY + a))
    if a > 0 { p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.minX + a, y: r.minY), radius: a) }
    p.closeSubpath()
    return p
}

class GradientDrawable: Drawable {
    enum Orientation { case TOP_BOTTOM, TR_BL, RIGHT_LEFT, BR_TL, BOTTOM_TOP, BL_TR, LEFT_RIGHT, TL_BR }
    static let RECTANGLE = 0, OVAL = 1, LINE = 2, RING = 3
    static let LINEAR_GRADIENT = 0, RADIAL_GRADIENT = 1, SWEEP_GRADIENT = 2

    private(set) var shape = GradientDrawable.RECTANGLE
    private(set) var fillColor: Int?
    private(set) var fillColors: [Int]?
    private(set) var orientation = Orientation.TOP_BOTTOM
    private(set) var radius: CGFloat = 0
    private(set) var radii: [CGFloat]?
    private(set) var strokeWidth: CGFloat = 0
    private(set) var strokeColor = 0
    private var sizeW = -1, sizeH = -1
    private var gradientType = GradientDrawable.LINEAR_GRADIENT
    private var gradientRadius: CGFloat = 0.5

    override init() { super.init() }
    init(_ o: Orientation, _ colors: [Int]?) { super.init(); orientation = o; fillColors = colors }

    func setColor(_ c: Int) { fillColor = c; fillColors = nil; invalidateSelf() }
    func setColor(_ c: ColorStateList?) { setColor(c?.getDefaultColor() ?? 0) }
    func setColors(_ c: [Int]?) { fillColors = c; if c != nil { fillColor = nil }; invalidateSelf() }
    func setColors(_ c: [Int]?, _ offsets: [CGFloat]?) { setColors(c) }
    func getColors() -> [Int]? { fillColors }
    func setCornerRadius(_ r: CGFloat) { radius = r; radii = nil; invalidateSelf() }
    func setCornerRadius(_ r: Int) { setCornerRadius(CGFloat(r)) }
    func getCornerRadius() -> CGFloat { radius }
    /// 8 değer: sol-üst x,y, sağ-üst x,y, sağ-alt x,y, sol-alt x,y
    func setCornerRadii(_ r: [CGFloat]?) { radii = r; invalidateSelf() }
    func setStroke(_ w: Int, _ c: Int) { strokeWidth = CGFloat(w); strokeColor = c; invalidateSelf() }
    func setStroke(_ w: CGFloat, _ c: Int) { strokeWidth = w; strokeColor = c; invalidateSelf() }
    func setStroke(_ w: Int, _ c: Int, _ dashW: CGFloat, _ dashGap: CGFloat) { setStroke(w, c) }
    func setShape(_ s: Int) { shape = s; invalidateSelf() }
    func getShape() -> Int { shape }
    func setSize(_ w: Int, _ h: Int) { sizeW = w; sizeH = h; invalidateSelf() }
    func setOrientation(_ o: Orientation) { orientation = o; invalidateSelf() }
    func setGradientType(_ t: Int) { gradientType = t; invalidateSelf() }
    func setGradientRadius(_ r: CGFloat) { gradientRadius = r; invalidateSelf() }
    func setGradientCenter(_ x: CGFloat, _ y: CGFloat) {}
    func setUseLevel(_ b: Bool) {}
    override func getIntrinsicWidth() -> Int { sizeW }
    override func getIntrinsicHeight() -> Int { sizeH }

    func approxFill() -> Int { fillColor ?? fillColors?.first ?? 0 }
    func approxRadius(_ b: CGRect) -> CGFloat {
        if shape == GradientDrawable.OVAL { return min(b.width, b.height) / 2 }
        return min(radii?.first ?? radius, min(b.width, b.height) / 2)
    }

    private func shapePath(_ r: CGRect) -> CGPath {
        if shape == GradientDrawable.OVAL { return CGPath(ellipseIn: r, transform: nil) }
        if let rr = radii, rr.count >= 8 { return awRoundRectPath(r, rr[0], rr[2], rr[4], rr[6]) }
        if radius > 0 { return awRoundRectPath(r, radius, radius, radius, radius) }
        return CGPath(rect: r, transform: nil)
    }

    override func outlinePath(_ r: CGRect) -> CGPath { shapePath(r) }

    private func points(_ r: CGRect) -> (CGPoint, CGPoint) {
        switch orientation {
        case .TOP_BOTTOM: return (CGPoint(x: 0.5, y: 0), CGPoint(x: 0.5, y: 1))
        case .BOTTOM_TOP: return (CGPoint(x: 0.5, y: 1), CGPoint(x: 0.5, y: 0))
        case .LEFT_RIGHT: return (CGPoint(x: 0, y: 0.5), CGPoint(x: 1, y: 0.5))
        case .RIGHT_LEFT: return (CGPoint(x: 1, y: 0.5), CGPoint(x: 0, y: 0.5))
        case .TL_BR: return (CGPoint(x: 0, y: 0), CGPoint(x: 1, y: 1))
        case .BR_TL: return (CGPoint(x: 1, y: 1), CGPoint(x: 0, y: 0))
        case .TR_BL: return (CGPoint(x: 1, y: 0), CGPoint(x: 0, y: 1))
        case .BL_TR: return (CGPoint(x: 0, y: 1), CGPoint(x: 1, y: 0))
        }
    }

    override func buildLayers(_ into: CALayer, _ r0: CGRect, _ alpha: CGFloat) {
        guard r0.width > 0, r0.height > 0 else { return }
        let half = strokeWidth > 0 ? strokeWidth / 2 : 0
        let r = r0.insetBy(dx: half, dy: half)
        let op = Float(alpha * opacityFactor)
        let container = CALayer()
        container.frame = r0
        container.opacity = op
        let local = CGRect(x: r.minX - r0.minX, y: r.minY - r0.minY, width: r.width, height: r.height)
        let path = shapePath(local)
        if let cs = fillColors, !cs.isEmpty {
            let g = CAGradientLayer()
            g.frame = CGRect(origin: .zero, size: r0.size)
            g.colors = (cs.count == 1 ? [cs[0], cs[0]] : cs).map { Color.cg($0) }
            if gradientType == GradientDrawable.RADIAL_GRADIENT {
                g.type = .radial
                g.startPoint = CGPoint(x: 0.5, y: 0.5)
                g.endPoint = CGPoint(x: 1, y: 1)
            } else {
                let (s, e) = points(local)
                g.startPoint = s; g.endPoint = e
            }
            let m = CAShapeLayer()
            m.path = path
            g.mask = m
            container.addSublayer(g)
        } else if let c = fillColor {
            let f = CAShapeLayer()
            f.path = path
            f.fillColor = Color.cg(c)
            container.addSublayer(f)
        }
        if strokeWidth > 0 && Color.alpha(strokeColor) > 0 {
            let s = CAShapeLayer()
            s.path = path
            s.fillColor = nil
            s.strokeColor = Color.cg(strokeColor)
            s.lineWidth = strokeWidth
            container.addSublayer(s)
        }
        into.addSublayer(container)
    }
}

final class LayerDrawable: Drawable {
    private var layers: [Drawable]
    private var insets: [AWPad]
    init(_ layers: [Drawable]) {
        self.layers = layers
        insets = layers.map { _ in AWPad(l: 0, t: 0, r: 0, b: 0) }
        super.init()
        for d in layers { d.parentDrawable = self }
    }
    func setLayerInset(_ i: Int, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        guard i >= 0 && i < insets.count else { return }
        insets[i] = AWPad(l: l, t: t, r: r, b: b)
        invalidateSelf()
    }
    func getDrawable(_ i: Int) -> Drawable { layers[i] }
    func getNumberOfLayers() -> Int { layers.count }
    override func getIntrinsicWidth() -> Int { layers.map { $0.getIntrinsicWidth() }.max() ?? -1 }
    override func getIntrinsicHeight() -> Int { layers.map { $0.getIntrinsicHeight() }.max() ?? -1 }
    private func rect(_ i: Int, _ r: CGRect) -> CGRect {
        let p = insets[i]
        return CGRect(x: r.minX + CGFloat(p.l), y: r.minY + CGFloat(p.t),
                      width: max(0, r.width - CGFloat(p.l + p.r)), height: max(0, r.height - CGFloat(p.t + p.b)))
    }
    override func outlinePath(_ r: CGRect) -> CGPath {
        guard let f = layers.first else { return super.outlinePath(r) }
        return f.outlinePath(rect(0, r))
    }
    override func buildLayers(_ into: CALayer, _ r: CGRect, _ alpha: CGFloat) {
        for (i, d) in layers.enumerated() { d.buildLayers(into, rect(i, r), alpha * opacityFactor) }
    }
}

final class InsetDrawable: Drawable {
    private let inner: Drawable?
    private let ins: AWPad
    init(_ d: Drawable?, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        inner = d; ins = AWPad(l: l, t: t, r: r, b: b)
        super.init()
        d?.parentDrawable = self
    }
    convenience init(_ d: Drawable?, _ inset: Int) { self.init(d, inset, inset, inset, inset) }
    func getDrawable() -> Drawable? { inner }
    override func setAlpha(_ a: Int) { inner?.setAlpha(a); super.setAlpha(a) }
    override func getPaddingInsets() -> AWPad? {
        let p = inner?.getPaddingInsets() ?? AWPad(l: 0, t: 0, r: 0, b: 0)
        return AWPad(l: p.l + ins.l, t: p.t + ins.t, r: p.r + ins.r, b: p.b + ins.b)
    }
    override func getIntrinsicWidth() -> Int { let w = inner?.getIntrinsicWidth() ?? -1; return w < 0 ? -1 : w + ins.l + ins.r }
    override func getIntrinsicHeight() -> Int { let h = inner?.getIntrinsicHeight() ?? -1; return h < 0 ? -1 : h + ins.t + ins.b }
    private func rect(_ r: CGRect) -> CGRect {
        CGRect(x: r.minX + CGFloat(ins.l), y: r.minY + CGFloat(ins.t),
               width: max(0, r.width - CGFloat(ins.l + ins.r)), height: max(0, r.height - CGFloat(ins.t + ins.b)))
    }
    override func outlinePath(_ r: CGRect) -> CGPath { inner?.outlinePath(rect(r)) ?? super.outlinePath(r) }
    /// İç çizilebilirin alfası kendi içinde uygulanır; burada tekrar çarpılmaz.
    override func buildLayers(_ into: CALayer, _ r: CGRect, _ alpha: CGFloat) {
        inner?.buildLayers(into, rect(r), alpha)
    }
}

final class BitmapDrawable: Drawable {
    private var bmp: Bitmap?
    private var filter = true
    init(_ b: Bitmap?) { bmp = b; super.init() }
    convenience init(_ res: Resources, _ b: Bitmap?) { self.init(b) }
    func getBitmap() -> Bitmap? { bmp }
    override func setFilterBitmap(_ b: Bool) { filter = b; invalidateSelf() }
    func isFilterBitmap() -> Bool { filter }
    override func getIntrinsicWidth() -> Int { bmp?.getWidth() ?? -1 }
    override func getIntrinsicHeight() -> Int { bmp?.getHeight() ?? -1 }
    override func buildLayers(_ into: CALayer, _ r: CGRect, _ alpha: CGFloat) {
        guard let img = bmp?.makeImage() else { return }
        let l = CALayer()
        l.frame = r
        l.contents = img
        l.contentsGravity = .resize
        l.magnificationFilter = filter ? .linear : .nearest
        l.minificationFilter = filter ? .linear : .nearest
        l.opacity = Float(alpha * opacityFactor)
        into.addSublayer(l)
    }
}

// MARK: - Interpolatörler

protocol TimeInterpolator: AnyObject {
    func getInterpolation(_ t: CGFloat) -> CGFloat
}
typealias Interpolator = TimeInterpolator

final class LinearInterpolator: TimeInterpolator {
    init() {}
    func getInterpolation(_ t: CGFloat) -> CGFloat { t }
}
final class DecelerateInterpolator: TimeInterpolator {
    let f: CGFloat
    init() { f = 1 }
    init(_ f: CGFloat) { self.f = f }
    func getInterpolation(_ t: CGFloat) -> CGFloat { f == 1 ? 1 - (1 - t) * (1 - t) : 1 - pow(1 - t, 2 * f) }
}
final class AccelerateInterpolator: TimeInterpolator {
    let f: CGFloat
    init() { f = 1 }
    init(_ f: CGFloat) { self.f = f }
    func getInterpolation(_ t: CGFloat) -> CGFloat { f == 1 ? t * t : pow(t, 2 * f) }
}
final class AccelerateDecelerateInterpolator: TimeInterpolator {
    init() {}
    func getInterpolation(_ t: CGFloat) -> CGFloat { cos((t + 1) * .pi) / 2 + 0.5 }
}
final class OvershootInterpolator: TimeInterpolator {
    let tension: CGFloat
    init() { tension = 2 }
    init(_ t: CGFloat) { tension = t }
    func getInterpolation(_ t0: CGFloat) -> CGFloat { let t = t0 - 1; return t * t * ((tension + 1) * t + tension) + 1 }
}
final class AnticipateInterpolator: TimeInterpolator {
    let tension: CGFloat
    init() { tension = 2 }
    init(_ t: CGFloat) { tension = t }
    func getInterpolation(_ t: CGFloat) -> CGFloat { t * t * ((tension + 1) * t - tension) }
}
final class AnticipateOvershootInterpolator: TimeInterpolator {
    let tension: CGFloat
    init() { tension = 3 }
    init(_ t: CGFloat) { tension = t * 1.5 }
    private func a(_ t: CGFloat, _ s: CGFloat) -> CGFloat { t * t * ((s + 1) * t - s) }
    private func o(_ t: CGFloat, _ s: CGFloat) -> CGFloat { t * t * ((s + 1) * t + s) }
    func getInterpolation(_ t: CGFloat) -> CGFloat {
        t < 0.5 ? 0.5 * a(t * 2, tension) : 0.5 * (o(t * 2 - 2, tension) + 2)
    }
}
final class BounceInterpolator: TimeInterpolator {
    init() {}
    private func b(_ t: CGFloat) -> CGFloat { t * t * 8 }
    func getInterpolation(_ t0: CGFloat) -> CGFloat {
        let t = t0 * 1.1226
        if t < 0.3535 { return b(t) }
        if t < 0.7408 { return b(t - 0.54719) + 0.7 }
        if t < 0.9644 { return b(t - 0.8526) + 0.9 }
        return b(t - 1.0435) + 0.95
    }
}

// MARK: - Animasyon döngüsü

protocol AWTicker: AnyObject {
    /// false dönerse döngüden çıkarılır.
    func tick(_ now: CFTimeInterval) -> Bool
}

final class AWAnimLoop: NSObject {
    static let shared = AWAnimLoop()
    private var items: [AWTicker] = []
    private var link: CADisplayLink?

    private final class Proxy: NSObject {
        weak var owner: AWAnimLoop?
        @objc func step(_ l: CADisplayLink) { owner?.step(l) }
    }

    func add(_ t: AWTicker) {
        if !items.contains(where: { $0 === t }) { items.append(t) }
        if link == nil {
            let p = Proxy()
            p.owner = self
            let l = CADisplayLink(target: p, selector: #selector(Proxy.step(_:)))
            l.add(to: .main, forMode: .common)
            link = l
        }
    }
    func remove(_ t: AWTicker) { items.removeAll { $0 === t } }

    fileprivate func step(_ l: CADisplayLink) {
        let now = CACurrentMediaTime()
        let snapshot = items
        var done: [AWTicker] = []
        for t in snapshot where !t.tick(now) { done.append(t) }
        if !done.isEmpty { items.removeAll { x in done.contains { $0 === x } } }
        if items.isEmpty { link?.invalidate(); link = nil }
    }
}

// MARK: - ViewPropertyAnimator

final class ViewPropertyAnimator: AWTicker {
    enum Prop { case alpha, tx, ty, sx, sy, rot }
    private weak var view: UIView?
    private var targets: [(Prop, CGFloat, Bool)] = []   // (özellik, değer, göreli mi)
    private var from: [Prop: CGFloat] = [:]
    private var to: [Prop: CGFloat] = [:]
    private var duration: CFTimeInterval = 0.3
    private var delay: CFTimeInterval = 0
    private var interp: TimeInterpolator = AccelerateDecelerateInterpolator()
    private var endAction: (() -> Void)?
    private var startAction: (() -> Void)?
    private var started = false, cancelled = false
    private var t0: CFTimeInterval = 0

    init(_ v: UIView) {
        view = v
        DispatchQueue.main.async { [weak self] in
            guard let s = self, !s.started, !s.cancelled, !s.targets.isEmpty else { return }
            s.start()
        }
    }

    private func add(_ p: Prop, _ v: CGFloat, _ by: Bool) -> ViewPropertyAnimator {
        targets.removeAll { $0.0 == p }
        targets.append((p, v, by))
        return self
    }
    @discardableResult func alpha(_ v: CGFloat) -> ViewPropertyAnimator { add(.alpha, v, false) }
    @discardableResult func alphaBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.alpha, v, true) }
    @discardableResult func translationX(_ v: CGFloat) -> ViewPropertyAnimator { add(.tx, v, false) }
    @discardableResult func translationX(_ v: Int) -> ViewPropertyAnimator { add(.tx, CGFloat(v), false) }
    @discardableResult func translationY(_ v: CGFloat) -> ViewPropertyAnimator { add(.ty, v, false) }
    @discardableResult func translationY(_ v: Int) -> ViewPropertyAnimator { add(.ty, CGFloat(v), false) }
    @discardableResult func translationXBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.tx, v, true) }
    @discardableResult func translationYBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.ty, v, true) }
    @discardableResult func scaleX(_ v: CGFloat) -> ViewPropertyAnimator { add(.sx, v, false) }
    @discardableResult func scaleY(_ v: CGFloat) -> ViewPropertyAnimator { add(.sy, v, false) }
    @discardableResult func scaleXBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.sx, v, true) }
    @discardableResult func scaleYBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.sy, v, true) }
    @discardableResult func rotation(_ v: CGFloat) -> ViewPropertyAnimator { add(.rot, v, false) }
    @discardableResult func rotationBy(_ v: CGFloat) -> ViewPropertyAnimator { add(.rot, v, true) }
    /// ms
    @discardableResult func setDuration(_ ms: Int) -> ViewPropertyAnimator { duration = max(0, CFTimeInterval(ms) / 1000); return self }
    @discardableResult func setStartDelay(_ ms: Int) -> ViewPropertyAnimator { delay = max(0, CFTimeInterval(ms) / 1000); return self }
    @discardableResult func setInterpolator(_ i: TimeInterpolator?) -> ViewPropertyAnimator { interp = i ?? LinearInterpolator(); return self }
    @discardableResult func withEndAction(_ f: @escaping () -> Void) -> ViewPropertyAnimator { endAction = f; return self }
    @discardableResult func withEndAction(_ r: Runnable) -> ViewPropertyAnimator { endAction = { r.run() }; return self }
    @discardableResult func withStartAction(_ f: @escaping () -> Void) -> ViewPropertyAnimator { startAction = f; return self }
    @discardableResult func withLayer() -> ViewPropertyAnimator { self }
    @discardableResult func setListener(_ l: AnyObject?) -> ViewPropertyAnimator { self }

    private func current(_ v: UIView, _ p: Prop) -> CGFloat {
        switch p {
        case .alpha: return v.alpha
        case .tx: return v.aw.tx
        case .ty: return v.aw.ty
        case .sx: return v.aw.sx
        case .sy: return v.aw.sy
        case .rot: return v.aw.rot
        }
    }
    private func apply(_ v: UIView, _ p: Prop, _ x: CGFloat) {
        switch p {
        case .alpha: v.alpha = max(0, min(1, x))
        case .tx: v.aw.tx = x
        case .ty: v.aw.ty = x
        case .sx: v.aw.sx = x
        case .sy: v.aw.sy = x
        case .rot: v.aw.rot = x
        }
    }

    func start() {
        guard !started, let v = view else { return }
        started = true
        cancelled = false
        let props = Set(targets.map { $0.0 })
        // aynı görünümde aynı özellikleri süren animasyonları durdur
        for other in v.aw.animators where other !== self { other.dropProps(props) }
        v.aw.animators.removeAll { $0.isEmptyAnim }
        v.aw.animators.append(self)
        t0 = CACurrentMediaTime()
        captureFrom(v)
        AWAnimLoop.shared.add(self)
    }
    private func captureFrom(_ v: UIView) {
        for (p, x, by) in targets {
            let c = current(v, p)
            from[p] = c
            to[p] = by ? c + x : x
        }
    }
    fileprivate var isEmptyAnim: Bool { targets.isEmpty }
    fileprivate func dropProps(_ p: Set<Prop>) {
        targets.removeAll { p.contains($0.0) }
        for x in p { from[x] = nil; to[x] = nil }
        if targets.isEmpty { cancelled = true; AWAnimLoop.shared.remove(self) }
    }

    func cancel() {
        guard let v = view else { return }
        if !started {
            // Android: view.animate().cancel() görünümün süren animasyonlarını durdurur
            cancelled = true
            for a in v.aw.animators where a !== self { a.cancelRunning() }
            v.aw.animators.removeAll()
            return
        }
        cancelRunning()
        v.aw.animators.removeAll { $0 === self }
    }
    fileprivate func cancelRunning() { cancelled = true; AWAnimLoop.shared.remove(self) }

    func tick(_ now: CFTimeInterval) -> Bool {
        guard !cancelled, let v = view else { return false }
        let e = now - t0 - delay
        if e < 0 { return true }
        if let sa = startAction { startAction = nil; sa() }
        let f = duration <= 0 ? 1 : min(1, CGFloat(e / duration))
        let k = interp.getInterpolation(f)
        var tr = false
        for (p, _, _) in targets {
            guard let a = from[p], let b = to[p] else { continue }
            apply(v, p, a + (b - a) * k)
            if p != .alpha { tr = true }
        }
        if tr { v.awApplyTransform() }
        if f >= 1 {
            v.aw.animators.removeAll { $0 === self }
            let end = endAction
            endAction = nil
            end?()
            return false
        }
        return true
    }
}

// MARK: - ObjectAnimator

class ValueAnimator: AWTicker {
    static let INFINITE = -1
    static let RESTART = 1, REVERSE = 2
    fileprivate var duration: CFTimeInterval = 0.3
    fileprivate var delay: CFTimeInterval = 0
    fileprivate var interp: TimeInterpolator = AccelerateDecelerateInterpolator()
    fileprivate var repeatCount = 0, repeatMode = ValueAnimator.RESTART
    fileprivate var values: [CGFloat] = [0, 1]
    private var t0: CFTimeInterval = 0
    private var running = false
    private var updateFns: [(ValueAnimator) -> Void] = []
    private var endFns: [() -> Void] = []
    private var current: CGFloat = 0

    init() {}
    static func ofFloat(_ v: CGFloat...) -> ValueAnimator { let a = ValueAnimator(); a.values = v; return a }
    static func ofInt(_ v: Int...) -> ValueAnimator { let a = ValueAnimator(); a.values = v.map { CGFloat($0) }; return a }

    @discardableResult func setDuration(_ ms: Int) -> Self { duration = max(0, CFTimeInterval(ms) / 1000); return self }
    func setStartDelay(_ ms: Int) { delay = max(0, CFTimeInterval(ms) / 1000) }
    func setInterpolator(_ i: TimeInterpolator?) { interp = i ?? LinearInterpolator() }
    func setRepeatCount(_ n: Int) { repeatCount = n }
    func setRepeatMode(_ m: Int) { repeatMode = m }
    func addUpdateListener(_ f: @escaping (ValueAnimator) -> Void) { updateFns.append(f) }
    /// Bitiş dinleyicisi (Java AnimatorListenerAdapter.onAnimationEnd)
    func addEndListener(_ f: @escaping () -> Void) { endFns.append(f) }
    func getAnimatedValue() -> CGFloat { current }
    func getAnimatedFraction() -> CGFloat { current }
    func isRunning() -> Bool { running }

    func start() {
        t0 = CACurrentMediaTime()
        running = true
        AWAnimLoop.shared.add(self)
    }
    func cancel() { running = false; AWAnimLoop.shared.remove(self) }
    func end() { cancel(); applyFraction(1); endFns.forEach { $0() } }

    func applyValue(_ v: CGFloat) {}

    private func applyFraction(_ f: CGFloat) {
        let k = interp.getInterpolation(f)
        let n = values.count
        if n == 0 { return }
        if n == 1 { current = values[0] } else {
            let pos = k * CGFloat(n - 1)
            let i = max(0, min(n - 2, Int(pos.rounded(.down))))
            let lf = pos - CGFloat(i)
            current = values[i] + (values[i + 1] - values[i]) * lf
        }
        applyValue(current)
        for u in updateFns { u(self) }
    }

    func tick(_ now: CFTimeInterval) -> Bool {
        guard running else { return false }
        let e = now - t0 - delay
        if e < 0 { return true }
        let d = max(duration, 0.0001)
        var cycle = Int(e / d)
        var f = CGFloat((e - Double(cycle) * d) / d)
        let infinite = repeatCount == ValueAnimator.INFINITE
        if !infinite && cycle > repeatCount { cycle = repeatCount; f = 1 }
        if repeatMode == ValueAnimator.REVERSE && cycle % 2 == 1 { f = 1 - f }
        applyFraction(f)
        if !infinite && Int(e / d) > repeatCount {
            running = false
            endFns.forEach { $0() }
            return false
        }
        return true
    }
}

final class ObjectAnimator: ValueAnimator {
    private weak var target: AnyObject?
    private var prop = ""
    private var intMode = false

    static func ofInt(_ target: AnyObject, _ prop: String, _ v: Int...) -> ObjectAnimator {
        let a = ObjectAnimator(); a.target = target; a.prop = prop; a.intMode = true
        a.values = v.map { CGFloat($0) }
        return a
    }
    static func ofFloat(_ target: AnyObject, _ prop: String, _ v: CGFloat...) -> ObjectAnimator {
        let a = ObjectAnimator(); a.target = target; a.prop = prop
        a.values = v
        return a
    }
    override func applyValue(_ x: CGFloat) {
        let iv = Int(x.rounded())
        if let d = target as? Drawable {
            if prop == "alpha" { d.setAlpha(intMode ? iv : Int(x * 255)) }
            return
        }
        guard let v = target as? UIView else { return }
        switch prop {
        case "alpha": v.setAlpha(x)
        case "translationX": v.setTranslationX(x)
        case "translationY": v.setTranslationY(x)
        case "scaleX": v.setScaleX(x)
        case "scaleY": v.setScaleY(x)
        case "rotation": v.setRotation(x)
        case "progress": (v as? ProgressBar)?.setProgress(iv)
        default: break
        }
    }
}

// MARK: - TextView

class TextView: View {
    let label = UILabel()
    private var textV = ""
    private var attributed: NSAttributedString?
    private(set) var textSizeV: CGFloat = 14
    private var textColorV = 0xDE000000
    private var hintColorV = 0x61000000
    private var typefaceV: Typeface = .DEFAULT
    private var styleV = 0
    private var gravityV = Gravity.TOP | Gravity.START
    private var maxLinesV = 0
    private var minLinesV = 0
    private var ellipsizeV: TruncateAt?
    private var lineAdd: CGFloat = 0, lineMult: CGFloat = 1
    private var letterSpacingV: CGFloat = 0
    private var shadow: (CGFloat, CGFloat, CGFloat, Int)?
    private var allCaps = false
    private var paintFlagsV = Paint.ANTI_ALIAS_FLAG
    private(set) var hintV: String?
    private var compound: Drawable?
    private var compoundPad = 0
    private let compoundLayer = CALayer()
    private var compoundDirty = true
    /// Alt sınıfların (CheckBox, Switch) metin için ayırdığı kenar boşlukları.
    var extraLeft: CGFloat = 0
    var extraRight: CGFloat = 0

    override init(frame: CGRect) { super.init(frame: frame); tvSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); tvSetup() }

    private func tvSetup() {
        label.numberOfLines = 0
        label.backgroundColor = .clear
        label.isUserInteractionEnabled = false
        addSubview(label)
        compoundLayer.actions = ["sublayers": NSNull()]
        layer.addSublayer(compoundLayer)
        restyle()
    }

    // Metin
    func setText(_ s: String) { textV = s; attributed = nil; restyle() }
    func setText(_ s: NSAttributedString) { textV = s.string; attributed = s; restyle() }
    func setText(_ i: Int) { setText(String(i)) }
    func append(_ s: String) { setText(getText() + s) }
    func getText() -> String { textV }
    func length() -> Int { getText().count }
    func setHint(_ s: String?) { hintV = s; restyle() }
    func getHint() -> String? { hintV }

    // Görünüm
    func setTextSize(_ sp: CGFloat) { textSizeV = sp; restyle() }
    func setTextSize(_ sp: Int) { setTextSize(CGFloat(sp)) }
    func setTextSize(_ unit: Int, _ size: CGFloat) { setTextSize(size) }
    func getTextSize() -> CGFloat { textSizeV }
    func setTextColor(_ c: Int) { textColorV = c; restyle() }
    func setTextColor(_ c: ColorStateList?) { setTextColor(c?.getDefaultColor() ?? 0xDE000000) }
    func getCurrentTextColor() -> Int { textColorV }
    func setHintTextColor(_ c: Int) { hintColorV = c; restyle() }
    func setTypeface(_ t: Typeface?) { typefaceV = t ?? .DEFAULT; styleV = 0; restyle() }
    func setTypeface(_ t: Typeface?, _ style: Int) { typefaceV = Typeface.create(t, style); styleV = style; restyle() }
    func getTypeface() -> Typeface { typefaceV }
    func setGravity(_ g: Int) {
        var g2 = g
        if g2 & Gravity.RELATIVE_HORIZONTAL_GRAVITY_MASK == 0 { g2 |= Gravity.START }
        if g2 & Gravity.VERTICAL_GRAVITY_MASK == 0 { g2 |= Gravity.TOP }
        gravityV = g2; restyle()
    }
    func getGravity() -> Int { gravityV }
    func setMaxLines(_ n: Int) { maxLinesV = max(0, n); restyle() }
    func getMaxLines() -> Int { maxLinesV }
    func setMinLines(_ n: Int) { minLinesV = max(0, n); requestLayout() }
    func setLines(_ n: Int) { minLinesV = n; maxLinesV = n; restyle() }
    func setSingleLine() { setSingleLine(true) }
    func setSingleLine(_ b: Bool) { maxLinesV = b ? 1 : 0; restyle() }
    func setMaxWidth(_ w: Int) {}
    func setEllipsize(_ e: TruncateAt?) { ellipsizeV = e; restyle() }
    func setLineSpacing(_ add: CGFloat, _ mult: CGFloat) { lineAdd = add; lineMult = mult; restyle() }
    func setLineSpacing(_ add: Int, _ mult: CGFloat) { setLineSpacing(CGFloat(add), mult) }
    /// em cinsinden
    func setLetterSpacing(_ em: CGFloat) { letterSpacingV = em; restyle() }
    func setShadowLayer(_ radius: CGFloat, _ dx: CGFloat, _ dy: CGFloat, _ color: Int) {
        shadow = radius > 0 || dx != 0 || dy != 0 ? (radius, dx, dy, color) : nil; restyle()
    }
    func setShadowLayer(_ radius: Int, _ dx: Int, _ dy: Int, _ color: Int) {
        setShadowLayer(CGFloat(radius), CGFloat(dx), CGFloat(dy), color)
    }
    func setAllCaps(_ b: Bool) { allCaps = b; restyle() }
    func setPaintFlags(_ f: Int) { paintFlagsV = f; restyle() }
    func getPaintFlags() -> Int { paintFlagsV }
    func setIncludeFontPadding(_ b: Bool) {}
    func setTextIsSelectable(_ b: Bool) {}
    func setLinksClickable(_ b: Bool) {}
    func setMovementMethod(_ m: AnyObject?) {}
    func setHorizontallyScrolling(_ b: Bool) {}
    func setCompoundDrawablesRelativeWithIntrinsicBounds(_ l: Drawable?, _ t: Drawable?, _ r: Drawable?, _ b: Drawable?) {
        compound?.host = nil
        compound = l
        l?.host = self
        compoundDirty = true
        requestLayout()
    }
    func setCompoundDrawablesWithIntrinsicBounds(_ l: Drawable?, _ t: Drawable?, _ r: Drawable?, _ b: Drawable?) {
        setCompoundDrawablesRelativeWithIntrinsicBounds(l, t, r, b)
    }
    func setCompoundDrawablePadding(_ p: Int) { compoundPad = p; requestLayout() }

    override func awDrawableInvalidated() { super.awDrawableInvalidated(); compoundDirty = true }

    func font() -> UIFont { typefaceV.font(textSizeV) }

    var hAlign: NSTextAlignment {
        switch Gravity.h(gravityV) { case 1: return .center; case 2: return .right; default: return .left }
    }

    /// Görünen metnin (ipucu dahil) biçimli hali.
    func styledText(_ raw: String, _ color: Int) -> NSAttributedString {
        let f = font()
        let ps = NSMutableParagraphStyle()
        ps.alignment = hAlign
        let extra = lineAdd + f.lineHeight * (lineMult - 1)
        if extra > 0 { ps.lineSpacing = extra }
        ps.lineBreakMode = .byWordWrapping
        var at: [NSAttributedString.Key: Any] = [
            .font: f,
            .foregroundColor: Color.ui(color),
            .paragraphStyle: ps,
        ]
        if letterSpacingV != 0 { at[.kern] = letterSpacingV * textSizeV }
        if let s = shadow {
            let sh = NSShadow()
            sh.shadowBlurRadius = s.0
            sh.shadowOffset = CGSize(width: s.1, height: s.2)
            sh.shadowColor = Color.ui(s.3)
            at[.shadow] = sh
        }
        if paintFlagsV & Paint.STRIKE_THRU_TEXT_FLAG != 0 { at[.strikethroughStyle] = NSUnderlineStyle.single.rawValue }
        if paintFlagsV & Paint.UNDERLINE_TEXT_FLAG != 0 { at[.underlineStyle] = NSUnderlineStyle.single.rawValue }
        let txt = allCaps ? raw.uppercased(with: Locale(identifier: "tr_TR")) : raw
        return NSAttributedString(string: txt, attributes: at)
    }

    func displayText() -> NSAttributedString {
        if textV.isEmpty, let h = hintV, !h.isEmpty { return styledText(h, hintColorV) }
        if let a = attributed {
            // Biçimli metin: verilmeyen öznitelikleri TextView ayarlarıyla doldur
            let base = styledText("", textColorV)
            let baseAttrs = base.length > 0 ? base.attributes(at: 0, effectiveRange: nil) : defaultAttrs()
            let m = NSMutableAttributedString(string: allCaps ? a.string.uppercased(with: Locale(identifier: "tr_TR")) : a.string, attributes: baseAttrs)
            if !allCaps {
                a.enumerateAttributes(in: NSRange(location: 0, length: a.length)) { attrs, range, _ in
                    m.addAttributes(attrs, range: range)
                }
            }
            return m
        }
        return styledText(textV, textColorV)
    }
    private func defaultAttrs() -> [NSAttributedString.Key: Any] {
        let ps = NSMutableParagraphStyle()
        ps.alignment = hAlign
        let extra = lineAdd + font().lineHeight * (lineMult - 1)
        if extra > 0 { ps.lineSpacing = extra }
        return [.font: font(), .foregroundColor: Color.ui(textColorV), .paragraphStyle: ps]
    }

    func restyle() {
        label.attributedText = displayText()
        label.numberOfLines = maxLinesV
        switch ellipsizeV {
        case .some(.START): label.lineBreakMode = .byTruncatingHead
        case .some(.MIDDLE): label.lineBreakMode = .byTruncatingMiddle
        case .some(.END), .some(.MARQUEE): label.lineBreakMode = .byTruncatingTail
        case .none: label.lineBreakMode = maxLinesV == 1 ? .byClipping : .byTruncatingTail
        }
        label.textAlignment = hAlign
        requestLayout()
        setNeedsLayout()
    }

    // Ölçü

    func compoundWidth() -> CGFloat {
        guard let c = compound else { return 0 }
        return CGFloat(max(0, c.getIntrinsicWidth()) + compoundPad)
    }

    func lineHeight() -> CGFloat {
        let f = font()
        return f.lineHeight + max(0, lineAdd + f.lineHeight * (lineMult - 1))
    }

    /// Metin bloğunun boyutu (verilen genişlikte).
    func textBlockSize(_ maxW: CGFloat) -> CGSize {
        let s = label.sizeThatFits(CGSize(width: max(1, maxW), height: .greatestFiniteMagnitude))
        var h = s.height
        if label.attributedText?.length ?? 0 == 0 { h = font().lineHeight }
        return CGSize(width: ceil(s.width), height: ceil(h))
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        let wMode = MeasureSpec.getMode(ws)
        let side = CGFloat(pd.l + pd.r) + compoundWidth() + extraLeft + extraRight
        let maxTextW: CGFloat = wMode == MeasureSpec.UNSPECIFIED ? 100_000 : max(0, CGFloat(MeasureSpec.getSize(ws)) - side)
        var ts = textBlockSize(maxTextW)
        if wMode == MeasureSpec.EXACTLY { ts = textBlockSize(maxTextW) }
        var h = ts.height
        if minLinesV > 0 { h = max(h, lineHeight() * CGFloat(minLinesV) - max(0, lineAdd)) }
        if let c = compound { h = max(h, CGFloat(c.getIntrinsicHeight())) }
        let w = Int(ceil(ts.width + side))
        let hh = Int(ceil(h)) + pd.t + pd.b + extraHeight()
        setMeasuredDimension(awResolveSize(max(w, getSuggestedMinimumWidth()), ws),
                             awResolveSize(max(hh, getSuggestedMinimumHeight()), hs))
    }
    /// Alt sınıfın (EditText) eklediği yükseklik.
    func extraHeight() -> Int { 0 }

    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        let cw = compoundWidth()
        let x0 = CGFloat(pd.l) + cw + extraLeft
        let availW = max(0, bounds.width - x0 - CGFloat(pd.r) - extraRight)
        let availH = max(0, bounds.height - CGFloat(pd.t + pd.b))
        let ts = textBlockSize(availW)
        let th = min(ts.height, availH)
        var y = CGFloat(pd.t)
        switch Gravity.v(gravityV) {
        case 1: y += (availH - th) / 2
        case 2: y += availH - th
        default: break
        }
        label.frame = CGRect(x: x0, y: y, width: availW, height: th)
        if compoundDirty || compoundLayer.frame != bounds {
            compoundDirty = false
            compoundLayer.frame = bounds
            compoundLayer.sublayers = nil
            if let c = compound {
                let iw = CGFloat(max(0, c.getIntrinsicWidth())), ih = CGFloat(max(0, c.getIntrinsicHeight()))
                let cy = CGFloat(pd.t) + (availH - ih) / 2
                c.buildLayers(compoundLayer, CGRect(x: CGFloat(pd.l) + extraLeft, y: cy, width: iw, height: ih), 1)
            }
        }
    }
}

class Button: TextView {
    override init(frame: CGRect) { super.init(frame: frame); btnSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); btnSetup() }
    private func btnSetup() {
        setAllCaps(true)
        setGravity(Gravity.CENTER)
        setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
        setPadding(16, 10, 16, 10)
        setMinimumHeight(36)
        setClickable(true)
    }
}

// MARK: - EditText

class EditText: TextView, UITextFieldDelegate {
    let field = UITextField()
    private let underline = CALayer()
    private var watchers: [TextWatcher] = []
    private var editorAction: ((TextView, Int, KeyEvent?) -> Bool)?
    private var imeOptions = EditorInfo.IME_ACTION_DONE
    private var maxLen = Int.max
    private var inputTypeV = InputType.TYPE_CLASS_TEXT
    private var settingText = false

    override init(frame: CGRect) { super.init(frame: frame); etSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); etSetup() }

    private func etSetup() {
        label.isHidden = true
        field.delegate = self
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.autocorrectionType = .default
        field.addTarget(self, action: #selector(awEditingChanged), for: .editingChanged)
        field.addTarget(self, action: #selector(awBeganEditing), for: .editingDidBegin)
        addSubview(field)
        underline.actions = ["frame": NSNull(), "position": NSNull(), "bounds": NSNull()]
        layer.addSublayer(underline)
        setPadding(4, 12, 4, 12)
        setClickable(true)
        applyFieldStyle()
    }

    override func restyle() {
        super.restyle()
        applyFieldStyle()
    }

    private func applyFieldStyle() {
        // super.init sırasında restyle çağrılabilir; alan henüz eklenmemiş olabilir
        guard field.superview != nil || field.delegate != nil else { return }
        field.font = font()
        field.textColor = Color.ui(getCurrentTextColor())
        field.textAlignment = hAlign
        field.tintColor = Color.ui(Ui.ACC)
        if let h = getHint() {
            field.attributedPlaceholder = styledText(h, hintColorValue())
        } else {
            field.attributedPlaceholder = nil
        }
        if field.text != getText() && !settingText {
            settingText = true
            field.text = getText()
            settingText = false
        }
    }
    private var hintColorStore = 0x61000000
    override func setHintTextColor(_ c: Int) { hintColorStore = c; super.setHintTextColor(c) }
    private func hintColorValue() -> Int { hintColorStore }

    /// Metin alanı ipucunu label'da göstermesin
    override func displayText() -> NSAttributedString { styledText(getText().isEmpty ? (getHint() ?? " ") : getText(), 0) }

    override func setText(_ s: String) {
        let old = super.getText()
        settingText = true
        field.text = s
        settingText = false
        super.setText(s)
        lastText = s
        if old != s { fire(old, s) }
    }
    override func getText() -> String { field.text ?? "" }

    func setInputType(_ t: Int) {
        inputTypeV = t
        let cls = t & 0xF
        let variation = t & 0xFF0
        field.isSecureTextEntry = false
        switch cls {
        case InputType.TYPE_CLASS_NUMBER:
            field.keyboardType = t & InputType.TYPE_NUMBER_FLAG_DECIMAL != 0 ? .decimalPad : .numberPad
            if variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD { field.isSecureTextEntry = true }
        case InputType.TYPE_CLASS_PHONE:
            field.keyboardType = .phonePad
        default:
            field.keyboardType = variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS ? .emailAddress : .default
            if variation == InputType.TYPE_TEXT_VARIATION_PASSWORD { field.isSecureTextEntry = true }
            if t & InputType.TYPE_TEXT_FLAG_CAP_SENTENCES != 0 { field.autocapitalizationType = .sentences }
            else if t & InputType.TYPE_TEXT_FLAG_CAP_WORDS != 0 { field.autocapitalizationType = .words }
            else { field.autocapitalizationType = .none }
        }
    }
    func getInputType() -> Int { inputTypeV }
    func setFilters(_ f: [InputFilter]) {
        maxLen = Int.max
        for x in f { if let l = x as? InputFilter_LengthFilter { maxLen = min(maxLen, l.max) } }
    }
    func addTextChangedListener(_ w: TextWatcher) { watchers.append(w) }
    func removeTextChangedListener(_ w: TextWatcher) { watchers.removeAll { $0 === w } }
    func setOnEditorActionListener(_ f: ((TextView, Int, KeyEvent?) -> Bool)?) { editorAction = f }
    func setImeOptions(_ o: Int) {
        imeOptions = o
        switch o & 0xFF {
        case EditorInfo.IME_ACTION_GO: field.returnKeyType = .go
        case EditorInfo.IME_ACTION_SEARCH: field.returnKeyType = .search
        case EditorInfo.IME_ACTION_SEND: field.returnKeyType = .send
        case EditorInfo.IME_ACTION_NEXT: field.returnKeyType = .next
        default: field.returnKeyType = .done
        }
    }
    func setSelection(_ i: Int) {
        guard let p = field.position(from: field.beginningOfDocument, offset: max(0, min(i, getText().count))) else { return }
        field.selectedTextRange = field.textRange(from: p, to: p)
    }
    func setSelection(_ a: Int, _ b: Int) {
        guard let p = field.position(from: field.beginningOfDocument, offset: a),
              let q = field.position(from: field.beginningOfDocument, offset: b) else { return }
        field.selectedTextRange = field.textRange(from: p, to: q)
    }
    func selectAll() { field.selectAll(nil) }
    @discardableResult override func requestFocus() -> Bool { field.becomeFirstResponder() }
    override func clearFocus() { field.resignFirstResponder() }
    func hasFocus() -> Bool { field.isFirstResponder }
    func setCursorVisible(_ b: Bool) { field.tintColor = b ? Color.ui(Ui.ACC) : .clear }
    override func enabledChanged(_ b: Bool) { field.isEnabled = b }

    private func fire(_ old: String, _ new: String) {
        for w in watchers { w.beforeTextChanged(old, 0, old.count, new.count) }
        for w in watchers { w.onTextChanged(new, 0, old.count, new.count) }
        for w in watchers { w.afterTextChanged(new) }
    }
    private var lastText = ""
    @objc private func awEditingChanged() {
        if settingText { return }
        let new = field.text ?? ""
        let old = lastText
        lastText = new
        super.setText(new)
        fire(old, new)
    }
    @objc private func awBeganEditing() {
        // kaydırma kabında alanı görünür yap
        var p: UIView? = self
        while let v = p {
            if let s = v as? ScrollView {
                let r = convert(bounds, to: s.scroller)
                s.scroller.scrollRectToVisible(r.insetBy(dx: 0, dy: -24), animated: true)
                break
            }
            p = v.superview
        }
    }

    func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
        if maxLen == Int.max { return true }
        let cur = (textField.text ?? "") as NSString
        let next = cur.replacingCharacters(in: range, with: string)
        return next.count <= maxLen
    }
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        let action = imeOptions & 0xFF == 0 ? EditorInfo.IME_ACTION_DONE : imeOptions & 0xFF
        if let f = editorAction, f(self, action, nil) { return false }
        textField.resignFirstResponder()
        return false
    }

    override func setText(_ s: NSAttributedString) { setText(s.string) }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        let f = font()
        let textW = max((getText() as NSString).size(withAttributes: [.font: f]).width,
                        ((getHint() ?? "") as NSString).size(withAttributes: [.font: f]).width, 48)
        let w = Int(ceil(textW)) + pd.l + pd.r + 8
        let h = Int(ceil(f.lineHeight)) + pd.t + pd.b + 4
        setMeasuredDimension(awResolveSize(max(w, getSuggestedMinimumWidth()), ws),
                             awResolveSize(max(h, getSuggestedMinimumHeight()), hs))
    }

    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        field.frame = CGRect(x: CGFloat(pd.l), y: CGFloat(pd.t),
                             width: max(0, bounds.width - CGFloat(pd.l + pd.r)),
                             height: max(0, bounds.height - CGFloat(pd.t + pd.b)))
        if aw.bgExplicit {
            underline.isHidden = true
        } else {
            underline.isHidden = false
            underline.backgroundColor = Color.cg(field.isFirstResponder ? Ui.ACC : 0x61000000)
            underline.frame = CGRect(x: 4, y: bounds.height - 8, width: max(0, bounds.width - 8), height: 1)
        }
    }
}

// MARK: - ImageView

class ImageView: View {
    enum ScaleType { case CENTER, CENTER_CROP, CENTER_INSIDE, FIT_CENTER, FIT_END, FIT_START, FIT_XY, MATRIX }
    let imageView = UIImageView()
    private var scaleTypeV = ScaleType.FIT_CENTER
    private var drawable: Drawable?
    private var bmpSize = CGSize.zero
    private var adjustBounds = false

    override init(frame: CGRect) { super.init(frame: frame); ivSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); ivSetup() }
    private func ivSetup() {
        imageView.isUserInteractionEnabled = false
        imageView.clipsToBounds = true
        addSubview(imageView)
        applyScale()
    }

    func setImageBitmap(_ b: Bitmap?) {
        drawable = nil
        imageView.image = b?.uiImage()
        imageView.layer.magnificationFilter = .linear
        bmpSize = b.map { CGSize(width: $0.getWidth(), height: $0.getHeight()) } ?? .zero
        requestLayout()
    }
    func setImageDrawable(_ d: Drawable?) {
        drawable = d
        if let b = d as? BitmapDrawable {
            imageView.image = b.getBitmap()?.uiImage()
            imageView.layer.magnificationFilter = b.isFilterBitmap() ? .linear : .nearest
            imageView.layer.minificationFilter = b.isFilterBitmap() ? .linear : .nearest
        } else if let d = d {
            let w = max(1, d.getIntrinsicWidth()), h = max(1, d.getIntrinsicHeight())
            let l = CALayer()
            l.frame = CGRect(x: 0, y: 0, width: w, height: h)
            d.buildLayers(l, l.bounds, 1)
            let r = UIGraphicsImageRenderer(size: l.bounds.size)
            imageView.image = r.image { ctx in l.render(in: ctx.cgContext) }
        } else {
            imageView.image = nil
        }
        bmpSize = CGSize(width: max(0, d?.getIntrinsicWidth() ?? 0), height: max(0, d?.getIntrinsicHeight() ?? 0))
        requestLayout()
    }
    func setImageResource(_ r: Int) {}
    func getDrawable() -> Drawable? { drawable }
    func setScaleType(_ s: ScaleType) { scaleTypeV = s; applyScale() }
    func setAdjustViewBounds(_ b: Bool) { adjustBounds = b; requestLayout() }
    func setImageAlpha(_ a: Int) { imageView.alpha = CGFloat(a) / 255 }
    func setColorFilter(_ c: Int) { imageView.tintColor = Color.ui(c) }
    func setImageTintList(_ c: ColorStateList?) {}

    private func applyScale() {
        switch scaleTypeV {
        case .CENTER: imageView.contentMode = .center
        case .CENTER_CROP: imageView.contentMode = .scaleAspectFill
        case .FIT_XY: imageView.contentMode = .scaleToFill
        case .FIT_START: imageView.contentMode = .topLeft
        case .FIT_END: imageView.contentMode = .bottomRight
        default: imageView.contentMode = .scaleAspectFit
        }
    }

    override func outlineClipTarget() -> UIView { imageView }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        var w = Int(bmpSize.width) + pd.l + pd.r
        var h = Int(bmpSize.height) + pd.t + pd.b
        if adjustBounds && bmpSize.width > 0 && bmpSize.height > 0 && MeasureSpec.getMode(ws) == MeasureSpec.EXACTLY {
            let iw = MeasureSpec.getSize(ws) - pd.l - pd.r
            h = Int(CGFloat(iw) * bmpSize.height / bmpSize.width) + pd.t + pd.b
            w = MeasureSpec.getSize(ws)
        }
        setMeasuredDimension(awResolveSize(max(w, getSuggestedMinimumWidth()), ws),
                             awResolveSize(max(h, getSuggestedMinimumHeight()), hs))
    }

    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        imageView.frame = CGRect(x: CGFloat(pd.l), y: CGFloat(pd.t),
                                 width: max(0, bounds.width - CGFloat(pd.l + pd.r)),
                                 height: max(0, bounds.height - CGFloat(pd.t + pd.b)))
        if scaleTypeV == .CENTER_INSIDE {
            let fits = bmpSize.width <= imageView.bounds.width && bmpSize.height <= imageView.bounds.height
            imageView.contentMode = fits ? .center : .scaleAspectFit
        }
    }
}

// MARK: - ProgressBar

class ProgressBar: View {
    private var maxV = 100, minV = 0, progressV = 0
    private var tint: ColorStateList?
    private var bgTint: ColorStateList?
    private let track = CALayer()
    private let fill = CALayer()
    private var horizontal = true

    override init(frame: CGRect) { super.init(frame: frame); pbSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); pbSetup() }
    /// Java: new ProgressBar(ctx, null, android.R.attr.progressBarStyleHorizontal)
    convenience init(_ attrs: AnyObject?, _ style: Int) {
        self.init(frame: .zero)
        horizontal = style == android.R.attr.progressBarStyleHorizontal
    }

    private func pbSetup() {
        let a: [String: CAAction] = ["frame": NSNull(), "bounds": NSNull(), "position": NSNull(), "backgroundColor": NSNull()]
        track.actions = a
        fill.actions = a
        layer.addSublayer(track)
        layer.addSublayer(fill)
    }

    func setMax(_ m: Int) { maxV = m; setNeedsLayout() }
    func getMax() -> Int { maxV }
    func setMin(_ m: Int) { minV = m; setNeedsLayout() }
    func setProgress(_ p: Int) { progressV = max(minV, min(maxV, p)); setNeedsLayout() }
    func setProgress(_ p: Int, _ animate: Bool) { setProgress(p) }
    func getProgress() -> Int { progressV }
    func incrementProgressBy(_ d: Int) { setProgress(progressV + d) }
    func setIndeterminate(_ b: Bool) {}
    func setProgressTintList(_ c: ColorStateList?) { tint = c; setNeedsLayout() }
    func setProgressBackgroundTintList(_ c: ColorStateList?) { bgTint = c; setNeedsLayout() }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        setMeasuredDimension(awResolveSize(max(48 + pd.l + pd.r, getSuggestedMinimumWidth()), ws),
                             awResolveSize(max((horizontal ? 16 : 48) + pd.t + pd.b, getSuggestedMinimumHeight()), hs))
    }

    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        let w = max(0, bounds.width - CGFloat(pd.l + pd.r))
        let h: CGFloat = min(4, max(0, bounds.height - CGFloat(pd.t + pd.b)))
        let y = CGFloat(pd.t) + (bounds.height - CGFloat(pd.t + pd.b) - h) / 2
        let c = tint?.getDefaultColor() ?? Ui.ACC
        let bc = bgTint?.getDefaultColor() ?? c
        track.frame = CGRect(x: CGFloat(pd.l), y: y, width: w, height: h)
        track.backgroundColor = Color.cg(bc)
        track.opacity = 0.3
        let span = max(1, maxV - minV)
        let f = CGFloat(progressV - minV) / CGFloat(span)
        fill.frame = CGRect(x: CGFloat(pd.l), y: y, width: w * max(0, min(1, f)), height: h)
        fill.backgroundColor = Color.cg(c)
    }
}

// MARK: - SeekBar

protocol SeekBar_OnSeekBarChangeListener: AnyObject {
    func onProgressChanged(_ s: SeekBar, _ progress: Int, _ fromUser: Bool)
    func onStartTrackingTouch(_ s: SeekBar)
    func onStopTrackingTouch(_ s: SeekBar)
}
extension SeekBar_OnSeekBarChangeListener {
    func onStartTrackingTouch(_ s: SeekBar) {}
    func onStopTrackingTouch(_ s: SeekBar) {}
}

class SeekBar: View {
    typealias OnSeekBarChangeListener = SeekBar_OnSeekBarChangeListener
    let slider = UISlider()
    private var maxV = 100, minV = 0, progressV = 0
    private var listener: SeekBar_OnSeekBarChangeListener?

    override init(frame: CGRect) { super.init(frame: frame); sbSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); sbSetup() }

    private func sbSetup() {
        slider.minimumValue = 0
        slider.maximumValue = 100
        slider.addTarget(self, action: #selector(awChanged), for: .valueChanged)
        slider.addTarget(self, action: #selector(awBegan), for: .touchDown)
        slider.addTarget(self, action: #selector(awEnded), for: [.touchUpInside, .touchUpOutside, .touchCancel])
        addSubview(slider)
    }

    func setMax(_ m: Int) { maxV = m; slider.maximumValue = Float(m); syncSlider() }
    func getMax() -> Int { maxV }
    func setMin(_ m: Int) { minV = m; slider.minimumValue = Float(m); syncSlider() }
    func getMin() -> Int { minV }
    func setProgress(_ p: Int) {
        let n = max(minV, min(maxV, p))
        let changed = n != progressV
        progressV = n
        syncSlider()
        if changed { listener?.onProgressChanged(self, n, false) }
    }
    func getProgress() -> Int { progressV }
    func setOnSeekBarChangeListener(_ l: SeekBar_OnSeekBarChangeListener?) { listener = l }
    func setProgressTintList(_ c: ColorStateList?) { slider.minimumTrackTintColor = c.map { Color.ui($0.getDefaultColor()) } }
    func setThumbTintList(_ c: ColorStateList?) { slider.thumbTintColor = c.map { Color.ui($0.getDefaultColor()) } }
    func setProgressBackgroundTintList(_ c: ColorStateList?) { slider.maximumTrackTintColor = c.map { Color.ui($0.getDefaultColor()) } }
    func setKeyProgressIncrement(_ i: Int) {}
    override func enabledChanged(_ b: Bool) { slider.isEnabled = b }

    private func syncSlider() { slider.value = Float(progressV) }

    @objc private func awChanged() {
        let n = Int(slider.value.rounded())
        if n != progressV {
            progressV = n
            listener?.onProgressChanged(self, n, true)
        }
    }
    @objc private func awBegan() {
        var p: UIView? = superview
        while let v = p { (v as? AWScrollable)?.setScrollDisallowed(true); p = v.superview }
        listener?.onStartTrackingTouch(self)
    }
    @objc private func awEnded() {
        slider.value = Float(progressV)
        var p: UIView? = superview
        while let v = p { (v as? AWScrollable)?.setScrollDisallowed(false); p = v.superview }
        listener?.onStopTrackingTouch(self)
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        setMeasuredDimension(awResolveSize(max(64 + pd.l + pd.r, getSuggestedMinimumWidth()), ws),
                             awResolveSize(max(32 + pd.t + pd.b, getSuggestedMinimumHeight()), hs))
    }
    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        let w = max(0, bounds.width - CGFloat(pd.l + pd.r) - 8)
        let h: CGFloat = 31
        slider.frame = CGRect(x: CGFloat(pd.l) + 4, y: (bounds.height - h) / 2, width: w, height: h)
    }
}

// MARK: - CompoundButton / Switch / CheckBox

class CompoundButton: Button {
    private var checkedV = false
    private var checkedListener: ((CompoundButton, Bool) -> Void)?
    private var broadcasting = false

    override init(frame: CGRect) { super.init(frame: frame); cbSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); cbSetup() }
    private func cbSetup() {
        setAllCaps(false)
        setTypeface(Typeface.DEFAULT)
        setGravity(Gravity.CENTER_VERTICAL | Gravity.START)
        setPadding(0, 0, 0, 0)
        setMinimumHeight(48)
        setClickable(true)
    }

    /// Android: tıklama önce durumu değiştirir, sonra dinleyiciyi çağırır.
    @discardableResult override func performClick() -> Bool {
        toggle()
        _ = super.performClick()
        return true
    }

    func setChecked(_ b: Bool) {
        if checkedV == b { return }
        checkedV = b
        checkedChanged(b)
        if broadcasting { return }
        broadcasting = true
        checkedListener?(self, b)
        broadcasting = false
    }
    func isChecked() -> Bool { checkedV }
    func toggle() { setChecked(!checkedV) }
    func setOnCheckedChangeListener(_ f: ((CompoundButton, Bool) -> Void)?) { checkedListener = f }
    func setButtonTintList(_ c: ColorStateList?) {}
    func setButtonDrawable(_ d: Drawable?) {}
    /// Alt sınıf görünümü günceller.
    func checkedChanged(_ b: Bool) {}
}

class Switch: CompoundButton {
    let toggleView = UISwitch()
    private var thumb: ColorStateList?
    private var trackTint: ColorStateList?

    override init(frame: CGRect) { super.init(frame: frame); swSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); swSetup() }
    private func swSetup() {
        toggleView.addTarget(self, action: #selector(awSwitched), for: .valueChanged)
        addSubview(toggleView)
        extraRight = 51 + 12
        applyTints()
    }

    func setThumbTintList(_ c: ColorStateList?) { thumb = c; applyTints() }
    func setTrackTintList(_ c: ColorStateList?) { trackTint = c; applyTints() }
    func setShowText(_ b: Bool) {}
    func setSwitchPadding(_ p: Int) {}
    override func enabledChanged(_ b: Bool) { toggleView.isEnabled = b }

    private func applyTints() {
        if let t = thumb { toggleView.thumbTintColor = Color.ui(t.checked(isChecked())) }
        if let t = trackTint {
            toggleView.onTintColor = Color.ui(t.checked(true))
            let off = Color.ui(t.checked(false))
            toggleView.backgroundColor = off
            toggleView.layer.cornerRadius = 15.5
            toggleView.tintColor = off
        }
    }

    override func checkedChanged(_ b: Bool) {
        if toggleView.isOn != b { toggleView.setOn(b, animated: window != nil) }
        applyTints()
    }
    @objc private func awSwitched() { setChecked(toggleView.isOn) }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        super.onMeasure(ws, hs)
        let pd = pad()
        let minH = 31 + pd.t + pd.b
        if getMeasuredHeight() < minH && MeasureSpec.getMode(hs) != MeasureSpec.EXACTLY {
            setMeasuredDimension(getMeasuredWidth(), awResolveSize(minH, hs))
        }
        if getText().isEmpty && MeasureSpec.getMode(ws) != MeasureSpec.EXACTLY {
            setMeasuredDimension(awResolveSize(51 + pd.l + pd.r, ws), getMeasuredHeight())
        }
    }
    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        let s = CGSize(width: 51, height: 31)
        toggleView.frame = CGRect(x: bounds.width - CGFloat(pd.r) - s.width,
                                  y: (bounds.height - s.height) / 2, width: s.width, height: s.height)
    }
}

class CheckBox: CompoundButton {
    private let box = CAShapeLayer()
    private let mark = CAShapeLayer()
    private var tintCS: ColorStateList?

    override init(frame: CGRect) { super.init(frame: frame); chkSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); chkSetup() }
    private func chkSetup() {
        box.actions = ["path": NSNull(), "fillColor": NSNull(), "strokeColor": NSNull()]
        mark.actions = box.actions
        layer.addSublayer(box)
        layer.addSublayer(mark)
        extraLeft = 32
    }
    override func setButtonTintList(_ c: ColorStateList?) { tintCS = c; setNeedsLayout() }
    override func checkedChanged(_ b: Bool) { setNeedsLayout() }

    override func layoutInternal() {
        super.layoutInternal()
        let pd = pad()
        let s: CGFloat = 18
        let r = CGRect(x: CGFloat(pd.l) + 4, y: (bounds.height - s) / 2, width: s, height: s)
        let on = isChecked()
        let c = tintCS?.checked(on) ?? (on ? Ui.ACC : 0x8A000000)
        box.path = UIBezierPath(roundedRect: r, cornerRadius: 3).cgPath
        box.lineWidth = 2
        box.strokeColor = Color.cg(c)
        box.fillColor = on ? Color.cg(c) : UIColor.clear.cgColor
        let m = UIBezierPath()
        m.move(to: CGPoint(x: r.minX + 4, y: r.midY))
        m.addLine(to: CGPoint(x: r.minX + 7.5, y: r.maxY - 4.5))
        m.addLine(to: CGPoint(x: r.maxX - 3.5, y: r.minY + 5))
        mark.path = m.cgPath
        mark.lineWidth = 2
        mark.fillColor = nil
        mark.strokeColor = UIColor.white.cgColor
        mark.lineCap = .round
        mark.lineJoin = .round
        mark.isHidden = !on
    }
}
