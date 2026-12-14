import UIKit
import SwiftUI

/// SwiftUI içinden kök Activity barındırma: `ActivityHost { MainActivity() }.ignoresSafeArea()`
/// Kök Activity bir ActivityContainer içinde durur; recreate() kökte bu kap üzerinden çalışır.
struct ActivityHost: UIViewControllerRepresentable {
    let make: () -> Activity

    init(_ make: @escaping () -> Activity) { self.make = make }

    func makeUIViewController(context: Context) -> ActivityContainer {
        ActivityContainer(make())
    }

    func updateUIViewController(_ vc: ActivityContainer, context: Context) {}
}
