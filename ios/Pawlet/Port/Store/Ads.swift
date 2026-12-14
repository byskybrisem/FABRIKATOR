import UIKit

/// Ads.java (AdMob + UMP izin formu) → iOS'ta reklam yok: aynı arayüz, hiçbir şey yapmayan (no-op) uygulama.
/// AdMob SDK'sı üçüncü taraf paket olduğu için eklenmedi. Reklam yüklenmez, banner nil, ödüllü reklam hiç hazır olmaz
/// (çağıran Java'daki "hazır değil" yoluna düşer). Java'daki InterCb/RewardCb geri çağırma sınıfları yok.
/// Java `init` → `init_`.
enum Ads {
    static var started = false
    static var ready = false
    static var inter: AnyObject? = nil
    static var reward: AnyObject? = nil
    static var lastInter = 0

    static func start(_ a: Activity) {}
    static func privacyOptions() -> Bool { false }
    static func showPrivacy(_ a: Activity) {}
    static func init_(_ a: Activity) {}
    static func loadInter() {}
    static func loadReward() {}
    /// doğal bir mola anında çağrılır; iOS'ta reklam yok
    static func maybeInter(_ a: Activity) {}
    static func rewardReady() -> Bool { false }
    /// ödül reklamı yok: onReward hiç çağrılmaz (Java'da reklam yüklenmemişse de çağrılmazdı)
    static func showReward(_ a: Activity, _ onReward: Runnable) {}
    static func showReward(_ a: Activity, _ onReward: @escaping () -> Void) {}
    static func banner(_ a: Activity) -> UIView? { nil }
}
