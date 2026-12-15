import UIKit

// Onboard.java: ilk açılış karşılaması (amaç, kısa profil, dost seçimi). Seçimler ana sayfa önerisini,
// görevleri ve ücretsiz koçu kişiselleştirir.
// Notlar: Java'daki tek elemanlı diziler (int[] st, Runnable[] draw) paylaşılan kutu `Onboard.Ref` ile tutulur.

enum Onboard {
    /// Java tek elemanlı dizi karşılığı (başvuru ile paylaşılan değer)
    final class Ref<T> {
        var v: T
        init(_ v: T) { self.v = v }
    }

    // amaç → {Kb hedefi, ücretsiz koç kategorisi}
    static var GOAL = ["Kilo vermek", "Kas kazanmak", "Kondisyon", "Odaklanmak", "Daha iyi uyku", "Sağlıklı yaşam"]
    static var GOAL_I = ["🔥", "💪", "🫀", "🎯", "🌙", "🌿"]
    static var GOAL_D = ["Kalori açığı, yürüyüş ve hafif antrenman", "Protein ve kuvvet antrenmanı", "Kardiyo ve dayanıklılık", "Ders ve iş için Pomodoro ve odak", "Uyku düzeni ve rahatlama", "Dengeli beslenme, su ve hareket"]
    static var KB = [0, 1, 2, 4, 4, 4], PACK = [1, 0, 0, 2, 3, 1]
    static var SP = [0, 1, 2, 3, 4, 5, 7, 8]

    static func done() -> Bool { SharedPreferences.p.getBoolean("ob_done", false) }
    static func goal() -> Int { SharedPreferences.p.getInt("ob_goal", -1) }
    static func tip() -> String? {
        switch goal() {
        case 0: return "Hedefin kilo vermek: bugün 30 dakika tempolu yürüyüş ve akşam yemeğinde yarım porsiyon pilav yeter."
        case 1: return "Hedefin kas: bugün her öğüne bir protein kaynağı ekle ve bir kuvvet antrenmanı yap."
        case 2: return "Hedefin kondisyon: 20 dakikalık kardiyo ve ardından 5 dakika esneme iyi gider."
        case 3: return "Hedefin odak: 25 dakikalık bir Pomodoro başlat, telefonu ters çevir."
        case 4: return "Hedefin iyi uyku: yatmadan bir saat önce ekranı kıs, Uyku araçlarından yatış saatine bak."
        case 5: return "Hedefin sağlıklı yaşam: bugün 8 bardak su, bir porsiyon sebze ve 15 dakika yürüyüş."
        default: return nil
        }
    }

    static func show(_ a: MainActivity) {
        let d = Ref<Dialog?>(nil)
        let st = Ref(0)
        let sp = a.sp
        var g = -1
        var sex = sp.getBoolean("d_male", true) ? 0 : 1
        var act = sp.getInt("d_act", 2)
        var spc = sp.getInt("species", 0)
        let root = Ui.col(); Ui.edge(root)
        let dots = Ui.row(); dots.setGravity(Gravity.CENTER); dots.setPadding(0, Ui.dp(18), 0, Ui.dp(6)); root.addView(dots)
        let sv = ScrollView(); sv.setFillViewport(true)
        let body = Ui.col(); body.setPadding(Ui.dp(22), Ui.dp(10), Ui.dp(22), Ui.dp(10)); sv.addView(body)
        root.addView(sv, LinearLayout.LayoutParams(-1, 0, 1))
        let bar = Ui.row(); bar.setPadding(Ui.dp(18), Ui.dp(8), Ui.dp(18), Ui.dp(18)); root.addView(bar)
        let age = num(sp.getInt("d_age", 25)), cm = num(sp.getInt("d_cm", 170)), kg = num(sp.getInt("d_kg", 70))
        let name = EditText(); name.setSingleLine(true)
        let curName: String = sp.getString("pet_name", "")
        name.setText(curName); name.setHint("Örn. Minnoş"); style(name)
        let draw = Ref<(() -> Void)?>(nil)
        draw.v = {
            body.removeAllViews(); bar.removeAllViews(); dots.removeAllViews()
            for i in 0..<5 {
                let v = View()
                v.setBackground(Ui.bg(i == st.v ? Ui.ACC : Ui.LINE, 0, 4))
                let l = LinearLayout.LayoutParams(Ui.dp(i == st.v ? 22 : 8), Ui.dp(8)); l.setMargins(Ui.dp(3), 0, Ui.dp(3), 0)
                dots.addView(v, l)
            }
            let next: () -> Void = { st.v += 1; draw.v?() }
            switch st.v {
            case 0:
                let e = Ui.text("🐾", 72, Ui.TEXT, false); e.setGravity(Gravity.CENTER); e.setPadding(0, Ui.dp(40), 0, Ui.dp(10)); body.addView(e)
                body.addView(center(Ui.text("Pawlet'e hoş geldin!", 26, Ui.TEXT, true)))
                body.addView(center(Ui.text("Spor, beslenme, odak ve uyku için minik dostunla birlikte ilerle. Seni tanıyalım, her şeyi sana göre ayarlayalım. 1 dakika sürer.", 15, Ui.SUB, false)))
                let f = ["🏋  Kişisel antrenman ve form takibi", "🥗  Türk mutfağıyla kalori ve tarifler", "🎯  Odak, uyku ve rahatlama araçları", "🤖  İnternetsiz yapay zekâ koçlar"]
                for s in f {
                    let t = Ui.text(s, 14.5, Ui.TEXT, false); t.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 16, 1)); t.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
                    let l = LinearLayout.LayoutParams(-1, -2); l.topMargin = Ui.dp(8); body.addView(t, l)
                }
                bar.addView(Ui.primary("Başlayalım", next), LinearLayout.LayoutParams(-1, -2))
            case 1:
                title(body, "Amacın ne?", "Ana sayfa önerileri, görevler ve ücretsiz koçun buna göre seçilir.")
                for i in 0..<GOAL.count {
                    let k = i
                    let c = opt(GOAL_I[i], GOAL[i], GOAL_D[i], g == i)
                    c.setOnClickListener { g = k; draw.v?() }
                    body.addView(c)
                }
                back(a, bar, st, draw)
                let n = Ui.primary("Devam", { if g < 0 { a.toast("Bir amaç seç"); return }; next() })
                bar.addView(n, a.wlp(1))
            case 2:
                title(body, "Seni biraz tanıyalım", "Günlük kalori ve su hedefin bunlardan hesaplanır. Bilgiler yalnızca telefonunda kalır.")
                body.addView(lbl("Cinsiyet"))
                let r = Ui.row(); let sx = ["Erkek", "Kadın"]
                for i in 0..<2 {
                    let k = i
                    let c = Recipes.chip(sx[i], sex == i); c.setGravity(Gravity.CENTER)
                    c.setOnClickListener { sex = k; draw.v?() }
                    r.addView(c, a.wlp(i))
                }
                body.addView(r)
                let r2 = Ui.row(); r2.setPadding(0, Ui.dp(6), 0, 0)
                r2.addView(field("Yaş", age), a.wlp(0)); r2.addView(field("Boy (cm)", cm), a.wlp(1)); r2.addView(field("Kilo (kg)", kg), a.wlp(1)); body.addView(r2)
                body.addView(lbl("Günlük hareket"))
                for i in 0..<Diet.ACT.count {
                    let k = i
                    let c = Recipes.chip(Diet.ACT[i], act == i)
                    c.setOnClickListener { act = k; draw.v?() }
                    let l = LinearLayout.LayoutParams(-1, -2); l.topMargin = Ui.dp(6); body.addView(c, l)
                }
                back(a, bar, st, draw); bar.addView(Ui.primary("Devam", next), a.wlp(1))
            case 3:
                title(body, "Dostunu seç", "Seninle birlikte büyüyecek. Sonra Pet sekmesinden değiştirebilirsin.")
                let gr = GridLayout(); gr.setColumnCount(4)
                for s in SP {
                    let k = s
                    let c = Ui.col(); c.setGravity(Gravity.CENTER); c.setPadding(0, Ui.dp(10), 0, Ui.dp(10))
                    c.setBackground(Ui.bg2(spc == s ? Ui.ACC : Ui.CARD, spc == s ? Ui.ACC : Ui.LINE, 16, 1.5))
                    // iOS: emoji pati ikonuna dönüşüyordu; hayvanın kendi çizimi gösterilir
                    let im = ImageView(); im.setImageBitmap(face(s))
                    c.addView(im, LinearLayout.LayoutParams(Ui.dp(52), Ui.dp(52)))
                    let t = Ui.text(Toon.SPECIES[s], 12, spc == s ? Ui.ON_ACC : Ui.TEXT, true); c.addView(t)
                    c.setOnClickListener { spc = k; draw.v?() }
                    let gl = GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED, CGFloat(1)), GridLayout.spec(GridLayout.UNDEFINED, CGFloat(1)))
                    gl.width = 0; gl.setMargins(Ui.dp(4), Ui.dp(4), Ui.dp(4), Ui.dp(4))
                    gr.addView(c, gl)
                }
                body.addView(gr); body.addView(lbl("Adı")); body.addView(name)
                back(a, bar, st, draw); bar.addView(Ui.primary("Devam", next), a.wlp(1))
            default:
                let gi = max(0, g)
                let pk = PACK[gi]
                let e = ImageView(); e.setImageBitmap(face(spc))
                let el = LinearLayout.LayoutParams(Ui.dp(110), Ui.dp(110)); el.gravity = Gravity.CENTER_HORIZONTAL; el.topMargin = Ui.dp(24); el.bottomMargin = Ui.dp(8)
                body.addView(e, el)
                let nm = trim(name.getText())
                body.addView(center(Ui.text("Hazırsın" + (nm.isEmpty ? "" : ", " + nm + " seni bekliyor") + "!", 23, Ui.TEXT, true)))
                let s = ["🎯  Amacın: " + GOAL[gi],
                         "🔥  Günlük hedef: yaklaşık \(kcal(sex == 0, v(kg, 70), v(cm, 170), v(age, 25), act, KB[gi])) kcal",
                         "🤖  Ücretsiz koçun: " + AiPacks.ICON[pk] + " " + AiPacks.NAME[pk],
                         "🚩  Günlük görevler ve öneriler amacına göre"]
                for x in s {
                    let t = Ui.text(x, 15, Ui.TEXT, false); t.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 16, 1)); t.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
                    let l = LinearLayout.LayoutParams(-1, -2); l.topMargin = Ui.dp(8); body.addView(t, l)
                }
                back(a, bar, st, draw)
                bar.addView(Ui.primary("Pawlet'e başla", {
                    let gg = max(0, g)
                    let ed = sp.edit().putBoolean("ob_done", true).putInt("ob_goal", gg).putBoolean("d_male", sex == 0).putInt("d_act", act)
                        .putInt("d_age", v(age, 25)).putInt("d_cm", v(cm, 170)).putInt("d_kg", v(kg, 70)).putInt("d_goal", KB[gg]).putString("pet_name", trim(name.getText()))
                    if !AiPacks.onboarded() { ed.putInt("ai_free", pk) }
                    ed.apply()
                    Kb.setGoal(0, KB[gg])
                    a.pick("species", spc)
                    d.v?.dismiss()
                    draw.v = nil
                    a.toast("Hoş geldin! Planın hazır 🐾")
                }), a.wlp(1))
            }
            Ui.enter(body)
        }
        draw.v?()
        let dl = Sheet.full(a, root)
        d.v = dl
        dl.setCancelable(false)
        dl.show()
    }

    private static var faces: [Int: Bitmap] = [:]
    static func face(_ s: Int) -> Bitmap {
        if let b = faces[s] { return b }
        let b = Toon.headFor(s); faces[s] = b; return b
    }
    static var EMO = ["🐱", "🐶", "🐰", "🦊", "🐼", "🐧", "🎨", "🐹", "🐻", "🐨", "🦝", "🐺", "🐿", "🐭", "🐑", "🐯"]

    static func kcal(_ male: Bool, _ kg: Int, _ cm: Int, _ age: Int, _ act: Int, _ kb: Int) -> Int {
        var b: CGFloat = 10 * CGFloat(kg) + 6.25 * CGFloat(cm)
        b = b - 5 * CGFloat(age) + (male ? 5 : -161)
        let t = b * Diet.ACT_F[max(0, min(4, act))]
        return jround((kb == 0 ? t - 400 : kb == 1 ? t + 250 : t) / 10) * 10
    }
    static func v(_ e: EditText, _ d: Int) -> Int {
        guard let x = Int(trim(e.getText())) else { return d }
        return x > 0 && x < 300 ? x : d
    }
    static func num(_ v: Int) -> EditText {
        let e = EditText()
        e.setInputType(InputType.TYPE_CLASS_NUMBER)
        e.setText(String(v))
        e.setSingleLine(true)
        style(e)
        e.setGravity(Gravity.CENTER)
        return e
    }
    static func style(_ e: EditText) {
        e.setTextColor(Ui.TEXT); e.setHintTextColor(Ui.MUTED); e.setTextSize(16)
        e.setBackground(Ui.bg2(Ui.CARD, Ui.LINE, 14, 1.5)); e.setPadding(Ui.dp(12), Ui.dp(10), Ui.dp(12), Ui.dp(10))
    }
    static func field(_ l: String, _ e: EditText) -> UIView {
        let c = Ui.col()
        c.addView(lbl(l))
        c.addView(e)
        return c
    }
    static func lbl(_ s: String) -> TextView {
        let t = Ui.text(s, 13, Ui.SUB, true)
        t.setPadding(Ui.dp(2), Ui.dp(14), 0, Ui.dp(6))
        return t
    }
    static func center(_ t: TextView) -> TextView {
        t.setGravity(Gravity.CENTER)
        t.setPadding(0, Ui.dp(6), 0, Ui.dp(6))
        return t
    }
    static func title(_ b: LinearLayout, _ t: String, _ s: String) {
        let h = Ui.text(t, 25, Ui.TEXT, true); h.setPadding(0, Ui.dp(14), 0, Ui.dp(4)); b.addView(h)
        let x = Ui.text(s, 14, Ui.SUB, false); x.setPadding(0, 0, 0, Ui.dp(10)); b.addView(x)
    }
    static func opt(_ ic: String, _ t: String, _ d: String, _ on: Bool) -> LinearLayout {
        let c = Ui.row()
        c.setBackground(Ui.bg2(on ? Ui.ACC : Ui.CARD, on ? Ui.ACC : Ui.LINE, 18, 1.5)); c.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12))
        c.addView(Ui.text(ic, 26, Ui.TEXT, false))
        let x = Ui.col(); x.setPadding(Ui.dp(14), 0, 0, 0)
        x.addView(Ui.text(t, 16, on ? Ui.ON_ACC : Ui.TEXT, true)); x.addView(Ui.text(d, 12.5, on ? Ui.ON_ACC : Ui.SUB, false))
        c.addView(x, LinearLayout.LayoutParams(0, -2, 1))
        let l = LinearLayout.LayoutParams(-1, -2); l.topMargin = Ui.dp(8); c.setLayoutParams(l)
        c.setOnTouchListener(Ui.PRESS)
        return c
    }
    static func back(_ a: MainActivity, _ bar: LinearLayout, _ st: Ref<Int>, _ draw: Ref<(() -> Void)?>) {
        bar.addView(Ui.btn("Geri", { st.v -= 1; draw.v?() }), a.wlp(0))
    }

    /// Java String.trim()
    private static func trim(_ s: String) -> String { s.trimmingCharacters(in: .whitespacesAndNewlines) }
}
