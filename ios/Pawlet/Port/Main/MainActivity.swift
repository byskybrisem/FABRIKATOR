import UIKit

// MainActivity.java: ana ekran (alt menü, sekmeler: ev, hayvan, oyunlar, görevler, mağaza, ayarlar, spor, asistan, profil).
// iOS farkları:
// - Ads/Billing atlandı: banner (tryBanner), Ads.start, Ads.maybeInter, ödüllü reklam (watch yalnız "hazırlanıyor"
//   bildirimi verir), reklam gizlilik seçenekleri, Billing.onChange ve Billing.restore. adBox boş kalır.
// - Uygulama içi PetView (inApp) ve InApp.listener yerine IslandOverlayView pencereye eklenir (onResume).
//   Ana pencere hazır olunca IslandOverlayView.attach(to:) ve CatWidget.refresh() çağrılır.
// - Android'e özgü olanlar gösterilmez: erişilebilirlik izni ve "Başlarken" kartı, sosyal medya kartı ve sayacı,
//   📊 istatistik düğmesi ve Görevler > İstatistik (Instagram/TikTok), Ebeveyn sekmesi (süre sınırı, PIN),
//   otomatik başlatma / uygulama bilgisi, Yardım'daki Android adımları ve Android'e özgü SSS.
//   Ayarlar sekmeleri: Genel, Ada, Gizlilik, Yardım (stab 0, 1, 3, 4).
// - Uyku ve şekerleme ayarları Mood.setSleep ile oyun durumuna da yazılır (iOS'ta Mood bunları oradan okur).
// - Bildirim izni: ilk kez sistem isteği, sonra iOS Ayarlar'ı açılır.
// - SwatchView'in seçim alanı `selV` (Java `sel` alanı ile `sel(boolean)` metodu Swift'te çakışır).

final class MainActivity: Activity {
    let sp = SharedPreferences.p
    var page: LinearLayout!
    var scroll: ScrollView!
    var curTab = 0, stab = 0, qtab = 0, range = 1
    let h = Handler(Looper.getMainLooper())
    var live: [Runnable] = []
    var navT: [TextView] = []
    var navI: [NavIcon] = []
    var navB: [LinearLayout] = []
    var adBox: FrameLayout!
    var topV: UIView!
    var room: RoomView?
    var roomEdit = false
    var lvT: TextView!
    var coinT: TextView!
    var animPrev: PetView?
    var pendSp = -1
    var pinOk = false
    var navSel = -1
    lazy var tick: Runnable = Runnable { [weak self] in
        guard let a = self else { return }
        for r in a.live { r.run() }
        a.h.postDelayed(a.tick, 1000)
    }

    static let PRIVACY_URL = "https://example.com/pawlet-gizlilik"
    static var VERSION_NAME: String { (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "1.0" }

    override func onCreate(_ b: Bundle?) {
        super.onCreate(b)
        Ui.init_(); Crash.install()
        let outer = FrameLayout()
        let root = Ui.col()
        root.setBackground(GradientDrawable(.TOP_BOTTOM, Theme.grad))
        topV = topBar(); root.addView(topV, LinearLayout.LayoutParams(-1, -2))
        scroll = ScrollView(); scroll.setFillViewport(true)
        page = Ui.col(); page.setPadding(0, 0, 0, Ui.dp(44)); scroll.addView(page)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1))
        adBox = FrameLayout()
        // Alt menü: tek tip çizgi ikonlar; ortadaki Pet düğmesi menünün üstüne taşan tam daire (kesilmez)
        let navWrap = FrameLayout(); navWrap.setClipChildren(false)
        let nav = Ui.row()
        let nbg = GradientDrawable()
        nbg.setColor(Theme.dark ? 0xFF241B16 : Ui.CARD)
        let nr = CGFloat(Ui.dp(26))
        nbg.setCornerRadii([nr, nr, nr, nr, 0, 0, 0, 0])
        nbg.setStroke(Ui.dp(1), Theme.dark ? 0x33FFFFFF : Ui.LINE)
        nav.setBackground(nbg); nav.setPadding(Ui.dp(6), Ui.dp(8), Ui.dp(6), Ui.dp(8)); nav.setElevation(Ui.dp(10))
        let nm = ["Ana Sayfa", "Spor", "Pet", "Asistan", "Profil"]
        for i in 0..<5 {
            let k = i
            let it = Ui.col(); it.setGravity(Gravity.CENTER); it.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
            let ni = NavIcon(i); navI.append(ni)
            let nt = Ui.text(nm[i], 11.5, Ui.TEXT, true); nt.setGravity(Gravity.CENTER); navT.append(nt)
            if k == 2 { it.addView(View(), LinearLayout.LayoutParams(Ui.dp(26), Ui.dp(26))) } else { it.addView(ni, LinearLayout.LayoutParams(Ui.dp(26), Ui.dp(26))) }
            it.addView(nt)
            it.setOnClickListener { [self] in go(MainActivity.NAV_PAGE[k]) }
            it.setOnTouchListener(Ui.PRESS)
            navB.append(it)
            nav.addView(it, LinearLayout.LayoutParams(0, -2, 1))
        }
        let nl = FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM); nl.topMargin = Ui.dp(22); navWrap.addView(nav, nl)
        let pet = FrameLayout()
        let pbg = GradientDrawable(.TOP_BOTTOM, [0xFFF7AE57, 0xFFE8862C])
        pbg.setShape(GradientDrawable.OVAL)
        pbg.setStroke(Ui.dp(4), Theme.dark ? 0xFF241B16 : Ui.CARD)
        pet.setBackground(pbg); pet.setElevation(Ui.dp(14))
        navI[2].set(0xFFFFFFFF, true)
        pet.addView(navI[2], FrameLayout.LayoutParams(Ui.dp(30), Ui.dp(30), Gravity.CENTER))
        pet.setOnClickListener { [self] in go(MainActivity.NAV_PAGE[2]) }
        pet.setOnTouchListener(Ui.PRESS)
        navWrap.addView(pet, FrameLayout.LayoutParams(Ui.dp(62), Ui.dp(62), Gravity.TOP | Gravity.CENTER_HORIZONTAL))
        let wl = LinearLayout.LayoutParams(-1, -2); wl.topMargin = -Ui.dp(22); root.addView(navWrap, wl); root.setClipChildren(false)
        Ui.edge(root); outer.addView(root)
        // iOS: uygulama içi ada (inApp PetView + InApp.listener) yerine IslandOverlayView pencereye eklenir (onResume)
        setContentView(outer)
        // iOS: Billing.get(this).onChange, Ads.start ve tryBanner atlandı (reklam/satın alma)
        // CI ekran görüntüleri: -pawletTab N onboarding'i geçip N sekmesini açar
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-pawletTab"), i + 1 < args.count, let t = Int(args[i + 1]) {
            sp.edit().putBoolean("ob_done", true).apply(); curTab = t
        }
        render()
        if !Onboard.done() { h.postDelayed({ [self] in if !isFinishing() { Onboard.show(self) } }, 300) }
    }

    func topBar() -> UIView {
        let r = Ui.row(); r.setPadding(Ui.dp(14), Ui.dp(10), Ui.dp(14), Ui.dp(6))
        lvT = pill("★ 1", 0xFFFFE9A8, 0xFFE0B040); r.addView(lvT); r.addView(View(), LinearLayout.LayoutParams(Ui.dp(8), 1))
        coinT = pill("🪙 0", 0xFFFFF3C4, 0xFFE0B040); r.addView(coinT); coinT.setOnClickListener { [self] in curTab = 3; qtab = 0; render() }
        r.addView(View(), LinearLayout.LayoutParams(0, 1, 1))
        let srch = pill("🔍", Ui.CARD, Ui.BTN_D); srch.setOnClickListener { [self] in Search.open(self) }; r.addView(srch); r.addView(View(), LinearLayout.LayoutParams(Ui.dp(8), 1))
        // iOS: 📊 (sosyal medya istatistiği) düğmesi yok
        let gear = pill("⚙", Ui.CARD, Ui.BTN_D)
        gear.setOnClickListener { [self] in if roomEdit { endRoomEdit() }; curTab = 5; render(); scroll.scrollTo(0, 0) }
        r.addView(gear)
        return r
    }
    func pill(_ s: String, _ face: Int, _ shade: Int) -> TextView {
        let t = Ui.text(s, 15, Ui.on(face), true)
        t.setBackground(Ui.raised(face, shade, 18)); t.setPadding(Ui.dp(12), Ui.dp(5), Ui.dp(12), Ui.dp(8)); t.setGravity(Gravity.CENTER); t.setOnTouchListener(Ui.PRESS)
        return t
    }

    override func onResume() {
        super.onResume()
        Pet.invalidate()
        Billing.get().onChange = Runnable { [weak self] in self?.render() }
        Billing.get().restore()
        room?.reload(); render(); h.removeCallbacks(tick); h.post(tick); Tier.remind(self)
        // ana pencere hazır: ada ve widget
        attachIsland()
        CatWidget.refresh()
    }
    override func onPause() {
        super.onPause()
        h.removeCallbacks(tick); Needs.save(); Tier.leaveChat()
        CatWidget.refresh()
    }
    override func onStop() { super.onStop(); Icons.apply() }
    override func onBackPressed() {
        if curTab != 0 { go(0); return }
        super.onBackPressed()
    }
    /// adayı pencerenin üstüne ekler (zaten ekliyse ayarları yeniden uygular)
    func attachIsland() {
        guard let w = view.window else { return }
        IslandOverlayView.attach(to: w)
    }

    /// alt menü yuvası -> sayfa. Sayfalar: 0 ev,1 pet,2 oyunlar,3 görevler,4 mağaza,5 ayarlar,6 spor,7 asistan,8 profil
    static let NAV_PAGE = [0, Pages.SPORT, 1, Pages.ASSIST, Pages.PROFILE]
    static func slotOf(_ page: Int) -> Int {
        switch page {
        case 0: return 0
        case Pages.SPORT: return 1
        case 1, 2, 4: return 2
        case Pages.ASSIST: return 3
        default: return 4
        }
    }
    func go(_ k: Int) {
        if roomEdit { endRoomEdit() }
        if curTab == Pages.ASSIST && k != curTab { Tier.leaveChat() }
        curTab = k; render(); scroll.scrollTo(0, 0); Ui.pop(navB[MainActivity.slotOf(k)])
    }

    func render() {
        live.removeAll(); page.removeAllViews(); animPrev = nil
        for i in 0..<5 {
            let on = i == MainActivity.slotOf(curTab)
            if on && i != 2 {
                let pill = GradientDrawable(); pill.setColor(0x26F39A3D); pill.setCornerRadius(Ui.dp(16))
                navB[i].setBackground(InsetDrawable(pill, Ui.dp(8), Ui.dp(1), Ui.dp(8), Ui.dp(1)))
                if navSel != i {
                    ObjectAnimator.ofInt(pill, "alpha", 0, 255).setDuration(300).start()
                    navT[i].setScaleX(0.9); navT[i].setScaleY(0.9); navT[i].animate().scaleX(1).scaleY(1).setDuration(260).start()
                }
            } else { navB[i].setBackground(nil) }
            let col = on ? 0xFFF39A3D : (Theme.dark ? 0xFFB9A592 : Ui.SUB)
            navT[i].setTextColor(col)
            if i != 2 { navI[i].set(col, on) }
        }
        navSel = MainActivity.slotOf(curTab)
        if curTab == 0 { home() }
        else if curTab == 1 { petRoom(); if !roomEdit { pet() } }
        else if curTab == 2 { games() }
        else if curTab == 3 { quests() }
        else if curTab == 4 { shop() }
        else if curTab == Pages.SPORT { Pages.sport(self) }
        else if curTab == Pages.ASSIST { Pages.assistant(self) }
        else if curTab == Pages.PROFILE { Pages.profile(self) }
        else { settings() }
        if curTab == 1 || curTab == 2 || curTab == 4 {
            let ps = curTab == 1 ? 0 : curTab == 2 ? 1 : 2
            let sg = seg(["🐾 Hayvan", "🎮 Oyunlar", "🛍 Mağaza"], ps, { [self] k in go(k == 0 ? 1 : k == 1 ? 2 : 4) })
            let sl = LinearLayout.LayoutParams(-1, -2); sl.setMargins(Ui.dp(16), 0, Ui.dp(16), Ui.dp(6)); page.addView(sg, 0, sl)
        }
        live.append(Runnable { [self] in
            Needs.update()
            lvT.setText("★ \(Needs.level)")
            coinT.setText("🪙 " + MainActivity.grouped(Coins.get()))
        })
        topV.setVisibility(curTab == 0 ? View.GONE : View.VISIBLE); page.setPadding(0, 0, 0, Ui.dp(curTab == 0 ? 30 : 44))
        if let p = adBox.getParent() { p.removeView(adBox) }
        let al = LinearLayout.LayoutParams(-1, -2); al.setMargins(0, Ui.dp(4), 0, Ui.dp(12)); page.addView(adBox, al)
        for r in live { r.run() }
        Ui.enter(page)
    }

    /// Java String.format(new Locale("tr"), "%,d", n)
    private static let trNum: NumberFormatter = {
        let f = NumberFormatter()
        f.locale = Locale(identifier: "tr_TR")
        f.numberStyle = .decimal
        f.groupingSeparator = "."
        f.usesGroupingSeparator = true
        return f
    }()
    static func grouped(_ n: Int) -> String { trNum.string(from: NSNumber(value: n)) ?? String(n) }

    // ---------- ortak
    func header(_ title: String, _ sub: String?) {
        let r = Ui.col(); r.setGravity(Gravity.CENTER); r.setPadding(Ui.dp(20), Ui.dp(8), Ui.dp(20), Ui.dp(6))
        let t = Ui.text(title, 21, 0xFFFFFFFF, true); t.setBackground(Ui.raised(Ui.WOOD, Ui.WOOD_D, 18)); t.setPadding(Ui.dp(26), Ui.dp(7), Ui.dp(26), Ui.dp(11))
        t.setShadowLayer(Ui.dp(1.5), 0, Ui.dp(1), 0x66000000); r.addView(t)
        if let sub = sub, !sub.isEmpty {
            let s = Ui.text(sub, 13, Ui.SUB, false); s.setPadding(0, Ui.dp(6), 0, 0); s.setGravity(Gravity.CENTER); r.addView(s)
        }
        page.addView(r)
    }
    func info(_ s: String) -> TextView {
        let t = Ui.text(s, 12.5, Ui.SUB, false)
        t.setPadding(0, Ui.dp(8), 0, 0)
        t.setLineSpacing(CGFloat(0), 1.25)
        return t
    }
    func open(_ i: Intent) { startActivity(i) }
    func toast(_ s: String) { Toast.makeText(Glyph.strip(s), Toast.LENGTH_LONG).show() }
    func svcOn() -> Bool { Hub.svc != nil }
    func dlg() -> AlertDialog.Builder { Sheet() }

    func wlp(_ i: Int) -> LinearLayout.LayoutParams {
        let lp = LinearLayout.LayoutParams(0, -2, 1)
        if i > 0 { lp.leftMargin = Ui.dp(8) }
        return lp
    }
    func primary(_ s: String, _ r: @escaping () -> Void) -> TextView { Ui.primary(s, r) }
    func primary(_ s: String, _ r: Runnable) -> TextView { Ui.primary(s, r) }

    /// kilitli içerik: reklam izle, altınla aç ya da Premium
    func locked(_ key: String, _ name: String) {
        let price = key.hasPrefix("sp_") ? 600 : key.hasPrefix("an_") ? 250 : 350
        let msg = name + " kilitli.\n\n▶ Kısa bir reklam izleyerek ücretsiz,\n🪙 \(price) altınla (sende \(Coins.get()) var)\nya da Premium ile hepsini bir kerede açabilirsin."
        dlg().setTitle("🔒 " + name).setMessage(msg)
            .setPositiveButton("▶ Reklam izle", { [self] _, _ in watch(key, name) })
            .setNeutralButton("🪙 \(price)", { [self] _, _ in
                if Coins.spend(price) { unlockKey(key); toast(name + " açıldı! 🎉"); render() } else { toast("Yeterli altının yok. Görev ve oyunlarla kazanabilirsin.") }
            })
            .setNegativeButton("Vazgeç", nil).show()
    }
    func unlockKey(_ key: String) {
        if key.hasPrefix("an_") { Anims.unlock(Anims.idx(String(key.dropFirst(3)))) } else { Store.unlock(key) }
    }
    func watch(_ key: String, _ name: String) {
        // iOS: Ads.rewardReady / Ads.showReward atlandı (reklam yok); Java'nın "hazır değil" yolu
        toast("Reklam hazırlanıyor, birkaç saniye sonra tekrar dene.")
    }

    // ---------- EV
    static let SAY = ["Zzz…", "Bugün harika bir gün! ^.^", "Nam nam, çok lezzetli!", "Seni seviyorum ♥", "Karnım acıktı… 🍖", "Biraz dinlensem mi?", "Kısa bir şekerleme…", "Oyun oynamak istiyorum!"]
    static func petName() -> String {
        let sp = SharedPreferences.p
        let n: String = sp.getString("pet_name", "")
        return n.isEmpty ? Toon.SPECIES[max(0, min(Toon.SPECIES.count - 1, sp.getInt("species", 0)))] : n
    }
    /// oda kartı üstü: isim (dokun → düzenle), seviye ve XP çubuğu
    func nameRow() -> UIView {
        Needs.update()
        let r = Ui.row(); r.setPadding(Ui.dp(6), Ui.dp(2), Ui.dp(6), Ui.dp(10))
        let nm = Ui.text(MainActivity.petName() + "  ✎", 18, Ui.TEXT, true); nm.setOnClickListener { [self] in renamePet() }
        r.addView(nm, LinearLayout.LayoutParams(-2, -2))
        let xc = Ui.col(); xc.setPadding(Ui.dp(12), 0, 0, 0)
        let lv = Ui.text("Seviye \(Needs.level) · \(Needs.xp)/\(Needs.need(Needs.level)) XP", 12, Ui.SUB, true); lv.setGravity(Gravity.END); xc.addView(lv)
        let pb = ProgressBar(nil, android.R.attr.progressBarStyleHorizontal)
        pb.setMax(Needs.need(Needs.level)); pb.setProgress(Needs.xp); pb.setProgressTintList(ColorStateList.valueOf(Ui.ACC))
        xc.addView(pb, LinearLayout.LayoutParams(-1, Ui.dp(8)))
        r.addView(xc, LinearLayout.LayoutParams(0, -2, 1))
        return r
    }
    func renamePet() {
        let e = EditText()
        let cur: String = sp.getString("pet_name", "")
        e.setText(cur)
        e.setHint(Toon.SPECIES[max(0, min(Toon.SPECIES.count - 1, sp.getInt("species", 0)))]); e.setSingleLine(true)
        e.setFilters([InputFilter.LengthFilter(16)])
        let f = FrameLayout(); f.setPadding(Ui.dp(20), Ui.dp(8), Ui.dp(20), 0); f.addView(e)
        dlg().setTitle("Dostunun adı").setView(f)
            .setPositiveButton("Kaydet", { [self] _, _ in sp.edit().putString("pet_name", e.getText().trimmingCharacters(in: .whitespacesAndNewlines)).apply(); render() })
            .setNegativeButton("Vazgeç", nil).show()
    }
    /// Pet sekmesi: oda kartı ve bakım düğmeleri
    func petRoom() {
        let st = Mood.get()
        let rc = Ui.card(nil); rc.setPadding(Ui.dp(10), Ui.dp(10), Ui.dp(10), Ui.dp(14)); rc.addView(nameRow())
        let rf = FrameLayout(); rf.setBackground(Ui.bg(0xFF000000, 0, 16)); rf.setClipToOutline(true)
        let rv = RoomView(); room = rv; rv.editing = roomEdit; rf.addView(rv)
        if !roomEdit {
            let bub = Ui.text(MainActivity.SAY[st], 12.5, Ui.on(0xFFFFFFFF), true); bub.setBackground(Ui.bg2(0xF7FFFFFF, Ui.LINE, 14, 1.5)); bub.setPadding(Ui.dp(10), Ui.dp(5), Ui.dp(10), Ui.dp(6))
            let bl = FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START); bl.setMargins(Ui.dp(8), Ui.dp(8), Ui.dp(60), 0); rf.addView(bub, bl)
            live.append(Runnable { let s = Mood.get(); bub.setText(MainActivity.SAY[s]) })
            let side = Ui.col(); let si = ["👕", "🎮", "😊"]
            let sr: [() -> Void] = [{ [self] in go(1) }, { [self] in go(2) }, { rv.heartT = rv.sec(); Needs.pet(); rv.burst(0, rv.catX, 26, 6) }]
            let faces = [0xFF7FA8E8, 0xFF9C7CF0, 0xFFF2C14E], shades = [0xFF5A82C4, Ui.ACC_D, 0xFFC9962A]
            for i in 0..<3 {
                let b = Ui.text(si[i], 17, Ui.TEXT, false); b.setGravity(Gravity.CENTER); b.setBackground(Ui.raised(faces[i], shades[i], 13))
                b.setOnTouchListener(Ui.PRESS); let k = i; b.setOnClickListener { sr[k]() }
                let l = LinearLayout.LayoutParams(Ui.dp(38), Ui.dp(40)); l.bottomMargin = Ui.dp(5); side.addView(b, l)
            }
            let sl = FrameLayout.LayoutParams(-2, -2, Gravity.END | Gravity.CENTER_VERTICAL); sl.rightMargin = Ui.dp(6); rf.addView(side, sl)
        }
        rc.addView(rf)
        if !roomEdit {
            let cap = Ui.row(); cap.setPadding(Ui.dp(6), Ui.dp(12), Ui.dp(6), 0)
            let mood = Ui.text("", 16, Ui.TEXT, true); cap.addView(mood, LinearLayout.LayoutParams(0, -2, 1))
            let ed = Ui.btn("✎ Odayı düzenle", { [self] in startRoomEdit() }); ed.setTextSize(12.5); cap.addView(ed); rc.addView(cap)
            live.append(Runnable {
                let s = Mood.get()
                let u = Mood.until(s)
                mood.setText(Mood.TXT[s] + (u.isEmpty ? "" : " · " + u))
                mood.setTextColor(RoomArt.sh(Mood.COL[s], -0.35))
            })
            let nm = ["🍖 Tokluk", "😊 Neşe", "⚡ Enerji", "🛁 Temizlik"]
            let nb = Ui.row(); nb.setPadding(Ui.dp(6), Ui.dp(8), Ui.dp(6), 0)
            for i in 0..<4 {
                let l = LinearLayout.LayoutParams(0, Ui.dp(34), 1)
                if nb.getChildCount() > 0 { l.leftMargin = Ui.dp(12) }
                nb.addView(NeedBar(i, nm[i]), l)
            }
            rc.addView(nb)
            let ac = Ui.row(); ac.setPadding(Ui.dp(2), Ui.dp(14), Ui.dp(2), 0)
            ac.addView(action("🍖", "Besle", { rv.foodUntil = rv.sec() + 25; rv.targetX = rv.bowl() - 7; Needs.feed(); rv.burst(1, rv.bowl(), 35, 6) }), wlp(0))
            ac.addView(action("🧶", "Oyun", { rv.ballV = (rv.ballX < 60 ? CGFloat(1) : CGFloat(-1)) * 80; Needs.play(); rv.burst(2, rv.ballX, 40, 4) }), wlp(1))
            ac.addView(action("🌙", "Uyut", { [self] in Needs.rest(); toast("Kısa bir şekerleme yapıyor… 😴") }), wlp(2))
            ac.addView(action("🛁", "Temizle", { Needs.groom(); rv.heartT = rv.sec(); rv.burst(2, rv.catX, 30, 8); rv.burst(0, rv.catX, 26, 3) }), wlp(3))
            rc.addView(ac); page.addView(rc)
        } else { page.addView(rc); roomEditor(); return }
    }
    func home() {
        Home.build(self)
        // iOS: "Başlarken" (erişilebilirlik) ve "Bugün · sosyal medya" kartları Android'e özgü, gösterilmez
        let pv = Ui.card("Akıllı Ada")
        let box = FrameLayout(); box.setBackground(Ui.bg(0xFF2A2430, 0, 16))
        let pet = PetView(); box.addView(pet, FrameLayout.LayoutParams(Ui.dp(sp.getInt("w", 170)), Ui.dp(sp.getInt("h", 34)), Gravity.CENTER))
        pv.addView(box, LinearLayout.LayoutParams(-1, Ui.dp(72)))
        pv.addView(info(svcOn() ? "Ada açık. Şarja takınca, pil azalınca, acıkınca ve ödül kazanınca genişler." : "Ada kapalı. Açana kadar bildirimler uygulama içinde görünür."))
        let pb = Ui.row(); pb.setPadding(0, Ui.dp(10), 0, 0)
        pb.addView(Ui.btn("▶ Önizle", { Island.preview(0) }), wlp(0))
        pb.addView(Ui.btn("⚙ Ada ayarları", { [self] in curTab = 5; stab = 1; render(); scroll.scrollTo(0, 0) }), wlp(1))
        pv.addView(pb)
        page.addView(pv)
    }
    func action(_ icon: String, _ label: String, _ r: @escaping () -> Void) -> LinearLayout {
        let b = Ui.col(); b.setGravity(Gravity.CENTER); b.setBackground(Ui.raised(Ui.BTN, Ui.BTN_D, 16)); b.setPadding(0, Ui.dp(8), 0, Ui.dp(11))
        let i = Ui.text(icon, 22, Ui.TEXT, false); i.setGravity(Gravity.CENTER); b.addView(i)
        let t = Ui.text(label, 12.5, Ui.TEXT, true); t.setGravity(Gravity.CENTER); b.addView(t)
        b.setOnClickListener { r(); Ui.pop(i) }
        b.setOnTouchListener(Ui.PRESS)
        return b
    }
    func startRoomEdit() { roomEdit = true; render() }
    func endRoomEdit() {
        roomEdit = false
        // iOS: Ads.maybeInter atlandı
    }
    func roomEditor() {
        guard let rv = room else { return }
        rv.onChange = nil
        let e = Ui.card("Odayı düzenle"); e.addView(info("Eşyaları odada parmağınla sağa sola sürükle. Aşağıdan eşya ekle ya da kaldır."))
        let it = Ui.text("Eşyalar", 13.5, Ui.TEXT, false); it.setPadding(0, Ui.dp(12), 0, Ui.dp(6)); e.addView(it)
        var row: LinearLayout? = nil
        for i in 0..<Furniture.IDS.count {
            let id = Furniture.IDS[i]
            if row == nil || row!.getChildCount() == 3 { let nr = Ui.row(); nr.setPadding(0, 0, 0, Ui.dp(6)); e.addView(nr); row = nr }
            guard let cr = row else { continue }
            let on = rv.items.containsKey(id), has = Store.has(Furniture.key(id)), nm = Furniture.NAMES[i]
            let ch = Ui.btn((has ? "" : "🔒 ") + nm, { [self] in
                if !has { locked(Furniture.key(id), nm); return }
                if Furniture.required(id) { toast(nm + " odada kalmalı, sadece yerini değiştirebilirsin."); return }
                if rv.items.containsKey(id) { rv.items.remove(id) } else { rv.items.put(id, max(0, 60 - Furniture.W[Furniture.idx(id)] / 2)) }
                Furniture.save(rv.items); render()
            })
            ch.setTextSize(12.5); if on { Ui.sel(ch, true) }
            cr.addView(ch, wlp(cr.getChildCount()))
        }
        while let cr = row, cr.getChildCount() < 3 { cr.addView(View(), wlp(1)) }
        let wt = Ui.text("Duvar", 13.5, Ui.TEXT, false); wt.setPadding(0, Ui.dp(12), 0, 0); e.addView(wt)
        e.addView(swatches("wall", Furniture.WALLS.count, { Furniture.WALLS[$0] }, { RoomView.lighten(Furniture.WALLS[$0], 20) }, sp.getInt("wall", 0)))
        e.addView(patRow("wallPat", Furniture.WPAT))
        let ft = Ui.text("Zemin", 13.5, Ui.TEXT, false); ft.setPadding(0, Ui.dp(12), 0, 0); e.addView(ft)
        e.addView(swatches("floor", Furniture.FLOORS.count, { Furniture.FLOORS[$0] }, { RoomView.lighten(Furniture.FLOORS[$0], 20) }, sp.getInt("floor", 0)))
        e.addView(patRow("floorPat", Furniture.FPAT))
        let br = Ui.row(); br.setPadding(0, Ui.dp(14), 0, 0)
        br.addView(Ui.btn("Varsayılana dön", { [self] in
            sp.edit().remove("room").remove("wall").remove("floor").remove("wallPat").remove("floorPat").apply()
            room?.reload(); render()
        }), wlp(0))
        br.addView(primary("Bitti", { [self] in endRoomEdit(); render() }), wlp(1)); e.addView(br); page.addView(e)
    }
    func patRow(_ key: String, _ names: [String]) -> LinearLayout {
        let r = Ui.row(); r.setPadding(0, Ui.dp(8), 0, 0); let cur = sp.getInt(key, 0)
        for i in 0..<names.count {
            let v = i
            let ch = Ui.btn(names[i], { [self] in pick(key, v) }); ch.setTextSize(12)
            if i == cur { Ui.sel(ch, true) }
            r.addView(ch, wlp(i))
        }
        return r
    }

    // ---------- HAYVAN
    func pick(_ key: String, _ v: Int) {
        let e = sp.edit().putInt(key, v)
        if key == "species" && v != 6 { e.putInt("pal", Toon.DEF_PAL[v] < 0 ? 0 : Toon.DEF_PAL[v]).putInt("eye", Toon.DEF_EYE[v]).putInt("pattern", v == 0 ? 1 : 0) }
        e.apply(); Pet.invalidate(); CatWidget.refresh()
        if key.hasPrefix("wall") || key.hasPrefix("floor") { room?.reload() }
        render()
    }

    static let SP_DESC = ["Meraklı, sevecen ve oyun oynamayı çok sever.", "Sadık ve enerjik; top görünce yerinde duramaz.", "Yumuşacık ve utangaç; havuca bayılır.", "Kurnaz ve oyuncu; karda dalış yapar.", "Sakin ve tatlı; bambu yerken çok mutlu.", "Paytak paytak yürür, buzda kaymayı sever.", "Kendi çizdiğin, sana özel dostun.", "Tombul yanaklı; yemini yanaklarında saklar.", "Kocaman ve yumuşak; bal ve kış uykusu sever.", "Uykucu ve sakin; okaliptüs yaprağına bayılır.", "Maskeli meraklı; her şeyi elleriyle inceler.", "Sadık ve cesur; sürüsünü hiç bırakmaz.", "Çevik ve tombul kuyruklu; fındık biriktirir.", "Minik ve hızlı; peynir kokusunu uzaktan alır.", "Yumuşacık yünlü; çayırda zıplamayı sever.", "Çizgili ve güçlü; oyun oynarken pusuya yatar."]

    func pet() {
        header("Hayvanım", "Seç, boya, giydir ve adada oynat")
        let pix = Pet.pixel(); let cur = sp.getInt("species", 0); if pendSp < 0 { pendSp = cur }
        let pv = Ui.card(nil); let stage = Ui.row(); stage.setBackground(Ui.bg(Ui.TILE, 0, 16))
        stage.addView(StageView(1), LinearLayout.LayoutParams(0, Ui.dp(150), 1)); stage.addView(StageView(0), LinearLayout.LayoutParams(0, Ui.dp(150), 1)); pv.addView(stage)
        let sr = Ui.row(); sr.setPadding(0, Ui.dp(12), 0, 0); let sn = ["Çizgi film", "Piksel"]
        for i in 0..<2 { let k = i; let b = Ui.btn(sn[i], { [self] in pick("style", k) }); Ui.sel(b, (pix ? 1 : 0) == k); sr.addView(b, wlp(i)) }
        pv.addView(sr); page.addView(pv)
        let gc = Ui.card("Hayvan seçimi"); var row: LinearLayout? = nil
        for i in 0..<Toon.SPECIES.count {
            if row == nil || row!.getChildCount() == 3 { let nr = Ui.row(); gc.addView(nr); row = nr }
            guard let cr = row else { continue }
            let k = i; let has = Store.has("sp_\(k)")
            let t = Ui.col(); t.setGravity(Gravity.CENTER); t.setPadding(0, Ui.dp(10), 0, Ui.dp(10))
            if k == pendSp { t.setBackground(Ui.bg2(0xFFF1EAFF, Ui.ACC, 16, 2.5)) } else { t.setBackground(Ui.raised(Ui.TILE, Ui.BTN_D, 16)) }
            let fr = FrameLayout(); let iv = ImageView()
            let bd = BitmapDrawable(getResources(), Pet.icon(k)); bd.setFilterBitmap(!pix); iv.setImageDrawable(bd)
            if !has { iv.setAlpha(0.45) }
            fr.addView(iv, FrameLayout.LayoutParams(Ui.dp(60), Ui.dp(60)))
            if !has { let lk = Ui.text("🔒", 14, Ui.TEXT, false); fr.addView(lk, FrameLayout.LayoutParams(-2, -2, Gravity.END | Gravity.BOTTOM)) }
            if k == cur {
                let ok = Ui.text("✓", 12, 0xFFFFFFFF, true); ok.setGravity(Gravity.CENTER); ok.setBackground(Ui.bg(Ui.OK, 0, 10))
                fr.addView(ok, FrameLayout.LayoutParams(Ui.dp(20), Ui.dp(20), Gravity.END | Gravity.TOP))
            }
            t.addView(fr)
            let nm = Ui.text(Toon.SPECIES[k], 12.5, Ui.TEXT, k == pendSp); nm.setGravity(Gravity.CENTER); nm.setPadding(0, Ui.dp(6), 0, 0); t.addView(nm)
            t.setOnClickListener { [self] in pendSp = k; render() }; t.setOnTouchListener(Ui.PRESS)
            let lp = LinearLayout.LayoutParams(0, -2, 1); lp.setMargins(Ui.dp(4), Ui.dp(4), Ui.dp(4), Ui.dp(4)); cr.addView(t, lp)
        }
        while let cr = row, cr.getChildCount() < 3 {
            let lp = LinearLayout.LayoutParams(0, 1, 1); lp.setMargins(Ui.dp(4), 0, Ui.dp(4), 0); cr.addView(View(), lp)
        }
        let inf = Ui.row(); inf.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 16, 1.5)); inf.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
        let ii = ImageView(); ii.setImageBitmap(Pet.icon(pendSp)); inf.addView(ii, LinearLayout.LayoutParams(Ui.dp(52), Ui.dp(52)))
        let ic = Ui.col(); ic.setPadding(Ui.dp(10), 0, 0, 0); ic.addView(Ui.text(Toon.SPECIES[pendSp], 16, Ui.TEXT, true))
        let ds = Ui.text(MainActivity.SP_DESC[pendSp], 12.5, Ui.SUB, false); ic.addView(ds); inf.addView(ic, LinearLayout.LayoutParams(0, -2, 1))
        let il = LinearLayout.LayoutParams(-1, -2); il.topMargin = Ui.dp(10); gc.addView(inf, il)
        let hasP = Store.has("sp_\(pendSp)"); let ps = pendSp
        let sel = primary(pendSp == cur ? "Seçili ✓" : hasP ? "Seç" : "🔒 Kilidi aç", { [self] in
            if !Store.has("sp_\(ps)") { locked("sp_\(ps)", Toon.SPECIES[ps]) } else { pick("species", ps) }
        })
        let sl = LinearLayout.LayoutParams(-1, -2); sl.topMargin = Ui.dp(12); gc.addView(sel, sl)
        page.addView(gc)
        animsCard(cur)
        let pc = Ui.card("Boya")
        if Toon.ownColors(cur) { pc.addView(info(Toon.SPECIES[cur] + " kendi renklerini kullanır; göz rengini değiştirebilirsin.")) }
        else if !(pix && cur == 6) {
            pc.addView(Ui.text("Tüy rengi", 13.5, Ui.TEXT, false))
            pc.addView(swatches("pal", Toon.PAL.count, { Toon.PAL[$0][0] }, { Toon.PAL[$0][2] }, sp.getInt("pal", Toon.DEF_PAL[cur] < 0 ? 0 : Toon.DEF_PAL[cur])))
        }
        if !(pix && cur == 6) {
            let et = Ui.text("Göz rengi", 13.5, Ui.TEXT, false); et.setPadding(0, Ui.dp(12), 0, 0); pc.addView(et)
            pc.addView(swatches("eye", 4, { Toon.EYES[$0] }, { Toon.EYES[$0] }, sp.getInt("eye", Toon.DEF_EYE[cur])))
        }
        if (cur < 4 || cur == 6) && !(pix && cur == 6) { chips(pc, "Desen", "pattern", Toon.PAT_N, sp.getInt("pattern", cur == 0 ? 1 : 0), nil) }
        if pix && cur == 6 { pc.addView(info("Piksel çizimindeki renkleri çizim ekranından seçersin.")) }
        page.addView(pc)
        do {
            let bc = Ui.card("Ortam"); bc.addView(info("Her hayvanın kendi evi var: penguen kutupta, tilki ormanda… İstersen başka bir ortam seç."))
            let sp0 = Pet.species(); chips(bc, nil, "biome_\(sp0)", Biome.NAME, Biome.of(), nil); page.addView(bc)
        }
        let dc = Ui.card("Kendi hayvanını yap")
        do {
            let ph = Ui.primary("📷 Fotoğrafından piksel dost yap", { [self] in PetPhoto.pick(self) })
            dc.addView(info("Kendi hayvanının fotoğrafını seç; yapay zekâ telefonunda onu arka plandan ayırır ve piksel dosta çevirir."))
            let pl2 = LinearLayout.LayoutParams(-1, -2); pl2.setMargins(0, Ui.dp(8), 0, Ui.dp(10)); dc.addView(ph, pl2)
        }
        if pix {
            dc.addView(info("24×22 piksellik tuvalde hayvanını kare kare çiz. Renk kutularına uzun basarak kendi rengini seç. Gözleri göz renkleriyle boyarsan göz kırpar ve uyur."))
            let dr = Ui.row(); dr.setPadding(0, Ui.dp(10), 0, 0)
            let custom: String? = sp.getString("custom", nil)
            dr.addView(primary(custom != nil ? "Çizimi düzenle" : "Çizmeye başla", { [self] in startActivity(Intent(EditorActivity.self)) })); dc.addView(dr)
        } else if cur == 6 {
            dc.addView(info("Parçaları seç, sonra yukarıdan boya. Animasyonlar her seçimle çalışır."))
            chips(dc, "Kulak", "c_ear", Toon.EAR_N, sp.getInt("c_ear", 1), nil); chips(dc, "Kuyruk", "c_tail", Toon.TAIL_N, sp.getInt("c_tail", 0), nil); chips(dc, "Burun", "c_muz", Toon.MUZ_N, sp.getInt("c_muz", 0), nil)
        } else {
            dc.addView(info("\"Benim hayvanım\"ı seç: çizgi film tarzında parçalardan oluştur, piksel tarzında kare kare çiz."))
            let dr = Ui.row(); dr.setPadding(0, Ui.dp(10), 0, 0); dr.addView(Ui.btn("Benim hayvanım", { [self] in pick("species", 6) })); dc.addView(dr)
        }
        page.addView(dc)
        if !pix { let ac = Ui.card("Aksesuar"); chips(ac, nil, "acc", Toon.ACC_N, sp.getInt("acc", 0), "acc_"); page.addView(ac) }
    }

    /// adadaki animasyonlar: en fazla 5 seçili; kilitliler Pro ile açılır
    func animsCard(_ cur: Int) {
        let ac = Ui.card("Ada animasyonları"); let sel = Anims.selected()
        ac.addView(info("En fazla \(Anims.MAX) animasyon seç; ada bunları sırayla oynatır. Kilitliler kısa bir reklamla açılır. Seçili: \(sel.count)/\(Anims.MAX) · Açık: \(Anims.unlockedCount())/\(Anims.ID.count)"))
        let box = FrameLayout(); box.setBackground(Ui.bg(0xFF2A2430, 0, 16))
        let ap = PetView(); animPrev = ap; box.addView(ap, FrameLayout.LayoutParams(-1, Ui.dp(40), Gravity.CENTER))
        let bl = LinearLayout.LayoutParams(-1, Ui.dp(64)); bl.topMargin = Ui.dp(10); ac.addView(box, bl)
        for i in 0..<Anims.ID.count {
            let k = i; let fits = Anims.fits(i, cur), has = Anims.has(i), on = sel.contains(Anims.ID[i])
            let r = Ui.row(); r.setPadding(Ui.dp(10), Ui.dp(8), Ui.dp(8), Ui.dp(8))
            r.setBackground(on ? Ui.bg2((Ui.ACC & 0x00FFFFFF) | 0x38000000, Ui.ACC, 14, 2) : Ui.bg2(Ui.CARD, Ui.TILE, 14, 1))
            let ic = Ui.text(Anims.ICON[i], 20, Ui.TEXT, false); r.addView(ic, LinearLayout.LayoutParams(Ui.dp(34), -2))
            let cc = Ui.col(); cc.addView(Ui.text(Anims.NAME[i], 14.5, fits ? Ui.TEXT : Ui.MUTED, true))
            cc.addView(Ui.text(Anims.SP[i] < 0 ? "Tüm hayvanlar" : "Sadece " + Toon.SPECIES[Anims.SP[i]], 11.5, Ui.SUB, false)); r.addView(cc, LinearLayout.LayoutParams(0, -2, 1))
            let pv = Ui.btn("▶", { [self] in if let p = animPrev { p.play(k); Quests.inc("anim") } }); pv.setTextSize(12); r.addView(pv, LinearLayout.LayoutParams(Ui.dp(40), Ui.dp(38)))
            r.addView(View(), LinearLayout.LayoutParams(Ui.dp(6), 1))
            let act: TextView
            if !has {
                act = Ui.btn("🔒 Pro", { [self] in Tier.need(self, 1, "Ada animasyonları") }); act.setTextSize(12)
            } else {
                act = Ui.btn(on ? "✓ Seçili" : "Seç", { [self] in
                    var l = Anims.selected()
                    if let ix = l.firstIndex(of: Anims.ID[k]) { l.remove(at: ix) } else {
                        if l.count >= Anims.MAX { toast("En fazla \(Anims.MAX) animasyon seçebilirsin. Önce birini kaldır."); return }
                        l.append(Anims.ID[k])
                    }
                    Anims.save(l)
                    let y = scroll.getScrollY(); render(); scroll.post { [self] in scroll.scrollTo(0, y) }
                })
                act.setTextSize(12); Ui.sel(act, on)
            }
            r.addView(act, LinearLayout.LayoutParams(Ui.dp(92), Ui.dp(38)))
            let rl = LinearLayout.LayoutParams(-1, -2); rl.topMargin = Ui.dp(8); ac.addView(r, rl)
        }
        page.addView(ac)
    }
    func chips(_ parent: LinearLayout, _ title: String?, _ key: String, _ names: [String], _ sel: Int, _ lockPrefix: String?) {
        if let title = title { let tt = Ui.text(title, 13.5, Ui.TEXT, false); tt.setPadding(0, Ui.dp(12), 0, Ui.dp(6)); parent.addView(tt) }
        var r: LinearLayout? = nil
        for i in 0..<names.count {
            let k = i
            if r == nil || r!.getChildCount() == 3 { let nr = Ui.row(); nr.setPadding(0, 0, 0, Ui.dp(6)); parent.addView(nr); r = nr }
            guard let cr = r else { continue }
            let lk = (lockPrefix ?? "") + "\(k)"
            let has = lockPrefix == nil || Store.has(lk)
            let ch = Ui.btn((has ? "" : "🔒 ") + names[i], { [self] in if !has { locked(lk, names[k]) } else { pick(key, k) } })
            if k == sel { Ui.sel(ch, true) }
            cr.addView(ch, wlp(cr.getChildCount()))
        }
        while let cr = r, cr.getChildCount() < 3 { cr.addView(View(), wlp(1)) }
    }
    func swatches(_ key: String, _ n: Int, _ a: (Int) -> Int, _ b: (Int) -> Int, _ sel: Int) -> HorizontalScrollView {
        let hs = HorizontalScrollView(); hs.setHorizontalScrollBarEnabled(false)
        let r = Ui.row(); r.setPadding(0, Ui.dp(8), 0, 0)
        for i in 0..<n {
            let k = i
            let v = SwatchView(a(i), b(i), i == sel)
            v.setOnClickListener { [self] in pick(key, k) }
            v.setOnTouchListener(Ui.PRESS)
            let lp = LinearLayout.LayoutParams(Ui.dp(40), Ui.dp(40)); lp.setMargins(0, 0, Ui.dp(10), 0); r.addView(v, lp)
        }
        hs.addView(r)
        return hs
    }

    // ---------- OYUNLAR
    func games() {
        header("Mini Oyunlar", "Oyna, altın ve XP kazan")
        let gc = Ui.card(nil); var row: LinearLayout? = nil
        for g in 0..<4 {
            if row == nil || row!.getChildCount() == 2 { let nr = Ui.row(); gc.addView(nr); row = nr }
            guard let cr = row else { continue }
            let k = g
            let t = FrameLayout(); t.setBackground(Ui.raised(Ui.TILE, Ui.BTN_D, 20)); t.setPadding(Ui.dp(5), Ui.dp(5), Ui.dp(5), Ui.dp(8))
            t.addView(GameTile(g), FrameLayout.LayoutParams(-1, Ui.dp(118)))
            let nm = Ui.text(GameActivity.NAME[g], 14, 0xFFFFFFFF, true); nm.setShadowLayer(Ui.dp(2), 0, Ui.dp(1), 0xAA000000); nm.setPadding(Ui.dp(10), 0, 0, Ui.dp(6))
            t.addView(nm, FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START))
            let hs = Ui.text("★ \(GameActivity.best(g))", 11.5, Ui.TEXT, true); hs.setBackground(Ui.bg(0xEEFFF8EC, 0, 10)); hs.setPadding(Ui.dp(7), Ui.dp(2), Ui.dp(7), Ui.dp(2))
            let hl = FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END); hl.setMargins(0, Ui.dp(6), Ui.dp(6), 0); t.addView(hs, hl)
            t.setOnClickListener { [self] in startActivity(Intent(GameActivity.self).putExtra("g", k)) }
            t.setOnTouchListener(Ui.PRESS)
            let lp = LinearLayout.LayoutParams(0, -2, 1); lp.setMargins(Ui.dp(4), Ui.dp(4), Ui.dp(4), Ui.dp(6)); cr.addView(t, lp)
        }
        page.addView(gc)
        let best = primary("🏆 En yüksek skor: \(GameActivity.bestAll()) ⭐", {})
        let bl = LinearLayout.LayoutParams(-1, -2); bl.setMargins(Ui.dp(18), Ui.dp(4), Ui.dp(18), Ui.dp(8)); page.addView(best, bl)
        let ic = Ui.card("Ödüller")
        ic.addView(info("Her oyunda puanının onda biri kadar altın (en fazla 150) ve XP kazanırsın. Ödülün Akıllı Ada'da kutlanır. Altınla kilitli hayvan, eşya ve animasyonları açabilirsin."))
        page.addView(ic)
    }

    // ---------- GÖREVLER
    func seg(_ names: [String], _ sel: Int, _ on: @escaping (Int) -> Void) -> LinearLayout {
        let r = Ui.row(); r.setBackground(Ui.bg2(Ui.TILE, 0, 16, 0)); r.setPadding(Ui.dp(4), Ui.dp(4), Ui.dp(4), Ui.dp(4))
        for i in 0..<names.count {
            let k = i
            let b = Ui.text(names[i], 13.5, i == sel ? Ui.ON_ACC : Ui.TEXT, true); b.setGravity(Gravity.CENTER); b.setPadding(0, Ui.dp(8), 0, Ui.dp(10))
            if i == sel { b.setBackground(Ui.raised(Ui.ACC, Ui.ACC_D, 13)) }
            b.setOnClickListener { on(k) }; b.setOnTouchListener(Ui.PRESS)
            r.addView(b, LinearLayout.LayoutParams(0, -2, 1))
        }
        let l = LinearLayout.LayoutParams(-1, -2); l.setMargins(Ui.dp(14), Ui.dp(6), Ui.dp(14), Ui.dp(4)); r.setLayoutParams(l)
        return r
    }
    func quests() {
        // iOS: "İstatistik" (Instagram + TikTok kullanımı) alt sekmesi yok; qtab ne olursa olsun Görevler gösterilir
        header("Görevler", "Her gün 3 yeni görev")
        let c = Ui.card("Bugün"); let q = Quests.today()
        for n in 0..<min(3, q.count) {
            let i = q[n]; let pr = min(Quests.prog(i), Quests.TARGET[i]); let done = Quests.done(i), cl = Quests.claimed(i)
            let r = Ui.row(); r.setPadding(Ui.dp(10), Ui.dp(10), Ui.dp(10), Ui.dp(10)); r.setBackground(Ui.bg2(done ? 0xFFEFFBEA : Ui.CARD, done ? 0xFFB7E0AE : Ui.TILE, 14, 1.5))
            let cc = Ui.col(); cc.addView(Ui.text(Quests.TITLE[i], 14.5, Ui.TEXT, true))
            let pb = ProgressBar(nil, android.R.attr.progressBarStyleHorizontal); pb.setMax(Quests.TARGET[i]); pb.setProgress(pr)
            pb.setProgressTintList(ColorStateList.valueOf(done ? Ui.OK : Ui.ACC)); pb.setProgressBackgroundTintList(ColorStateList.valueOf(Ui.LINE))
            let pl = LinearLayout.LayoutParams(-1, Ui.dp(10)); pl.topMargin = Ui.dp(6); cc.addView(pb, pl)
            cc.addView(Ui.text("\(pr) / \(Quests.TARGET[i]) · 🪙 \(Quests.REWARD[i])", 12, Ui.SUB, false))
            r.addView(cc, LinearLayout.LayoutParams(0, -2, 1)); r.addView(View(), LinearLayout.LayoutParams(Ui.dp(10), 1))
            let b: TextView
            if cl { b = Ui.text("✓ Alındı", 13, Ui.OK, true) }
            else if done { b = primary("Al", { [self] in if Quests.claim(i) { toast("+\(Quests.REWARD[i]) altın 🪙"); render() } }) }
            else { b = Ui.text("🎁", 22, Ui.TEXT, false) }
            r.addView(b); let rl = LinearLayout.LayoutParams(-1, -2); rl.topMargin = Ui.dp(8); c.addView(r, rl)
        }
        c.addView(info("Üç görevi de bitirince +60 altın bonus ve Akıllı Ada'da kutlama. Görevler gece yarısı yenilenir."))
        page.addView(c)
        let w = Ui.card("Cüzdan"); w.addView(Ui.text("🪙 \(Coins.get()) altın", 20, Ui.TEXT, true))
        w.addView(info("Altın kazan: görevler, mini oyunlar, seviye atlama (+50). Harca: Mağaza'da ve kilitli içeriklerde.")); page.addView(w)
    }

    // ---------- MAĞAZA
    func shop() {
        let tr = Tier.get()
        header("Mağaza", tr > 0 ? "Pawlet " + Tier.NAME[tr] + " aktif · teşekkürler!" : "Reklam ya da altınla aç, ya da bir plana geç")
        page.addView(Tier.card(self), Pages.cardLp())
        let br = Ui.row(); br.setPadding(Ui.dp(16), Ui.dp(8), Ui.dp(16), 0)
        // iOS: Billing.restore atlandı (satın alma)
        br.addView(Ui.btn("Satın alımları geri yükle", { [self] in toast("Satın alımlar kontrol ediliyor…") }), wlp(0)); page.addView(br)
        if Tier.at(2) { return }
        let rc = Ui.card("Ücretsiz aç"); rc.addView(info("Kısa bir reklam izle ya da altınla aç. Sende 🪙 \(Coins.get()) altın var."))
        let all = [["sp_3", "Tilki"], ["sp_4", "Panda"], ["sp_5", "Penguen"], ["acc_2", "Tasma"], ["acc_3", "Bere"], ["acc_4", "Gözlük"], ["it_aqua", "Akvaryum"], ["it_tree", "Tırmalama ağacı"], ["it_lamp", "Lambader"], ["it_art", "Tablo"], ["it_tv", "Televizyon"], ["it_fire", "Şömine"], ["it_books", "Kitaplık"]]
        var n = 0
        for a in all {
            if Store.has(a[0]) { continue }
            n += 1
            let r = Ui.row(); r.setPadding(0, Ui.dp(10), 0, Ui.dp(4))
            r.addView(Ui.text("🔒  " + a[1], 14.5, Ui.TEXT, false), LinearLayout.LayoutParams(0, -2, 1))
            let w = Ui.btn("Aç", { [self] in locked(a[0], a[1]) }); r.addView(w); rc.addView(r)
        }
        if n == 0 { rc.addView(info("Hepsini açtın! 🎉")) }
        page.addView(rc)
        let an = Ui.card("Ada animasyonları")
        an.addView(info("\(Anims.unlockedCount())/\(Anims.ID.count) animasyon açık. Pawlet Pro ile hepsi açılır; Hayvan sekmesinden önizle ve 5 tanesini seç."))
        let ar = Ui.row(); ar.setPadding(0, Ui.dp(10), 0, 0); ar.addView(Ui.btn("Animasyonlara git", { [self] in go(1) })); an.addView(ar); page.addView(an)
    }

    // ---------- AYARLAR
    /// iOS'taki ayar sekmeleri → Java stab değerleri (2 = Ebeveyn, iOS'ta yok)
    static let STAB = [0, 1, 3, 4]
    func settings() {
        header("Ayarlar", nil)
        page.addView(seg(["Genel", "Ada", "Gizlilik", "Yardım"], MainActivity.STAB.firstIndex(of: stab) ?? 0, { [self] k in stab = MainActivity.STAB[k]; render() }))
        if stab == 1 { island(); return }
        if stab == 3 { privacy(); return }
        if stab == 4 { help(); return }
        Pages.themeCard(self)
        let g = Ui.card("Genel")
        toggle(g, "Simge hayvanımı göstersin", "Ana ekrandaki uygulama simgesi seçtiğin hayvana dönüşür (uygulamadan çıkınca değişir)", "iconPet", true)
        page.addView(g)
        // uyku ayarları iOS'ta oyun durumunda tutulur: önce oradan oku, değişince Mood.setSleep ile yaz
        sp.edit().putBoolean("nap", Mood.nap).putInt("sleep", Mood.sleepHour).putInt("wake", Mood.wakeHour).apply()
        let syncSleep: () -> Void = { [self] in Mood.setSleep(sp.getInt("sleep", 23), sp.getInt("wake", 8), sp.getBoolean("nap", true)) }
        let u = Ui.card("Uyku ve ihtiyaçlar")
        toggle(u, "Saatlik şekerleme", "Her saatin :30–:59 arası kısa bir uyku", "nap", true, syncSleep)
        slider(u, "Uyku saati", "sleep", 0, 23, 23, ":00", syncSleep)
        slider(u, "Uyanma saati", "wake", 0, 23, 8, ":00", syncSleep)
        u.addView(info("Tokluk, neşe ve enerji zamanla azalır. Besle, oyna ve uyumasına izin ver. Şarja takınca mama yer; şarj azalınca yorulur.")); page.addView(u)
        let a = Ui.card("Hakkında"); a.addView(info("Pawlet " + MainActivity.VERSION_NAME + " · Island Pet\nGeliştirici: GunudigoSTD\n© 2026 GunudigoSTD")); page.addView(a)
        let lc = Ui.card("Lisanslar")
        lc.addView(info("Pawlet Lite yapay zekâsı Gemma 3 1B üzerine kuruludur (Gemma Kullanım Koşulları, ai.google.dev/gemma/terms).\nPawlet Pro: Built with Llama. Llama 3.2 Community License, Copyright © Meta Platforms, Inc.\nllama.cpp (MIT) · MediaPipe (Apache 2.0) · DeepLab v3 (Apache 2.0) · Whisper (MIT) · sherpa-onnx (Apache 2.0)."))
        page.addView(lc)
    }
    /// Akıllı Ada ayarları
    func island() {
        let st = Ui.card("Durum")
        let acc = svcOn(), notif = NativeIsland.notifAllowed(), prom = NativeIsland.canPromote()
        // iOS: "Yüzen ada (Erişilebilirlik)" satırı Android'e özgü, gösterilmez
        statusRow(st, "Bildirim izni", notif ? "Verildi" : "Verilmedi", notif, notif ? nil : "İzin ver", { [self] in
            if sp.getBoolean("notif_asked", false) { NativeIsland.settings() }
            else { sp.edit().putBoolean("notif_asked", true).apply(); requestPermissions([Manifest.permission.POST_NOTIFICATIONS], 7) }
        })
        statusRow(st, "Yerel ada (Canlı Etkinlikler)", NativeIsland.promotedApi() ? (prom ? "Destekleniyor" : "İzin kapalı") : "Bu telefonda yok", prom,
                  NativeIsland.promotedApi() && !prom ? "Ayarlar" : nil, { NativeIsland.settings() })
        statusRow(st, "Kamera kesimi", Hub.cutout, true, nil, nil)
        page.addView(st)
        let reIsland: () -> Void = { [self] in attachIsland() }
        let g = Ui.card("Akıllı Ada")
        toggle(g, "Akıllı Ada", "Olaylarda ada genişlesin ve bildirim göstersin", "isl_on", true, reIsland)
        toggle(g, "Adayı göster", "Kapatınca hayvan adası gizlenir", "on", true, reIsland)
        let mt = Ui.text("Görünüm modu", 14, Ui.TEXT, true); mt.setPadding(0, Ui.dp(10), 0, Ui.dp(6)); g.addView(mt)
        let mn = ["Otomatik", "Yüzen", "Yerel", "İkisi"]; let m = sp.getInt("isl_mode", 0); let mr = Ui.row()
        for i in 0..<4 {
            let k = i
            let b = Ui.btn(mn[i], { [self] in
                if (k == 2 || k == 3) && !NativeIsland.supported() { toast("Bu telefonda yerel ada desteklenmiyor; yüzen ada kullanılacak.") }
                sp.edit().putInt("isl_mode", k).apply(); render(); attachIsland()
            })
            b.setTextSize(12.5); Ui.sel(b, m == k); mr.addView(b, wlp(i))
        }
        g.addView(mr); g.addView(info("Otomatik: ada açıksa yüzen ada, kapalıysa (destekleniyorsa) yerel canlı bildirim, o da yoksa uygulama içi ada."))
        let it = Ui.text("Animasyon yoğunluğu", 14, Ui.TEXT, true); it.setPadding(0, Ui.dp(12), 0, Ui.dp(6)); g.addView(it)
        let inn = ["Sakin", "Normal", "Canlı"]; let inten = Island.intensity(); let ir = Ui.row()
        for i in 0..<3 {
            let k = i
            let b = Ui.btn(inn[i], { [self] in sp.edit().putInt("isl_anim", k).apply(); render() })
            Ui.sel(b, inten == k); ir.addView(b, wlp(i))
        }
        g.addView(ir); g.addView(info("Sakin: yaysız geçiş ve daha seyrek oyun (pil dostu). Canlı: zıplayan yay ve sık animasyon.")); page.addView(g)
        let pv = Ui.card("Önizleme"); pv.addView(info(acc ? "Dokun: ekranın üstündeki ada genişler." : "Ada kapalı: önizleme bu ekranın üstünde görünür."))
        let pn = ["🔌 Şarj", "🪫 Düşük pil", "🍖 Açlık", "♥ Mutlu", "✓ Hedef", "🪙 Ödül", "⏰ Hatırlatma", "★ Seviye"]; var pr: LinearLayout? = nil
        for i in 0..<pn.count {
            if pr == nil || pr!.getChildCount() == 2 { let nr = Ui.row(); nr.setPadding(0, Ui.dp(8), 0, 0); pv.addView(nr); pr = nr }
            guard let cr = pr else { continue }
            let k = i
            let b = Ui.btn(pn[i], { Island.preview(k) }); cr.addView(b, wlp(cr.getChildCount()))
        }
        page.addView(pv)
        let ct = Ui.card("Bildirim türleri")
        for i in 0..<Island.CAT.count where Island.CAT[i] != "social" {   // iOS: sosyal medya süresi yok
            toggle(ct, Island.CAT_N[i], nil, "isl_cat_" + Island.CAT[i], true)
        }
        page.addView(ct)
        let ps = Ui.card("Konum ve boyut")
        toggle(ps, "Kameraya otomatik hizala", "Elle taşımadıysan ada kamera deliğine göre yerleşir", "isl_cut", true, reIsland)
        ps.addView(info("İpucu: Ekrandaki adaya basılı tut → sürükleyerek taşı, −/+ ile boyutu ayarla. Yatay ekranda ada genişlemez, video ve oyunları bölmez."))
        slider(ps, "Dikey konum", "y", 0, 80, 6, "dp", reIsland); slider(ps, "Yatay konum", "x", -150, 150, 0, "dp", reIsland)
        slider(ps, "Genişlik", "w", 80, 300, 170, "dp", reIsland); slider(ps, "Yükseklik", "h", 20, 60, 34, "dp", reIsland)
        let rr = Ui.row(); rr.setPadding(0, Ui.dp(10), 0, 0)
        rr.addView(Ui.btn("Konumu sıfırla", { [self] in
            sp.edit().remove("x").remove("y").remove("w").remove("h").apply(); toast("Ada varsayılan konuma döndü"); render(); attachIsland()
        }))
        ps.addView(rr)
        page.addView(ps)
    }
    func statusRow(_ p: LinearLayout, _ name: String, _ val: String, _ ok: Bool, _ act: String?, _ r: (() -> Void)?) {
        let row = Ui.row(); row.setPadding(0, Ui.dp(8), 0, Ui.dp(8)); row.addView(Ui.dot(ok ? Ui.OK : Ui.BAD))
        let c = Ui.col(); c.addView(Ui.text(name, 14, Ui.TEXT, true)); c.addView(Ui.text(val, 12.5, Ui.SUB, false)); row.addView(c, LinearLayout.LayoutParams(0, -2, 1))
        if let act = act { let b = Ui.btn(act, { r?() }); b.setTextSize(12.5); row.addView(b) }
        p.addView(row)
    }
    override func onRequestPermissionsResult(_ rc: Int, _ p: [String], _ g: [Int]) {
        super.onRequestPermissionsResult(rc, p, g)
        if rc == Health.REQ {
            if Health.granted() { toast("Health Connect bağlandı ❤️"); Health.sync { [self] in render() } }
            else { toast("İzin verilmedi. Health Connect uygulamasından da açabilirsin.") }
        }
        render()
    }
    // iOS: parental() (Ebeveyn: sosyal medya süre sınırı ve PIN kilidi) Android'e özgü, taşınmadı

    func privacy() {
        let pr = Ui.card("Gizlilik")
        // iOS: AdMob cümlesi ve "Reklam izinleri" düğmesi atlandı (reklam yok)
        pr.addView(info("Pawlet hesap istemez. Sayaçlar, görevler ve ayarlar yalnızca telefonunda tutulur."))
        let prr = Ui.row(); prr.setPadding(0, Ui.dp(10), 0, 0)
        prr.addView(Ui.btn("Gizlilik politikası", { [self] in open(Intent(Intent.ACTION_VIEW, Uri.parse(MainActivity.PRIVACY_URL))) }), wlp(0))
        pr.addView(prr)
        // iOS: "Erişilebilirlik ayarları" düğmesi Android'e özgü, gösterilmez
        page.addView(pr)
    }
    override func onActivityResult(_ rc: Int, _ res: Int, _ d: Intent?) {
        super.onActivityResult(rc, res, d)
        if rc == PetPhoto.REQ && res == RESULT_OK, let u = d?.getData() { PetPhoto.onResult(self, u) }
        if rc == Measure.REQ && res == RESULT_OK, let u = d?.getData() { Measure.onResult(self, u) }
        if rc == MealPhoto.REQ && res == RESULT_OK, let u = d?.getData() { MealPhoto.onResult(self, u) }
        if rc == Pages.STT_REQ && res == RESULT_OK, let d = d {
            if let l = d.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS), !l.isEmpty { Pages.pendingQ = l[0]; render() }
        }
        if rc == Pages.LLM_PICK && res == RESULT_OK, let u = d?.getData() {
            toast("Model kopyalanıyor…")
            Llm.importFrom(u, { [self] e in toast(e == nil ? "Model hazır" : "Olmadı: " + (e ?? "")); render() })
            render()
        }
    }
    func toggle(_ parent: LinearLayout, _ title: String, _ sub: String?, _ key: String, _ def: Bool, _ after: (() -> Void)? = nil) {
        let r = Ui.row(); r.setPadding(0, Ui.dp(6), 0, Ui.dp(8))
        let c = Ui.col(); c.addView(Ui.text(title, 15, Ui.TEXT, true)); if let sub = sub { c.addView(Ui.text(sub, 12.5, Ui.SUB, false)) }
        r.addView(c, LinearLayout.LayoutParams(0, -2, 1))
        let s = Switch(); Ui.tint(s); s.setChecked(sp.getBoolean(key, def))
        s.setOnCheckedChangeListener { [self] _, v in sp.edit().putBoolean(key, v).apply(); after?() }
        r.addView(s); parent.addView(r)
    }
    func slider(_ parent: LinearLayout, _ name: String, _ key: String, _ min: Int, _ max: Int, _ def: Int, _ unit: String, _ after: (() -> Void)? = nil) {
        let r = Ui.row(); r.setPadding(0, Ui.dp(10), 0, 0)
        let t = Ui.text(name, 14, Ui.TEXT, false); r.addView(t, LinearLayout.LayoutParams(0, -2, 1))
        let v = Ui.text("", 13, Ui.SUB, false); r.addView(v); parent.addView(r)
        let s = SeekBar(); Ui.tint(s); s.setMax(max - min); let cur = sp.getInt(key, def); s.setProgress(cur - min); v.setText("\(cur)" + unit); parent.addView(s)
        let l = L(sp, v, key, min, unit); l.after = after
        s.setOnSeekBarChangeListener(l)
    }

    // ---------- YARDIM
    func help() {
        // iOS: 1. "Adayı aç" (erişilebilirlik) ve 2. "Arka planda açık kalsın" (otomatik başlatma) adımları Android'e özgü
        let c = Ui.card("Sık sorulanlar")
        let q: [[String]] = [
            ["Ada kameraya denk gelmiyor", "Adaya basılı tut → sürükleyerek kameranın üstüne taşı, −/+ ile boyutunu ayarla, Bitti'ye bas. Yatay ekran konumu ayrı kaydedilir."],
            ["Hayvanım neden üzgün / aç?", "Tokluk, neşe ve enerji zamanla azalır. Ev sekmesinden ya da adaya dokunup panelden besle, oyna, sev. Şarj %15'in altına düşünce de acıkır."],
            ["Odayı nasıl değiştiririm?", "Ev → \"Odayı düzenle\". Eşyaları sürükle, aşağıdan ekle/kaldır, duvar ve zemin rengini seç."],
            ["Kendi hayvanımı nasıl yaparım?", "Hayvan → \"Benim hayvanım\". Çizgi film tarzında kulak/kuyruk/burun seçersin; Piksel tarzında kare kare çizersin."],
            ["Kilitli içerikleri nasıl açarım?", "Mağaza'dan kısa bir reklam izleyerek tek tek ya da Premium ile hepsini açabilirsin."],
            ["Premium'u başka telefonda nasıl açarım?", "Aynı Apple hesabıyla giriş yap, Mağaza → Geri yükle."],
            ["Widget nasıl eklenir?", "Ana ekranda boş yere basılı tut → sol üstteki + → Pawlet → Widget Ekle."]]
        for i in 0..<q.count {
            if i > 0 { c.addView(Ui.sep()) }
            let it = q[i]
            let box = Ui.col(); let r = Ui.row(); r.setPadding(0, Ui.dp(13), 0, Ui.dp(13))
            let t = Ui.text(it[0], 14.5, Ui.TEXT, false); r.addView(t, LinearLayout.LayoutParams(0, -2, 1))
            let pl = Ui.text("+", 18, Ui.SUB, false); r.addView(pl); box.addView(r)
            let ans = Ui.col(); ans.setVisibility(View.GONE); ans.setPadding(0, 0, 0, Ui.dp(14))
            let a = Ui.text(it[1], 13, Ui.SUB, false); a.setLineSpacing(CGFloat(0), 1.3); ans.addView(a)
            box.addView(ans)
            r.setOnClickListener {
                let o = ans.getVisibility() == View.VISIBLE
                ans.setVisibility(o ? View.GONE : View.VISIBLE); pl.setText(o ? "+" : "−"); t.setTextColor(o ? Ui.TEXT : Ui.ACC)
                if !o { ans.setAlpha(0); ans.animate().alpha(1).setDuration(200).start() }
            }
            c.addView(box)
        }
        page.addView(c)
        let cr: String? = sp.getString("crash", nil)
        if let cr = cr {
            let ec = Ui.card("Son hata kaydı")
            let t = Ui.text(cr, 11, Ui.BAD, false); t.setTypeface(Typeface.MONOSPACE); t.setMaxLines(12); ec.addView(t)
            let br = Ui.row(); br.setPadding(0, Ui.dp(10), 0, 0)
            br.addView(Ui.btn("Kopyala", { [self] in
                (getSystemService(CLIPBOARD_SERVICE) as? ClipboardManager)?.setPrimaryClip(ClipData.newPlainText("hata", cr)); toast("Kopyalandı")
            }), wlp(0))
            br.addView(Ui.btn("Temizle", { [self] in sp.edit().remove("crash").apply(); render() }), wlp(1)); ec.addView(br); page.addView(ec)
        }
    }
    func step(_ no: Int, _ title: String, _ body: String, _ act: String, _ r: @escaping () -> Void, _ ok: (() -> Bool)?) {
        let c = Ui.card(nil); let top = Ui.row()
        let num = Ui.text("\(no)", 13, Ui.TEXT, true); num.setGravity(Gravity.CENTER); num.setBackground(Ui.bg(Ui.BTN, Ui.BTNLINE, 13)); top.addView(num, LinearLayout.LayoutParams(Ui.dp(26), Ui.dp(26)))
        let t = Ui.text(title, 15.5, Ui.TEXT, true); t.setPadding(Ui.dp(12), 0, 0, 0); top.addView(t, LinearLayout.LayoutParams(0, -2, 1))
        if let ok = ok {
            let s = Ui.text("", 12.5, Ui.SUB, false); top.addView(s)
            live.append(Runnable { let o = ok(); s.setText(o ? "tamam" : "yapılmadı"); s.setTextColor(o ? Ui.OK : Ui.BAD) })
        }
        c.addView(top)
        let b = Ui.text(body, 13, Ui.SUB, false); b.setLineSpacing(CGFloat(0), 1.25); b.setPadding(0, Ui.dp(10), 0, Ui.dp(12)); c.addView(b)
        let br = Ui.row(); br.addView(Ui.btn(act, r)); c.addView(br); page.addView(c)
    }
}

final class SwatchView: CanvasView {
    let a: Int, b: Int
    var selV: Bool
    func sel(_ s: Bool) { if selV != s { selV = s; invalidate() } }
    let p = Paint(Paint.ANTI_ALIAS_FLAG)

    init(_ a: Int, _ b: Int, _ sel: Bool) {
        self.a = a; self.b = b; selV = sel
        super.init(frame: .zero)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) desteklenmez") }

    override func onDraw(_ c: Canvas) {
        let w = CGFloat(getWidth()), h = CGFloat(getHeight()), r = min(w, h) / 2 - CGFloat(Ui.dp(3))
        p.setStyle(.FILL); p.setColor(a); c.drawCircle(w / 2, h / 2, r, p)
        p.setColor(b); c.drawArc(w / 2 - r, h / 2 - r, w / 2 + r, h / 2 + r, 20, 140, true, p)
        if selV { p.setStyle(.STROKE); p.setStrokeWidth(CGFloat(Ui.dp(2))); p.setColor(Ui.TEXT); c.drawCircle(w / 2, h / 2, r + CGFloat(Ui.dp(2)), p) }
    }
}

extension MainActivity {
    final class L: SeekBar_OnSeekBarChangeListener {
        let sp: SharedPreferences
        let t: TextView
        let key: String, unit: String
        let min: Int
        /// iOS: değer yazıldıktan sonra çalışan ek iş (uyku ayarı, ada konumu)
        var after: (() -> Void)?
        init(_ sp: SharedPreferences, _ t: TextView, _ k: String, _ m: Int, _ u: String) { self.sp = sp; self.t = t; key = k; min = m; unit = u }
        func onProgressChanged(_ x: SeekBar, _ p: Int, _ u: Bool) {
            let v = p + min
            t.setText("\(v)" + unit)
            sp.edit().putInt(key, v).apply()
            after?()
        }
    }
}
