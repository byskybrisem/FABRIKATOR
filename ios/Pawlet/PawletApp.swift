import SwiftUI
import UIKit
import PawletCore

/// Uygulama kökü: Android'deki gibi SplashActivity → MainActivity akışı (Port katmanı).
/// Ada (IslandOverlayView.attach) ve widget yenilemesi MainActivity.onResume'da, ana pencere hazır olunca yapılır.
/// `-pawletDemo` başlatma argümanı Core.game içinde işlenir.
@main
struct PawletApp: App {
    @Environment(\.scenePhase) private var phase

    init() { Glyph.install() }

    var body: some Scene {
        WindowGroup {
            ActivityHost { SplashActivity() }
                .ignoresSafeArea()
                .onChange(of: phase) { _, newPhase in
                    if newPhase != .active { Core.game.save() }
                }
        }
    }
}
