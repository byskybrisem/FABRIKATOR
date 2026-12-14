import UIKit
import StoreKit

/// Billing.java (Google Play Billing) → StoreKit 2.
/// iOS farkları:
/// - Ürünler: Android'de tek abonelik ürünü + "aylik"/"yillik" temel planı vardı; iOS'ta her plan ayrı ürün:
///   pawlet_pro_aylik, pawlet_pro_yillik, pawlet_max_aylik, pawlet_max_yillik, pawlet_ultra_aylik, pawlet_ultra_yillik
///   (Billing.pid). Ayrıca tek seferlik PREMIUM_ID ("pawlet_premium", kalıcı) ve yapay zekâ kategori abonelikleri
///   (AiPacks.SKU_ALL, AiPacks.sku(i); App Store Connect'te aynı kimlikle tanımlanırsa) sorgulanır.
/// - Fiyat Product.displayPrice; yoksa nil döner ve Tier Java'daki MONTH/YEAR TL yedeğini gösterir.
/// - Yerel kayıt Android'deki gibi SharedPreferences "p": "subs" (Android SKU adlarıyla: pawlet_pro…, cat_…),
///   "premium" ve "tok_<sku>" = işlemin JWS'i (Play satın alma jetonu yerine; /entitlement'a X-Apple-Transaction olarak gider).
/// - ack() → Transaction.finish(). Yenilemeler/iadeler Transaction.updates ile izlenir (bildirim göstermeden restore).
/// - Context parametreleri düştü; onChange Runnable? (MainActivity bağlamalı), arayüz işleri ana kuyrukta.
/// - Java'daki offer()/ProductDetails yok; buy(a) premium'u, buySub(a, sku) kimliği doğrudan verilen aboneliği alır.
final class Billing {
    static var I: Billing?
    static let PREMIUM_ID = "pawlet_premium"
    var products: [String: Product] = [:]
    var price: String?
    var onChange: Runnable?
    let h = Handler()
    var updates: Task<Void, Never>?

    static func get() -> Billing {
        if let b = I { return b }
        let b = Billing(); I = b; b.start(); return b
    }
    init() {}

    func start() {
        updates = Task.detached {
            for await r in Transaction.updates { await Billing.get().handle(r, false) }
        }
        query(); restore()
    }

    // MARK: - ürün kimlikleri

    /// Android SKU (pawlet_pro) + dönem → iOS ürün kimliği (pawlet_pro_yillik)
    static func pid(_ sku: String?, _ yearly: Bool) -> String? {
        guard let s = sku else { return nil }
        return s + (yearly ? "_yillik" : "_aylik")
    }
    /// iOS ürün kimliği → Android SKU adı ("_aylik"/"_yillik" eki atılır)
    static func sku(_ productId: String) -> String {
        for suf in ["_aylik", "_yillik"] where productId.hasSuffix(suf) { return String(productId.dropLast(suf.count)) }
        return productId
    }
    static func ids() -> [String] {
        var r: [String] = [PREMIUM_ID]
        for i in 1..<Tier.SKU.count { for y in [false, true] { if let p = pid(Tier.SKU[i], y) { r.append(p) } } }
        r.append(AiPacks.SKU_ALL)
        for i in 0..<AiPacks.ID.count { r.append(AiPacks.sku(i)) }
        return r
    }

    func query() {
        let want = Billing.ids()
        Task.detached {
            guard let list = try? await Product.products(for: want) else { return }
            DispatchQueue.main.async {
                let b = Billing.get()
                for p in list { b.products[p.id] = p }
                if let p = b.products[Billing.PREMIUM_ID] { b.price = p.displayPrice }
                b.changed()
            }
        }
    }

    /// abonelik fiyatı (App Store'dan), yoksa nil
    func subPrice(_ sku: String) -> String? { products[sku]?.displayPrice }
    /// üyelik planı fiyatı: iOS'ta aylık/yıllık ayrı ürün
    func tierPrice(_ sku: String?, _ yearly: Bool) -> String? {
        guard let id = Billing.pid(sku, yearly) else { return nil }
        return products[id]?.displayPrice
    }

    func buyTier(_ a: Activity, _ sku: String?, _ yearly: Bool) {
        guard let id = Billing.pid(sku, yearly), let p = products[id] else {
            Toast.makeText("Üyelik şu an alınamıyor. İnternetini kontrol edip tekrar dene.", Toast.LENGTH_LONG).show(); query(); return
        }
        purchase(p)
    }
    func buySub(_ a: Activity, _ sku: String) {
        guard let p = products[sku] else {
            Toast.makeText("Abonelik şu an alınamıyor. İnternetini kontrol edip tekrar dene.", Toast.LENGTH_LONG).show(); query(); return
        }
        purchase(p)
    }
    func buy(_ a: Activity) {
        guard let p = products[Billing.PREMIUM_ID] else {
            Toast.makeText("Mağazaya bağlanılamadı. İnternetini kontrol edip tekrar dene.", Toast.LENGTH_LONG).show(); query(); return
        }
        purchase(p)
    }

    func purchase(_ p: Product) {
        Task.detached {
            do {
                let r = try await p.purchase()
                switch r {
                case .success(let v): await Billing.get().handle(v, true)
                case .pending:
                    DispatchQueue.main.async { Toast.makeText("Ödeme bekleniyor; tamamlanınca Premium açılır.", Toast.LENGTH_LONG).show() }
                case .userCancelled: break
                @unknown default: break
                }
            } catch {}
        }
    }

    /// onPurchasesUpdated karşılığı: doğrulanmış işlemi kaydeder ve bitirir (ack)
    func handle(_ r: VerificationResult<Transaction>, _ notify: Bool) async {
        guard case .verified(let t) = r else { return }
        await t.finish()
        let id = t.productID, jws = r.jwsRepresentation, revoked = t.revocationDate != nil
        DispatchQueue.main.async {
            let b = Billing.get()
            if !revoked { SharedPreferences.p.edit().putString("tok_" + Billing.sku(id), jws).apply() }
            if id == Billing.PREMIUM_ID && !revoked {
                b.setPremium(true)
                if notify { Toast.makeText("Teşekkürler! Premium açıldı 🐾", Toast.LENGTH_LONG).show() }
            } else if id.hasPrefix("pawlet_") {
                b.restoreSubs()
                if notify && !revoked { Toast.makeText("Üyeliğin açıldı! Teşekkürler 🐾", Toast.LENGTH_LONG).show() }
            } else if id.hasPrefix("cat_") {
                b.restoreSubs()
                if notify && !revoked { Toast.makeText("Abonelik açıldı! Paketi indirebilirsin 🐾", Toast.LENGTH_LONG).show() }
            } else { b.restoreSubs() }
            b.changed()
        }
    }

    /// Java Store.setPremium: "premium" anahtarı (Tier.get okur) + oyun durumu
    func setPremium(_ v: Bool) {
        SharedPreferences.p.edit().putBoolean("premium", v).apply()
        Store.setPremium(v)
    }

    /// etkin abonelikleri ve premium'u Transaction.currentEntitlements'tan okur (queryPurchasesAsync karşılığı)
    func restoreSubs() {
        Task.detached {
            var s = Set<String>()
            var premium = false
            var toks: [String: String] = [:]
            for await r in Transaction.currentEntitlements {
                guard case .verified(let t) = r else { continue }
                if t.revocationDate != nil { continue }
                if let e = t.expirationDate, e < Date() { continue }
                let k = Billing.sku(t.productID)
                if t.productID == Billing.PREMIUM_ID { premium = true } else { s.insert(k) }
                toks["tok_" + k] = r.jwsRepresentation
            }
            let subs = s, prem = premium, tk = toks
            DispatchQueue.main.async {
                let ed = SharedPreferences.p.edit()
                for (k, v) in tk { ed.putString(k, v) }
                ed.putStringSet("subs", subs).apply()
                let b = Billing.get()
                b.setPremium(prem)
                Tier.verify(); b.changed()
            }
        }
    }
    func restore() { restoreSubs() }
    /// paywall'daki "Satın alımları geri yükle": App Store ile eşitler, sonra yeniden okur
    func restoreAll(_ a: Activity) {
        Task.detached {
            var ok = true
            do { try await AppStore.sync() } catch { ok = false }
            DispatchQueue.main.async {
                Toast.makeText(ok ? "Satın alımların kontrol edildi 🐾" : "Geri yüklenemedi. İnternetini kontrol edip tekrar dene.", Toast.LENGTH_LONG).show()
                Billing.get().restoreSubs()
            }
        }
    }

    func changed() { if let r = onChange { h.post(r) } }

    // MARK: - sunucu doğrulaması (Guard.tierProof / Guard.entitlement karşılığı)

    /// en yüksek katman aboneliğinin alım kanıtı [sku, jws]; yoksa nil
    static func tierProof() -> [String]? {
        let p = SharedPreferences.p
        for s in [Tier.SKU[3], Tier.SKU[2], Tier.SKU[1], PREMIUM_ID] {
            if let k = s, let t = p.getString("tok_" + k, nil as String?) { return [k, t] }
        }
        return nil
    }
    /// /entitlement: App Store işlem JWS'i ile sunucudan imzalı katman jetonu (JWT); yoksa/başarısızsa nil.
    /// Başlıklar: X-Platform: ios, X-Apple-Transaction: <jwsRepresentation> (+ X-Sku). Sunucunun Apple dalı henüz yok.
    static func entitlement(_ sku: String, _ jws: String) async -> String? {
        if Tier.PACK_SERVER.isEmpty { return nil }
        guard let u = URL(string: Tier.PACK_SERVER + "/entitlement") else { return nil }
        var rq = URLRequest(url: u)
        rq.httpMethod = "GET"
        rq.timeoutInterval = 30
        rq.setValue("ios", forHTTPHeaderField: "X-Platform")
        rq.setValue(jws, forHTTPHeaderField: "X-Apple-Transaction")
        rq.setValue(sku, forHTTPHeaderField: "X-Sku")
        guard let res = try? await URLSession.shared.data(for: rq) else { return nil }
        guard let hr = res.1 as? HTTPURLResponse, hr.statusCode == 200 else { return nil }
        guard let o = (try? JSONSerialization.jsonObject(with: res.0)) as? [String: Any] else { return nil }
        return o["jwt"] as? String
    }
}
