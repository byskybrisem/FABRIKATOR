import UIKit

/// Uygulama temaları. Ui renkleri buradan doldurulur. Koyu mod: kapalı / açık / sistem. (Theme.java)
enum Theme {
    static let NAME = ["Klasik", "Lavender Dream", "Midnight", "Mint Nature", "Peach Blossom", "Ocean Blue", "Rose Gold", "Pure Minimal", "Pawlet Gece"]
    // BG,CARD,LINE,TILE,TEXT,SUB,MUTED,ACC,ACC_D,BTN,BTNLINE,BTN_D,WOOD,WOOD_D,G1,G2,G3
    static let P: [[Int]] = [
        [0xFFF7EBD7, 0xFFFFF8EC, 0xFFEAD3AC, 0xFFFBEBD0, 0xFF4A3424, 0xFF8A6E55, 0xFFB89F82, 0xFF7C5CD8, 0xFF5B3FB4, 0xFFF8E4C2, 0xFFD9B98A, 0xFFD4AE78, 0xFFD9A066, 0xFFA8723E, 0xFFCFE6F2, 0xFFF7EBD7, 0xFFF3E2C6],
        [0xFFF3EEFB, 0xFFFFFFFF, 0xFFE0D6F5, 0xFFEDE6FA, 0xFF3A2E55, 0xFF7A6E99, 0xFFADA3C7, 0xFF8E6CE8, 0xFF6A4BC4, 0xFFEDE5FC, 0xFFCFC2EE, 0xFFB9A8E3, 0xFFB9A8E3, 0xFF8E7CC2, 0xFFE7DEFA, 0xFFF3EEFB, 0xFFEFE4F7],
        [0xFF12141C, 0xFF1E2130, 0xFF2E3245, 0xFF252939, 0xFFE8EAF2, 0xFFA3A8BD, 0xFF6E7389, 0xFF8C7BFF, 0xFF6A58E0, 0xFF262A3B, 0xFF3A3F57, 0xFF3A3F57, 0xFF2E3245, 0xFF1B1E2B, 0xFF0E1018, 0xFF12141C, 0xFF181B27],
        [0xFFEAF5EE, 0xFFFBFFFC, 0xFFCFE6D7, 0xFFE1F1E7, 0xFF23402F, 0xFF5E7D69, 0xFF97B3A1, 0xFF3FA36B, 0xFF2C7F51, 0xFFE0F2E7, 0xFFB9DAC5, 0xFFA3CDB2, 0xFF9CC9A9, 0xFF5F9A72, 0xFFD9EFE2, 0xFFEAF5EE, 0xFFE3F0DA],
        [0xFFFFF1EA, 0xFFFFFAF7, 0xFFF6D8CB, 0xFFFDE7DD, 0xFF5A3428, 0xFF9A6E60, 0xFFC9A396, 0xFFF08A6C, 0xFFD0664A, 0xFFFFE6DB, 0xFFF0C3B2, 0xFFE9B19D, 0xFFEFB59F, 0xFFC98068, 0xFFFFE3D6, 0xFFFFF1EA, 0xFFFBE6E1],
        [0xFFEAF3FB, 0xFFFAFDFF, 0xFFCFE1F3, 0xFFE0EDF9, 0xFF1F3550, 0xFF5B7390, 0xFF93A9C2, 0xFF2F80D8, 0xFF1F60AE, 0xFFE0EEFB, 0xFFB7D3F0, 0xFFA2C4EA, 0xFF8FB9E6, 0xFF4F82BE, 0xFFD6E9FA, 0xFFEAF3FB, 0xFFDDEFF5],
        [0xFFFAEFEC, 0xFFFFFAF8, 0xFFEFD3CB, 0xFFF7E3DD, 0xFF4E3330, 0xFF8F6D67, 0xFFC2A49D, 0xFFC97B6E, 0xFFA35A4E, 0xFFF8E3DC, 0xFFE6C2B7, 0xFFDDAE9F, 0xFFE0B49A, 0xFFB0806A, 0xFFF7E1DA, 0xFFFAEFEC, 0xFFF5E6DA],
        [0xFFF6F6F7, 0xFFFFFFFF, 0xFFE4E4E7, 0xFFEFEFF1, 0xFF1C1C1E, 0xFF6B6B70, 0xFFA1A1A6, 0xFF1C1C1E, 0xFF000000, 0xFFF0F0F2, 0xFFD9D9DD, 0xFFCBCBD0, 0xFFD9D9DD, 0xFF9A9AA0, 0xFFF6F6F7, 0xFFF6F6F7, 0xFFF0F0F2],
        [0xFF1E1612, 0xFF2B201A, 0xFF3A2B22, 0xFF332820, 0xFFF5EBDD, 0xFFC9B8A6, 0xFF8A7867, 0xFFF28C38, 0xFFC9762A, 0xFF3A2E25, 0xFF4A3B30, 0xFF2A211B, 0xFF3A2E25, 0xFF241B16, 0xFF2B2019, 0xFF1E1713, 0xFF17110E],
    ]
    static var grad: [Int] = [0xFFCFE6F2, 0xFFF7EBD7, 0xFFF3E2C6]
    static var dark = false

    static func theme() -> Int { SharedPreferences.p.getInt("theme", 8) }
    /// 0 kapalı, 1 açık, 2 sistem
    static func darkMode() -> Int { SharedPreferences.p.getInt("theme_dark", 0) }

    static func apply() {
        let sp = SharedPreferences.p
        var t = max(0, min(P.count - 1, theme()))
        let dm = darkMode()
        let sys = UITraitCollection.current.userInterfaceStyle == .dark
        if dm == 1 || (dm == 2 && sys) { t = 2 }
        dark = t == 2 || t == 8
        let p = P[t]
        Ui.BG = p[0]; Ui.CARD = p[1]; Ui.LINE = p[2]; Ui.TILE = p[3]; Ui.TEXT = p[4]; Ui.SUB = p[5]; Ui.MUTED = p[6]
        Ui.ACC = p[7]; Ui.ACC_D = p[8]; Ui.BTN = p[9]; Ui.BTNLINE = p[10]; Ui.BTN_D = p[11]; Ui.WOOD = p[12]; Ui.WOOD_D = p[13]
        grad = [p[14], p[15], p[16]]
        let acc = sp.getInt("theme_acc", 0)
        if acc != 0 {
            Ui.ACC = acc
            var h: [CGFloat] = [0, 0, 0]
            Color.colorToHSV(acc, &h)
            h[2] *= 0.78
            Ui.ACC_D = Color.HSVToColor(h)
        }
        Ui.ON_ACC = lum(Ui.ACC) > 0.6 || (t == 8 && acc == 0) ? 0xFF1E1612 : 0xFFFFFFFF
    }

    static func lum(_ c: Int) -> CGFloat {
        (0.299 * CGFloat((c >> 16) & 255) + 0.587 * CGFloat((c >> 8) & 255) + 0.114 * CGFloat(c & 255)) / 255
    }
}
