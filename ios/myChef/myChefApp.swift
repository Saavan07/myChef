import SwiftUI

@main struct MyChefApp: App {
  @State private var store = KitchenStore()
  var body: some Scene {
    WindowGroup { AppShell().environment(store) }
  }
}
