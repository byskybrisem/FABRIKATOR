import UIKit
import AVFoundation
import UserNotifications
import PhotosUI
import UniformTypeIdentifiers

// Android uygulama katmanı: Activity, Intent, Uri, Window, Dialog, AlertDialog(.Builder), Toast, Resources,
// ClipboardManager, izinler ve sabitler. Diyaloglar anahtar pencereye eklenen katmanlardır (modal VC değil).

func awKeyWindow() -> UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    return scenes.compactMap { $0.keyWindow }.first ?? scenes.first?.windows.first
}

// MARK: - Sabitler

enum Settings {
    static let ACTION_SETTINGS = "android.settings.SETTINGS"
    static let ACTION_ACCESSIBILITY_SETTINGS = "android.settings.ACCESSIBILITY_SETTINGS"
    static let ACTION_APPLICATION_DETAILS_SETTINGS = "android.settings.APPLICATION_DETAILS_SETTINGS"
    static let ACTION_APP_NOTIFICATION_SETTINGS = "android.settings.APP_NOTIFICATION_SETTINGS"
    static let EXTRA_APP_PACKAGE = "android.provider.extra.APP_PACKAGE"
}

enum Manifest {
    enum permission {
        static let CAMERA = "android.permission.CAMERA"
        static let RECORD_AUDIO = "android.permission.RECORD_AUDIO"
        static let POST_NOTIFICATIONS = "android.permission.POST_NOTIFICATIONS"
        static let VIBRATE = "android.permission.VIBRATE"
    }
}

enum PackageManager {
    static let PERMISSION_GRANTED = 0
    static let PERMISSION_DENIED = -1
}

enum Build {
    enum VERSION {
        static let SDK_INT = 35
        static let RELEASE = "15"
    }
    enum VERSION_CODES {
        static let M = 23, N = 24, O = 26, P = 28, Q = 29, R = 30, S = 31, TIRAMISU = 33, UPSIDE_DOWN_CAKE = 34, VANILLA_ICE_CREAM = 35
    }
    static let MANUFACTURER = "Apple"
    static let MODEL = "iPhone"
}

enum RecognizerIntent {
    static let ACTION_RECOGNIZE_SPEECH = "android.speech.action.RECOGNIZE_SPEECH"
    static let EXTRA_LANGUAGE_MODEL = "android.speech.extra.LANGUAGE_MODEL"
    static let LANGUAGE_MODEL_FREE_FORM = "free_form"
    static let EXTRA_RESULTS = "android.speech.extra.RESULTS"
    static let EXTRA_PROMPT = "android.speech.extra.PROMPT"
    static let EXTRA_PREFER_OFFLINE = "android.speech.extra.PREFER_OFFLINE"
    static let EXTRA_LANGUAGE = "android.speech.extra.LANGUAGE"
}

final class Configuration {
    static let UI_MODE_NIGHT_MASK = 0x30, UI_MODE_NIGHT_NO = 0x10, UI_MODE_NIGHT_YES = 0x20
    static let ORIENTATION_PORTRAIT = 1, ORIENTATION_LANDSCAPE = 2
    var uiMode: Int
    var orientation: Int
    init() {
        uiMode = UITraitCollection.current.userInterfaceStyle == .dark ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO
        let b = awKeyWindow()?.bounds ?? .zero
        orientation = b.width > b.height ? Configuration.ORIENTATION_LANDSCAPE : Configuration.ORIENTATION_PORTRAIT
    }
}

final class DisplayMetrics {
    var widthPixels = 0
    var heightPixels = 0
    var density: CGFloat = 1
    var scaledDensity: CGFloat = 1
    var densityDpi = 160
}

final class Resources {
    static let shared = Resources()
    func getDisplayMetrics() -> DisplayMetrics {
        let m = DisplayMetrics()
        let b = awKeyWindow()?.bounds ?? (awKeyWindow()?.windowScene?.screen.bounds ?? .zero)
        m.widthPixels = ji(b.width)
        m.heightPixels = ji(b.height)
        return m
    }
    func getConfiguration() -> Configuration { Configuration() }
    func getIdentifier(_ name: String, _ type: String, _ pkg: String) -> Int {
        if type == "id" && name == "alertTitle" { return android.R.id.alertTitle }
        return 0
    }
}

// MARK: - Uri, Intent ve yardımcılar

final class Uri {
    private let s: String
    init(_ s: String) { self.s = s }
    static func parse(_ s: String) -> Uri { Uri(s) }
    static func fromFile(_ u: URL) -> Uri { Uri(u.absoluteString) }
    var url: URL? { URL(string: s) }
    func toString() -> String { s }
    func getScheme() -> String? { url?.scheme }
    func getPath() -> String? { url?.path }
    func getLastPathSegment() -> String? { url?.lastPathComponent }
}

final class ComponentName {
    let pkg: String, cls: String
    init(_ pkg: String, _ cls: String) { self.pkg = pkg; self.cls = cls }
}

final class ContentResolver {
    static let shared = ContentResolver()
    func openInputStream(_ u: Uri) -> InputStream? { u.url.flatMap { InputStream(url: $0) } }
    func getType(_ u: Uri) -> String? {
        guard let e = u.url?.pathExtension, let t = UTType(filenameExtension: e) else { return nil }
        return t.preferredMIMEType
    }
}

final class ClipData {
    let label: String, text: String
    init(_ label: String, _ text: String) { self.label = label; self.text = text }
    static func newPlainText(_ label: String, _ text: String) -> ClipData { ClipData(label, text) }
}

final class ClipboardManager {
    static let shared = ClipboardManager()
    func setPrimaryClip(_ c: ClipData) { UIPasteboard.general.string = c.text }
    func hasPrimaryClip() -> Bool { UIPasteboard.general.hasStrings }
    func getPrimaryClip() -> ClipData? { UIPasteboard.general.string.map { ClipData("", $0) } }
}

final class Intent {
    static let ACTION_VIEW = "android.intent.action.VIEW"
    static let ACTION_SEND = "android.intent.action.SEND"
    static let ACTION_GET_CONTENT = "android.intent.action.GET_CONTENT"
    static let ACTION_OPEN_DOCUMENT = "android.intent.action.OPEN_DOCUMENT"
    static let ACTION_PICK = "android.intent.action.PICK"
    static let ACTION_MAIN = "android.intent.action.MAIN"
    static let CATEGORY_OPENABLE = "android.intent.category.OPENABLE"
    static let CATEGORY_DEFAULT = "android.intent.category.DEFAULT"
    static let EXTRA_TEXT = "android.intent.extra.TEXT"
    static let EXTRA_SUBJECT = "android.intent.extra.SUBJECT"
    static let EXTRA_STREAM = "android.intent.extra.STREAM"
    static let FLAG_ACTIVITY_NEW_TASK = 0x10000000
    static let FLAG_ACTIVITY_CLEAR_TOP = 0x04000000
    static let FLAG_ACTIVITY_CLEAR_TASK = 0x00008000

    private(set) var cls: Activity.Type?
    private var action: String?
    private var data: Uri?
    private var type: String?
    private var extras: [String: Any] = [:]
    private var categories: [String] = []
    private var component: ComponentName?
    private var flags = 0

    init() {}
    init(_ cls: Activity.Type) { self.cls = cls }
    init(_ action: String) { self.action = action }
    init(_ action: String, _ uri: Uri?) { self.action = action; data = uri }

    @discardableResult func putExtra(_ k: String, _ v: Int) -> Intent { extras[k] = v; return self }
    @discardableResult func putExtra(_ k: String, _ v: String?) -> Intent { extras[k] = v; return self }
    @discardableResult func putExtra(_ k: String, _ v: Bool) -> Intent { extras[k] = v; return self }
    @discardableResult func putExtra(_ k: String, _ v: CGFloat) -> Intent { extras[k] = v; return self }
    @discardableResult func putExtra(_ k: String, _ v: Double) -> Intent { extras[k] = CGFloat(v); return self }
    @discardableResult func putExtra(_ k: String, _ v: [String]) -> Intent { extras[k] = v; return self }
    @discardableResult func putExtra(_ k: String, _ v: [Int]) -> Intent { extras[k] = v; return self }
    @discardableResult func putStringArrayListExtra(_ k: String, _ v: [String]) -> Intent { extras[k] = v; return self }
    func getIntExtra(_ k: String, _ def: Int) -> Int { extras[k] as? Int ?? def }
    func getLongExtra(_ k: String, _ def: Int) -> Int { extras[k] as? Int ?? def }
    func getFloatExtra(_ k: String, _ def: CGFloat) -> CGFloat { extras[k] as? CGFloat ?? def }
    func getDoubleExtra(_ k: String, _ def: Double) -> Double { (extras[k] as? CGFloat).map { Double($0) } ?? def }
    func getBooleanExtra(_ k: String, _ def: Bool) -> Bool { extras[k] as? Bool ?? def }
    func getStringExtra(_ k: String) -> String? { extras[k] as? String }
    func getStringArrayListExtra(_ k: String) -> [String]? { extras[k] as? [String] }
    func getIntArrayExtra(_ k: String) -> [Int]? { extras[k] as? [Int] }
    func hasExtra(_ k: String) -> Bool { extras[k] != nil }

    @discardableResult func setAction(_ a: String?) -> Intent { action = a; return self }
    func getAction() -> String? { action }
    @discardableResult func setData(_ u: Uri?) -> Intent { data = u; return self }
    func getData() -> Uri? { data }
    @discardableResult func setType(_ t: String?) -> Intent { type = t; return self }
    func getType() -> String? { type }
    @discardableResult func setDataAndType(_ u: Uri?, _ t: String?) -> Intent { data = u; type = t; return self }
    @discardableResult func addCategory(_ c: String) -> Intent { categories.append(c); return self }
    @discardableResult func setComponent(_ c: ComponentName?) -> Intent { component = c; return self }
    @discardableResult func setPackage(_ p: String?) -> Intent { self }
    @discardableResult func setClass(_ c: Activity.Type) -> Intent { cls = c; return self }
    @discardableResult func addFlags(_ f: Int) -> Intent { flags |= f; return self }
    @discardableResult func setFlags(_ f: Int) -> Intent { flags = f; return self }
    func getComponent() -> ComponentName? { component }
}

// MARK: - Window

enum WindowManager {
    final class LayoutParams {
        static let MATCH_PARENT = -1, WRAP_CONTENT = -2
        static let FLAG_DIM_BEHIND = 0x2
        static let FLAG_KEEP_SCREEN_ON = 0x80
        static let FLAG_LAYOUT_NO_LIMITS = 0x200
        static let FLAG_FULLSCREEN = 0x400
        static let FLAG_TRANSLUCENT_STATUS = 0x04000000
        static let FLAG_TRANSLUCENT_NAVIGATION = 0x08000000
        static let FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS = 0x80000000
        static let SOFT_INPUT_STATE_UNSPECIFIED = 0
        static let SOFT_INPUT_STATE_HIDDEN = 2
        static let SOFT_INPUT_STATE_ALWAYS_HIDDEN = 3
        static let SOFT_INPUT_STATE_VISIBLE = 4
        static let SOFT_INPUT_STATE_ALWAYS_VISIBLE = 5
        static let SOFT_INPUT_ADJUST_RESIZE = 0x10
        static let SOFT_INPUT_ADJUST_PAN = 0x20
        static let SOFT_INPUT_ADJUST_NOTHING = 0x30
        var width = -2
        var height = -2
        var gravity = 0
        var x = 0, y = 0
        var dimAmount: CGFloat = 0.6
        /// Android'deki gibi ekran genişliğinin oranı
        var horizontalMargin: CGFloat = 0
        var verticalMargin: CGFloat = 0
        var flags = 0
        var softInputMode = 0
        var windowAnimations = 0
        init() {}
    }
}

/// Pencere kök görünümü; `sys` sistemin eklediği dolgu (klavye, alt sayfada ev çubuğu).
final class DecorView: FrameLayout {
    var sys = AWPad(l: 0, t: 0, r: 0, b: 0)
    override func pad() -> AWPad {
        let p = super.pad()
        return AWPad(l: p.l + sys.l, t: p.t + sys.t, r: p.r + sys.r, b: p.b + sys.b)
    }
}

final class Window {
    let decor = DecorView()
    fileprivate(set) var attrs = WindowManager.LayoutParams()
    fileprivate(set) var statusBarColor: Int?
    fileprivate(set) var navBarColor: Int?
    weak var activity: Activity?
    weak var dialog: Dialog?

    init() {}

    func setBackgroundDrawable(_ d: Drawable?) { decor.setBackground(d) }
    func setBackgroundDrawableResource(_ r: Int) { if r == 0 { decor.setBackground(nil) } }
    func setGravity(_ g: Int) { attrs.gravity = g; changed() }
    func setLayout(_ w: Int, _ h: Int) { attrs.width = w; attrs.height = h; changed() }
    func setDimAmount(_ a: CGFloat) { attrs.dimAmount = a; changed() }
    func setWindowAnimations(_ a: Int) { attrs.windowAnimations = a }
    func getAttributes() -> WindowManager.LayoutParams { attrs }
    func setAttributes(_ a: WindowManager.LayoutParams) { attrs = a; changed() }
    func getDecorView() -> View { decor }
    func peekDecorView() -> View? { decor }
    func setStatusBarColor(_ c: Int) { statusBarColor = c; activity?.setNeedsStatusBarAppearanceUpdate() }
    func getStatusBarColor() -> Int { statusBarColor ?? 0 }
    func setNavigationBarColor(_ c: Int) { navBarColor = c }
    func setNavigationBarContrastEnforced(_ b: Bool) {}
    func setStatusBarContrastEnforced(_ b: Bool) {}
    func setDecorFitsSystemWindows(_ b: Bool) {}
    func addFlags(_ f: Int) { attrs.flags |= f; applyFlags() }
    func clearFlags(_ f: Int) { attrs.flags &= ~f; applyFlags() }
    func setFlags(_ f: Int, _ mask: Int) { attrs.flags = (attrs.flags & ~mask) | (f & mask); applyFlags() }
    func setSoftInputMode(_ m: Int) { attrs.softInputMode = m }

    fileprivate func applyFlags() {
        UIApplication.shared.isIdleTimerDisabled = attrs.flags & WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON != 0
    }
    fileprivate func changed() { dialog?.host?.setNeedsLayout() }
}

// MARK: - Activity

class Activity: UIViewController {
    let RESULT_OK = -1, RESULT_CANCELED = 0, RESULT_FIRST_USER = 1
    let CLIPBOARD_SERVICE = "clipboard", VIBRATOR_SERVICE = "vibrator", INPUT_METHOD_SERVICE = "input_method"
    let MODE_PRIVATE = 0

    private enum St { case initial, created, started, resumed, stopped, destroyed }
    private let win = Window()
    private var intentV = Intent()
    private var st = St.initial
    private var finishingV = false
    private var pendingFinish = false
    private var onScreen = false
    private var appeared = false
    private var resultCode = 0
    private var resultData: Intent?
    fileprivate var requestCodeV = -1
    fileprivate weak var caller: Activity?
    fileprivate var dialogs: [Dialog] = []
    private var observers: [NSObjectProtocol] = []
    private var picker: AnyObject?

    required init() {
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen
        win.activity = self
    }
    required init?(coder: NSCoder) { fatalError("Activity init(coder:) desteklenmez") }

    // MARK: Android yaşam döngüsü (alt sınıflar ezer; super çağrısı serbest)
    func onCreate(_ b: Bundle?) {}
    func onStart() {}
    func onRestart() {}
    func onResume() {}
    func onPause() {}
    func onStop() {}
    func onDestroy() {}
    func onBackPressed() { finish() }
    func onActivityResult(_ rc: Int, _ res: Int, _ d: Intent?) {}
    func onRequestPermissionsResult(_ rc: Int, _ p: [String], _ g: [Int]) {}

    // MARK: UIKit bağlantısı

    override func loadView() { view = win.decor }

    override func viewDidLoad() {
        super.viewDidLoad()
        win.decor.setBackground(ColorDrawable(Ui.BG))
        let edgePan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(awEdgePan(_:)))
        edgePan.edges = .left
        view.addGestureRecognizer(edgePan)
        let nc = NotificationCenter.default
        observers.append(nc.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            guard let s = self, s.onScreen else { return }
            s.toStopped()
        })
        observers.append(nc.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in
            guard let s = self, s.onScreen else { return }
            s.toStarted()
        })
        observers.append(nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let s = self, s.onScreen, s.presentedViewController == nil || s.presentedViewController?.isBeingDismissed == true else { return }
            s.toResumed()
        })
        observers.append(nc.addObserver(forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main) { [weak self] n in
            self?.awKeyboard(n)
        })
        st = .created
        onCreate(nil)
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        toStarted()
    }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        onScreen = true
        appeared = true
        if pendingFinish { pendingFinish = false; finish(); return }
        if UIApplication.shared.applicationState != .background { toResumed() }
    }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        toPaused()
    }
    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        onScreen = false
        toStopped()
    }

    private func toStarted() {
        switch st {
        case .created: st = .started; onStart()
        case .stopped: st = .started; onRestart(); onStart()
        default: break
        }
    }
    private func toResumed() {
        toStarted()
        if st == .started { st = .resumed; onResume() }
    }
    private func toPaused() {
        if st == .resumed { st = .started; onPause() }
    }
    private func toStopped() {
        toPaused()
        if st == .started { st = .stopped; onStop() }
    }
    fileprivate func toDestroyed() {
        toStopped()
        if st == .destroyed || st == .initial { return }
        st = .destroyed
        for d in dialogs { d.dismiss() }
        dialogs.removeAll()
        onDestroy()
        observers.forEach { NotificationCenter.default.removeObserver($0) }
        observers.removeAll()
        if win.attrs.flags & WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON != 0 {
            UIApplication.shared.isIdleTimerDisabled = false
        }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        if let c = win.statusBarColor, Color.alpha(c) > 0 { return Theme.lum(c) > 0.5 ? .darkContent : .lightContent }
        return Theme.dark ? .lightContent : .darkContent
    }

    @objc private func awEdgePan(_ g: UIScreenEdgePanGestureRecognizer) {
        guard g.state == .ended, g.translation(in: view).x > 60 else { return }
        if let d = dialogs.last(where: { $0.isShowing() }) { d.backPressed(); return }
        onBackPressed()
    }

    private func awKeyboard(_ n: Notification) {
        guard onScreen, let end = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue else { return }
        let d = win.decor
        let r = d.convert(end, from: nil)
        var b = jround(max(0, d.bounds.maxY - r.minY))
        if b > 0 && !awHasFirstResponder(d) { b = 0 }
        if d.sys.b == b { return }
        d.sys.b = b
        d.requestLayout()
        let dur = (n.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
        UIView.animate(withDuration: dur, delay: 0, options: [.beginFromCurrentState]) { d.layoutIfNeeded() }
    }

    // MARK: Android Activity API

    func setContentView(_ v: UIView) {
        win.decor.removeAllViews()
        win.decor.addView(v, FrameLayout.LayoutParams(-1, -1))
    }
    func setContentView(_ v: UIView, _ lp: ViewGroup.LayoutParams) {
        win.decor.removeAllViews()
        win.decor.addView(v, lp)
    }
    func getWindow() -> Window { win }
    func getIntent() -> Intent { intentV }
    func setIntent(_ i: Intent) { intentV = i }
    func getResources() -> Resources { Resources.shared }
    func getPackageName() -> String { Bundle.main.bundleIdentifier ?? "com.pawlet.islandpet" }
    func getContentResolver() -> ContentResolver { ContentResolver.shared }
    func getSystemService(_ name: String) -> AnyObject? {
        name == CLIPBOARD_SERVICE ? ClipboardManager.shared : nil
    }
    func isFinishing() -> Bool { finishingV }
    func isDestroyed() -> Bool { st == .destroyed }
    func setResult(_ code: Int) { resultCode = code }
    func setResult(_ code: Int, _ data: Intent?) { resultCode = code; resultData = data }
    func runOnUiThread(_ f: @escaping () -> Void) {
        if Thread.isMainThread { f() } else { DispatchQueue.main.async(execute: f) }
    }
    func runOnUiThread(_ r: Runnable) { runOnUiThread { r.run() } }

    func startActivity(_ i: Intent) { launch(i, -1) }
    /// Swift kısa yolu: `startActivity(GameActivity(g))`
    func startActivity(_ a: Activity) {
        a.caller = self
        presentOnTop(a)
    }
    func startActivityForResult(_ i: Intent, _ rc: Int) { launch(i, rc) }

    func finish() {
        if finishingV || st == .destroyed { return }
        if isBeingPresented || (presentingViewController != nil && !appeared) { pendingFinish = true; return }
        guard let p = presentingViewController else { return }   // kök Activity iOS'ta kapatılamaz
        finishingV = true
        for d in dialogs { d.dismiss() }
        dialogs.removeAll()
        if let c = caller, requestCodeV >= 0 { c.onActivityResult(requestCodeV, resultCode, resultData) }
        p.dismiss(animated: true) { [weak self] in self?.toDestroyed() }
    }

    /// Android recreate: aynı sınıftan yeni örnek oluşturup bunun yerine koyar (tema değişimi).
    func recreate() {
        let n = type(of: self).init()
        n.setIntent(intentV)
        n.caller = caller
        n.requestCodeV = requestCodeV
        for d in dialogs { d.dismiss() }
        dialogs.removeAll()
        if let p = presentingViewController {
            finishingV = true
            p.dismiss(animated: false) { [weak self] in
                self?.toDestroyed()
                p.present(n, animated: false)
            }
        } else if let c = parent as? ActivityContainer {
            c.replace(n)
            toDestroyed()
        } else if let w = view.window, w.rootViewController === self {
            w.rootViewController = n
            toDestroyed()
        }
    }

    fileprivate func presentOnTop(_ vc: UIViewController) {
        var top: UIViewController = view.window?.rootViewController ?? awKeyWindow()?.rootViewController ?? self
        while let p = top.presentedViewController, !p.isBeingDismissed { top = p }
        top.present(vc, animated: true)
    }

    private func launch(_ i: Intent, _ rc: Int) {
        if let cls = i.cls {
            let a = cls.init()
            a.setIntent(i)
            a.caller = self
            a.requestCodeV = rc
            presentOnTop(a)
            return
        }
        let action = i.getAction() ?? ""
        switch action {
        case Intent.ACTION_VIEW:
            if let u = i.getData()?.url { UIApplication.shared.open(u) }
            cancelled(rc)
        case Settings.ACTION_SETTINGS, Settings.ACTION_ACCESSIBILITY_SETTINGS,
             Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Settings.ACTION_APP_NOTIFICATION_SETTINGS:
            if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
            cancelled(rc)
        case Intent.ACTION_GET_CONTENT, Intent.ACTION_PICK, Intent.ACTION_OPEN_DOCUMENT:
            if (i.getType() ?? "").hasPrefix("image/") { pickImage(rc) } else { pickDocument(rc) }
        case Intent.ACTION_SEND:
            let text = i.getStringExtra(Intent.EXTRA_TEXT) ?? ""
            let vc = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            vc.popoverPresentationController?.sourceView = view
            presentOnTop(vc)
            cancelled(rc)
        default:
            // RecognizerIntent ve bilinmeyen eylemler: sonuç iptal
            cancelled(rc)
        }
    }

    private func cancelled(_ rc: Int) {
        guard rc >= 0 else { return }
        DispatchQueue.main.async { [weak self] in
            guard let s = self else { return }
            s.onActivityResult(rc, s.RESULT_CANCELED, nil)
        }
    }

    private func pickImage(_ rc: Int) {
        var cfg = PHPickerConfiguration()
        cfg.filter = .images
        cfg.selectionLimit = 1
        let p = PHPickerViewController(configuration: cfg)
        let del = AWPickDelegate(self, rc)
        p.delegate = del
        picker = del
        presentOnTop(p)
    }
    private func pickDocument(_ rc: Int) {
        let p = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true)
        let del = AWPickDelegate(self, rc)
        p.delegate = del
        picker = del
        presentOnTop(p)
    }
    fileprivate func clearPicker() { picker = nil }

    // MARK: İzinler

    func checkSelfPermission(_ p: String) -> Int {
        switch p {
        case Manifest.permission.CAMERA:
            return AVCaptureDevice.authorizationStatus(for: .video) == .authorized ? 0 : -1
        case Manifest.permission.RECORD_AUDIO:
            return AVCaptureDevice.authorizationStatus(for: .audio) == .authorized ? 0 : -1
        default:
            return PackageManager.PERMISSION_GRANTED
        }
    }
    func shouldShowRequestPermissionRationale(_ p: String) -> Bool { false }
    func requestPermissions(_ perms: [String], _ rc: Int) {
        var results = [Int](repeating: PackageManager.PERMISSION_DENIED, count: perms.count)
        let group = DispatchGroup()
        for (i, p) in perms.enumerated() {
            group.enter()
            let done: (Bool) -> Void = { ok in
                DispatchQueue.main.async {
                    results[i] = ok ? PackageManager.PERMISSION_GRANTED : PackageManager.PERMISSION_DENIED
                    group.leave()
                }
            }
            switch p {
            case Manifest.permission.CAMERA: AVCaptureDevice.requestAccess(for: .video, completionHandler: done)
            case Manifest.permission.RECORD_AUDIO: AVCaptureDevice.requestAccess(for: .audio, completionHandler: done)
            case Manifest.permission.POST_NOTIFICATIONS:
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in done(ok) }
            default: done(true)
            }
        }
        group.notify(queue: .main) { [weak self] in self?.onRequestPermissionsResult(rc, perms, results) }
    }

    /// En üstte görünen Activity (diyalog sahibi, Toast).
    static func topActivity() -> Activity? {
        guard let root = awKeyWindow()?.rootViewController else { return nil }
        var vc: UIViewController = root
        while let p = vc.presentedViewController, !p.isBeingDismissed { vc = p }
        func find(_ v: UIViewController) -> Activity? {
            if let a = v as? Activity { return a }
            for c in v.children { if let a = find(c) { return a } }
            return nil
        }
        if let a = find(vc) { return a }
        var p = vc.presentingViewController
        while let x = p { if let a = find(x) { return a }; p = x.presentingViewController }
        return nil
    }
}

func awHasFirstResponder(_ v: UIView) -> Bool {
    if v.isFirstResponder { return true }
    for s in v.subviews where awHasFirstResponder(s) { return true }
    return false
}

func awFirstEditText(_ v: UIView) -> EditText? {
    if let e = v as? EditText, !e.isHidden { return e }
    for s in v.subviews { if let e = awFirstEditText(s) { return e } }
    return nil
}

final class AWPickDelegate: NSObject, PHPickerViewControllerDelegate, UIDocumentPickerDelegate {
    weak var a: Activity?
    let rc: Int
    private var done = false
    init(_ a: Activity, _ rc: Int) { self.a = a; self.rc = rc }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let r = results.first else { deliver(nil); return }
        let prov = r.itemProvider
        let tid = prov.registeredTypeIdentifiers.first { UTType($0)?.conforms(to: .image) ?? false } ?? UTType.image.identifier
        prov.loadFileRepresentation(forTypeIdentifier: tid) { url, _ in
            var out: URL?
            if let url = url {
                let ext = url.pathExtension.isEmpty ? "jpg" : url.pathExtension
                let dst = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "." + ext)
                if (try? FileManager.default.copyItem(at: url, to: dst)) != nil { out = dst }
            }
            DispatchQueue.main.async { self.deliver(out) }
        }
    }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { deliver(urls.first) }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { deliver(nil) }

    private func deliver(_ u: URL?) {
        if done { return }
        done = true
        guard let a = a else { return }
        if let u = u {
            let i = Intent()
            i.setData(Uri.fromFile(u))
            a.onActivityResult(rc, a.RESULT_OK, i)
        } else {
            a.onActivityResult(rc, a.RESULT_CANCELED, nil)
        }
        a.clearPicker()
    }
}

/// Kök Activity'yi tutan kap; recreate() kökte bunun üzerinden yer değiştirir.
final class ActivityContainer: UIViewController {
    private(set) var current: Activity
    init(_ root: Activity) {
        current = root
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) yok") }

    override func viewDidLoad() {
        super.viewDidLoad()
        attach(current)
    }
    private func attach(_ a: Activity) {
        addChild(a)
        a.view.frame = view.bounds
        a.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(a.view)
        a.didMove(toParent: self)
    }
    func replace(_ n: Activity) {
        let old = current
        current = n
        attach(n)
        old.willMove(toParent: nil)
        old.view.removeFromSuperview()
        old.removeFromParent()
        setNeedsStatusBarAppearanceUpdate()
    }
    override var childForStatusBarStyle: UIViewController? { current }
}

// MARK: - Dialog

typealias DialogInterface = Dialog

class Dialog {
    static let BUTTON_POSITIVE = -1, BUTTON_NEGATIVE = -2, BUTTON_NEUTRAL = -3

    let theme: Int
    private let win = Window()
    fileprivate var host: DialogHost?
    private var showingV = false
    private var cancelableV = true
    private var cancelOutside = true
    private var showL: ((DialogInterface) -> Void)?
    private var dismissL: ((DialogInterface) -> Void)?
    private var cancelL: ((DialogInterface) -> Void)?
    private weak var owner: Activity?
    private var created = false

    static func isFullTheme(_ t: Int) -> Bool {
        t == android.R.style.Theme_DeviceDefault_NoActionBar || t == android.R.style.Theme_DeviceDefault_Light_NoActionBar
    }

    init(_ theme: Int) {
        self.theme = theme
        win.dialog = self
        if Dialog.isFullTheme(theme) {
            win.attrs.width = -1
            win.attrs.height = -1
            win.attrs.dimAmount = 0
            win.decor.setBackground(ColorDrawable(Ui.BG))
        } else {
            win.attrs.gravity = Gravity.CENTER
            win.attrs.dimAmount = 0.6
            let g = GradientDrawable()
            g.setColor(Ui.CARD)
            g.setCornerRadius(20)
            win.decor.setBackground(g)
        }
    }
    convenience init() { self.init(android.R.style.Theme_DeviceDefault_Dialog) }

    func setContentView(_ v: UIView) {
        win.decor.removeAllViews()
        win.decor.addView(v, FrameLayout.LayoutParams(-1, -1))
    }
    func setContentView(_ v: UIView, _ lp: ViewGroup.LayoutParams) {
        win.decor.removeAllViews()
        win.decor.addView(v, lp)
    }
    func getWindow() -> Window? { win }
    func setCancelable(_ b: Bool) { cancelableV = b }
    func setCanceledOnTouchOutside(_ b: Bool) { cancelOutside = b; if b { cancelableV = true } }
    func setOnShowListener(_ f: ((DialogInterface) -> Void)?) { showL = f }
    func setOnDismissListener(_ f: ((DialogInterface) -> Void)?) { dismissL = f }
    func setOnCancelListener(_ f: ((DialogInterface) -> Void)?) { cancelL = f }
    func isShowing() -> Bool { showingV }
    func create() { if !created { created = true; onCreateContent() } }
    /// AlertDialog içeriğini ilk gösterimden önce kurar.
    func onCreateContent() {}

    func show() {
        if showingV { return }
        guard let w = awKeyWindow() else { return }
        create()
        showingV = true
        owner = Activity.topActivity()
        owner?.dialogs.append(self)
        let h = DialogHost(self, win)
        host = h
        h.frame = w.bounds
        h.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.addSubview(h)
        showL?(self)
        h.setNeedsLayout()
        h.layoutIfNeeded()
        h.animateIn()
        if win.attrs.softInputMode & 0xF >= WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE {
            DispatchQueue.main.async { [weak self] in
                guard let s = self, s.showingV else { return }
                awFirstEditText(s.win.decor)?.requestFocus()
            }
        }
    }

    func dismiss() {
        guard showingV else { return }
        showingV = false
        owner?.dialogs.removeAll { $0 === self }
        let h = host
        host = nil
        h?.endEditing(true)
        h?.animateOut { h?.removeFromSuperview() }
        dismissL?(self)
    }
    func cancel() {
        guard showingV else { return }
        cancelL?(self)
        dismiss()
    }
    fileprivate func outsideTouched() { if cancelOutside && cancelableV { cancel() } }
    fileprivate func backPressed() { if cancelableV { cancel() } }
}

/// Diyaloğu anahtar pencerede gösteren katman: karartma + pencere kök görünümü.
final class DialogHost: UIView, AWHost {
    let dialog: Dialog
    let win: Window
    private let dim = UIView()
    private var kb: CGFloat = 0

    init(_ d: Dialog, _ w: Window) {
        dialog = d
        win = w
        super.init(frame: .zero)
        dim.backgroundColor = .black
        dim.alpha = 0
        addSubview(dim)
        if w.decor.superview != nil { w.decor.removeFromSuperview() }
        addSubview(w.decor)
        dim.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(awDimTap)))
        NotificationCenter.default.addObserver(self, selector: #selector(awKeyboard(_:)),
                                               name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) yok") }
    deinit { NotificationCenter.default.removeObserver(self) }

    @objc private func awDimTap() { dialog.outsideTouched() }

    @objc private func awKeyboard(_ n: Notification) {
        guard let end = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue else { return }
        let r = convert(end, from: nil)
        var k = max(0, bounds.maxY - r.minY)
        if k > 0 && !awHasFirstResponder(win.decor) { k = 0 }
        if k == kb { return }
        kb = k
        win.decor.requestLayout()
        setNeedsLayout()
        let dur = (n.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
        UIView.animate(withDuration: dur, delay: 0, options: [.beginFromCurrentState]) { self.layoutIfNeeded() }
    }

    private var isFull: Bool { win.attrs.width == -1 && win.attrs.height == -1 && Dialog.isFullTheme(dialog.theme) }
    private var isBottom: Bool { Gravity.v(win.attrs.gravity) == 2 }

    override func layoutSubviews() {
        super.layoutSubviews()
        dim.frame = bounds
        let decor = win.decor
        let a = win.attrs
        let safe = safeAreaInsets
        let W = bounds.width, H = max(0, bounds.height - kb)
        if isFull {
            decor.sys = AWPad(l: 0, t: 0, r: 0, b: 0)
            awMeasure(decor, MeasureSpec.makeMeasureSpec(ji(W), MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(ji(H), MeasureSpec.EXACTLY))
            awLayout(decor, 0, 0, ji(W), ji(H))
            return
        }
        let bottom = isBottom
        let newSys = AWPad(l: 0, t: 0, r: 0, b: bottom && kb == 0 ? jround(safe.bottom) : 0)
        if newSys.b != decor.sys.b { decor.sys = newSys; decor.forceLayout() }
        let hm = a.horizontalMargin * W
        let availW = max(0, W - 2 * hm)
        let ws: Int
        if a.width == -1 { ws = MeasureSpec.makeMeasureSpec(ji(availW), MeasureSpec.EXACTLY) }
        else if a.width >= 0 { ws = MeasureSpec.makeMeasureSpec(min(a.width, ji(availW)), MeasureSpec.EXACTLY) }
        else { ws = MeasureSpec.makeMeasureSpec(ji(min(availW * 0.9, 560)), MeasureSpec.EXACTLY) }
        let topGap = safe.top + 24
        let availH = bottom ? max(0, H - topGap) : max(0, H - topGap - (kb > 0 ? 8 : safe.bottom + 24))
        let hs: Int
        if a.height == -1 { hs = MeasureSpec.makeMeasureSpec(ji(availH), MeasureSpec.EXACTLY) }
        else if a.height >= 0 { hs = MeasureSpec.makeMeasureSpec(min(a.height, ji(availH)), MeasureSpec.EXACTLY) }
        else { hs = MeasureSpec.makeMeasureSpec(ji(availH), MeasureSpec.AT_MOST) }
        awMeasure(decor, ws, hs)
        let dw = decor.getMeasuredWidth(), dh = decor.getMeasuredHeight()
        var x: Int
        switch Gravity.h(a.gravity) {
        case 0 where a.gravity & 0x07 != 0: x = ji(hm)
        case 2: x = ji(W - hm) - dw
        default: x = (ji(W) - dw) / 2
        }
        x += a.x
        var y: Int
        switch Gravity.v(a.gravity) {
        case 2: y = ji(H) - dh
        case 0 where a.gravity & 0x70 != 0: y = ji(topGap)
        default: y = max(ji(topGap), (ji(H) - dh) / 2)
        }
        y += bottom ? -a.y : a.y
        awLayout(decor, x, y, x + dw, y + dh)
    }

    func animateIn() {
        let decor = win.decor
        let slide = isBottom || win.attrs.windowAnimations == android.R.style.Animation_InputMethod
        dim.alpha = 0
        if slide {
            decor.transform = CGAffineTransform(translationX: 0, y: max(decor.bounds.height, 200) + safeAreaInsets.bottom)
        } else {
            decor.alpha = 0
            if !isFull { decor.transform = CGAffineTransform(scaleX: 0.94, y: 0.94) }
        }
        UIView.animate(withDuration: slide ? 0.3 : 0.22, delay: 0, options: [.curveEaseOut, .allowUserInteraction]) {
            self.dim.alpha = self.win.attrs.dimAmount
            decor.alpha = 1
            decor.transform = .identity
        }
    }

    func animateOut(_ done: @escaping () -> Void) {
        isUserInteractionEnabled = false
        let decor = win.decor
        let slide = isBottom || win.attrs.windowAnimations == android.R.style.Animation_InputMethod
        UIView.animate(withDuration: slide ? 0.24 : 0.18, delay: 0, options: [.curveEaseIn, .beginFromCurrentState], animations: {
            self.dim.alpha = 0
            if slide {
                decor.transform = CGAffineTransform(translationX: 0, y: decor.bounds.height + self.safeAreaInsets.bottom)
            } else {
                decor.alpha = 0
            }
        }, completion: { _ in
            decor.transform = .identity
            decor.alpha = 1
            done()
        })
    }
}

// MARK: - AlertDialog

class AlertDialog: Dialog {
    fileprivate var titleV: String?
    fileprivate var messageV: String?
    fileprivate var customView: UIView?
    fileprivate var items: [String]?
    fileprivate var itemsL: ((DialogInterface, Int) -> Void)?
    fileprivate var buttons: [(Int, String, ((DialogInterface, Int) -> Void)?)] = []
    private var buttonViews: [Int: Button] = [:]
    private var listView: ListView?

    func setTitle(_ s: String?) { titleV = s }
    func setMessage(_ s: String?) { messageV = s }
    func setView(_ v: UIView?) { customView = v }
    func setButton(_ which: Int, _ text: String, _ l: ((DialogInterface, Int) -> Void)?) {
        buttons.removeAll { $0.0 == which }
        buttons.append((which, text, l))
    }
    func getButton(_ which: Int) -> Button? { buttonViews[which] }
    func getListView() -> ListView? { listView }

    override func onCreateContent() {
        let panel = LinearLayout()
        panel.setOrientation(LinearLayout.VERTICAL)
        if let t = titleV, !t.isEmpty {
            let tv = TextView()
            tv.setId(android.R.id.title)
            tv.setText(t)
            tv.setTextSize(20)
            tv.setTextColor(Ui.TEXT)
            tv.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
            tv.setPadding(24, 22, 24, 8)
            panel.addView(tv, LinearLayout.LayoutParams(-1, -2))
        }
        if let m = messageV, !m.isEmpty {
            let sv = ScrollView()
            let tv = TextView()
            tv.setId(android.R.id.message)
            tv.setText(m)
            tv.setTextSize(16)
            tv.setTextColor(Ui.SUB)
            tv.setPadding(24, titleV == nil ? 22 : 6, 24, 14)
            sv.addView(tv, FrameLayout.LayoutParams(-1, -2))
            panel.addView(sv, LinearLayout.LayoutParams(-1, -2, 1))
        }
        if let its = items, !its.isEmpty {
            let sv = ScrollView()
            let lv = ListView()
            lv.setId(android.R.id.list)
            lv.setDividerHeight(0)
            lv.pendingRows = {
                its.map { s -> UIView in
                    let r = TextView()
                    r.setId(android.R.id.text1)
                    r.setText(s)
                    r.setTextSize(16)
                    r.setTextColor(Ui.TEXT)
                    r.setGravity(Gravity.CENTER_VERTICAL)
                    r.setPadding(24, 12, 24, 12)
                    r.setMinimumHeight(48)
                    return r
                }
            }
            lv.setOnItemClickListener { [weak self] _, _, pos, _ in
                guard let s = self else { return }
                s.itemsL?(s, pos)
                s.dismiss()
            }
            listView = lv
            sv.addView(lv, FrameLayout.LayoutParams(-1, -2))
            panel.addView(sv, LinearLayout.LayoutParams(-1, -2, 1))
        }
        if let v = customView {
            let fl = FrameLayout()
            fl.setId(android.R.id.custom)
            fl.addView(v, FrameLayout.LayoutParams(-1, -1))
            panel.addView(fl, LinearLayout.LayoutParams(-1, -2, 1))
        }
        if !buttons.isEmpty {
            let bar = LinearLayout()
            bar.setOrientation(LinearLayout.HORIZONTAL)
            bar.setGravity(Gravity.END | Gravity.CENTER_VERTICAL)
            bar.setPadding(12, 4, 12, 8)
            let order = [Dialog.BUTTON_NEUTRAL, Dialog.BUTTON_NEGATIVE, Dialog.BUTTON_POSITIVE]
            for which in order {
                guard let spec = buttons.first(where: { $0.0 == which }) else { continue }
                let b = Button()
                b.setId(which == Dialog.BUTTON_POSITIVE ? android.R.id.button1 : which == Dialog.BUTTON_NEGATIVE ? android.R.id.button2 : android.R.id.button3)
                b.setText(spec.1)
                b.setTextColor(Ui.ACC)
                let l = spec.2
                b.setOnClickListener { [weak self] in
                    guard let s = self else { return }
                    l?(s, which)
                    s.dismiss()
                }
                bar.addView(b)
                buttonViews[which] = b
                if which == Dialog.BUTTON_NEUTRAL { bar.addView(View(), LinearLayout.LayoutParams(0, 1, 1)) }
            }
            panel.addView(bar, LinearLayout.LayoutParams(-1, -2))
        }
        setContentView(panel)
    }

    /// Java: new AlertDialog.Builder(ctx, theme). Sheet bu sınıftan türer ve create()'i ezer.
    class Builder {
        let theme: Int
        private var title: String?
        private var message: String?
        private var view: UIView?
        private var items: [String]?
        private var itemsL: ((DialogInterface, Int) -> Void)?
        private var buttons: [(Int, String, ((DialogInterface, Int) -> Void)?)] = []
        private var cancelable = true
        private var dismissL: ((DialogInterface) -> Void)?
        private var cancelL: ((DialogInterface) -> Void)?

        init(_ theme: Int) { self.theme = theme }
        convenience init() { self.init(android.R.style.Theme_DeviceDefault_Dialog_Alert) }

        @discardableResult func setTitle(_ s: String?) -> AlertDialog.Builder { title = s; return self }
        @discardableResult func setMessage(_ s: String?) -> AlertDialog.Builder { message = s; return self }
        @discardableResult func setView(_ v: UIView?) -> AlertDialog.Builder { view = v; return self }
        @discardableResult func setItems(_ its: [String], _ l: ((DialogInterface, Int) -> Void)?) -> AlertDialog.Builder {
            items = its; itemsL = l; return self
        }
        @discardableResult func setPositiveButton(_ s: String, _ l: ((DialogInterface, Int) -> Void)?) -> AlertDialog.Builder {
            put(Dialog.BUTTON_POSITIVE, s, l)
        }
        @discardableResult func setNegativeButton(_ s: String, _ l: ((DialogInterface, Int) -> Void)?) -> AlertDialog.Builder {
            put(Dialog.BUTTON_NEGATIVE, s, l)
        }
        @discardableResult func setNeutralButton(_ s: String, _ l: ((DialogInterface, Int) -> Void)?) -> AlertDialog.Builder {
            put(Dialog.BUTTON_NEUTRAL, s, l)
        }
        private func put(_ w: Int, _ s: String, _ l: ((DialogInterface, Int) -> Void)?) -> AlertDialog.Builder {
            buttons.removeAll { $0.0 == w }
            buttons.append((w, s, l))
            return self
        }
        @discardableResult func setCancelable(_ b: Bool) -> AlertDialog.Builder { cancelable = b; return self }
        @discardableResult func setOnDismissListener(_ f: ((DialogInterface) -> Void)?) -> AlertDialog.Builder { dismissL = f; return self }
        @discardableResult func setOnCancelListener(_ f: ((DialogInterface) -> Void)?) -> AlertDialog.Builder { cancelL = f; return self }

        func create() -> AlertDialog {
            let d = AlertDialog(theme)
            d.titleV = title
            d.messageV = message
            d.customView = view
            d.items = items
            d.itemsL = itemsL
            d.buttons = buttons
            d.setCancelable(cancelable)
            d.setCanceledOnTouchOutside(cancelable)
            d.setOnDismissListener(dismissL)
            d.setOnCancelListener(cancelL)
            d.create()
            return d
        }
        @discardableResult func show() -> AlertDialog {
            let d = create()
            d.show()
            return d
        }
    }
}

// MARK: - Toast

final class Toast {
    static let LENGTH_SHORT = 0, LENGTH_LONG = 1
    private static weak var current: UIView?
    private let text: String
    private let length: Int
    private weak var pill: UIView?

    init(_ text: String, _ length: Int) { self.text = text; self.length = length }
    static func makeText(_ s: String, _ length: Int) -> Toast { Toast(s, length) }
    func setGravity(_ g: Int, _ x: Int, _ y: Int) {}

    func show() {
        if !Thread.isMainThread { DispatchQueue.main.async { self.show() }; return }
        guard let w = awKeyWindow() else { return }
        Toast.current?.removeFromSuperview()
        let box = UIView()
        box.backgroundColor = UIColor(white: 0.18, alpha: 0.94)
        box.layer.cornerRadius = 18
        box.isUserInteractionEnabled = false
        let l = UILabel()
        l.text = text
        l.textColor = .white
        l.font = .systemFont(ofSize: 14)
        l.numberOfLines = 0
        l.textAlignment = .center
        box.addSubview(l)
        let maxW = min(w.bounds.width - 64, 420)
        let s = l.sizeThatFits(CGSize(width: maxW - 32, height: .greatestFiniteMagnitude))
        let bw = ceil(s.width) + 32, bh = ceil(s.height) + 20
        box.frame = CGRect(x: (w.bounds.width - bw) / 2, y: w.bounds.height - w.safeAreaInsets.bottom - 72 - bh, width: bw, height: bh)
        l.frame = CGRect(x: 16, y: 10, width: ceil(s.width), height: ceil(s.height))
        box.alpha = 0
        w.addSubview(box)
        Toast.current = box
        pill = box
        UIView.animate(withDuration: 0.2) { box.alpha = 1 }
        let dur: Double = length == Toast.LENGTH_LONG ? 3.5 : 2.0
        DispatchQueue.main.asyncAfter(deadline: .now() + dur) {
            UIView.animate(withDuration: 0.25, animations: { box.alpha = 0 }, completion: { _ in box.removeFromSuperview() })
        }
    }
    func cancel() { pill?.removeFromSuperview() }
}
