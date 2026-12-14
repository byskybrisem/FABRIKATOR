import UIKit
import PawletCore

/// Java `import static RoomArt.*` karşılığı: yardımcılar RA. önekiyle çağrılır.
private typealias RA = RoomArt

/// Hayvana özel ortam: penguen kutupta, tilki ormanda, panda bambulukta… Oda eşyaları bu ortamın üstüne çizilir. Birim 120x60, duvar 0-40, zemin 40-60.
/// (Android Biome.java birebir. Çizim RoomArt.c tuvaline yapılır; çağıran önce RoomArt.use(...) ile tuvali ayarlar.)
/// Fark: RoomArt.poly değişken parametreli olduğundan dizi alan polyA yardımcı eklendi (aynı çizim).
enum Biome {
    static let HOME = 0, POLAR = 1, FOREST = 2, BAMBOO = 3, GARDEN = 4, CAVE = 5, JUNGLE = 6, TREE = 7, FARM = 8, BURROW = 9
    static var NAME: [String] = ["Ev", "Kutup", "Orman", "Bambu korusu", "Bahçe", "Mağara kulübesi", "Orman (tropik)", "Ağaç ev", "Çiftlik", "Yuva"]
    //                 kedi köpek tavşan tilki panda penguen özel hamster ayı koala rakun kurt sincap fare kuzu kaplan
    static var OF: [Int] = [HOME, GARDEN, GARDEN, FOREST, BAMBOO, POLAR, HOME, BURROW, CAVE, BAMBOO, TREE, FOREST, TREE, BURROW, FARM, JUNGLE]
    static func of() -> Int {
        if !SharedPreferences.p.getBoolean("biome_on", true) { return HOME }
        let s = Pet.species()
        let b = SharedPreferences.p.getInt("biome_" + String(s), -1)
        return b >= 0 ? b : OF[max(0, min(OF.count - 1, s))]
    }

    static func outdoor(_ b: Int) -> Bool { b == POLAR || b == FOREST || b == BAMBOO || b == GARDEN || b == JUNGLE || b == FARM }

    /// RoomArt.poly'nin dizi alan eşi
    private static func polyA(_ col: Int, _ xy: [CGFloat]) {
        let a = Path(); a.moveTo(xy[0], xy[1])
        var i = 2
        while i < xy.count { a.lineTo(xy[i], xy[i + 1]); i += 2 }
        a.close(); RA.p.setShader(nil); RA.p.setColor(col); RA.c.drawPath(a, RA.p)
    }
    static func sky(_ h: CGFloat, _ y1: CGFloat) {
        let s = RA.sky(h)
        RA.vg(0, 0, 120, y1, s[0], s[1])
        if RA.night(h) {
            RA.R.setSeed(3)
            for _ in 0..<30 {
                let x = RA.R.nextFloat() * 120
                let y = RA.R.nextFloat() * y1 * 0.7
                RA.rect(x, y, x + 0.5, y + 0.5, 0xCCFFFFFF)
            }
        }
    }
    static func hills(_ y: CGFloat, _ col: Int, _ amp: CGFloat, _ seed: Int) {
        RA.R.setSeed(seed)
        var xy = [CGFloat](repeating: 0, count: 2 * 26 + 4)
        var k = 0
        for i in 0...25 {
            xy[k] = CGFloat(i) * 5; k += 1
            xy[k] = y - amp * (0.4 + RA.R.nextFloat() * 0.6); k += 1
        }
        xy[k] = 120; k += 1; xy[k] = 40.5; k += 1; xy[k] = 0; k += 1; xy[k] = 40.5; k += 1
        polyA(col, xy)
    }
    static func pine(_ x: CGFloat, _ base: CGFloat, _ hgt: CGFloat, _ col: Int) {
        RA.rect(x - 0.6, base - hgt * 0.25, x + 0.6, base, RA.sh(col, -0.5))
        for i in 0..<3 {
            let fi = CGFloat(i)
            let t = base - hgt * 0.2 - fi * hgt * 0.25, w = hgt * (0.38 - fi * 0.09)
            RA.poly(RA.sh(col, fi * 0.06), x - w, t, x + w, t, x, t - hgt * 0.4)
        }
    }
    static func floorPlain(_ a: Int, _ b: Int, _ seed: Int, _ dots: Int) {
        RA.vg(0, 40.4, 120, 60, a, b)
        RA.R.setSeed(seed)
        for _ in 0..<dots {
            let x = RA.R.nextFloat() * 120
            let y = 40.6 + RA.R.nextFloat() * 19
            let col = RA.R.nextBoolean() ? 0x18FFFFFF : 0x18000000
            RA.rect(x, y, x + 0.5, y + 0.4, col)
        }
        RA.vg(0, 40.4, 120, 43, 0x44000000, 0)
    }

    /// durağan arka plan; HOME için false döner (normal oda çizilir)
    static func bg(_ b: Int, _ h: CGFloat) -> Bool {
        let n = RA.night(h)
        switch b {
        case POLAR:
            sky(h, 40)
            if n { for i in 0..<3 { let fi = CGFloat(i); RA.vg(0, 4 + fi * 3, 120, 14 + fi * 3, 0x0000FFAA, 0x3300FFAA) } }
            hills(34, 0xFFD8ECF7, 10, 5); hills(38, 0xFFEAF6FC, 6, 9)
            // iglo
            RA.ov(84, 24, 116, 52, 0xFFF4FAFF); RA.rect(84, 38, 116, 41, 0xFFF4FAFF)
            for r in 0..<3 { let y = 27 + CGFloat(r) * 4.5; RA.line(86, y, 114, y, 0.3, 0xFFC9DCEA) }
            RA.rr(95, 31, 105, 41, 4, 0xFF2D3E55)
            for i in 0..<16 {
                let x = CGFloat(i * 8 + 2)
                let tip = 3 + CGFloat(i % 3) * 1.5
                RA.poly(0xFFCFEAF8, x, 0, x + 3, 0, x + 1.5, tip)
            }
            floorPlain(0xFFE7F3FA, 0xFFFFFFFF, 17, 160)
            for i in 0..<5 { let x = CGFloat(8 + i * 24); RA.ov(x, 50, x + 10, 52, 0xFFCDE6F4) }
            return true
        case FOREST:
            sky(h, 40)
            hills(30, n ? 0xFF1E3A30 : 0xFF5F9A6E, 8, 4)
            for i in 0..<9 { pine(CGFloat(6 + i * 14), 40, CGFloat(18 + (i % 3) * 5), n ? 0xFF173226 : 0xFF2F6B45) }
            for i in 0..<6 { pine(CGFloat(12 + i * 21), 40.5, 11, n ? 0xFF10261C : 0xFF25573A) }
            floorPlain(0xFF4E7A3A, 0xFF6E9A4E, 21, 220)
            for i in 0..<4 {
                let x = CGFloat(10 + i * 30)
                RA.rect(x + 0.7, 55, x + 1.3, 57, 0xFFF2E8D8)
                RA.ov(x - 0.6, 53.6, x + 2.6, 55.6, 0xFFD2453A)
                RA.rect(x + 0.2, 54, x + 0.7, 54.5, 0xFFFFFFFF)
            }
            return true
        case BAMBOO:
            RA.vg(0, 0, 120, 40, n ? 0xFF173322 : 0xFFBFE3B0, n ? 0xFF0E2418 : 0xFF8CC680)
            RA.R.setSeed(8)
            for i in 0..<15 {
                let x = CGFloat(2 + i * 8) + RA.R.nextFloat() * 3
                var col = i % 2 == 0 ? 0xFF5E9E45 : 0xFF7DB85C
                if n { col = RA.sh(col, -0.55) }
                RA.rect(x, 0, x + 2.2, 40, col)
                var y = 4 + RA.R.nextFloat() * 5
                while y < 40 { RA.rect(x - 0.2, y, x + 2.4, y + 0.6, RA.sh(col, -0.25)); y += 8 }
                let o = CGFloat(i % 4 * 5)
                RA.poly(RA.sh(col, 0.1), x + 2, 10 + o, x + 8, 8 + o, x + 2.4, 12 + o)
            }
            floorPlain(0xFF5B7D3A, 0xFF7C9C4C, 23, 200)
            return true
        case GARDEN:
            sky(h, 40)
            hills(32, n ? 0xFF243C2A : 0xFF8BC77A, 6, 6)
            RA.ov(10, 6, 20, 16, n ? 0xFFE8E8F0 : 0xFFFFE07A)
            var x: CGFloat = 0
            while x < 120 { RA.rr(x + 0.6, 24, x + 5, 40, 1, n ? 0xFF8C7A64 : 0xFFF2E6D2); x += 6 }
            RA.rect(0, 28, 120, 29, n ? 0xFF7A6A56 : 0xFFE0D2BA)
            RA.rect(0, 35, 120, 36, n ? 0xFF7A6A56 : 0xFFE0D2BA)
            floorPlain(0xFF6FAE5A, 0xFF8CC76E, 25, 260)
            RA.R.setSeed(31)
            let fc = [0xFFFFE07A, 0xFFF29AB8, 0xFFFFFFFF]
            for i in 0..<12 {
                let fx = RA.R.nextFloat() * 118
                let fy = 44 + RA.R.nextFloat() * 14
                RA.ov(fx, fy, fx + 1.4, fy + 1.4, fc[i % 3])
            }
            return true
        case CAVE:
            RA.vg(0, 0, 120, 40, 0xFF5A4E46, 0xFF3A322C)
            RA.R.setSeed(12)
            for _ in 0..<40 {
                let x = RA.R.nextFloat() * 116
                let y = RA.R.nextFloat() * 36
                let r = x + 4 + RA.R.nextFloat() * 6
                let bt = y + 3 + RA.R.nextFloat() * 3
                let sk = (RA.R.nextFloat() - 0.5) * 0.3
                RA.rr(x, y, r, bt, 1.5, RA.sh(0xFF5A4E46, sk))
            }
            RA.rr(8, 8, 30, 26, 3, n ? 0xFF1D2A52 : 0xFF9FD3F2)
            pine(14, 26, 10, 0xFF2F6B45); pine(24, 26, 13, 0xFF2F6B45)
            RA.line(8, 8, 30, 8, 1.2, 0xFF6B4A30); RA.line(8, 26, 30, 26, 1.2, 0xFF6B4A30)
            RA.glow(60, 30, 26, 0x44FF9A40)
            floorPlain(0xFF6B4A30, 0xFF8A6544, 27, 180)
            RA.ov(40, 50, 80, 58, 0xFF8E3B2E); RA.ov(42, 51, 78, 57, 0xFFA8503E)
            return true
        case JUNGLE:
            RA.vg(0, 0, 120, 40, n ? 0xFF0E2A1E : 0xFF9ED68A, n ? 0xFF081A12 : 0xFF4FA052)
            RA.R.setSeed(14)
            for _ in 0..<10 {
                let x = RA.R.nextFloat() * 120
                let x1 = x + RA.R.nextFloat() * 6 - 3
                let y1 = 10 + RA.R.nextFloat() * 24
                RA.line(x, 0, x1, y1, 0.6, 0xFF3C7A34)
            }
            for i in 0..<22 {
                let x = RA.R.nextFloat() * 120
                let y = RA.R.nextFloat() * 38
                let col = n ? 0xFF123F25 : (i % 2 == 0 ? 0xFF2F8A44 : 0xFF46A55A)
                RA.poly(col, x, y, x + 7, y - 3, x + 12, y + 1, x + 6, y + 3)
            }
            floorPlain(0xFF4A6E30, 0xFF6B8E3E, 29, 220)
            return true
        case TREE:
            RA.vg(0, 0, 120, 40, 0xFFB7834F, 0xFF8E6237)
            var y: CGFloat = 0
            while y < 40 {
                RA.rect(0, y + 4.6, 120, y + 5, 0x33000000)
                var x: CGFloat = y.truncatingRemainder(dividingBy: 10) == 0 ? 0 : 9
                while x < 120 { RA.rect(x, y, x + 0.4, y + 5, 0x22000000); x += 18 }
                y += 5
            }
            RA.rr(14, 7, 34, 25, 10, n ? 0xFF1D2A52 : 0xFF9FD3F2)
            RA.line(10, 4, 60, 10, 2.2, 0xFF6B4A30)
            for i in 0..<5 { let x = CGFloat(16 + i * 9); RA.ov(x, 9, x + 6, 13, 0xFF5E9E45) }
            floorPlain(0xFF9A6A3E, 0xFFB07C4A, 33, 150)
            for i in 0..<5 {
                let x = CGFloat(12 + i * 22)
                RA.ov(x, 52, x + 2.6, 54.6, 0xFF8A5A2A)
                RA.rect(x + 0.2, 51.4, x + 2.4, 52.4, 0xFF5A3A1A)
            }
            return true
        case FARM:
            sky(h, 40)
            hills(30, n ? 0xFF243C2A : 0xFF9BCB7A, 7, 7)
            RA.rect(60, 14, 118, 40, 0xFFB4483A)
            RA.poly(0xFF8E3B2E, 56, 14, 89, 2, 122, 14)
            RA.rect(80, 24, 98, 40, 0xFF7E2E24)
            RA.line(80, 24, 98, 40, 0.7, 0xFFF2E6D2); RA.line(98, 24, 80, 40, 0.7, 0xFFF2E6D2)
            var x: CGFloat = 0
            while x < 56 { RA.rect(x + 2, 30, x + 3, 40, 0xFFE8D6B8); x += 7 }
            RA.rect(0, 32, 56, 33, 0xFFE8D6B8); RA.rect(0, 36, 56, 37, 0xFFE8D6B8)
            floorPlain(0xFFC9A75A, 0xFFE0C47A, 35, 260)
            RA.rr(8, 48, 22, 55, 2, 0xFFE8C860); RA.rr(26, 50, 38, 56, 2, 0xFFE0BE55)
            return true
        case BURROW:
            RA.vg(0, 0, 120, 40, 0xFF8A6544, 0xFF6B4A30)
            RA.R.setSeed(16)
            for _ in 0..<60 {
                let x = RA.R.nextFloat() * 120
                let y = RA.R.nextFloat() * 38
                RA.ov(x, y, x + 1.4, y + 1, 0x22000000)
            }
            for i in 0..<6 {
                let x = CGFloat(10 + i * 20)
                let a = CGFloat(8 + i % 3 * 3), b = CGFloat(12 + i % 3 * 3)
                RA.line(x, 0, x + 3, a, 0.5, 0xFFC9A27A)
                RA.line(x + 3, a, x + 6, b, 0.4, 0xFFC9A27A)
            }
            RA.ov(80, 10, 110, 32, 0xFF4A3220); RA.ov(82, 12, 108, 32, 0xFF2E1E12)
            floorPlain(0xFFA07850, 0xFFBE9466, 37, 200)
            for i in 0..<3 {
                let x = CGFloat(14 + i * 30)
                RA.poly(0xFFF08A2A, x, 53, x + 5, 52, x + 1, 57)
                RA.poly(0xFF5E9E45, x, 53, x - 1.5, 50.5, x + 1, 51.5)
            }
            return true
        default:
            break
        }
        return false
    }

    /// hareketli efektler: kar, yaprak, ateş böceği…
    static func fx(_ b: Int, _ t: CGFloat, _ h: CGFloat) {
        let n = RA.night(h)
        switch b {
        case POLAR:
            for i in 0..<40 {
                let fi = CGFloat(i)
                let x = (fi * 37.3 + t * CGFloat(3 + i % 4)).truncatingRemainder(dividingBy: 124) - 2
                let y = (fi * 13.7 + t * CGFloat(6 + i % 5)).truncatingRemainder(dividingBy: 62) - 2
                RA.ov(x, y, x + 0.7, y + 0.7, 0xDDFFFFFF)
            }
        case FOREST, JUNGLE, BAMBOO:
            if n {
                for i in 0..<10 {
                    let fi = CGFloat(i)
                    let x = (fi * 11.3 + sin(t * 0.6 + fi) * 6).truncatingRemainder(dividingBy: 120)
                    let y = 12 + (fi * 7.1).truncatingRemainder(dividingBy: 26) + cos(t * 0.8 + fi) * 3
                    RA.glow(x, y, 2.2, 0x99FFF27A)
                }
            } else {
                for i in 0..<6 {
                    let fi = CGFloat(i)
                    let y = (fi * 17 + t * 4).truncatingRemainder(dividingBy: 46) - 4
                    let x = (fi * 23 + sin(t + fi) * 8 + t * 2).truncatingRemainder(dividingBy: 120)
                    RA.poly(b == BAMBOO ? 0xFF8CC860 : 0xFFD9A040, x, y, x + 1.6, y + 0.6, x, y + 1.2)
                }
            }
        case GARDEN, FARM:
            if !n {
                for i in 0..<3 {
                    let fi = CGFloat(i)
                    let x = (t * 6 + fi * 40).truncatingRemainder(dividingBy: 130) - 5
                    let y = 20 + fi * 6 + sin(t * 5 + fi) * 2
                    let w = abs(sin(t * 14 + fi))
                    let col = i == 1 ? 0xFFFFFFFF : 0xFFF2A030
                    RA.ov(x - 1.2 * w, y - 0.8, x, y + 0.4, col)
                    RA.ov(x, y - 0.8, x + 1.2 * w, y + 0.4, col)
                }
            }
        case CAVE:
            let f = 0.7 + 0.3 * sin(t * 9) * sin(t * 5.3)
            RA.glow(60, 54, 14 * f, 0x55FF9A40)
        default:
            break
        }
    }
}
