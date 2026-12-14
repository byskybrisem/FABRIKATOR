import UIKit
import PawletCore

/// iPhone pil durumu (yalnız uygulama açıkken okunur).
struct PhoneBattery: DeviceStatus {
    var batteryPercent: Int {
        let level = UIDevice.current.batteryLevel
        return level < 0 ? 100 : Int(level * 100)
    }
    var isCharging: Bool {
        let s = UIDevice.current.batteryState
        return s == .charging || s == .full
    }
}
