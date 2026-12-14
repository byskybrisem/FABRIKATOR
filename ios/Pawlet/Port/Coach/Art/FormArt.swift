import UIKit

/// Doğru form çizimleri: her hareket için iki anahtar kare (başlangıç/bitiş) arasında oynayan manken insan + kısa ipuçları.
/// Görsel kodla çizilir. Noktalar 100x100 kutuda:
/// 0 baş,1 omuz,2 dirsek,3 bilek,4 kalça,5 diz,6 ayak bileği,7 ayak ucu,8 dirsek2,9 bilek2,10 diz2,11 ayak bileği2
/// (Android FormArt.java birebir. K/CUE/ERR/BAD dizilerinde Java null → Swift nil. Java'daki K[ex][0]!=K[ex][1]
/// referans karşılaştırması içerik karşılaştırmasıyla yapılır; aynı diziyi paylaşan hareketlerde sonuç aynıdır.)
enum FormArt {
    static var BONE: [[Int]] = [[1, 4], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [1, 8], [8, 9], [4, 10], [10, 11]]
    static func P(_ v: CGFloat...) -> [CGFloat] { v }
    static func stand() -> [CGFloat] { P(50, 12, 50, 24, 50, 38, 50, 50, 50, 50, 50, 71, 50, 92, 58, 92, 50, 38, 50, 50, 50, 71, 50, 92) }
    static func pushUp() -> [CGFloat] { P(82, 48, 74, 52, 74, 66, 74, 80, 46, 58, 30, 64, 14, 70, 10, 80, 74, 66, 74, 80, 30, 64, 14, 70) }

    /// [hareket][0=başlangıç,1=bitiş]
    static var K: [[[CGFloat]]?] = FormArt.makeK()
    static var CUE: [[String]?] = FormArt.makeCUE()

    private static func makeK() -> [[[CGFloat]]?] {
        var K = [[[CGFloat]]?](repeating: nil, count: 18)
        K[0] = [P(50, 12, 50, 24, 62, 26, 74, 26, 50, 50, 51, 71, 50, 92, 60, 92, 62, 26, 74, 26, 51, 71, 50, 92),
                P(40, 38, 43, 48, 58, 46, 72, 46, 30, 68, 54, 68, 52, 92, 62, 92, 58, 46, 72, 46, 54, 68, 52, 92)]
        K[1] = [pushUp(), P(84, 68, 74, 70, 61, 75, 74, 80, 46, 72, 30, 74, 14, 76, 10, 80, 61, 75, 74, 80, 30, 74, 14, 76)]
        K[2] = [P(22, 70, 30, 74, 16, 68, 20, 74, 56, 76, 70, 62, 84, 78, 90, 78, 16, 68, 20, 74, 70, 62, 84, 78),
                P(30, 56, 36, 64, 26, 52, 26, 59, 56, 76, 70, 62, 84, 78, 90, 78, 26, 52, 26, 59, 70, 62, 84, 78)]
        let pl = P(84, 58, 76, 62, 76, 78, 88, 78, 48, 64, 30, 68, 14, 72, 10, 78, 76, 78, 88, 78, 30, 68, 14, 72)
        K[3] = [pl, pl]
        K[4] = [P(50, 12, 50, 24, 42, 38, 46, 50, 50, 50, 51, 71, 50, 92, 58, 92, 42, 38, 46, 50, 51, 71, 50, 92),
                P(48, 30, 48, 42, 40, 54, 46, 64, 48, 64, 68, 66, 68, 92, 76, 92, 40, 54, 46, 64, 40, 86, 24, 90)]
        K[5] = [P(50, 14, 50, 26, 52, 12, 54, 2, 50, 52, 50, 72, 50, 92, 58, 92, 48, 12, 46, 2, 50, 72, 50, 92), pushUp()]
        K[6] = [P(50, 12, 50, 24, 42, 36, 40, 48, 50, 52, 46, 72, 46, 92, 46, 92, 58, 36, 60, 48, 54, 72, 54, 92),
                P(50, 10, 50, 22, 36, 14, 42, 2, 50, 50, 38, 70, 30, 90, 30, 90, 64, 14, 58, 2, 62, 70, 70, 90)]
        K[7] = [P(50, 14, 50, 26, 58, 36, 60, 24, 48, 52, 52, 72, 56, 92, 64, 92, 54, 38, 56, 26, 42, 72, 36, 92),
                P(52, 14, 52, 26, 70, 25, 84, 24, 48, 52, 52, 72, 56, 92, 64, 92, 54, 38, 56, 26, 42, 72, 36, 92)]
        let tr = P(50, 10, 50, 22, 42, 12, 50, 2, 50, 50, 50, 72, 50, 92, 56, 92, 58, 12, 50, 2, 64, 62, 52, 68)
        K[8] = [tr, tr]
        K[9] = [P(14, 80, 22, 80, 28, 86, 36, 88, 50, 80, 66, 66, 74, 88, 80, 88, 28, 86, 36, 88, 66, 66, 74, 88),
                P(14, 80, 22, 80, 28, 86, 36, 88, 48, 62, 66, 62, 74, 88, 80, 88, 28, 86, 36, 88, 66, 62, 74, 88)]
        K[10] = [P(50, 12, 50, 24, 44, 36, 50, 28, 50, 50, 62, 52, 60, 70, 66, 72, 56, 38, 58, 48, 50, 71, 50, 92),
                 P(50, 12, 50, 24, 56, 36, 60, 28, 50, 50, 50, 71, 50, 92, 58, 92, 44, 38, 42, 48, 62, 52, 60, 70)]
        K[11] = K[10]
        K[12] = K[10]
        K[13] = [P(50, 12, 50, 24, 42, 36, 36, 46, 50, 52, 48, 72, 47, 92, 47, 92, 58, 36, 64, 46, 52, 72, 53, 92),
                 P(50, 8, 50, 20, 42, 32, 36, 42, 50, 48, 47, 68, 47, 86, 47, 86, 58, 32, 64, 42, 53, 68, 53, 86)]
        K[14] = [P(50, 12, 50, 24, 52, 12, 54, 2, 50, 50, 50, 71, 50, 92, 58, 92, 48, 12, 46, 2, 50, 71, 50, 92),
                 P(66, 60, 60, 52, 58, 70, 56, 88, 46, 50, 46, 71, 46, 92, 54, 92, 58, 70, 56, 88, 46, 71, 46, 92)]
        K[15] = [P(50, 12, 50, 24, 52, 38, 52, 52, 50, 50, 50, 71, 50, 92, 58, 92, 48, 38, 48, 52, 50, 71, 50, 92),
                 P(50, 12, 50, 24, 52, 38, 62, 28, 50, 50, 50, 71, 50, 92, 58, 92, 48, 38, 58, 28, 50, 71, 50, 92)]
        K[16] = K[10]
        K[17] = K[10]
        return K
    }

    private static func makeCUE() -> [[String]?] {
        var CUE = [[String]?](repeating: nil, count: 18)
        CUE[0] = ["Ayaklar omuz genişliğinde, topuklar yerde", "Kalçayı geriye it, diz ayak ucu yönünde", "Uyluk yere paralel olana kadar in, sırt düz"]
        CUE[1] = ["Eller omuz altında, vücut baştan topuğa düz", "Dirsekler ~45° açıyla, göğüs yere yaklaşana kadar in", "Kalça düşmesin ya da havaya kalkmasın"]
        CUE[2] = ["Dizler bükük, ayaklar yerde", "Omuzları karın kaslarıyla kaldır, boynu çekme", "Yavaş in, belini yere bastır"]
        CUE[3] = ["Dirsekler omuz altında", "Baştan topuğa düz çizgi, karnı sık", "Kalça ne düşük ne yüksek, nefesi tutma"]
        CUE[4] = ["Büyük bir adım at, gövde dik", "Ön diz 90°, ayak bileğinin üstünde", "Arka diz yere yaklaşsın ama değmesin"]
        CUE[5] = ["Çömel, elleri yere koy", "Ayakları geri at, düz plank pozisyonu", "Ayakları geri çek, patlayıcı şekilde zıpla"]
        CUE[6] = ["Kollar yanlardan başın üstüne", "Bacaklar omuzdan geniş açılsın", "Ayak uçlarına yumuşak bas"]
        CUE[7] = ["Eller çene hizasında, dirsekler kapalı", "Yumruğu düz vur, omuzla destekle", "Vurduktan sonra elini hemen savunmaya getir"]
        CUE[8] = ["Ağırlık tek ayakta, kalça seviyede", "Ayak tabanı diz üstüne ya da altına (dize değil)", "Göz sabit bir noktada, yavaş nefes"]
        CUE[9] = ["Sırtüstü, dizler bükük, kollar yanda", "Kalçayı omuz-diz çizgisine kadar kaldır", "Kalçayı sık, beli aşırı bükme"]
        CUE[10] = ["Dizleri kalça hizasına kadar kaldır", "Kollar dirsekten 90° bükük salınsın", "Ayak ucuyla yumuşak bas, gövde dik"]
        CUE[11] = ["Dik dur, omuzlar gevşek", "Topuktan bas, ayak ucundan it", "Kollar doğal salınsın"]
        CUE[12] = ["Sele kalça hizasında", "Pedalın en altında diz hafif bükük", "Sırt düz, omuzlar gevşek"]
        CUE[13] = ["Dirsekler gövdeye yakın", "İpi bileklerle çevir, kollarla değil", "Alçak zıpla, ayak ucuna in"]
        CUE[14] = ["Kalçadan katlan, sırtı yuvarlama", "Gerginlik hissedince 20-30 sn bekle", "Ağrı değil hafif gerilme hissetmelisin"]
        CUE[15] = ["Dirsekler gövdeye sabit", "Yalnızca ön kolu kaldır, gövdeyi sallama", "İndirirken yavaş ve kontrollü"]
        CUE[16] = ["Dizler hafif bükük, ağırlık ayak önünde", "Topu parmak uçlarıyla sür", "Gözün yerde değil sahada olsun"]
        CUE[17] = ["Isınmadan başlama", "Pas verirken destek ayağı topun yanında", "Yön değiştirirken dizini içe kırma"]
        return CUE
    }

    static var ERR: [[String]?] = FormArt.makeERR()
    private static func makeERR() -> [[String]?] {
        var ERR = [[String]?](repeating: nil, count: 18)
        ERR[0] = ["Dizlerin içe çökmesi", "Topukların yerden kalkması", "Sırtın yuvarlanması, öne aşırı eğilme", "Yeterince inmemek (yarım squat)"]
        ERR[1] = ["Kalçanın düşmesi ya da havaya kalkması", "Dirseklerin yana açılması", "Başı öne uzatmak"]
        ERR[2] = ["Elleri ensede kenetleyip boynu çekmek", "Hızlı ve kontrolsüz inmek"]
        ERR[3] = ["Belin çökmesi", "Kalçanın havaya kalkması", "Nefesi tutmak"]
        ERR[4] = ["Ön dizin ayak ucunu çok geçmesi", "Gövdenin öne düşmesi", "Adımın çok kısa olması"]
        ERR[5] = ["Plank anında belin çökmesi", "Sert ve gürültülü iniş"]
        ERR[6] = ["Topuklarla sert inmek", "Kolları yarım kaldırmak"]
        ERR[7] = ["Vuruştan sonra eli düşürmek", "Yalnızca kolla vurmak, gövdeyi döndürmemek"]
        ERR[9] = ["Beli aşırı bükmek", "Kalçayı sıkmadan kaldırmak"]
        ERR[14] = ["Sırtı yuvarlamak", "Esnerken yaylanmak (sıçratmak)"]
        ERR[15] = ["Gövdeyi sallayarak kaldırmak", "Dirsekleri öne kaydırmak"]
        return ERR
    }

    /// Yanlış form: hatalı bitiş pozu, risk bölgesi (a→b eklemleri arasında f oranında), kind=Anat türü (büyüteçte anatomi)
    final class Bad {
        let p: [CGFloat]
        let a: Int, b: Int
        let f: CGFloat
        let kind: Int
        let hurt: String, why: String, fix: String
        init(_ p: [CGFloat], _ a: Int, _ b: Int, _ f: CGFloat, _ kind: Int, _ hurt: String, _ why: String, _ fix: String) {
            self.p = p; self.a = a; self.b = b; self.f = f; self.kind = kind; self.hurt = hurt; self.why = why; self.fix = fix
        }
    }
    /// base'in kopyası; (indeks,x,y) üçlüleri değiştirilir
    static func mod(_ b: [CGFloat], _ v: CGFloat...) -> [CGFloat] {
        var r = b
        var i = 0
        while i + 2 < v.count {
            let j = ji(v[i])
            r[j * 2] = v[i + 1]; r[j * 2 + 1] = v[i + 2]
            i += 3
        }
        return r
    }
    static func mid(_ a: [CGFloat], _ b: [CGFloat]) -> [CGFloat] {
        var r = [CGFloat](repeating: 0, count: a.count)
        for i in 0..<a.count { r[i] = (a[i] + b[i]) / 2 }
        return r
    }

    static var BAD: [[Bad]?] = FormArt.makeBAD()
    private static func makeBAD() -> [[Bad]?] {
        var BAD = [[Bad]?](repeating: nil, count: 18)
        var e: [CGFloat]
        e = K[0]![1]
        BAD[0] = [
            Bad(mod(e, 5, 62, 70, 10, 62, 70), 5, 5, 0, Anat.LIG, "Diz bağı ve menisküs zorlanması", "Diz içe çöktüğünde yük kaslardan dizin iç bağına (MCL) ve menisküse geçer. Tekrarladıkça diz içinde ağrı, ağır kiloda bağ yırtılması riski artar.", "Dizleri ayak uçlarıyla aynı yöne doğru dışa it. Ağırlığı azalt, gerekirse dizlerin üstüne lastik bant tak."),
            Bad(mod(e, 5, 62, 68, 6, 56, 86, 7, 62, 92, 10, 62, 68, 11, 56, 86), 6, 5, 0.3, Anat.TEN, "Diz kapağı tendonu ve ayak bileği yükü", "Topuk kalkınca denge ayak ucuna kayar, diz öne fırlar ve diz kapağı tendonu fazla yüklenir. Zamanla diz önünde ağrı (atlayıcı dizi) yapabilir.", "Ağırlığı topuklara ver. Ayak bileğin sertse topuk altına ince bir plaka koy ve bilek esnetmesi yap."),
            Bad(mod(e, 0, 62, 56, 1, 54, 58, 2, 66, 64, 3, 78, 64, 8, 66, 64, 9, 78, 64), 1, 4, 0.7, Anat.DISC, "Bel fıtığı ve bel kası yırtılması riski", "Sırt yuvarlanınca bel omurları arasındaki disklere öne doğru baskı biner. Bel kasları kontrolsüz gerilir; ani ağrı, kas yırtılması ve uzun vadede fıtık riski doğar.", "Göğsü dik tut, bakışını ileriye ver, karnını sık. Belin düz kalabildiği derinliğe kadar in."),
            Bad(mid(K[0]![0], e), 4, 5, 0.5, Anat.NONE, "Sakatlık değil, verim kaybı", "Yarım inişte kalça ve uyluk kasları tam çalışmaz, ilerlemen yavaşlar. Ağır kiloda yarım squat dizlere de daha çok yük bindirir.", "Uyluk yere paralel olana kadar in. Zorlanıyorsan ağırlığı azalt ya da bir sandalyeye oturup kalk."),
        ]
        e = K[1]![1]
        BAD[1] = [
            Bad(mod(e, 4, 46, 82, 5, 30, 80, 10, 30, 80), 1, 4, 0.85, Anat.DISC, "Bel omurlarına baskı", "Kalça düşünce bel aşırı çukurlaşır, yük karın kaslarından bel omurlarına geçer. Bel ağrısı ve bel kası zorlanması yapar.", "Kalçanı ve karnını sık, vücudun baştan topuğa tahta gibi düz kalsın. Zorsa dizlerin üstünde yap."),
            Bad(mod(e, 2, 70, 56, 8, 70, 56), 1, 2, 0.15, Anat.TEN, "Omuz sıkışması, rotator manşet yırtılması riski", "Dirsekler 90° yana açılınca omuz ekleminin önü sıkışır. Omuzdaki küçük kaslar (rotator manşet) zorlanır; ağrı ve tekrarda kas/tendon yırtılması riski artar.", "Dirsekleri gövdeye 45° açıyla tut, yukarıdan bakınca ok ucu gibi görünsün."),
            Bad(mod(e, 0, 88, 78), 0, 1, 0.5, Anat.NONE, "Boyun kası gerginliği", "Başı öne uzatmak boyun kaslarını sürekli gerer; boyun ve sırt üstünde ağrı yapar.", "Başını gövdenle aynı çizgide tut, ellerinin biraz önüne bak."),
        ]
        e = K[2]![1]
        BAD[2] = [
            Bad(mod(e, 0, 24, 50, 3, 26, 50, 9, 26, 50, 2, 32, 54, 8, 32, 54), 0, 1, 0.5, Anat.MUS, "Boyun incinmesi", "Ellerle başı çekmek boyun omurlarına çekme kuvveti uygular. Boyun kasları zorlanır, ani hareketle incinme olabilir.", "Elleri göğsünde çapraz tut ya da kulak yanına hafifçe koy. Kalkışı karından yap."),
            Bad(K[2]![0], 1, 4, 0.8, Anat.NONE, "Bel kontrolsüz yüklenir", "Hızlı inişte sırt yere çarpar ve bel kasları frenlemeye çalışır. Bel ağrısı yapabilir.", "2 saniyede yavaşça in, belin yere değsin."),
        ]
        e = K[3]![1]
        BAD[3] = [
            Bad(mod(e, 4, 48, 74, 5, 30, 74, 10, 30, 74), 1, 4, 0.85, Anat.DISC, "Bel ağrısı ve kas zorlanması", "Bel çöktüğünde karın kasları devreden çıkar, yük bel omurlarına biner. Uzun tutunca bel ağrısı başlar.", "Kalçanı sık, göbeğini omurgana doğru çek. Bel çökmeye başlarsa dinlen."),
            Bad(mod(e, 4, 48, 50, 5, 30, 62, 10, 30, 62), 1, 2, 0.05, Anat.NONE, "Yük omuzlara biner", "Kalça havada kalınca karın kasları çalışmaz, ağırlık omuzlara ve kollara kayar; omuz yorulur, egzersizin faydası düşer.", "Baş, sırt ve topuk aynı çizgide olsun. Aynada ya da kamerayla kontrol et."),
            Bad(e, 1, 4, 0.2, Anat.NONE, "Tansiyon ani yükselir", "Nefes tutmak göğüs içi basıncı artırır; tansiyon yükselir, baş dönmesi ve sersemlik olabilir.", "Burundan sakin nefes al, ağızdan ver. Saymak yardımcı olur."),
        ]
        e = K[4]![1]
        BAD[4] = [
            Bad(mod(e, 5, 80, 68), 5, 5, 0, Anat.TEN, "Diz kapağı arkasında baskı", "Ön diz ayak ucunu çok geçerse diz kapağı arkasındaki kıkırdağa ve tendona fazla yük biner. Diz önünde ağrı yapabilir.", "Daha uzun adım at, ön dizin ayak bileğinin üstünde kalsın."),
            Bad(mod(e, 0, 64, 38, 1, 58, 46, 2, 62, 58, 3, 68, 64, 8, 62, 58, 9, 68, 64), 1, 4, 0.75, Anat.MUS, "Bel kası zorlanması", "Gövde öne düşünce yük bel kaslarına kayar, denge bozulur; bel ağrısı ve düşme riski artar.", "Gövdeyi dik tut, göğsünü öne çıkar, karnını sık."),
            Bad(mod(e, 5, 64, 68, 6, 60, 92, 7, 68, 92), 5, 5, 0, Anat.TEN, "Dize fazla yük", "Kısa adımda ön diz öne fırlar ve kalça kasları yerine diz yüklenir.", "Adımını iki ayak boyu kadar aç, iki dizin de 90° olsun."),
        ]
        BAD[5] = [
            Bad(mod(pushUp(), 4, 46, 68, 5, 30, 70, 10, 30, 70), 1, 4, 0.85, Anat.DISC, "Bel zorlanması", "Hızlı geçişlerde bel çökerse bel omurları ve kasları ani yük alır.", "Plankta karnını sık, yorulunca tempoyu düşür."),
            Bad(K[5]![0], 6, 5, 0.2, Anat.BONE, "Diz ve ayak bileğine darbe", "Sert inişte darbe eklemlere ve kaval kemiğine gider. Diz, ayak bileği ağrısı yapar; sürekli tekrarda kemikte stres çatlağı oluşabilir.", "Ayak ucuna yumuşak bas, dizleri hafif bük, sessiz inmeye çalış."),
        ]
        e = K[6]![1]
        BAD[6] = [
            Bad(e, 6, 5, 0.3, Anat.BONE, "Kaval kemiği ağrısı (shin splints)", "Topukla sert inişte darbe topuktan dize ve bele çıkar. Kaval kemiği çevresinde ağrı başlar; aylarca tekrarlanırsa kemikte stres çatlağı (stres kırığı) gelişebilir.", "Ayak ucuna yumuşak bas, dizleri hafif bük."),
            Bad(mod(e, 2, 38, 30, 3, 28, 34, 8, 62, 30, 9, 72, 34), 1, 2, 0.2, Anat.NONE, "Sakatlık değil, verim kaybı", "Kollar yarım kalınca omuz kasları ve nabız daha az çalışır.", "Kolları başın üstünde birleştir."),
        ]
        e = K[7]![1]
        BAD[7] = [
            Bad(mod(e, 8, 54, 42, 9, 56, 54), 0, 0, 0, Anat.NONE, "Yüz açıkta kalır", "Vuruştan sonra el düşünce yüz korumasız kalır; antrenmanda bu alışkanlık yerleşir.", "Vuran eli hızla çeneye geri getir, diğer el hep çenede."),
            Bad(mod(e, 0, 48, 14, 1, 50, 26, 2, 72, 22, 3, 88, 18), 1, 2, 0.2, Anat.TEN, "Omuz ve dirsek zorlanması", "Gövde dönmeden yalnız kolla vurmak omuz ve dirseği aşırı yükler; dirsek iç tarafında ağrı ve omuz kası zorlanması olabilir.", "Arka ayağını döndür, kalçadan güç al, yumruğu gövdeyle at."),
        ]
        e = K[9]![1]
        BAD[9] = [
            Bad(mod(e, 4, 48, 54, 5, 66, 58), 1, 4, 0.85, Anat.DISC, "Bel omurlarına baskı", "Kalçayı çok yükseğe itmek beli aşırı büker; bel omurlarına baskı yapar.", "Omuz, kalça ve diz düz çizgi olunca dur, kalçayı sık."),
            Bad(mod(e, 4, 48, 70), 4, 5, 0.5, Anat.MUS, "Arka uyluk krampı / zorlanması", "Kalça kası sıkılmadan kaldırınca iş arka uyluğa kalır; kramp ve kas zorlanması olabilir.", "Kalkmadan önce kalçanı sık, topuklarından it."),
        ]
        e = K[14]![1]
        BAD[14] = [
            Bad(mod(e, 0, 58, 72, 1, 56, 58, 2, 54, 72, 3, 52, 86, 8, 54, 72, 9, 52, 86), 1, 4, 0.7, Anat.DISC, "Bel diski baskısı", "Sırt yuvarlanınca gerilen arka uyluk değil bel olur; disklere baskı biner.", "Kalçadan katlan, sırtın düz kalsın, gerekirse dizleri hafif bük."),
            Bad(e, 4, 5, 0.5, Anat.MUS, "Arka uyluk kası yırtılması riski", "Yaylanınca kas ani gerilir ve kendini korumak için kasılır; hamstring (arka uyluk) yırtılması riski doğar.", "Yaylanma; yavaşça gir, 20-30 saniye sabit bekle."),
        ]
        e = K[15]![1]
        BAD[15] = [
            Bad(mod(e, 0, 42, 12, 1, 44, 24, 2, 46, 38, 3, 56, 28, 8, 42, 38, 9, 52, 28), 1, 4, 0.8, Anat.MUS, "Bel kası zorlanması", "Gövdeyi sallayarak kaldırınca yük bele kayar; bel ağrısı ve kas zorlanması yapar.", "Ağırlığı azalt, sırtını duvara yasla, sadece ön kolu kaldır."),
            Bad(mod(e, 2, 60, 34, 3, 66, 20, 8, 56, 34, 9, 62, 20), 1, 2, 0.2, Anat.TEN, "Biseps tendonu ve ön omuz zorlanması", "Dirsek öne kayınca iş ön omza geçer; biseps tendonu ve omuz önü zorlanır.", "Dirsekleri gövdenin yanında sabitle, sadece ön kol hareket etsin."),
        ]
        return BAD
    }
    static func has(_ ex: Int) -> Bool { ex >= 0 && ex < K.count && K[ex] != nil }

    /// oynayan çizim; hata varsa kırmızı çerçeve
    final class Art: CanvasView, AndroidMeasurable {
        let ex: Int
        var bad = false
        var w: Bad?
        let hp = Paint(Paint.ANTI_ALIAS_FLAG), cr = Paint(Paint.ANTI_ALIAS_FLAG)
        let ln = Paint(Paint.ANTI_ALIAS_FLAG), fl = Paint(), hd = Paint(Paint.ANTI_ALIAS_FLAG), fr = Paint(Paint.ANTI_ALIAS_FLAG), lb = Paint(Paint.ANTI_ALIAS_FLAG)
        let t0 = JSys.currentTimeMillis()
        let fig = Figure()

        init(_ ex: Int) {
            self.ex = ex
            super.init(frame: .zero)
            ln.setStrokeCap(.ROUND)
            fl.setColor(0x55FFFFFF)
            hd.setColor(0xFFFFE0B2)
            fr.setStyle(.STROKE)
            fr.setStrokeWidth(CGFloat(Ui.dp(2)))
        }
        required init?(coder: NSCoder) { ex = 0; super.init(coder: coder) }

        func onMeasure(_ ws: Int, _ hs: Int) {
            var s = MeasureSpec.getSize(ws)
            if MeasureSpec.getMode(ws) == MeasureSpec.UNSPECIFIED { s = Ui.dp(160) }
            setMeasuredDimension(s, min(s, Ui.dp(200)))
        }

        override func onDraw(_ c: Canvas) {
            if !FormArt.has(ex) { return }
            guard let kk = FormArt.K[ex] else { return }
            let a = kk[0]
            let b = w != nil ? w!.p : kk[1]
            let ph = Double((JSys.currentTimeMillis() - t0) % 2400) / 2400.0
            let t: CGFloat
            if ph < 0.15 { t = 0 }
            else if ph < 0.5 { t = CGFloat(0.5 - 0.5 * cos((ph - 0.15) / 0.35 * Double.pi)) }
            else if ph < 0.65 { t = 1 }
            else { t = CGFloat(0.5 + 0.5 * cos((ph - 0.65) / 0.35 * Double.pi)) }
            let sz = CGFloat(min(getWidth(), getHeight()))
            let ox = (CGFloat(getWidth()) - sz) / 2, oy = (CGFloat(getHeight()) - sz) / 2, k = sz / 100
            let d14 = CGFloat(Ui.dp(14)), d1 = CGFloat(Ui.dp(1))
            c.drawRoundRect(ox, oy, ox + sz, oy + sz, d14, d14, bg())
            fr.setColor(bad ? Body.RED : Body.GREEN)
            c.drawRoundRect(ox + d1, oy + d1, ox + sz - d1, oy + sz - d1, d14, d14, fr)
            var flr: CGFloat = 0
            var i = 1
            while i < a.count { flr = max(flr, max(a[i], b[i])); i += 2 }
            c.drawRect(ox + 6 * k, oy + (flr + 1) * k, ox + 94 * k, oy + (flr + 3) * k, fl)
            var p = [CGFloat](repeating: 0, count: a.count)
            for j in 0..<a.count { p[j] = a[j] + (b[j] - a[j]) * t }
            fig.face = ex == 1 || ex == 3 || ex == 5 ? 1 : ex == 2 || ex == 9 ? 2 : 0
            fig.side(c, p, ox, oy, k)
            if w != nil { hurt(c, p, ox, oy, k, t) }
            if w == nil && kk[0] != kk[1] {
                lb.setColor(0xCCFFFFFF)
                lb.setTextSize(CGFloat(Ui.dp(12)))
                c.drawText(t < 0.05 ? "Başlangıç" : t > 0.95 ? "Bitiş" : "…", ox + 8 * k, oy + 10 * k, lb)
            }
            postInvalidateOnAnimation()
        }

        /// risk bölgesi: nabız gibi atan kırmızı ışıma, kas/bağ zorlanmasında çatlak çizgileri
        func hurt(_ c: Canvas, _ p: [CGFloat], _ ox: CGFloat, _ oy: CGFloat, _ k: CGFloat, _ t: CGFloat) {
            guard let w = w else { return }
            let x = ox + (p[w.a * 2] + (p[w.b * 2] - p[w.a * 2]) * w.f) * k
            let y = oy + (p[w.a * 2 + 1] + (p[w.b * 2 + 1] - p[w.a * 2 + 1]) * w.f) * k
            let ms = Double(JSys.currentTimeMillis() - t0)
            let pu = CGFloat(0.5 + 0.5 * sin(ms / 160.0))
            let r = (9 + 3 * pu) * k * (0.4 + 0.6 * t)
            let al = ji(120 + 110 * pu * t)
            let rad = max(1, r)
            let gc: [Int] = [(al << 24) | 0xFF1744, ((al / 2) << 24) | 0xFF5252, 0x00FF5252]
            hp.setShader(RadialGradient(x, y, rad, gc, [0, 0.45, 1], .CLAMP))
            c.drawCircle(x, y, rad, hp)
            if w.kind > 0 {
                let R = 14 * k
                let cx = x < ox + 50 * k ? ox + 84 * k : ox + 16 * k
                let cy = oy + 17 * k
                let g = max(0, min(1, (t - 0.3) / 0.7))
                cr.setStyle(.STROKE)
                cr.setColor(0x99FFFFFF)
                cr.setStrokeWidth(CGFloat(Ui.dp(1.2)))
                cr.setPathEffect(DashPathEffect([CGFloat(Ui.dp(4)), CGFloat(Ui.dp(3))], 0))
                let dx = x - cx, dy = y - cy
                let dl = max(1, hypot(dx, dy))
                c.drawLine(cx + dx / dl * R, cy + dy / dl * R, x, y, cr)
                cr.setPathEffect(nil)
                Anat.inset(c, cx, cy, R, w.kind, g)
                lb.setTextSize(CGFloat(Ui.dp(10)))
                lb.setFakeBoldText(true)
                let n = Anat.NAME[w.kind]
                let nw = lb.measureText(n), pd = CGFloat(Ui.dp(4)), d5 = CGFloat(Ui.dp(5))
                let lx = max(ox + d5, min(ox + 100 * k - nw - d5, cx - nw / 2))
                let ly = cy + R + CGFloat(Ui.dp(13))
                hp.setShader(nil)
                hp.setColor(0xE614161E)
                let d7 = CGFloat(Ui.dp(7))
                c.drawRoundRect(lx - pd, ly - CGFloat(Ui.dp(10.5)), lx + nw + pd, ly + CGFloat(Ui.dp(3.5)), d7, d7, hp)
                hp.setColor(0xFF000000)
                lb.setColor(0xFFFFCDD2)
                c.drawText(n, lx, ly, lb)
            }
            lb.setColor(0xFFFF8A80)
            lb.setTextSize(CGFloat(Ui.dp(12)))
            lb.setFakeBoldText(true)
            let s = t > 0.6 ? "⚠ " + w.hurt : "Yanlış form"
            var tw = lb.measureText(s)
            let d8 = CGFloat(Ui.dp(8))
            let mx = ox + 100 * k - d8
            if tw > mx - ox - d8 { lb.setTextSize(CGFloat(Ui.dp(10.5))); tw = lb.measureText(s) }
            c.drawText(s, max(ox + d8, min(mx - tw, x - tw / 2)), oy + 100 * k - CGFloat(Ui.dp(6)), lb)
        }

        var bgp: Paint?
        func bg() -> Paint {
            if let b = bgp { return b }
            let b = Paint(Paint.ANTI_ALIAS_FLAG)
            b.setColor(0xFF1E2230)
            bgp = b
            return b
        }
    }

    /// çizim + ipuçları kartı
    static func card(_ ex: Int, _ fault: String?) -> LinearLayout {
        let l = Ui.col()
        l.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(12), Ui.dp(12))
        l.setBackground(Ui.bg(0xEE11141C, 0x33FFFFFF, 16))
        l.addView(Ui.text("📐 Doğru form · " + Sport.NAME[ex], 15, 0xFFFFFFFF, true))
        if let fault = fault {
            let f = Ui.text("⚠ " + fault, 13, 0xFFFFB4A9, true)
            f.setPadding(0, Ui.dp(4), 0, Ui.dp(4))
            l.addView(f)
        }
        let art = Art(ex)
        art.bad = fault != nil
        let al = LinearLayout.LayoutParams(-1, Ui.dp(170))
        al.topMargin = Ui.dp(6)
        l.addView(art, al)
        if let cue = CUE[ex] {
            for s in cue {
                let t = Ui.text("✓ " + s, 12.5, 0xFFE6E8EE, false)
                t.setPadding(0, Ui.dp(3), 0, 0)
                l.addView(t)
            }
        }
        return l
    }

    /// hata kartı: yanlış formu canlandırır, riskli bölgeyi gösterir, ne olacağını ve düzeltmeyi anlatır
    static func showBad(_ ex: Int, _ i: Int) {
        guard ex >= 0, ex < BAD.count, let bads = BAD[ex], i < bads.count else { return }
        let w = bads[i]
        let l = Ui.col()
        l.setPadding(Ui.dp(12), Ui.dp(12), Ui.dp(12), Ui.dp(12))
        l.setBackground(Ui.bg(0xEE11141C, 0x55EF5350, 16))
        let errName = ERR[ex].map { i < $0.count ? $0[i] : "" } ?? ""
        l.addView(Ui.text("⚠ Yanlış form · " + errName, 15, 0xFFFFB4A9, true))
        let art = Art(ex)
        art.bad = true
        art.w = w
        let al = LinearLayout.LayoutParams(-1, Ui.dp(190))
        al.topMargin = Ui.dp(6)
        l.addView(art, al)
        let h = Ui.text("Ne olur?", 13.5, 0xFFFF8A80, true)
        h.setPadding(0, Ui.dp(8), 0, Ui.dp(2))
        l.addView(h)
        l.addView(Ui.text(w.why, 13, 0xFFE6E8EE, false))
        let f = Ui.text("Nasıl düzeltirsin?", 13.5, 0xFF81C784, true)
        f.setPadding(0, Ui.dp(8), 0, Ui.dp(2))
        l.addView(f)
        l.addView(Ui.text(w.fix, 13, 0xFFE6E8EE, false))
        let d = Ui.text("Bilgilendirme amaçlıdır. Ağrı hissedersen dur; sürerse bir sağlık uzmanına danış.", 11, 0x99FFFFFF, false)
        d.setPadding(0, Ui.dp(8), 0, 0)
        l.addView(d)
        let sv = ScrollView()
        sv.addView(l)
        Sheet().setView(sv).setPositiveButton("Doğrusunu gör", { _, _ in FormArt.show(ex) }).setNegativeButton("Kapat", nil).show()
    }

    static func show(_ ex: Int) {
        if !has(ex) { return }
        Sheet().setView(card(ex, nil)).setPositiveButton("Tamam", nil).show()
    }
}
