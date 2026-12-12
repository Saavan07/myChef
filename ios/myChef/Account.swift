import SwiftUI
import UniformTypeIdentifiers

struct AccountScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var disconnect = false
  var body: some View {
    ChefScroll {
      VStack(alignment: .leading, spacing: 10) {
        Image(systemName: store.connected ? "person.crop.circle" : "iphone").font(.largeTitle)
          .foregroundStyle(Color.pine)
        Text(k.username).pageTitle()
        Text(
          store.connected
            ? "This kitchen is stored on the server. Use the same account on the web to see your latest changes."
            : "Your recipes, plans and photos stay on this iPhone. No account is required."
        ).foregroundStyle(Color.muted)
        if store.connected, let host = store.server.server?.host { Text(host).hint() }
      }.panel(tint: .sage)
      NavigationRow(icon: "slider.horizontal.3", title: "Dietary settings", detail: k.settings) {
        store.show(.diet)
      }.panel()
      if store.connected {
        Button("Sign out") { store.run { try await store.signOut() } }.buttonStyle(.chef())
        Button("Can't reach the server? Disconnect here") { disconnect = true }.font(.subheadline)
      } else if store.connectedAvailable {
        VStack(alignment: .leading, spacing: 12) {
          Text("Connect a kitchen").chefTitle()
          Text(
            "Sign in to shop with friends or open your web plans. Your device kitchen stays here, separate from your account."
          ).hint()
          Button("Sign in") { store.show(.login) }.buttonStyle(.chef())
          Button("Create an account") { store.show(.register) }.buttonStyle(.chef(.soft))
        }.panel()
      }
      if !k.usage.isEmpty {
        VStack(alignment: .leading, spacing: 8) {
          Text("AI activity").chefTitle()
          ForEach(k.usage, id: \.model) { item in
            Text(item.model).bold()
            Text(
              "\(item.requests) attempts · \(item.measured) measured\n\(item.inputTokens) input tokens · \(item.outputTokens) output tokens"
            ).hint()
          }
          Text("Incomplete requests can have missing usage. Check the provider for actual charges.")
            .hint()
        }.panel()
      }
      VStack(spacing: 12) {
        NavigationRow(
          icon: "lock", title: store.connected ? "Account & data" : "Manage this kitchen",
          detail: store.connected
            ? "Password, recovery, export and deletion"
            : "Back up, restore, export or erase local data"
        ) { store.show(.security) }
        Divider()
        NavigationRow(icon: "hand.raised", title: "About & privacy") { store.show(.privacy) }
      }.panel()
    }.navigationTitle("Kitchen settings")
      .confirmationDialog(
        "Disconnect on this device?", isPresented: $disconnect, titleVisibility: .visible
      ) {
        Button("Disconnect", role: .destructive) { store.run { try await store.useDevice() } }
      } message: {
        Text(
          "Remove the session from this phone. The server session will remain valid until it expires."
        )
      }
  }
}

struct AuthScreen: View {
  @Environment(KitchenStore.self) private var store
  let mode: Destination
  @State private var username = ""
  @State private var password = ""
  @State private var code = ""
  var login: Bool { mode == .login }
  var title: String {
    login ? "Sign in" : mode == .register ? "Create an account" : "Reset password"
  }
  var body: some View {
    Form {
      Section {
        TextField("Username", text: $username).textContentType(.username).autocorrectionDisabled()
          .textInputAutocapitalization(.never)
        if mode == .recover {
          TextField("One-time recovery code", text: $code).textInputAutocapitalization(.never)
            .autocorrectionDisabled()
        }
        SecureField(login ? "Password" : "New password", text: $password).textContentType(
          login ? .password : .newPassword)
      } footer: {
        if mode == .register {
          Text(
            "Use 3 to 40 letters, numbers, underscores or hyphens. Friends can find you by your username. Use a password of 12 to 128 characters."
          )
        }
        if mode == .recover {
          Text(
            "Use the code you saved in Account & data. Choose a new password of 12 to 128 characters."
          )
        }
      }
      Section {
        Button(title) {
          store.run {
            try await store.signIn(mode, username: username, password: password, code: code.trimmed)
          }
        }.disabled(
          store.busy || username.trimmed.isEmpty || password.isEmpty
            || (mode == .recover && code.trimmed.isEmpty))
        if login { Button("Use a recovery code") { store.show(.recover) } }
        Button("Read about privacy") { store.show(.privacy) }
      } footer: {
        Text(
          "Your device kitchen stays separate. Connected data is sent to "
            + (store.server.server?.host ?? "your server") + ".")
      }
    }.chefForm().navigationTitle(title)
  }
}

struct DietScreen: View {
  @Environment(KitchenStore.self) private var store
  @State private var selected: Set<String>
  @State private var excluded: Set<String>
  @State private var query = ""
  init(k: Kitchen) {
    _selected = State(initialValue: Set(k.dietaryPreferences))
    _excluded = State(initialValue: Set(k.dietaryRestrictions))
  }
  private var choices: [String] {
    let all = store.options?.exclusions ?? []
    return all.filter {
      !excluded.contains($0)
        && (query.trimmed.isEmpty || $0.localizedCaseInsensitiveContains(query.trimmed))
    }
  }
  var body: some View {
    ChefScroll {
      Text("What works for you?").pageTitle()
      Text("Choose all the filters you want myChef to apply together.").foregroundStyle(Color.muted)
      Flow {
        ForEach(store.options?.diets ?? [], id: \.self) { item in
          Button {
            if selected.contains(item) { selected.remove(item) } else { selected.insert(item) }
          } label: {
            Chip(title: item.label, selected: selected.contains(item))
          }
          .buttonStyle(.plain).accessibilityAddTraits(selected.contains(item) ? .isSelected : [])
        }
      }
      Text("Ingredients to skip").chefTitle()
      if !excluded.isEmpty {
        Flow {
          ForEach(excluded.sorted(), id: \.self) { item in
            Button {
              excluded.remove(item)
            } label: {
              Label(item.label, systemImage: "xmark.circle.fill").font(.subheadline.bold()).padding(
                9
              ).background(Color.sage, in: Capsule())
            }.accessibilityLabel("Include " + item + " again")
          }
        }
      }
      Callout(
        text:
          "Filters check listed ingredients. Always verify packaging, preparation and cross-contact for allergies. Recheck existing plans after changing filters.",
        symbol: "exclamationmark.triangle")
      TextField("Find an ingredient or group", text: $query).autocorrectionDisabled().fieldBox()
      if choices.isEmpty { Text("No matches. Try a broader group.").hint() }
      Flow {
        ForEach(choices, id: \.self) { item in
          Button {
            excluded.insert(item)
            query = ""
          } label: {
            Chip(title: item.label)
          }
          .buttonStyle(.plain).disabled(excluded.count >= 30)
        }
      }
    }.navigationTitle("Dietary settings")
      .safeAreaInset(edge: .bottom) {
        Button("Save dietary settings") {
          store.change(
            "/preferences",
            ["dietary_preferences": selected.sorted(), "dietary_restrictions": excluded.sorted()],
            notice: "Dietary settings saved."
          ) { store.back() }
        }.buttonStyle(.chef()).disabled(store.busy).padding().background(.regularMaterial)
      }
  }
}

struct ExportFile: FileDocument {
  static var readableContentTypes: [UTType] { [.json] }
  let data: Data
  init(data: Data) { self.data = data }
  init(configuration: ReadConfiguration) throws {
    data = configuration.file.regularFileContents ?? Data()
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}
struct SecurityScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var password = ""
  @State private var next = ""
  @State private var recovery: String?
  @State private var confirm = ""
  @State private var deleting = false
  @State private var file: ExportFile?
  @State private var exporting = false
  var body: some View {
    Form {
      if store.isMember {
        Section {
          SecureField("Current password", text: $password).textContentType(.password)
          SecureField("New password", text: $next).textContentType(.newPassword)
          Button("Change password") {
            store.change(
              "/password", ["password": password, "new_password": next],
              notice: "Password changed. Save a new recovery code."
            ) {
              password = ""
              next = ""
              recovery = nil
            }
          }.disabled(password.isEmpty || next.count < 12 || store.busy)
        } footer: {
          Text("Changing your password signs out other devices and revokes your old recovery code.")
        }
        Section {
          Button("Generate a recovery code") {
            store.run {
              let result: Recovery = try await store.request(
                "/recovery-code", method: "POST", fields: ["password": password])
              recovery = result.code
              password = ""
            }
          }.disabled(password.isEmpty || store.busy)
          if let recovery {
            Text(recovery).font(.body.monospaced()).textSelection(.enabled).privacySensitive()
          }
        } header: {
          Text("Account recovery")
        } footer: {
          Text(
            "Enter your current password above. Save the new code in a password manager before leaving. It replaces any previous code and works once."
          )
        }
      }
      if !store.connected {
        Section {
          NavigationRow(
            icon: "lock.doc", title: "Backup and restore",
            detail: "Encrypted file with optional meal photos"
          ) { store.show(.backup) }
        }
      }
      Section {
        Button("Export kitchen data") {
          store.run {
            let data: Data
            if store.connected {
              data = try await store.server.perform(store.prefix + "/export")
            } else {
              data = try await store.device.exportData()
            }
            file = ExportFile(data: data)
            exporting = true
          }
        }
      } footer: {
        Text(
          "This readable JSON file has notes and dietary settings. It leaves out photos and cannot be restored. Keep it private."
        )
      }
      Section {
        TextField("Type DELETE to confirm", text: $confirm).textInputAutocapitalization(.characters)
          .autocorrectionDisabled()
        Button(
          store.connected ? "Delete my account" : "Erase this device kitchen", role: .destructive
        ) { deleting = true }
        .disabled(store.busy || confirm != "DELETE" || (store.isMember && password.isEmpty))
      } footer: {
        Text(
          store.connected
            ? "Enter your current password above. Deletion removes your connected kitchen, photos and shares. Your separate device kitchen stays here."
            : "This removes your device plans, pantry, photos and journal permanently. Any connected account stays separate."
        )
      }
    }.chefForm().navigationTitle(store.connected ? "Account & data" : "Manage this kitchen")
      .confirmationDialog(
        "Permanently delete this kitchen?", isPresented: $deleting, titleVisibility: .visible
      ) {
        Button("Delete permanently", role: .destructive) {
          store.run { try await store.removeKitchen(password: password) }
        }
      } message: {
        Text("You can't undo this.")
      }
      .fileExporter(
        isPresented: $exporting, document: file, contentType: .json, defaultFilename: "myChef"
      ) { result in
        file = nil
        if case .failure(let error) = result { store.failure = error.localizedDescription }
      }
  }
}

struct PrivacyScreen: View {
  @Environment(KitchenStore.self) private var store
  var body: some View {
    ChefScroll {
      Text("About myChef").pageTitle()
      section(
        "Your private kitchen",
        "Device plans, preferences, photos and journal stay in protected app storage on this iPhone. They are excluded from cloud backup and disappear when you erase the kitchen or remove the app. Use Backup and restore in Settings for an encrypted copy. Files saved outside myChef stay there until you delete them. There are no ads or tracking SDKs."
      )
      section(
        "What leaves your phone",
        "Searching for stores sends the search you enter to Apple Maps. myChef doesn't request your GPS location. Selecting a photo gives access to that image. The app resizes it and removes metadata before saving. Check the picture itself for personal details."
      )
      section(
        "Cooking by voice",
        "Tap the microphone to start a single command. Recognition requires on-device support and permission. The app doesn't store audio or send your recording to a server. You can type or use the buttons instead."
      )
      if store.connectedAvailable {
        section(
          "Connected kitchens",
          "Signing in uses a separate kitchen on your server. Your account data, photos, shopping activity and friend messages are saved there. Friends see only what you choose to share. A recipient may keep a copy. You can revoke shares, block people, report concerns or delete your account in Settings."
        )
        section(
          "Optional AI",
          "When your server supports AI, using an AI button sends your request and relevant cooking details, including dietary settings, through the server to OpenAI. You can always use the standard tools without AI."
        )
      }
      section(
        "Estimates",
        "Nutrition is an estimate per serving based on listed ingredients and USDA reference data. Check labels and use your judgment. Store totals use example prices and your own observations. Actual pack sizes, prices and availability vary. Recipe illustrations are AI-generated and may show different ingredients."
      )
      section(
        "Food safety",
        "Review each ingredient and its label. Filters cannot check cross-contact or guarantee a dish is safe. Use a food thermometer. Refrigerate perishables within two hours, or one hour above 90°F. Use refrigerated leftovers within four days."
      )
      VStack(alignment: .leading, spacing: 16) {
        Link(
          "Minimum cooking temperatures",
          destination: URL(
            string:
              "https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures")!)
        Link(
          "Safe handling and storage",
          destination: URL(
            string: "https://www.foodsafety.gov/keep-food-safe/4-steps-to-food-safety")!)
        Link(
          "Food allergy information",
          destination: URL(
            string: "https://www.fda.gov/food/food-labeling-nutrition/food-allergies")!)
        Link("USDA FoodData Central", destination: URL(string: "https://fdc.nal.usda.gov/")!)
      }.panel()
    }.navigationTitle("About & privacy")
  }
  private func section(_ title: String, _ text: String) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).chefTitle()
      Text(text).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
    }
  }
}
