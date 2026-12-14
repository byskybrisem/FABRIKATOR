import UIKit
import ObjectiveC
import UIKit.UIGestureRecognizerSubclass

// Android UI katmanının UIKit karşılığı: View, ViewGroup, LayoutParams, LinearLayout, FrameLayout,
// ScrollView, HorizontalScrollView, GridLayout, ListView ve ölçü/yerleşim (Android kurallarıyla).
// Kurallar:
// - Java `View` tipi: yeni düz görünüm için `View()`; her türlü çocuğu tutan değişken/parametre için `UIView`
//   (CanvasView alt sınıfları View değildir). getChildAt `UIView` döner.
// - Genel Android API'si (setVisibility, setPadding, setBackground, setAlpha, animate(), setOnTouchListener,
//   setLayoutParams, getParent, setElevation...) `extension UIView` içindedir; CanvasView alt sınıflarında da çalışır.
//   Bu adları CanvasView alt sınıfında yeniden tanımlama (uzantı üyesi ezilemez).
// - getWidth/getHeight/post/postDelayed/invalidate/setOnClickListener/setOnLongClickListener/performClick
//   View ve CanvasView'da ayrı ayrı vardır (UIView'da yok).
// - Tıklama dinleyicisi parametresizdir: Java `v->...` → `{ ... }`.

// MARK: - android.R

enum android {
    enum R {
        enum style {
            static let Theme_DeviceDefault_Dialog_Alert = 0x01030128
            static let Theme_DeviceDefault_Light_Dialog_Alert = 0x0103012b
            static let Theme_DeviceDefault_NoActionBar = 0x01030129
            static let Theme_DeviceDefault_Light_NoActionBar = 0x0103012c
            static let Theme_DeviceDefault_Dialog_NoActionBar = 0x0103012a
            static let Theme_DeviceDefault_Dialog = 0x0103012d
            static let Animation_InputMethod = 0x01030056
            static let Animation_Translucent = 0x01030003
            static let Animation_Dialog = 0x01030002
            static let Animation_Toast = 0x01030004
            static let Animation_Activity = 0x01030001
        }
        enum id {
            static let title = 0x01020016
            static let message = 0x0102000b
            static let content = 0x01020002
            static let custom = 0x0102002b
            static let alertTitle = 0x01020299
            static let button1 = 0x01020019
            static let button2 = 0x0102001a
            static let button3 = 0x0102001b
            static let list = 0x0102000a
            static let text1 = 0x01020014
        }
        enum attr {
            static let progressBarStyle = 0x01010077
            static let progressBarStyleHorizontal = 0x01010078
            static let state_checked = 0x010100a0
            static let state_pressed = 0x010100a7
            static let state_enabled = 0x0101009e
            static let state_selected = 0x010100a1
        }
    }
}

// MARK: - Gravity

enum Gravity {
    static let NO_GRAVITY = 0
    static let CENTER_HORIZONTAL = 0x01
    static let LEFT = 0x03
    static let RIGHT = 0x05
    static let FILL_HORIZONTAL = 0x07
    static let CENTER_VERTICAL = 0x10
    static let TOP = 0x30
    static let BOTTOM = 0x50
    static let FILL_VERTICAL = 0x70
    static let CENTER = 0x11
    static let FILL = 0x77
    static let START = 0x00800003
    static let END = 0x00800005
    static let HORIZONTAL_GRAVITY_MASK = 0x07
    static let VERTICAL_GRAVITY_MASK = 0x70
    static let RELATIVE_HORIZONTAL_GRAVITY_MASK = 0x00800007

    /// 0 sol, 1 orta, 2 sağ
    static func h(_ g: Int) -> Int {
        switch g & 0x07 { case 0x01: return 1; case 0x05: return 2; default: return 0 }
    }
    /// 0 üst, 1 orta, 2 alt
    static func v(_ g: Int) -> Int {
        switch g & 0x70 { case 0x10: return 1; case 0x50: return 2; default: return 0 }
    }
}

// MARK: - MeasureSpec

enum AndroidMeasureSpec {
    static let MODE_SHIFT = 30
    static let MODE_MASK = 0x3 << 30
    static let UNSPECIFIED = 0
    static let EXACTLY = 1 << 30
    static let AT_MOST = 2 << 30
    static func makeMeasureSpec(_ size: Int, _ mode: Int) -> Int {
        (max(0, min(size, (1 << 30) - 1)) & ~MODE_MASK) | (mode & MODE_MASK)
    }
    static func getMode(_ spec: Int) -> Int { spec & MODE_MASK }
    static func getSize(_ spec: Int) -> Int { spec & ~MODE_MASK }
}
typealias MeasureSpec = AndroidMeasureSpec

func awResolveSize(_ size: Int, _ spec: Int) -> Int {
    let s = MeasureSpec.getSize(spec)
    switch MeasureSpec.getMode(spec) {
    case MeasureSpec.EXACTLY: return s
    case MeasureSpec.AT_MOST: return min(size, s)
    default: return size
    }
}

func awDefaultSize(_ size: Int, _ spec: Int) -> Int {
    MeasureSpec.getMode(spec) == MeasureSpec.UNSPECIFIED ? size : MeasureSpec.getSize(spec)
}

/// Android ViewGroup.getChildMeasureSpec
func awChildSpec(_ spec: Int, _ padding: Int, _ dim: Int) -> Int {
    let mode = MeasureSpec.getMode(spec)
    let size = max(0, MeasureSpec.getSize(spec) - padding)
    if dim >= 0 { return MeasureSpec.makeMeasureSpec(dim, MeasureSpec.EXACTLY) }
    switch mode {
    case MeasureSpec.EXACTLY:
        return MeasureSpec.makeMeasureSpec(size, dim == ViewGroup.LayoutParams.MATCH_PARENT ? MeasureSpec.EXACTLY : MeasureSpec.AT_MOST)
    case MeasureSpec.AT_MOST:
        return MeasureSpec.makeMeasureSpec(size, MeasureSpec.AT_MOST)
    default:
        return MeasureSpec.makeMeasureSpec(size, MeasureSpec.UNSPECIFIED)
    }
}

// MARK: - Görünüm durumu (ilişkili nesne)

final class AWProps {
    var lp: ViewGroup.LayoutParams?
    var padL = 0, padT = 0, padR = 0, padB = 0
    var visibility = 0
    var bg: Drawable?
    weak var parentRef: ViewGroup?
    var mw = 0, mh = 0, measuredSet = false
    var lastWS = -1, lastHS = -1
    var measureDirty = true, layoutDirty = true
    var tx: CGFloat = 0, ty: CGFloat = 0, sx: CGFloat = 1, sy: CGFloat = 1, rot: CGFloat = 0
    var pivotX: CGFloat?, pivotY: CGFloat?
    var elevation: CGFloat = 0
    var touch: View_OnTouchListener?
    var touchRec: AWTouchRecognizer?
    var id = -1
    var minW = 0, minH = 0
    var edge = false
    var tagObj: Any?
    var clipOutline = false
    var bgExplicit = false
    var animators: [ViewPropertyAnimator] = []
}

private var awPropsKey: UInt8 = 0

protocol View_OnTouchListener: AnyObject {
    func onTouch(_ v: UIView, _ e: MotionEvent) -> Bool
}

final class AWClosureTouch: View_OnTouchListener {
    let f: (UIView, MotionEvent) -> Bool
    init(_ f: @escaping (UIView, MotionEvent) -> Bool) { self.f = f }
    func onTouch(_ v: UIView, _ e: MotionEvent) -> Bool { f(v, e) }
}

/// Ölçüsü Android onMeasure ile belirlenen görünüm. CanvasView alt sınıfı da benimseyebilir:
/// `final class RoomView: CanvasView, AndroidMeasurable { func onMeasure(_ w: Int, _ h: Int) { setMeasuredDimension(...) } }`
protocol AndroidMeasurable: AnyObject {
    func onMeasure(_ widthMeasureSpec: Int, _ heightMeasureSpec: Int)
}

private var awFitCache: [ObjectIdentifier: Bool] = [:]
private func awOverridesFit(_ v: UIView) -> Bool {
    let t: AnyClass = type(of: v)
    let key = ObjectIdentifier(t)
    if let c = awFitCache[key] { return c }
    let sel = #selector(UIView.sizeThatFits(_:))
    var r = false
    if let m1 = class_getInstanceMethod(t, sel), let m0 = class_getInstanceMethod(UIView.self, sel) {
        r = method_getImplementation(m1) != method_getImplementation(m0)
    }
    awFitCache[key] = r
    return r
}

/// Herhangi bir görünümü Android kurallarıyla ölçer; sonuç v.aw.mw / v.aw.mh.
func awMeasure(_ v: UIView, _ ws: Int, _ hs: Int) {
    let p = v.aw
    if let m = v as? AndroidMeasurable {
        if v is View, !p.measureDirty, p.lastWS == ws, p.lastHS == hs { return }
        p.measuredSet = false
        m.onMeasure(ws, hs)
        if !p.measuredSet { p.mw = awDefaultSize(p.minW, ws); p.mh = awDefaultSize(p.minH, hs) }
    } else if awOverridesFit(v) {
        let wm = MeasureSpec.getMode(ws), hm = MeasureSpec.getMode(hs)
        let fw: CGFloat = wm == MeasureSpec.UNSPECIFIED ? 100_000 : CGFloat(MeasureSpec.getSize(ws))
        let fh: CGFloat = hm == MeasureSpec.UNSPECIFIED ? 100_000 : CGFloat(MeasureSpec.getSize(hs))
        let s = v.sizeThatFits(CGSize(width: fw, height: fh))
        var w = s.width.isFinite ? Int(s.width.rounded(.up)) : 0
        var h = s.height.isFinite ? Int(s.height.rounded(.up)) : 0
        if w >= 100_000 { w = 0 }
        if h >= 100_000 { h = 0 }
        p.mw = awResolveSize(max(w, p.minW), ws)
        p.mh = awResolveSize(max(h, p.minH), hs)
    } else {
        p.mw = awDefaultSize(p.minW, ws)
        p.mh = awDefaultSize(p.minH, hs)
    }
    p.lastWS = ws; p.lastHS = hs
    p.measureDirty = false
}

/// Görünümü üst öğenin koordinatlarında yerleştirir (Android View.layout).
func awLayout(_ v: UIView, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
    let p = v.aw
    let w = CGFloat(max(0, r - l)), h = CGFloat(max(0, b - t))
    let sizeChanged = v.bounds.width != w || v.bounds.height != h || v.bounds.origin != .zero
    if sizeChanged { v.bounds = CGRect(x: 0, y: 0, width: w, height: h) }
    let c = CGPoint(x: CGFloat(l) + w / 2, y: CGFloat(t) + h / 2)
    let moved = v.center != c
    if moved { v.center = c }
    if let vv = v as? View {
        if sizeChanged || p.layoutDirty || !vv.laidOnce {
            vv.laidOnce = true
            p.layoutDirty = false
            vv.onLayout(sizeChanged || moved, l, t, r, b)
        }
    }
}

struct AWPad { var l: Int; var t: Int; var r: Int; var b: Int }

// MARK: - UIView uzantısı (Android View API'si)

extension UIView {
    var aw: AWProps {
        if let p = objc_getAssociatedObject(self, &awPropsKey) as? AWProps { return p }
        let p = AWProps()
        objc_setAssociatedObject(self, &awPropsKey, p, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
        return p
    }

    // Görünürlük
    @nonobjc func setVisibility(_ v: Int) {
        let p = aw
        if p.visibility == v { return }
        let layoutChange = p.visibility == View.GONE || v == View.GONE
        p.visibility = v
        isHidden = v != View.VISIBLE
        if layoutChange { requestLayout() }
    }
    @nonobjc func getVisibility() -> Int { aw.visibility }

    // Yerleşim parametreleri
    @nonobjc func setLayoutParams(_ lp: ViewGroup.LayoutParams) {
        if let g = aw.parentRef { aw.lp = g.awConvert(lp) } else { aw.lp = lp }
        requestLayout()
    }
    @nonobjc func getLayoutParams() -> ViewGroup.LayoutParams? { aw.lp }

    // Dolgu
    @nonobjc func setPadding(_ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let p = aw
        if p.padL == l && p.padT == t && p.padR == r && p.padB == b { return }
        p.padL = l; p.padT = t; p.padR = r; p.padB = b
        requestLayout()
    }
    @nonobjc func setPaddingRelative(_ s: Int, _ t: Int, _ e: Int, _ b: Int) { setPadding(s, t, e, b) }
    @nonobjc func getPaddingLeft() -> Int { aw.padL }
    @nonobjc func getPaddingTop() -> Int { aw.padT }
    @nonobjc func getPaddingRight() -> Int { aw.padR }
    @nonobjc func getPaddingBottom() -> Int { aw.padB }
    @nonobjc func getPaddingStart() -> Int { aw.padL }
    @nonobjc func getPaddingEnd() -> Int { aw.padR }

    // Arka plan
    @nonobjc func setBackground(_ d: Drawable?) {
        let p = aw
        if p.bg === d && d != nil { awBackgroundChanged(); return }
        p.bg?.host = nil
        p.bg = d
        p.bgExplicit = true
        if let d = d {
            d.host = self
            if let pad = d.getPaddingInsets() { setPadding(pad.l, pad.t, pad.r, pad.b) }
        }
        awBackgroundChanged()
    }
    @nonobjc func setBackgroundDrawable(_ d: Drawable?) { setBackground(d) }
    @nonobjc func setBackgroundColor(_ c: Int) { setBackground(ColorDrawable(c)) }
    @nonobjc func setBackgroundResource(_ r: Int) { if r == 0 { setBackground(nil) } }
    @nonobjc func getBackground() -> Drawable? { aw.bg }

    func awBackgroundChanged() {
        if let v = self as? View { v.awDrawableInvalidated(); return }
        // CanvasView gibi kendi çizen görünümler: katman özellikleriyle yaklaşık arka plan
        guard let d = aw.bg else {
            backgroundColor = .clear; layer.cornerRadius = 0; layer.borderWidth = 0
            awApplyShadow(); return
        }
        if let g = d as? GradientDrawable {
            backgroundColor = Color.ui(g.approxFill())
            layer.cornerRadius = g.approxRadius(bounds)
            layer.borderWidth = g.strokeWidth
            layer.borderColor = Color.cg(g.strokeColor)
        } else if let c = d as? ColorDrawable {
            backgroundColor = Color.ui(c.getColor())
            layer.cornerRadius = 0; layer.borderWidth = 0
        }
        awApplyShadow()
    }

    // Saydamlık ve dönüşümler
    @nonobjc func setAlpha(_ a: CGFloat) { alpha = max(0, min(1, a)) }
    @nonobjc func getAlpha() -> CGFloat { alpha }
    @nonobjc func setTranslationX(_ v: CGFloat) { aw.tx = v; awApplyTransform() }
    @nonobjc func setTranslationX(_ v: Int) { setTranslationX(CGFloat(v)) }
    @nonobjc func setTranslationY(_ v: CGFloat) { aw.ty = v; awApplyTransform() }
    @nonobjc func setTranslationY(_ v: Int) { setTranslationY(CGFloat(v)) }
    @nonobjc func getTranslationX() -> CGFloat { aw.tx }
    @nonobjc func getTranslationY() -> CGFloat { aw.ty }
    @nonobjc func setScaleX(_ v: CGFloat) { aw.sx = v; awApplyTransform() }
    @nonobjc func setScaleY(_ v: CGFloat) { aw.sy = v; awApplyTransform() }
    @nonobjc func getScaleX() -> CGFloat { aw.sx }
    @nonobjc func getScaleY() -> CGFloat { aw.sy }
    /// derece
    @nonobjc func setRotation(_ v: CGFloat) { aw.rot = v; awApplyTransform() }
    @nonobjc func getRotation() -> CGFloat { aw.rot }
    @nonobjc func setPivotX(_ v: CGFloat) { aw.pivotX = v; awApplyTransform() }
    @nonobjc func setPivotY(_ v: CGFloat) { aw.pivotY = v; awApplyTransform() }
    @nonobjc func getLeft() -> Int { jround(center.x - bounds.width / 2) }
    @nonobjc func getTop() -> Int { jround(center.y - bounds.height / 2) }
    @nonobjc func getRight() -> Int { getLeft() + ji(bounds.width) }
    @nonobjc func getBottom() -> Int { getTop() + ji(bounds.height) }
    @nonobjc func getX() -> CGFloat { CGFloat(getLeft()) + aw.tx }
    @nonobjc func getY() -> CGFloat { CGFloat(getTop()) + aw.ty }
    @nonobjc func setX(_ x: CGFloat) { setTranslationX(x - CGFloat(getLeft())) }
    @nonobjc func setY(_ y: CGFloat) { setTranslationY(y - CGFloat(getTop())) }

    func awApplyTransform() {
        let p = aw
        var t = CGAffineTransform(translationX: p.tx, y: p.ty)
        let dx = (p.pivotX ?? bounds.width / 2) - bounds.width / 2
        let dy = (p.pivotY ?? bounds.height / 2) - bounds.height / 2
        t = t.translatedBy(x: dx, y: dy)
        if p.rot != 0 { t = t.rotated(by: p.rot * .pi / 180) }
        t = t.scaledBy(x: p.sx, y: p.sy)
        t = t.translatedBy(x: -dx, y: -dy)
        transform = t
    }

    // Gölge (Android elevation)
    @nonobjc func setElevation(_ e: CGFloat) { aw.elevation = e; awApplyShadow() }
    @nonobjc func setElevation(_ e: Int) { setElevation(CGFloat(e)) }
    @nonobjc func getElevation() -> CGFloat { aw.elevation }
    @nonobjc func setTranslationZ(_ z: CGFloat) {}

    func awApplyShadow() {
        let e = aw.elevation
        guard e > 0, let bg = aw.bg else { layer.shadowOpacity = 0; layer.shadowPath = nil; return }
        layer.shadowColor = UIColor.black.cgColor
        layer.shadowOpacity = 0.22
        layer.shadowRadius = e * 0.55 + 0.5
        layer.shadowOffset = CGSize(width: 0, height: e * 0.45)
        layer.shadowPath = bg.outlinePath(bounds)
    }

    // Kırpma
    @nonobjc func setClipChildren(_ b: Bool) { (self as? ViewGroup)?.contentHost.clipsToBounds = b }
    @nonobjc func setClipToPadding(_ b: Bool) {}
    @nonobjc func setClipToOutline(_ b: Bool) { aw.clipOutline = b; awApplyOutlineClip() }

    func awApplyOutlineClip() {
        let target = (self as? View)?.outlineClipTarget() ?? self
        guard aw.clipOutline, let bg = aw.bg, bounds.width > 0 else { target.layer.mask = nil; return }
        let m = CAShapeLayer()
        var path = bg.outlinePath(bounds)
        if target !== self {
            var tr = CGAffineTransform(translationX: -target.frame.origin.x, y: -target.frame.origin.y)
            if let p2 = path.copy(using: &tr) { path = p2 }
        }
        m.path = path
        target.layer.mask = m
    }

    // Dokunma dinleyicisi
    @nonobjc func setOnTouchListener(_ l: View_OnTouchListener?) {
        aw.touch = l
        if self is View { return }
        if l != nil {
            if aw.touchRec == nil {
                let r = AWTouchRecognizer(target: nil, action: nil)
                r.owner = self
                addGestureRecognizer(r)
                aw.touchRec = r
            }
        } else if let r = aw.touchRec {
            removeGestureRecognizer(r); aw.touchRec = nil
        }
    }
    @nonobjc func setOnTouchListener(_ f: @escaping (UIView, MotionEvent) -> Bool) { setOnTouchListener(AWClosureTouch(f)) }

    // Hiyerarşi
    @nonobjc func getParent() -> ViewGroup? { aw.parentRef }
    @nonobjc func getRootView() -> UIView {
        var v: UIView = self
        while let p = v.aw.parentRef { v = p }
        return v
    }
    @nonobjc func bringToFront() {
        if let g = aw.parentRef { g.awBringToFront(self) } else { superview?.bringSubviewToFront(self) }
    }

    // Kimlik, etiket
    @nonobjc func setId(_ i: Int) { aw.id = i }
    @nonobjc func getId() -> Int { aw.id }
    @nonobjc func setTag(_ o: Any?) { aw.tagObj = o }
    @nonobjc func getTag() -> Any? { aw.tagObj }

    // Ölçü
    @nonobjc func setMinimumHeight(_ h: Int) { aw.minH = h; requestLayout() }
    @nonobjc func setMinimumWidth(_ w: Int) { aw.minW = w; requestLayout() }
    @nonobjc func getMinimumHeight() -> Int { aw.minH }
    @nonobjc func getMinimumWidth() -> Int { aw.minW }
    @nonobjc func getMeasuredWidth() -> Int { aw.mw }
    @nonobjc func getMeasuredHeight() -> Int { aw.mh }
    @nonobjc func setMeasuredDimension(_ w: Int, _ h: Int) { let p = aw; p.mw = w; p.mh = h; p.measuredSet = true }
    @nonobjc func measure(_ ws: Int, _ hs: Int) { awMeasure(self, ws, hs) }
    @nonobjc func layout(_ l: Int, _ t: Int, _ r: Int, _ b: Int) { awLayout(self, l, t, r, b) }

    /// Android requestLayout: köke kadar kirli işaretler, kökü yeniden yerleştirir.
    @nonobjc func requestLayout() {
        var v: UIView = self
        v.aw.measureDirty = true; v.aw.layoutDirty = true
        while let p = v.aw.parentRef {
            p.aw.measureDirty = true; p.aw.layoutDirty = true
            v = p
        }
        setNeedsLayout()
        v.setNeedsLayout()
        v.superview?.setNeedsLayout()
    }
    @nonobjc func forceLayout() { aw.measureDirty = true; aw.layoutDirty = true }

    @nonobjc func getResources() -> Resources { Resources.shared }

    // Konum
    @nonobjc func getLocationOnScreen(_ out: inout [Int]) {
        let p = convert(CGPoint.zero, to: nil)
        if out.count < 2 { out = [0, 0] }
        out[0] = jround(p.x); out[1] = jround(p.y)
    }
    @nonobjc func getLocationInWindow(_ out: inout [Int]) { getLocationOnScreen(&out) }

    // Animasyon
    @nonobjc func animate() -> ViewPropertyAnimator { ViewPropertyAnimator(self) }
    @nonobjc func clearAnimation() { aw.animators.forEach { $0.cancel() }; aw.animators.removeAll() }

    // Android'e özgü, iOS'ta etkisiz
    @nonobjc func setKeepScreenOn(_ b: Bool) { UIApplication.shared.isIdleTimerDisabled = b }
    @nonobjc func setContentDescription(_ s: String?) { accessibilityLabel = s }
    @nonobjc func setFocusable(_ b: Bool) {}
    @nonobjc func setFocusableInTouchMode(_ b: Bool) {}
    @nonobjc func setImportantForAccessibility(_ i: Int) {}
    @nonobjc func setLayerType(_ t: Int, _ p: Paint?) {}
    @nonobjc func setSoundEffectsEnabled(_ b: Bool) {}
    @nonobjc func setHapticFeedbackEnabled(_ b: Bool) {}
    @nonobjc func setSaveEnabled(_ b: Bool) {}
    @nonobjc func setWillNotDraw(_ b: Bool) {}
}

/// CanvasView gibi View olmayan görünümlerde setOnTouchListener (dokunuşu yutmadan izler).
final class AWTouchRecognizer: UIGestureRecognizer {
    weak var owner: UIView?
    override init(target: Any?, action: Selector?) {
        super.init(target: target, action: action)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
    }
    private func send(_ t: Set<UITouch>, _ a: Int) {
        guard let v = owner, let touch = t.first, let l = v.aw.touch else { return }
        let p = touch.location(in: v), r = touch.location(in: nil)
        _ = l.onTouch(v, MotionEvent(a, p.x, p.y, r.x, r.y))
    }
    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) { send(touches, MotionEvent.ACTION_DOWN) }
    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) { send(touches, MotionEvent.ACTION_MOVE) }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) { send(touches, MotionEvent.ACTION_UP); state = .failed }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) { send(touches, MotionEvent.ACTION_CANCEL); state = .failed }
    override func canPrevent(_ preventedGestureRecognizer: UIGestureRecognizer) -> Bool { false }
    override func canBePrevented(by preventingGestureRecognizer: UIGestureRecognizer) -> Bool { false }
}

/// Dokunuş bitince haber verir (requestDisallowInterceptTouchEvent sıfırlaması).
final class AWTouchEndWatcher: UIGestureRecognizer {
    var onEnd: (() -> Void)?
    override init(target: Any?, action: Selector?) {
        super.init(target: target, action: action)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
    }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) {
        let active = (event.allTouches ?? []).filter { $0.phase != .ended && $0.phase != .cancelled }
        if active.isEmpty { onEnd?(); state = .failed }
    }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) { onEnd?(); state = .failed }
    override func canPrevent(_ preventedGestureRecognizer: UIGestureRecognizer) -> Bool { false }
    override func canBePrevented(by preventingGestureRecognizer: UIGestureRecognizer) -> Bool { false }
}

// MARK: - View

class View: UIView, AndroidMeasurable {
    static let VISIBLE = 0, INVISIBLE = 4, GONE = 8
    static let NO_ID = -1
    static let FOCUS_UP = 33, FOCUS_DOWN = 130, FOCUS_LEFT = 17, FOCUS_RIGHT = 66
    static let LAYER_TYPE_NONE = 0, LAYER_TYPE_SOFTWARE = 1, LAYER_TYPE_HARDWARE = 2
    static let OVER_SCROLL_ALWAYS = 0, OVER_SCROLL_IF_CONTENT_SCROLLS = 1, OVER_SCROLL_NEVER = 2
    static let IMPORTANT_FOR_ACCESSIBILITY_AUTO = 0, IMPORTANT_FOR_ACCESSIBILITY_YES = 1, IMPORTANT_FOR_ACCESSIBILITY_NO = 2
    static let TEXT_ALIGNMENT_CENTER = 4, TEXT_ALIGNMENT_VIEW_START = 5, TEXT_ALIGNMENT_VIEW_END = 6
    typealias OnTouchListener = View_OnTouchListener
    typealias MeasureSpec = AndroidMeasureSpec

    let bgLayer = CALayer()
    var backgroundDirty = true
    private var bgBuiltSize = CGSize(width: -1, height: -1)
    fileprivate(set) var laidOnce = false
    private var clickFn: (() -> Void)?
    private var longFn: (() -> Void)?
    private var clickable = false, longClickable = false, enabledFlag = true
    private var pressedFlag = false, longFired = false, forwarding = false
    private var longWork: DispatchWorkItem?
    private var downPt = CGPoint.zero
    private lazy var viewHandler = Handler()

    override init(frame: CGRect) { super.init(frame: frame); viewSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); viewSetup() }
    convenience init() { self.init(frame: .zero) }

    private func viewSetup() {
        isOpaque = false
        backgroundColor = .clear
        clipsToBounds = false
        isMultipleTouchEnabled = false
        bgLayer.actions = ["sublayers": NSNull(), "contents": NSNull(), "bounds": NSNull(), "position": NSNull()]
        layer.insertSublayer(bgLayer, at: 0)
    }

    // MARK: ölçü/yerleşim (alt sınıflar ezer)

    func onMeasure(_ ws: Int, _ hs: Int) {
        setMeasuredDimension(View.getDefaultSize(getSuggestedMinimumWidth(), ws), View.getDefaultSize(getSuggestedMinimumHeight(), hs))
    }
    func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {}
    /// Bileşenin iç UIKit alt görünümlerini (etiket, alan...) yerleştirir.
    func layoutInternal() {}
    func outlineClipTarget() -> UIView { self }
    func pad() -> AWPad { let p = aw; return AWPad(l: p.padL, t: p.padT, r: p.padR, b: p.padB) }

    func getSuggestedMinimumWidth() -> Int { max(aw.minW, aw.bg?.getIntrinsicWidth() ?? 0) }
    func getSuggestedMinimumHeight() -> Int { max(aw.minH, aw.bg?.getIntrinsicHeight() ?? 0) }
    static func getDefaultSize(_ size: Int, _ spec: Int) -> Int { awDefaultSize(size, spec) }
    static func resolveSize(_ size: Int, _ spec: Int) -> Int { awResolveSize(size, spec) }

    override func layoutSubviews() {
        super.layoutSubviews()
        if aw.parentRef == nil && !(superview is AWHost) && bounds.width > 0 && bounds.height > 0 && isLayoutRoot() {
            let w = ji(bounds.width), h = ji(bounds.height)
            awMeasure(self, MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY))
            if aw.layoutDirty || !laidOnce || rootSize != bounds.size {
                rootSize = bounds.size
                laidOnce = true
                aw.layoutDirty = false
                onLayout(true, 0, 0, w, h)
            }
        }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        bgLayer.frame = bounds
        if backgroundDirty || bgBuiltSize != bounds.size { rebuildBackground() }
        layoutInternal()
        CATransaction.commit()
        awApplyShadow()
        awApplyOutlineClip()
        if aw.tx != 0 || aw.ty != 0 || aw.sx != 1 || aw.sy != 1 || aw.rot != 0 || aw.pivotX != nil { awApplyTransform() }
    }
    private var rootSize = CGSize.zero
    /// Kök değilse (bir ViewGroup içindeyse) yerleşim üstten yapılır.
    func isLayoutRoot() -> Bool { true }

    /// Çizilebilir değişti: arka planı (TextView'da bileşik çizilebiliri de) yeniden kur.
    func awDrawableInvalidated() { backgroundDirty = true; setNeedsLayout() }

    private func rebuildBackground() {
        backgroundDirty = false
        bgBuiltSize = bounds.size
        bgLayer.sublayers = nil
        aw.bg?.buildLayers(bgLayer, bounds, 1)
    }

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        if aw.edge { awApplyEdge(self) }
        if let g = self as? ViewGroup {
            for c in g.children where !(c is View) && c.aw.edge { awApplyEdge(c) }
        }
    }

    // MARK: Android View metotları (CanvasView ile aynı imzalar)

    func getWidth() -> Int { ji(bounds.width) }
    func getHeight() -> Int { ji(bounds.height) }
    func isShown() -> Bool {
        var v: UIView? = self
        while let x = v { if x.isHidden { return false }; v = x.superview }
        return window != nil
    }
    func invalidate() { backgroundDirty = true; setNeedsLayout(); setNeedsDisplay() }
    func postInvalidate() { DispatchQueue.main.async { [weak self] in self?.invalidate() } }
    func postInvalidateOnAnimation() { postInvalidate() }
    func postInvalidateDelayed(_ ms: Int) { DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(max(0, ms))) { [weak self] in self?.invalidate() } }
    @discardableResult func post(_ f: @escaping () -> Void) -> Bool { viewHandler.post(f) }
    @discardableResult func post(_ r: Runnable) -> Bool { viewHandler.post(r) }
    @discardableResult func postDelayed(_ f: @escaping () -> Void, _ ms: Int) -> Bool { viewHandler.postDelayed(f, ms) }
    @discardableResult func postDelayed(_ r: Runnable, _ ms: Int) -> Bool { viewHandler.postDelayed(r, ms) }
    @discardableResult func removeCallbacks(_ r: Runnable) -> Bool { viewHandler.removeCallbacks(r); return true }
    func performHapticFeedback(_ k: Int) { UIImpactFeedbackGenerator(style: .light).impactOccurred() }

    func setOnClickListener(_ f: (() -> Void)?) { clickFn = f; if f != nil { clickable = true } }
    func setOnLongClickListener(_ f: (() -> Void)?) { longFn = f; if f != nil { longClickable = true } }
    func hasOnClickListeners() -> Bool { clickFn != nil }
    @discardableResult func performClick() -> Bool { guard let f = clickFn else { return false }; f(); return true }
    @discardableResult func performLongClick() -> Bool { guard let f = longFn else { return false }; f(); return true }
    func setClickable(_ b: Bool) { clickable = b }
    func isClickable() -> Bool { clickable }
    func setLongClickable(_ b: Bool) { longClickable = b }
    func setEnabled(_ b: Bool) { enabledFlag = b; enabledChanged(b) }
    func isEnabled() -> Bool { enabledFlag }
    func enabledChanged(_ b: Bool) {}
    func setSelected(_ b: Bool) {}
    func setPressed(_ b: Bool) { pressedFlag = b }
    func isPressed() -> Bool { pressedFlag }
    func setVerticalScrollBarEnabled(_ b: Bool) {}
    func setHorizontalScrollBarEnabled(_ b: Bool) {}
    func setOverScrollMode(_ m: Int) {}
    @discardableResult func requestFocus() -> Bool { false }
    func clearFocus() {}
    func setTextAlignment(_ a: Int) {}

    // MARK: dokunma

    func isTouchTargetAW() -> Bool { clickable || longClickable || aw.touch != nil }

    private func mkEvent(_ t: UITouch, _ a: Int) -> MotionEvent {
        let p = t.location(in: self), r = t.location(in: nil)
        return MotionEvent(a, p.x, p.y, r.x, r.y)
    }

    func dispatchTouchEvent(_ e: MotionEvent) -> Bool {
        if enabledFlag, let l = aw.touch, l.onTouch(self, e) { return true }
        return onTouchEvent(e)
    }

    /// Android View.onTouchEvent: tıklanabilir görünümde tık/uzun bas.
    func onTouchEvent(_ e: MotionEvent) -> Bool {
        if !clickable && !longClickable { return false }
        let p = CGPoint(x: e.getX(), y: e.getY())
        switch e.getActionMasked() {
        case MotionEvent.ACTION_DOWN:
            pressedFlag = true; longFired = false; downPt = p
            if longClickable && enabledFlag && longFn != nil {
                let w = DispatchWorkItem { [weak self] in
                    guard let s = self, s.pressedFlag else { return }
                    s.longFired = true; s.longWork = nil
                    s.performLongClick()
                }
                longWork = w
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: w)
            }
        case MotionEvent.ACTION_MOVE:
            if pressedFlag && !bounds.insetBy(dx: -8, dy: -8).contains(p) {
                pressedFlag = false; longWork?.cancel(); longWork = nil
            } else if hypot(p.x - downPt.x, p.y - downPt.y) > 10 {
                longWork?.cancel(); longWork = nil
            }
        case MotionEvent.ACTION_UP:
            longWork?.cancel(); longWork = nil
            if pressedFlag && !longFired && enabledFlag && clickable {
                DispatchQueue.main.async { [weak self] in self?.performClick() }
            }
            pressedFlag = false
        default:
            longWork?.cancel(); longWork = nil
            pressedFlag = false
        }
        return true
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let t = touches.first else { super.touchesBegan(touches, with: event); return }
        if dispatchTouchEvent(mkEvent(t, MotionEvent.ACTION_DOWN)) { forwarding = false }
        else { forwarding = true; super.touchesBegan(touches, with: event) }
    }
    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        if forwarding { super.touchesMoved(touches, with: event); return }
        if let t = touches.first { _ = dispatchTouchEvent(mkEvent(t, MotionEvent.ACTION_MOVE)) }
    }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        if forwarding { forwarding = false; super.touchesEnded(touches, with: event); return }
        if let t = touches.first { _ = dispatchTouchEvent(mkEvent(t, MotionEvent.ACTION_UP)) }
    }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        if forwarding { forwarding = false; super.touchesCancelled(touches, with: event); return }
        if let t = touches.first { _ = dispatchTouchEvent(mkEvent(t, MotionEvent.ACTION_CANCEL)) }
    }
}

/// Diyalog/Activity kök kabı işareti (kökü dışarıdan ölçülen görünümler).
protocol AWHost: AnyObject {}

// MARK: - ViewGroup

protocol ViewGroup_OnHierarchyChangeListener: AnyObject {
    func onChildViewAdded(_ parent: UIView, _ child: UIView)
    func onChildViewRemoved(_ parent: UIView, _ child: UIView)
}

class ViewGroup: View {
    typealias OnHierarchyChangeListener = ViewGroup_OnHierarchyChangeListener

    /// Java'daki anonim OnHierarchyChangeListener için kısa yol.
    final class SimpleHierarchyListener: ViewGroup_OnHierarchyChangeListener {
        let added: (UIView, UIView) -> Void
        let removed: ((UIView, UIView) -> Void)?
        init(_ added: @escaping (UIView, UIView) -> Void, _ removed: ((UIView, UIView) -> Void)? = nil) { self.added = added; self.removed = removed }
        func onChildViewAdded(_ parent: UIView, _ child: UIView) { added(parent, child) }
        func onChildViewRemoved(_ parent: UIView, _ child: UIView) { removed?(parent, child) }
    }

    class LayoutParams {
        static let MATCH_PARENT = -1
        static let FILL_PARENT = -1
        static let WRAP_CONTENT = -2
        var width: Int
        var height: Int
        var leftMargin = 0, topMargin = 0, rightMargin = 0, bottomMargin = 0
        /// LinearLayout/FrameLayout çocuk yerçekimi (-1: yok)
        var gravity = -1
        /// LinearLayout ağırlığı
        var weight: CGFloat = 0
        init(_ w: Int, _ h: Int) { width = w; height = h }
        init(_ src: ViewGroup.LayoutParams) {
            width = src.width; height = src.height
            leftMargin = src.leftMargin; topMargin = src.topMargin; rightMargin = src.rightMargin; bottomMargin = src.bottomMargin
            gravity = src.gravity; weight = src.weight
        }
        func setMargins(_ l: Int, _ t: Int, _ r: Int, _ b: Int) { leftMargin = l; topMargin = t; rightMargin = r; bottomMargin = b }
        func setMarginStart(_ m: Int) { leftMargin = m }
        func setMarginEnd(_ m: Int) { rightMargin = m }
        func getMarginStart() -> Int { leftMargin }
        func getMarginEnd() -> Int { rightMargin }
    }
    class MarginLayoutParams: LayoutParams {}

    private(set) var children: [UIView] = []
    var contentHost: UIView!
    private var hierarchy: ViewGroup_OnHierarchyChangeListener?

    override init(frame: CGRect) { super.init(frame: frame); groupSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); groupSetup() }

    private func groupSetup() {
        let h = makeContentHost()
        h.clipsToBounds = true
        h.backgroundColor = .clear
        contentHost = h
        addSubview(h)
    }
    /// Çocukların konduğu iç kap (ScrollView'da UIScrollView).
    func makeContentHost() -> UIView { UIView() }

    override func outlineClipTarget() -> UIView { contentHost }

    override func layoutInternal() {
        if contentHost.frame != bounds { contentHost.frame = bounds }
    }

    // LayoutParams üretimi
    func generateDefaultLayoutParams() -> ViewGroup.LayoutParams {
        ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    }
    func checkLayoutParams(_ p: ViewGroup.LayoutParams) -> Bool { true }
    func generateLayoutParams(_ p: ViewGroup.LayoutParams) -> ViewGroup.LayoutParams { p }
    func awConvert(_ p: ViewGroup.LayoutParams) -> ViewGroup.LayoutParams { checkLayoutParams(p) ? p : generateLayoutParams(p) }
    func lpOf(_ v: UIView) -> ViewGroup.LayoutParams {
        if let p = v.aw.lp { return p }
        let p = generateDefaultLayoutParams()
        v.aw.lp = p
        return p
    }
    func visibleChildren() -> [UIView] { children.filter { $0.aw.visibility != View.GONE } }

    // Çocuk ekleme/çıkarma
    func addView(_ v: UIView) { addView(v, -1, nil) }
    func addView(_ v: UIView, _ index: Int) { addView(v, index, nil) }
    func addView(_ v: UIView, _ lp: ViewGroup.LayoutParams) { addView(v, -1, lp) }
    func addView(_ v: UIView, _ w: Int, _ h: Int) {
        let p = generateDefaultLayoutParams()
        p.width = w; p.height = h
        addView(v, -1, p)
    }
    func addView(_ v: UIView, _ index: Int, _ lp: ViewGroup.LayoutParams?) {
        if let old = v.aw.parentRef { old.removeView(v) } else if v.superview != nil { v.removeFromSuperview() }
        let p = awConvert(lp ?? v.aw.lp ?? generateDefaultLayoutParams())
        v.aw.lp = p
        let idx = (index < 0 || index > children.count) ? children.count : index
        children.insert(v, at: idx)
        if idx + 1 < children.count { contentHost.insertSubview(v, belowSubview: children[idx + 1]) }
        else { contentHost.addSubview(v) }
        v.aw.parentRef = self
        v.aw.measureDirty = true; v.aw.layoutDirty = true
        if let vv = v as? View { vv.laidOnce = false }
        hierarchy?.onChildViewAdded(self, v)
        requestLayout()
    }
    func removeView(_ v: UIView) {
        guard let i = children.firstIndex(where: { $0 === v }) else { return }
        removeViewAt(i)
    }
    func removeViewAt(_ i: Int) {
        guard i >= 0 && i < children.count else { return }
        let v = children.remove(at: i)
        v.removeFromSuperview()
        v.aw.parentRef = nil
        hierarchy?.onChildViewRemoved(self, v)
        requestLayout()
    }
    func removeViews(_ start: Int, _ count: Int) {
        for _ in 0..<max(0, count) { removeViewAt(start) }
    }
    func removeAllViews() {
        let old = children
        children.removeAll()
        for v in old {
            v.removeFromSuperview()
            v.aw.parentRef = nil
            hierarchy?.onChildViewRemoved(self, v)
        }
        requestLayout()
    }
    func getChildCount() -> Int { children.count }
    func getChildAt(_ i: Int) -> UIView { children[i] }
    func indexOfChild(_ v: UIView) -> Int { children.firstIndex(where: { $0 === v }) ?? -1 }
    func setOnHierarchyChangeListener(_ l: ViewGroup_OnHierarchyChangeListener?) { hierarchy = l }
    func setLayoutTransition(_ t: AnyObject?) {}
    func setDescendantFocusability(_ f: Int) {}

    func awBringToFront(_ v: UIView) {
        guard let i = children.firstIndex(where: { $0 === v }) else { return }
        children.remove(at: i); children.append(v)
        contentHost.bringSubviewToFront(v)
        requestLayout()
    }

    /// Android: kaydırıcı üst öğelerin dokunuşu çalmasını engeller (parmak kalkana dek).
    func requestDisallowInterceptTouchEvent(_ b: Bool) {
        (self as? AWScrollable)?.setScrollDisallowed(b)
        aw.parentRef?.requestDisallowInterceptTouchEvent(b)
    }

    static func getChildMeasureSpec(_ spec: Int, _ padding: Int, _ dim: Int) -> Int { awChildSpec(spec, padding, dim) }

    func measureChildWithMargins(_ c: UIView, _ ws: Int, _ wUsed: Int, _ hs: Int, _ hUsed: Int) {
        let lp = lpOf(c), pd = pad()
        let cws = awChildSpec(ws, pd.l + pd.r + lp.leftMargin + lp.rightMargin + wUsed, lp.width)
        let chs = awChildSpec(hs, pd.t + pd.b + lp.topMargin + lp.bottomMargin + hUsed, lp.height)
        awMeasure(c, cws, chs)
    }
    func measureChild(_ c: UIView, _ ws: Int, _ hs: Int) {
        let lp = lpOf(c), pd = pad()
        awMeasure(c, awChildSpec(ws, pd.l + pd.r, lp.width), awChildSpec(hs, pd.t + pd.b, lp.height))
    }

    /// Tıklanabilir bir gruptaki dinleyicisiz CanvasView dokunuşu gruba bırakır (Android'deki gibi).
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        if let h = hit, let cv = h as? CanvasView, cv.onClick == nil, cv.onLongClick == nil, h.aw.touch == nil, isTouchTargetAW() {
            return self
        }
        return hit
    }
}

protocol AWScrollable: AnyObject { func setScrollDisallowed(_ b: Bool) }

// MARK: - LinearLayout

class LinearLayout: ViewGroup {
    static let HORIZONTAL = 0, VERTICAL = 1
    static let SHOW_DIVIDER_NONE = 0, SHOW_DIVIDER_BEGINNING = 1, SHOW_DIVIDER_MIDDLE = 2, SHOW_DIVIDER_END = 4

    class LayoutParams: ViewGroup.MarginLayoutParams {
        override init(_ w: Int, _ h: Int) { super.init(w, h) }
        init(_ w: Int, _ h: Int, _ weight: CGFloat) { super.init(w, h); self.weight = weight }
        override init(_ src: ViewGroup.LayoutParams) { super.init(src) }
    }

    private var orientation = LinearLayout.HORIZONTAL
    private var gravity = Gravity.START | Gravity.TOP
    private var weightSum: CGFloat = -1
    private var totalLength = 0

    func setOrientation(_ o: Int) { if orientation != o { orientation = o; requestLayout() } }
    func getOrientation() -> Int { orientation }
    func setGravity(_ g: Int) {
        var g2 = g
        if g2 & Gravity.RELATIVE_HORIZONTAL_GRAVITY_MASK == 0 { g2 |= Gravity.START }
        if g2 & Gravity.VERTICAL_GRAVITY_MASK == 0 { g2 |= Gravity.TOP }
        if gravity != g2 { gravity = g2; requestLayout() }
    }
    func getGravity() -> Int { gravity }
    func setHorizontalGravity(_ g: Int) { setGravity((gravity & ~Gravity.RELATIVE_HORIZONTAL_GRAVITY_MASK) | (g & Gravity.RELATIVE_HORIZONTAL_GRAVITY_MASK)) }
    func setVerticalGravity(_ g: Int) { setGravity((gravity & ~Gravity.VERTICAL_GRAVITY_MASK) | (g & Gravity.VERTICAL_GRAVITY_MASK)) }
    func setWeightSum(_ s: CGFloat) { weightSum = s; requestLayout() }
    func setBaselineAligned(_ b: Bool) {}
    func setShowDividers(_ s: Int) {}
    func setDividerDrawable(_ d: Drawable?) {}

    override func generateDefaultLayoutParams() -> ViewGroup.LayoutParams {
        orientation == LinearLayout.VERTICAL
            ? LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            : LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    }
    override func checkLayoutParams(_ p: ViewGroup.LayoutParams) -> Bool { p is LinearLayout.LayoutParams }
    override func generateLayoutParams(_ p: ViewGroup.LayoutParams) -> ViewGroup.LayoutParams {
        let n = LayoutParams(p); n.gravity = -1; n.weight = 0; return n
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let vert = orientation == LinearLayout.VERTICAL
        let pd = pad()
        let mainSpec = vert ? hs : ws, crossSpec = vert ? ws : hs
        let mainMode = MeasureSpec.getMode(mainSpec), crossMode = MeasureSpec.getMode(crossSpec)
        let padMain = vert ? pd.t + pd.b : pd.l + pd.r
        let padCross = vert ? pd.l + pd.r : pd.t + pd.b
        let kids = visibleChildren()

        func mainOf(_ v: UIView) -> Int { vert ? v.aw.mh : v.aw.mw }
        func crossOf(_ v: UIView) -> Int { vert ? v.aw.mw : v.aw.mh }
        func measureKid(_ v: UIView, _ mSpec: Int, _ cSpec: Int) {
            if vert { awMeasure(v, cSpec, mSpec) } else { awMeasure(v, mSpec, cSpec) }
        }

        var total = 0
        var totalWeight: CGFloat = 0
        var maxCross = 0
        var matchCross = false
        var skipped = false
        var consumed = 0
        for c in kids {
            let lp = lpOf(c)
            let mb = vert ? lp.topMargin : lp.leftMargin
            let ma = vert ? lp.bottomMargin : lp.rightMargin
            let cm = vert ? lp.leftMargin + lp.rightMargin : lp.topMargin + lp.bottomMargin
            let md = vert ? lp.height : lp.width
            let cd = vert ? lp.width : lp.height
            totalWeight += lp.weight
            let useExcess = md == 0 && lp.weight > 0
            var measured = true
            if mainMode == MeasureSpec.EXACTLY && useExcess {
                total = max(total, total + mb + ma)
                skipped = true
                measured = false
            } else {
                let used = totalWeight == 0 ? total : 0
                let mSpec = awChildSpec(mainSpec, padMain + mb + ma + used, useExcess ? ViewGroup.LayoutParams.WRAP_CONTENT : md)
                let cSpec = awChildSpec(crossSpec, padCross + cm, cd)
                measureKid(c, mSpec, cSpec)
                let cMain = mainOf(c)
                if useExcess { consumed += cMain }
                total = max(total, total + cMain + mb + ma)
            }
            var matchLocal = false
            if crossMode != MeasureSpec.EXACTLY && cd == ViewGroup.LayoutParams.MATCH_PARENT { matchCross = true; matchLocal = true }
            let cCross = measured ? crossOf(c) + cm : cm
            maxCross = max(maxCross, matchLocal ? cm : cCross)
        }
        total += padMain
        let mainSize = awResolveSize(max(total, vert ? getSuggestedMinimumHeight() : getSuggestedMinimumWidth()), mainSpec)
        var remaining = mainSize - total + consumed

        if skipped || totalWeight > 0 {
            var wsum = weightSum > 0 ? weightSum : totalWeight
            total = 0
            maxCross = 0
            for c in kids {
                let lp = lpOf(c)
                let mb = vert ? lp.topMargin : lp.leftMargin
                let ma = vert ? lp.bottomMargin : lp.rightMargin
                let cm = vert ? lp.leftMargin + lp.rightMargin : lp.topMargin + lp.bottomMargin
                let md = vert ? lp.height : lp.width
                let cd = vert ? lp.width : lp.height
                let w = lp.weight
                if w > 0 {
                    let share = wsum > 0 ? Int(CGFloat(remaining) * w / wsum) : 0
                    remaining -= share
                    wsum -= w
                    let childMain = md == 0 ? share : mainOf(c) + share
                    let mSpec = MeasureSpec.makeMeasureSpec(max(0, childMain), MeasureSpec.EXACTLY)
                    let cSpec = awChildSpec(crossSpec, padCross + cm, cd)
                    measureKid(c, mSpec, cSpec)
                }
                total = max(total, total + mainOf(c) + mb + ma)
                let matchLocal = crossMode != MeasureSpec.EXACTLY && cd == ViewGroup.LayoutParams.MATCH_PARENT
                maxCross = max(maxCross, matchLocal ? cm : crossOf(c) + cm)
            }
            total += padMain
        }

        maxCross += padCross
        maxCross = max(maxCross, vert ? getSuggestedMinimumWidth() : getSuggestedMinimumHeight())
        let crossSize = awResolveSize(maxCross, crossSpec)
        if vert { setMeasuredDimension(crossSize, mainSize) } else { setMeasuredDimension(mainSize, crossSize) }
        totalLength = total

        if matchCross {
            for c in kids {
                let lp = lpOf(c)
                let cd = vert ? lp.width : lp.height
                if cd != ViewGroup.LayoutParams.MATCH_PARENT { continue }
                let cm = vert ? lp.leftMargin + lp.rightMargin : lp.topMargin + lp.bottomMargin
                let cSpec = MeasureSpec.makeMeasureSpec(max(0, crossSize - padCross - cm), MeasureSpec.EXACTLY)
                let mSpec = MeasureSpec.makeMeasureSpec(mainOf(c), MeasureSpec.EXACTLY)
                measureKid(c, mSpec, cSpec)
            }
        }
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        let W = r - l, H = b - t
        let kids = visibleChildren()
        if orientation == LinearLayout.VERTICAL {
            var y: Int
            switch Gravity.v(gravity) {
            case 2: y = pd.t + H - totalLength
            case 1: y = pd.t + (H - totalLength) / 2
            default: y = pd.t
            }
            let space = W - pd.l - pd.r
            for c in kids {
                let lp = lpOf(c)
                let cw = c.aw.mw, ch = c.aw.mh
                let g = lp.gravity < 0 ? (gravity & Gravity.RELATIVE_HORIZONTAL_GRAVITY_MASK) : lp.gravity
                var x: Int
                switch Gravity.h(g) {
                case 1: x = pd.l + (space - cw) / 2 + lp.leftMargin - lp.rightMargin
                case 2: x = W - pd.r - cw - lp.rightMargin
                default: x = pd.l + lp.leftMargin
                }
                y += lp.topMargin
                awLayout(c, x, y, x + cw, y + ch)
                y += ch + lp.bottomMargin
            }
        } else {
            var x: Int
            switch Gravity.h(gravity) {
            case 2: x = pd.l + W - totalLength
            case 1: x = pd.l + (W - totalLength) / 2
            default: x = pd.l
            }
            let space = H - pd.t - pd.b
            for c in kids {
                let lp = lpOf(c)
                let cw = c.aw.mw, ch = c.aw.mh
                let g = lp.gravity < 0 ? (gravity & Gravity.VERTICAL_GRAVITY_MASK) : lp.gravity
                var y: Int
                switch Gravity.v(g) {
                case 1: y = pd.t + (space - ch) / 2 + lp.topMargin - lp.bottomMargin
                case 2: y = H - pd.b - ch - lp.bottomMargin
                default: y = pd.t + lp.topMargin
                }
                x += lp.leftMargin
                awLayout(c, x, y, x + cw, y + ch)
                x += cw + lp.rightMargin
            }
        }
    }
}

// MARK: - FrameLayout

class FrameLayout: ViewGroup {
    class LayoutParams: ViewGroup.MarginLayoutParams {
        override init(_ w: Int, _ h: Int) { super.init(w, h) }
        init(_ w: Int, _ h: Int, _ gravity: Int) { super.init(w, h); self.gravity = gravity }
        override init(_ src: ViewGroup.LayoutParams) { super.init(src) }
    }

    private var measureAll = false
    func setMeasureAllChildren(_ b: Bool) { measureAll = b }
    func setForegroundGravity(_ g: Int) {}

    override func generateDefaultLayoutParams() -> ViewGroup.LayoutParams {
        LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }
    override func checkLayoutParams(_ p: ViewGroup.LayoutParams) -> Bool { p is FrameLayout.LayoutParams }
    override func generateLayoutParams(_ p: ViewGroup.LayoutParams) -> ViewGroup.LayoutParams {
        let n = LayoutParams(p); n.gravity = -1; n.weight = 0; return n
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        let notExact = MeasureSpec.getMode(ws) != MeasureSpec.EXACTLY || MeasureSpec.getMode(hs) != MeasureSpec.EXACTLY
        var maxW = 0, maxH = 0
        var matchKids: [UIView] = []
        for c in (measureAll ? children : visibleChildren()) {
            let lp = lpOf(c)
            measureChildWithMargins(c, ws, 0, hs, 0)
            maxW = max(maxW, c.aw.mw + lp.leftMargin + lp.rightMargin)
            maxH = max(maxH, c.aw.mh + lp.topMargin + lp.bottomMargin)
            if notExact && (lp.width == ViewGroup.LayoutParams.MATCH_PARENT || lp.height == ViewGroup.LayoutParams.MATCH_PARENT) {
                matchKids.append(c)
            }
        }
        maxW += pd.l + pd.r
        maxH += pd.t + pd.b
        maxW = max(maxW, getSuggestedMinimumWidth())
        maxH = max(maxH, getSuggestedMinimumHeight())
        let W = awResolveSize(maxW, ws), H = awResolveSize(maxH, hs)
        setMeasuredDimension(W, H)
        if matchKids.count > 1 {
            for c in matchKids {
                let lp = lpOf(c)
                let cws = lp.width == ViewGroup.LayoutParams.MATCH_PARENT
                    ? MeasureSpec.makeMeasureSpec(max(0, W - pd.l - pd.r - lp.leftMargin - lp.rightMargin), MeasureSpec.EXACTLY)
                    : awChildSpec(ws, pd.l + pd.r + lp.leftMargin + lp.rightMargin, lp.width)
                let chs = lp.height == ViewGroup.LayoutParams.MATCH_PARENT
                    ? MeasureSpec.makeMeasureSpec(max(0, H - pd.t - pd.b - lp.topMargin - lp.bottomMargin), MeasureSpec.EXACTLY)
                    : awChildSpec(hs, pd.t + pd.b + lp.topMargin + lp.bottomMargin, lp.height)
                awMeasure(c, cws, chs)
            }
        }
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        let pl = pd.l, pr = (r - l) - pd.r, pt = pd.t, pb = (b - t) - pd.b
        for c in visibleChildren() {
            let lp = lpOf(c)
            let w = c.aw.mw, h = c.aw.mh
            let g = lp.gravity == -1 ? (Gravity.TOP | Gravity.START) : lp.gravity
            var x: Int, y: Int
            switch Gravity.h(g) {
            case 1: x = pl + (pr - pl - w) / 2 + lp.leftMargin - lp.rightMargin
            case 2: x = pr - w - lp.rightMargin
            default: x = pl + lp.leftMargin
            }
            switch Gravity.v(g) {
            case 1: y = pt + (pb - pt - h) / 2 + lp.topMargin - lp.bottomMargin
            case 2: y = pb - h - lp.bottomMargin
            default: y = pt + lp.topMargin
            }
            awLayout(c, x, y, x + w, y + h)
        }
    }
}

// MARK: - ScrollView / HorizontalScrollView

final class AWScrollHost: UIScrollView {
    /// Kaydırma; düğme benzeri View'ları iptal eder, kaydırıcı ve anahtarları etmez.
    override func touchesShouldCancel(in view: UIView) -> Bool {
        if view is UISlider || view is UISwitch { return false }
        return true
    }
}

class ScrollView: FrameLayout, UIScrollViewDelegate, AWScrollable {
    private var fill = false
    private var pending: CGPoint?
    private var scrollListener: ((UIView, Int, Int, Int, Int) -> Void)?
    private var lastOffset = CGPoint.zero
    private var disallowed = false

    var scroller: UIScrollView { contentHost as! UIScrollView }

    override init(frame: CGRect) { super.init(frame: frame); scrollSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); scrollSetup() }

    override func makeContentHost() -> UIView { AWScrollHost() }

    private func scrollSetup() {
        let s = scroller
        s.delegate = self
        s.delaysContentTouches = false
        s.canCancelContentTouches = true
        s.contentInsetAdjustmentBehavior = .never
        s.showsHorizontalScrollIndicator = false
        s.alwaysBounceVertical = false
        let w = AWTouchEndWatcher(target: nil, action: nil)
        w.onEnd = { [weak self] in self?.setScrollDisallowed(false) }
        s.addGestureRecognizer(w)
    }

    func setScrollDisallowed(_ b: Bool) {
        if b == disallowed { return }
        disallowed = b
        scroller.isScrollEnabled = !b
    }

    func setFillViewport(_ b: Bool) { if fill != b { fill = b; requestLayout() } }
    func isFillViewport() -> Bool { fill }
    override func setVerticalScrollBarEnabled(_ b: Bool) { scroller.showsVerticalScrollIndicator = b }
    override func setOverScrollMode(_ m: Int) { scroller.bounces = m != View.OVER_SCROLL_NEVER }
    func setSmoothScrollingEnabled(_ b: Bool) {}
    func setNestedScrollingEnabled(_ b: Bool) {}
    func setOnScrollChangeListener(_ f: ((UIView, Int, Int, Int, Int) -> Void)?) { scrollListener = f }

    func getScrollY() -> Int { ji(scroller.contentOffset.y) }
    func getScrollX() -> Int { ji(scroller.contentOffset.x) }
    private func maxY(_ h: CGFloat) -> CGFloat { max(0, scroller.contentSize.height - h) }
    func scrollTo(_ x: Int, _ y: Int) {
        pending = CGPoint(x: 0, y: CGFloat(y))
        if laidOnce { applyPending(scroller.bounds.height, false) }
    }
    func smoothScrollTo(_ x: Int, _ y: Int) {
        let off = CGPoint(x: 0, y: min(max(0, CGFloat(y)), maxY(scroller.bounds.height)))
        scroller.setContentOffset(off, animated: true)
    }
    func scrollBy(_ dx: Int, _ dy: Int) { scrollTo(0, getScrollY() + dy) }
    func smoothScrollBy(_ dx: Int, _ dy: Int) { smoothScrollTo(0, getScrollY() + dy) }
    @discardableResult func fullScroll(_ dir: Int) -> Bool {
        smoothScrollTo(0, dir == View.FOCUS_UP ? 0 : ji(maxY(scroller.bounds.height)))
        return true
    }
    private func applyPending(_ h: CGFloat, _ clampOnly: Bool) {
        if let p = pending {
            pending = nil
            scroller.contentOffset = CGPoint(x: 0, y: min(max(0, p.y), maxY(h)))
        } else if scroller.contentOffset.y > maxY(h) && !scroller.isDragging && !scroller.isDecelerating {
            scroller.contentOffset = CGPoint(x: 0, y: maxY(h))
        }
    }

    override func measureChildWithMargins(_ c: UIView, _ ws: Int, _ wUsed: Int, _ hs: Int, _ hUsed: Int) {
        let lp = lpOf(c), pd = pad()
        let cws = awChildSpec(ws, pd.l + pd.r + lp.leftMargin + lp.rightMargin + wUsed, lp.width)
        let used = pd.t + pd.b + lp.topMargin + lp.bottomMargin + hUsed
        let chs = MeasureSpec.makeMeasureSpec(max(0, MeasureSpec.getSize(hs) - used), MeasureSpec.UNSPECIFIED)
        awMeasure(c, cws, chs)
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        super.onMeasure(ws, hs)
        if !fill || MeasureSpec.getMode(hs) == MeasureSpec.UNSPECIFIED { return }
        guard let c = visibleChildren().first else { return }
        let lp = lpOf(c), pd = pad()
        let avail = aw.mh - pd.t - pd.b - lp.topMargin - lp.bottomMargin
        if c.aw.mh < avail {
            let cws = awChildSpec(ws, pd.l + pd.r + lp.leftMargin + lp.rightMargin, lp.width)
            awMeasure(c, cws, MeasureSpec.makeMeasureSpec(avail, MeasureSpec.EXACTLY))
        }
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        for c in visibleChildren() {
            let lp = lpOf(c)
            let w = c.aw.mw, h = c.aw.mh
            let x: Int
            switch Gravity.h(lp.gravity == -1 ? Gravity.START : lp.gravity) {
            case 1: x = pd.l + ((r - l) - pd.l - pd.r - w) / 2 + lp.leftMargin - lp.rightMargin
            case 2: x = (r - l) - pd.r - w - lp.rightMargin
            default: x = pd.l + lp.leftMargin
            }
            let y = pd.t + lp.topMargin
            awLayout(c, x, y, x + w, y + h)
        }
        var bottom = 0
        for c in visibleChildren() { bottom = max(bottom, c.getBottom() + lpOf(c).bottomMargin) }
        let H = CGFloat(b - t)
        scroller.contentSize = CGSize(width: CGFloat(r - l), height: CGFloat(bottom + pd.b))
        applyPending(H, false)
    }

    func scrollViewDidScroll(_ s: UIScrollView) {
        let o = s.contentOffset
        if let f = scrollListener { f(self, ji(o.x), ji(o.y), ji(lastOffset.x), ji(lastOffset.y)) }
        lastOffset = o
    }
}

class HorizontalScrollView: FrameLayout, UIScrollViewDelegate, AWScrollable {
    private var fill = false
    private var pending: CGPoint?
    private var disallowed = false
    private var scrollListener: ((UIView, Int, Int, Int, Int) -> Void)?
    private var lastOffset = CGPoint.zero

    var scroller: UIScrollView { contentHost as! UIScrollView }

    override init(frame: CGRect) { super.init(frame: frame); scrollSetup() }
    required init?(coder: NSCoder) { super.init(coder: coder); scrollSetup() }

    override func makeContentHost() -> UIView { AWScrollHost() }

    private func scrollSetup() {
        let s = scroller
        s.delegate = self
        s.delaysContentTouches = false
        s.canCancelContentTouches = true
        s.contentInsetAdjustmentBehavior = .never
        s.showsVerticalScrollIndicator = false
        s.alwaysBounceHorizontal = false
        let w = AWTouchEndWatcher(target: nil, action: nil)
        w.onEnd = { [weak self] in self?.setScrollDisallowed(false) }
        s.addGestureRecognizer(w)
    }

    func setScrollDisallowed(_ b: Bool) {
        if b == disallowed { return }
        disallowed = b
        scroller.isScrollEnabled = !b
    }

    func setFillViewport(_ b: Bool) { if fill != b { fill = b; requestLayout() } }
    override func setHorizontalScrollBarEnabled(_ b: Bool) { scroller.showsHorizontalScrollIndicator = b }
    override func setOverScrollMode(_ m: Int) { scroller.bounces = m != View.OVER_SCROLL_NEVER }
    func setSmoothScrollingEnabled(_ b: Bool) {}
    func setOnScrollChangeListener(_ f: ((UIView, Int, Int, Int, Int) -> Void)?) { scrollListener = f }

    func getScrollX() -> Int { ji(scroller.contentOffset.x) }
    func getScrollY() -> Int { 0 }
    private func maxX(_ w: CGFloat) -> CGFloat { max(0, scroller.contentSize.width - w) }
    func scrollTo(_ x: Int, _ y: Int) {
        pending = CGPoint(x: CGFloat(x), y: 0)
        if laidOnce { applyPending(scroller.bounds.width) }
    }
    func smoothScrollTo(_ x: Int, _ y: Int) {
        scroller.setContentOffset(CGPoint(x: min(max(0, CGFloat(x)), maxX(scroller.bounds.width)), y: 0), animated: true)
    }
    func scrollBy(_ dx: Int, _ dy: Int) { scrollTo(getScrollX() + dx, 0) }
    func smoothScrollBy(_ dx: Int, _ dy: Int) { smoothScrollTo(getScrollX() + dx, 0) }
    @discardableResult func fullScroll(_ dir: Int) -> Bool {
        smoothScrollTo(dir == View.FOCUS_LEFT ? 0 : ji(maxX(scroller.bounds.width)), 0)
        return true
    }
    private func applyPending(_ w: CGFloat) {
        if let p = pending {
            pending = nil
            scroller.contentOffset = CGPoint(x: min(max(0, p.x), maxX(w)), y: 0)
        } else if scroller.contentOffset.x > maxX(w) && !scroller.isDragging && !scroller.isDecelerating {
            scroller.contentOffset = CGPoint(x: maxX(w), y: 0)
        }
    }

    override func measureChildWithMargins(_ c: UIView, _ ws: Int, _ wUsed: Int, _ hs: Int, _ hUsed: Int) {
        let lp = lpOf(c), pd = pad()
        let used = pd.l + pd.r + lp.leftMargin + lp.rightMargin + wUsed
        let cws = MeasureSpec.makeMeasureSpec(max(0, MeasureSpec.getSize(ws) - used), MeasureSpec.UNSPECIFIED)
        let chs = awChildSpec(hs, pd.t + pd.b + lp.topMargin + lp.bottomMargin + hUsed, lp.height)
        awMeasure(c, cws, chs)
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        super.onMeasure(ws, hs)
        if !fill || MeasureSpec.getMode(ws) == MeasureSpec.UNSPECIFIED { return }
        guard let c = visibleChildren().first else { return }
        let lp = lpOf(c), pd = pad()
        let avail = aw.mw - pd.l - pd.r - lp.leftMargin - lp.rightMargin
        if c.aw.mw < avail {
            let chs = awChildSpec(hs, pd.t + pd.b + lp.topMargin + lp.bottomMargin, lp.height)
            awMeasure(c, MeasureSpec.makeMeasureSpec(avail, MeasureSpec.EXACTLY), chs)
        }
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        for c in visibleChildren() {
            let lp = lpOf(c)
            let w = c.aw.mw, h = c.aw.mh
            let y: Int
            switch Gravity.v(lp.gravity == -1 ? Gravity.TOP : lp.gravity) {
            case 1: y = pd.t + ((b - t) - pd.t - pd.b - h) / 2 + lp.topMargin - lp.bottomMargin
            case 2: y = (b - t) - pd.b - h - lp.bottomMargin
            default: y = pd.t + lp.topMargin
            }
            let x = pd.l + lp.leftMargin
            awLayout(c, x, y, x + w, y + h)
        }
        var right = 0
        for c in visibleChildren() { right = max(right, c.getRight() + lpOf(c).rightMargin) }
        scroller.contentSize = CGSize(width: CGFloat(right + pd.r), height: CGFloat(b - t))
        applyPending(CGFloat(r - l))
    }

    func scrollViewDidScroll(_ s: UIScrollView) {
        let o = s.contentOffset
        if let f = scrollListener { f(self, ji(o.x), ji(o.y), ji(lastOffset.x), ji(lastOffset.y)) }
        lastOffset = o
    }
}

// MARK: - GridLayout

class GridLayout: ViewGroup {
    static let UNDEFINED = Int.min
    static let HORIZONTAL = 0, VERTICAL = 1
    static let ALIGN_BOUNDS = 0, ALIGN_MARGINS = 1

    final class Spec {
        let start: Int
        let size: Int
        let weight: CGFloat
        init(_ start: Int, _ size: Int, _ weight: CGFloat) { self.start = start; self.size = max(1, size); self.weight = weight }
    }
    static func spec(_ start: Int) -> Spec { Spec(start, 1, 0) }
    static func spec(_ start: Int, _ weight: CGFloat) -> Spec { Spec(start, 1, weight) }
    /// Java spec(start,size) → spec(start, size, 0)
    static func spec(_ start: Int, _ size: Int, _ weight: CGFloat) -> Spec { Spec(start, size, weight) }

    class LayoutParams: ViewGroup.MarginLayoutParams {
        var rowSpec: Spec
        var columnSpec: Spec
        init(_ row: Spec, _ col: Spec) {
            rowSpec = row; columnSpec = col
            super.init(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        override init(_ w: Int, _ h: Int) {
            rowSpec = Spec(GridLayout.UNDEFINED, 1, 0); columnSpec = Spec(GridLayout.UNDEFINED, 1, 0)
            super.init(w, h)
        }
        override init(_ src: ViewGroup.LayoutParams) {
            if let g = src as? GridLayout.LayoutParams { rowSpec = g.rowSpec; columnSpec = g.columnSpec }
            else { rowSpec = Spec(GridLayout.UNDEFINED, 1, 0); columnSpec = Spec(GridLayout.UNDEFINED, 1, 0) }
            super.init(src)
        }
        convenience init() { self.init(Spec(GridLayout.UNDEFINED, 1, 0), Spec(GridLayout.UNDEFINED, 1, 0)) }
    }

    private struct Cell { let v: UIView; let r: Int; let c: Int; let span: Int; let lp: GridLayout.LayoutParams }
    private var columnCount = GridLayout.UNDEFINED
    private var cells: [Cell] = []
    private var colW: [Int] = []
    private var rowH: [Int] = []

    func setColumnCount(_ n: Int) { columnCount = n; requestLayout() }
    func getColumnCount() -> Int { columnCount }
    func setRowCount(_ n: Int) {}
    func setOrientation(_ o: Int) {}
    func setUseDefaultMargins(_ b: Bool) {}
    func setAlignmentMode(_ m: Int) {}

    override func generateDefaultLayoutParams() -> ViewGroup.LayoutParams { LayoutParams() }
    override func checkLayoutParams(_ p: ViewGroup.LayoutParams) -> Bool { p is GridLayout.LayoutParams }
    override func generateLayoutParams(_ p: ViewGroup.LayoutParams) -> ViewGroup.LayoutParams { LayoutParams(p) }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        let pd = pad()
        let kids = visibleChildren()
        let cols = columnCount == GridLayout.UNDEFINED ? max(1, kids.count) : max(1, columnCount)
        // yerleştirme
        cells = []
        var r = 0, c = 0
        for v in kids {
            let lp = (lpOf(v) as? GridLayout.LayoutParams) ?? LayoutParams()
            let span = max(1, min(lp.columnSpec.size, cols))
            if lp.rowSpec.start != GridLayout.UNDEFINED && lp.rowSpec.start != r { r = max(0, lp.rowSpec.start); c = 0 }
            var col: Int
            if lp.columnSpec.start != GridLayout.UNDEFINED {
                col = max(0, min(lp.columnSpec.start, cols - 1))
                if col < c && lp.rowSpec.start == GridLayout.UNDEFINED { r += 1 }
            } else {
                col = c
                if col + span > cols { r += 1; col = 0 }
            }
            cells.append(Cell(v: v, r: r, c: col, span: span, lp: lp))
            c = col + span
            if c >= cols && lp.rowSpec.start == GridLayout.UNDEFINED { c = 0; r += 1 }
        }
        let nRows = (cells.map { $0.r }.max() ?? -1) + 1
        let wMode = MeasureSpec.getMode(ws)
        let availW = max(0, MeasureSpec.getSize(ws) - pd.l - pd.r)
        var base = [Int](repeating: 0, count: cols)
        var weight = [CGFloat](repeating: 0, count: cols)
        let unspecH = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
        for cell in cells {
            let lp = cell.lp
            let hm = lp.leftMargin + lp.rightMargin
            if lp.columnSpec.weight > 0 {
                weight[cell.c] = max(weight[cell.c], lp.columnSpec.weight)
                if cell.span == 1 { base[cell.c] = max(base[cell.c], max(0, lp.width) + hm) }
            } else {
                let cws = lp.width >= 0 ? MeasureSpec.makeMeasureSpec(lp.width, MeasureSpec.EXACTLY)
                    : MeasureSpec.makeMeasureSpec(max(0, availW - hm), wMode == MeasureSpec.UNSPECIFIED ? MeasureSpec.UNSPECIFIED : MeasureSpec.AT_MOST)
                let chs = lp.height >= 0 ? MeasureSpec.makeMeasureSpec(lp.height, MeasureSpec.EXACTLY) : unspecH
                awMeasure(cell.v, cws, chs)
                if cell.span == 1 { base[cell.c] = max(base[cell.c], cell.v.aw.mw + hm) }
            }
        }
        // birden çok sütuna yayılan hücreler
        for cell in cells where cell.span > 1 && cell.lp.columnSpec.weight == 0 {
            let need = cell.v.aw.mw + cell.lp.leftMargin + cell.lp.rightMargin
            let end = min(cols, cell.c + cell.span)
            let have = base[cell.c..<end].reduce(0, +)
            if need > have { base[end - 1] += need - have }
        }
        var widths = base
        let totalW = weight.reduce(0, +)
        if totalW > 0 && wMode != MeasureSpec.UNSPECIFIED {
            var extra = availW - base.reduce(0, +)
            var wsum = totalW
            if extra > 0 {
                for i in 0..<cols where weight[i] > 0 {
                    let share = Int(CGFloat(extra) * weight[i] / wsum)
                    extra -= share; wsum -= weight[i]
                    widths[i] = base[i] + share
                }
            }
        }
        colW = widths
        // ağırlıklı hücreler hücre genişliğini doldurur
        for cell in cells where cell.lp.columnSpec.weight > 0 {
            let lp = cell.lp
            let end = min(cols, cell.c + cell.span)
            let cellW = widths[cell.c..<end].reduce(0, +)
            let chs = lp.height >= 0 ? MeasureSpec.makeMeasureSpec(lp.height, MeasureSpec.EXACTLY) : unspecH
            awMeasure(cell.v, MeasureSpec.makeMeasureSpec(max(0, cellW - lp.leftMargin - lp.rightMargin), MeasureSpec.EXACTLY), chs)
        }
        var heights = [Int](repeating: 0, count: max(0, nRows))
        for cell in cells { heights[cell.r] = max(heights[cell.r], cell.v.aw.mh + cell.lp.topMargin + cell.lp.bottomMargin) }
        rowH = heights
        let W = awResolveSize(max(widths.reduce(0, +) + pd.l + pd.r, getSuggestedMinimumWidth()), ws)
        let H = awResolveSize(max(heights.reduce(0, +) + pd.t + pd.b, getSuggestedMinimumHeight()), hs)
        setMeasuredDimension(W, H)
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        var xs: [Int] = []
        var acc = pd.l
        for w in colW { xs.append(acc); acc += w }
        var ys: [Int] = []
        acc = pd.t
        for h in rowH { ys.append(acc); acc += h }
        for cell in cells {
            guard cell.c < xs.count, cell.r < ys.count else { continue }
            let x = xs[cell.c] + cell.lp.leftMargin
            let y = ys[cell.r] + cell.lp.topMargin
            awLayout(cell.v, x, y, x + cell.v.aw.mw, y + cell.v.aw.mh)
        }
    }
}

// MARK: - ListView (AlertDialog listeleri için basit dikey liste)

class ListView: ViewGroup {
    private var divider: Drawable? = ColorDrawable(0x1F000000)
    private var dividerH = 1
    private var selector: Drawable?
    private let dividerLayer = CALayer()
    private var itemClick: ((ListView, UIView, Int, Int) -> Void)?
    /// İlk ölçümde oluşturulacak satırlar (Android ListView satırları yerleşimde ekler).
    var pendingRows: (() -> [UIView])?

    override init(frame: CGRect) { super.init(frame: frame); layer.insertSublayer(dividerLayer, above: bgLayer) }
    required init?(coder: NSCoder) { super.init(coder: coder); layer.insertSublayer(dividerLayer, above: bgLayer) }

    func setDivider(_ d: Drawable?) { divider = d; requestLayout() }
    func setDividerHeight(_ h: Int) { dividerH = h; requestLayout() }
    func setSelector(_ d: Drawable?) { selector = d }
    func setOnItemClickListener(_ f: ((ListView, UIView, Int, Int) -> Void)?) { itemClick = f }
    func performItemClick(_ v: UIView, _ pos: Int) { itemClick?(self, v, pos, pos) }
    func setScrollbarFadingEnabled(_ b: Bool) {}

    override func generateDefaultLayoutParams() -> ViewGroup.LayoutParams {
        ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    }

    override func onMeasure(_ ws: Int, _ hs: Int) {
        if let f = pendingRows {
            pendingRows = nil
            for (i, v) in f().enumerated() {
                addView(v)
                if let vv = v as? View {
                    vv.setOnClickListener { [weak self, weak vv] in
                        guard let s = self, let row = vv else { return }
                        s.performItemClick(row, i)
                    }
                }
            }
        }
        let pd = pad()
        let kids = visibleChildren()
        var total = pd.t + pd.b
        var maxW = 0
        for (i, c) in kids.enumerated() {
            let lp = lpOf(c)
            awMeasure(c, awChildSpec(ws, pd.l + pd.r, lp.width), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
            total += c.aw.mh + (i > 0 ? dividerH : 0)
            maxW = max(maxW, c.aw.mw)
        }
        setMeasuredDimension(awResolveSize(max(maxW + pd.l + pd.r, getSuggestedMinimumWidth()), ws), awResolveSize(max(total, getSuggestedMinimumHeight()), hs))
    }

    override func onLayout(_ changed: Bool, _ l: Int, _ t: Int, _ r: Int, _ b: Int) {
        let pd = pad()
        var y = pd.t
        CATransaction.begin(); CATransaction.setDisableActions(true)
        dividerLayer.frame = CGRect(x: 0, y: 0, width: CGFloat(r - l), height: CGFloat(b - t))
        dividerLayer.sublayers = nil
        for (i, c) in visibleChildren().enumerated() {
            if i > 0 {
                if let d = divider, dividerH > 0 {
                    d.buildLayers(dividerLayer, CGRect(x: CGFloat(pd.l), y: CGFloat(y), width: CGFloat(r - l - pd.l - pd.r), height: CGFloat(dividerH)), 1)
                }
                y += dividerH
            }
            awLayout(c, pd.l, y, pd.l + c.aw.mw, y + c.aw.mh)
            y += c.aw.mh
        }
        CATransaction.commit()
    }
}
