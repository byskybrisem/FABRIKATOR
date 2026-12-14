import UIKit
import AVFoundation
import CoreVideo

/// CameraActivity.java: gerçek kamera görüntüsü üzerinde iskelet, açı ve tekrar analizi. Kare kaydedilmez; analiz cihazda.
/// iOS farkları:
/// - CameraX + MediaPipe Pose Landmarker → AVCaptureSession + Vision (PoseModel.detect). LifecycleOwner yok:
///   oturum onStart'ta başlar, onStop'ta durur, onDestroy'da kapanır (CameraX bindToLifecycle karşılığı).
/// - Analiz kareleri dik (videoRotationAngle 90) ve aynalanmamış gelir; önizleme katmanı ön kamerayı kendisi aynalar,
///   Overlay de Java'daki gibi `mirror` ile x'i çevirir. Görüntü .resizeAspectFill = PreviewView FILL_CENTER.
/// - Kare işleyici ayrı sınıf (CamSink, ana aktöre bağlı değil); sonuç ana kuyrukta Overlay.set'e verilir.
/// - Java'da `provider` ProcessCameraProvider idi; burada AVCaptureSession. `exec` ExecutorService → DispatchQueue.
final class CameraActivity: Activity {
    var preview: PreviewView!
    var overlay: Overlay!
    var hud: TextView!
    var status: TextView!
    var front = true
    var ex = 0
    var exec: DispatchQueue?
    var provider: AVCaptureSession?
    var sink: CamSink?
    let h = Handler()
    let counter = Body.Counter()
    var formBox: FrameLayout!
    var formAt = 0, formShown = 0
    var formMsg: String?

    override func onCreate(_ b: Bundle?) {
        super.onCreate(b); Ui.init_()
        ex = getIntent().getIntExtra("ex", Sport.active)
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); getWindow().setStatusBarColor(0xFF000000); getWindow().setNavigationBarColor(0xFF000000)
        let root = FrameLayout(); root.setBackgroundColor(0xFF000000)
        preview = PreviewView(); root.addView(preview, FrameLayout.LayoutParams(-1, -1))
        overlay = Overlay(self); root.addView(overlay, FrameLayout.LayoutParams(-1, -1))
        hud = Ui.text("", 16, 0xFFFFFFFF, true); hud.setBackground(Ui.bg(0x99000000, 0, 14)); hud.setPadding(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(8))
        let hl = FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START); hl.setMargins(Ui.dp(12), Ui.dp(36), Ui.dp(12), 0); root.addView(hud, hl)
        status = Ui.text("Kamera açılıyor…", 14, 0xFFFFFFFF, false); status.setBackground(Ui.bg(0x99000000, 0, 14)); status.setPadding(Ui.dp(14), Ui.dp(8), Ui.dp(14), Ui.dp(8))
        let sl = FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL); sl.bottomMargin = Ui.dp(96); root.addView(status, sl)
        formBox = FrameLayout(); let fl = FrameLayout.LayoutParams(Ui.dp(210), -2, Gravity.TOP | Gravity.END); fl.setMargins(0, Ui.dp(90), Ui.dp(10), 0); root.addView(formBox, fl)
        let bar = Ui.row(); bar.setGravity(Gravity.CENTER)
        bar.addView(chip("🔄 Kamera", { [weak self] in
            guard let s = self else { return }
            s.front = !s.front; s.counter.reset(); s.bind()
        }))
        if FormArt.has(ex) {
            bar.addView(chip("📐 Form", { [weak self] in
                guard let s = self else { return }
                s.showForm(s.formBox.getChildCount() > 0 ? "" : nil)
            }))
        }
        bar.addView(chip("✕ Kapat", { [weak self] in self?.finish() }))
        let bl = FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM); bl.bottomMargin = Ui.dp(28); root.addView(bar, bl)
        setContentView(root)
        if checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED {
            // iOS: Activity ekrana gelmeden diyalog açılmasın diye bir sonraki turda gösterilir
            h.post { [weak self] in
                guard let s = self else { return }
                Sheet().setTitle("Kamera izni").setMessage("Hareketini analiz etmek için kamera gerekiyor. Görüntü cihazında işlenir, kaydedilmez ve hiçbir yere gönderilmez.")
                    .setPositiveButton("İzin ver", { _, _ in s.requestPermissions([Manifest.permission.CAMERA], 7) })
                    .setNegativeButton("Vazgeç", { _, _ in s.finish() }).setCancelable(false).show()
            }
        } else { start() }
    }

    func chip(_ s: String, _ r: @escaping () -> Void) -> TextView {
        let t = Ui.text(s, 15, 0xFFFFFFFF, true); t.setBackground(Ui.bg(0xAA000000, 0x55FFFFFF, 20)); t.setPadding(Ui.dp(18), Ui.dp(10), Ui.dp(18), Ui.dp(10)); t.setOnClickListener { r() }
        let lp = LinearLayout.LayoutParams(-2, -2); lp.setMargins(Ui.dp(8), 0, Ui.dp(8), 0); t.setLayoutParams(lp); return t
    }

    override func onRequestPermissionsResult(_ rc: Int, _ p: [String], _ g: [Int]) {
        if rc == 7 && g.count > 0 && g[0] == PackageManager.PERMISSION_GRANTED { start() }
        else { Toast.makeText("Kamera izni verilmedi", Toast.LENGTH_SHORT).show(); finish() }
    }

    override func onStart() {
        super.onStart()
        if let s = provider, let q = exec { q.async { if !s.isRunning { s.startRunning() } } }
    }

    var camT = 0
    lazy var camTick: Runnable = Runnable { [weak self] in
        guard let s = self else { return }
        if s.camT > 0 && !Tier.paid() {
            let used = (JSys.currentTimeMillis() - s.camT) / 1000
            if Tier.left("cam") - used <= 0 {
                Toast.makeText("Bugünkü kamera süren doldu. Yarın yenilenir 🌙 Pro ile sınırsız devam edebilirsin.", Toast.LENGTH_LONG).show(); s.finish(); return
            }
        }
        s.h.postDelayed(s.camTick, 15000)
    }

    override func onResume() { super.onResume(); camT = JSys.currentTimeMillis(); h.removeCallbacks(camTick); h.postDelayed(camTick, 15000) }
    override func onPause() {
        h.removeCallbacks(camTick)
        if camT > 0 { Tier.add("cam", (JSys.currentTimeMillis() - camT) / 1000); camT = 0 }
        super.onPause()
    }
    override func onStop() {
        if let s = provider, let q = exec { q.async { if s.isRunning { s.stopRunning() } } }
        super.onStop()
    }
    override func onDestroy() {
        if let s = provider, let q = exec { q.async { s.stopRunning() } }
        provider = nil; sink = nil
        super.onDestroy()
    }

    /// yanlış form sürerse doğru formun canlı çizimini gösterir; "" verilirse kapatır
    func showForm(_ fault: String?) {
        formBox.removeAllViews(); if fault == "" { formShown = 0; return }; if !FormArt.has(ex) { return }
        formBox.addView(FormArt.card(ex, fault)); formShown = JSys.currentTimeMillis()
    }

    func start() {
        if !PoseModel.ready() { status.setText("Model yok. Spor sekmesinden indir."); return }
        exec = DispatchQueue(label: "pawlet.camera")
        sink = CamSink(self)
        bind()
    }

    static func camera(_ pos: AVCaptureDevice.Position) -> AVCaptureDevice? {
        AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: pos)
    }

    func bind() {
        guard let q = exec, let sk = sink else { return }
        let old = provider; provider = nil
        if let o = old { q.async { o.stopRunning() } }
        var dev = CameraActivity.camera(front ? .front : .back)
        if dev == nil { front = !front; dev = CameraActivity.camera(front ? .front : .back) }
        guard let d = dev else { status.setText("Kamera açılamadı: kamera bulunamadı"); return }
        do {
            let input = try AVCaptureDeviceInput(device: d)
            let s = AVCaptureSession()
            s.beginConfiguration()
            if s.canSetSessionPreset(.hd1280x720) { s.sessionPreset = .hd1280x720 }
            if s.canAddInput(input) { s.addInput(input) }
            let out = AVCaptureVideoDataOutput()
            out.alwaysDiscardsLateVideoFrames = true   // STRATEGY_KEEP_ONLY_LATEST
            out.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32BGRA)]
            out.setSampleBufferDelegate(sk, queue: q)
            if s.canAddOutput(out) { s.addOutput(out) }
            if let c = out.connection(with: .video) {
                if c.isVideoRotationAngleSupported(90) { c.videoRotationAngle = 90 }
                if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = false }
            }
            s.commitConfiguration()
            let pl = preview.pl
            pl.videoGravity = .resizeAspectFill
            pl.session = s
            if let pc = pl.connection, pc.isVideoRotationAngleSupported(90) { pc.videoRotationAngle = 90 }
            overlay.mirror = front
            provider = s
            q.async { s.startRunning() }
            status.setText("Tüm vücudun kadraja girecek şekilde geri çekil")
        } catch {
            status.setText("Kamera açılamadı: " + error.localizedDescription)
        }
    }

    /// AVCaptureSession önizlemesi (CameraX PreviewView karşılığı)
    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var pl: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }

    /// iskelet ve açı çizimi; koordinatlar önizlemenin FILL_CENTER (aspectFill) dönüşümüyle eşlenir
    final class Overlay: CanvasView {
        weak var a: CameraActivity?
        let fig = Figure()
        var imgW = 480, imgH = 640
        var mirror = true
        var poses: [[[CGFloat]]] = []
        var sel = 0
        var selX: CGFloat = -1, selY: CGFloat = -1
        let ln = Paint(Paint.ANTI_ALIAS_FLAG), dot = Paint(Paint.ANTI_ALIAS_FLAG), txt = Paint(Paint.ANTI_ALIAS_FLAG), bg = Paint(Paint.ANTI_ALIAS_FLAG)
        var lastEval: Body.Eval?

        init(_ a: CameraActivity) {
            self.a = a
            super.init(frame: .zero)
            ln.setStrokeWidth(CGFloat(Ui.dp(4))); ln.setStrokeCap(.ROUND); txt.setTextSize(CGFloat(Ui.dp(14))); txt.setFakeBoldText(true); bg.setColor(0xAA000000)
        }
        required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

        func s() -> CGFloat { max(CGFloat(getWidth()) / CGFloat(imgW), CGFloat(getHeight()) / CGFloat(imgH)) }
        func X(_ nx: CGFloat) -> CGFloat {
            let v = (mirror ? 1 - nx : nx) * CGFloat(imgW)
            return (CGFloat(getWidth()) - CGFloat(imgW) * s()) / 2 + v * s()
        }
        func Y(_ ny: CGFloat) -> CGFloat { (CGFloat(getHeight()) - CGFloat(imgH) * s()) / 2 + ny * CGFloat(imgH) * s() }

        func set(_ p: [[[CGFloat]]]) {
            guard let a = a else { return }
            poses = p
            if p.count > 1 && selX >= 0 {
                var best: CGFloat = 1e9
                for i in 0..<p.count {
                    let dx = Body.cx(p[i]) - selX, dy = Body.cy(p[i]) - selY, d = dx * dx + dy * dy
                    if d < best { best = d; sel = i }
                }
            } else if sel >= p.count { sel = 0 }
            let cur: [[CGFloat]]? = p.isEmpty ? nil : p[sel]
            if let c = cur { selX = Body.cx(c); selY = Body.cy(c) }
            let ev: Body.Eval? = cur.map { Body.eval(a.ex, $0, imgW, imgH, a.counter) }
            if let c = cur {
                if !Body.reliable(c) { a.status.setText("Eklemler net görünmüyor · ışığı ve kadrajı kontrol et") }
                else {
                    let who = p.count > 1 ? "\(p.count) kişi · takip için dokun · " : ""
                    a.status.setText(who + (ev?.msg ?? "Takip ediliyor"))
                }
            } else { a.status.setText("Kişi algılanmadı · kadraja gir") }
            if let e = ev, e.rep {
                if Sport.active == a.ex { Sport.rep() }
                Coach.say(String(Sport.active == a.ex ? Sport.reps : a.counter.reps), Voice.HEYECAN)
            } else if let e = ev, let m = e.msg, let c = cur, Body.reliable(c), e.warn() {
                Coach.hint(m)
                let n = JSys.currentTimeMillis()
                if a.formAt == 0 { a.formAt = n }
                if n - a.formAt > 1200 && n - a.formShown > 4000 { a.showForm(m) }
            } else { a.formAt = 0 }
            if a.formShown > 0 && JSys.currentTimeMillis() - a.formShown > 6000 && a.formAt == 0 { a.formBox.removeAllViews(); a.formShown = 0 }
            let nm = a.ex >= 0 && a.ex < Sport.NAME.count ? Sport.NAME[a.ex] : "Serbest"
            let reps = Sport.active == a.ex ? Sport.reps : a.counter.reps
            var t = nm
            if Sport.active >= 0 { t += " · " + Sport.fmt(Sport.elapsed()) }
            if Body.counts(a.ex) { t += " · \(reps) tekrar" }
            if a.ex == 3 { t += " · Doğru form: \(a.counter.holdMs / 1000) sn" }
            a.hud.setText(t)
            lastEval = ev; invalidate()
        }

        override func onTouchEvent(_ e: MotionEvent) -> Bool {
            if e.getAction() == MotionEvent.ACTION_UP && poses.count > 1 {
                var best: CGFloat = 1e9
                for i in 0..<poses.count {
                    let q = poses[i]
                    let dx = X(Body.cx(q)) - e.getX(), dy = Y(Body.cy(q)) - e.getY(), d = dx * dx + dy * dy
                    if d < best { best = d; sel = i }
                }
                selX = Body.cx(poses[sel]); selY = Body.cy(poses[sel]); a?.counter.reset(); invalidate()
            }
            return true
        }

        override func onDraw(_ c: Canvas) {
            for k in 0..<poses.count {
                let p = poses[k]; let me = k == sel
                do {
                    let n = p.count
                    var fx = [CGFloat](repeating: 0, count: n), fy = [CGFloat](repeating: 0, count: n), fv = [CGFloat](repeating: 0, count: n)
                    for i in 0..<n { fx[i] = X(p[i][0]); fy[i] = Y(p[i][1]); fv[i] = p[i][2] }
                    let warn = lastEval?.warn() ?? false
                    let tint = me && warn ? 0xFFE57373 : 0xFFF28C38
                    fig.pose(c, fx, fy, fv, me ? tint : 0xFFFFFFFF, me)
                }
                if !me { continue }
                for j in 0..<Body.ANG.count {
                    let t = Body.ANG[j]
                    let col: Int
                    let s: String
                    if !Body.ok(p, t) { col = 0xFF9E9E9E; s = "—" }
                    else {
                        let ang = Body.angle(p, t[0], t[1], t[2], imgW, imgH)
                        s = "\(jround(ang))°"; col = lastEval?.color(j) ?? 0xFF66BB6A
                    }
                    if s == "—" && p[t[1]][2] < 0.3 { continue }
                    let x = X(p[t[1]][0]) + CGFloat(Ui.dp(8)), y = Y(p[t[1]][1]) - CGFloat(Ui.dp(8))
                    let w = txt.measureText(s)
                    c.drawRoundRect(x - CGFloat(Ui.dp(4)), y - CGFloat(Ui.dp(15)), x + w + CGFloat(Ui.dp(4)), y + CGFloat(Ui.dp(5)), CGFloat(Ui.dp(6)), CGFloat(Ui.dp(6)), bg)
                    txt.setColor(col); c.drawText(s, x, y, txt)
                }
            }
        }
    }
}

/// Kamera karelerini arka plan kuyruğunda Vision'a verir (Java analyze + onResult). Ana aktöre bağlı değildir.
final class CamSink: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    weak var a: CameraActivity?
    init(_ a: CameraActivity) { self.a = a; super.init() }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let pb = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb)
        let poses = PoseModel.detect(pb, 2)
        DispatchQueue.main.async { [weak self] in
            guard let a = self?.a, let o = a.overlay, !a.isDestroyed() else { return }
            o.imgW = w; o.imgH = h
            o.set(poses)
        }
    }
}
