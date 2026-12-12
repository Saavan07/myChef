import SwiftUI
import UniformTypeIdentifiers

struct BackupScreen: View {
  @Environment(KitchenStore.self) private var store
  var recovery = false
  @State private var restoreMode = false
  @State private var passphrase = ""
  @State private var repeatPassphrase = ""
  @State private var includePhotos = true
  @State private var file: BackupFile?
  @State private var exporting = false
  @State private var importing = false
  @State private var preview: BackupPreview?
  @State private var replace = false
  @State private var reviewDiet = false
  private var restoring: Bool { recovery || restoreMode }
  private var acceptable: Bool {
    (12...256).contains(passphrase.count) && !passphrase.trimmed.isEmpty
      && (restoring || passphrase == repeatPassphrase)
  }
  var body: some View {
    Form {
      if !recovery {
        Picker("Backup action", selection: $restoreMode) {
          Text("Back up").tag(false)
          Text("Restore").tag(true)
        }.pickerStyle(.segmented).onChange(of: restoreMode) { _, _ in reset() }
      }
      if let preview {
        review(preview)
      } else {
        Section {
          SecureField(restoring ? "Backup passphrase" : "Choose a passphrase", text: $passphrase)
            .textContentType(restoring ? .password : .newPassword)
          if !restoring {
            SecureField("Repeat passphrase", text: $repeatPassphrase).textContentType(.newPassword)
          }
        } header: {
          Text(restoring ? "Open a myChef backup" : "Protect this backup")
        } footer: {
          Text(
            restoring
              ? "Enter the passphrase you used when saving your .mychef file. You can review it before making any changes."
              : "Use 12 to 256 characters. Keep the passphrase in a safe place. myChef cannot recover a lost passphrase."
          )
        }
        Section {
          if restoring {
            Button("Choose a backup file") { importing = true }.disabled(!acceptable)
          } else {
            Toggle("Include journal photos", isOn: $includePhotos)
            Button("Save encrypted backup") {
              store.run {
                let data = try await store.device.encryptedBackup(
                  passphrase, includePhotos: includePhotos)
                file = BackupFile(data: data)
                clearSecrets()
                exporting = true
              }
            }.disabled(!acceptable)
          }
        } footer: {
          Text(
            "Backups include your device kitchen, dietary settings, purchases, prices, meal plans, cooking steps and journal. Timers, reminders and connected accounts stay out. Maximum file size is 64 MB."
          )
        }
        if store.busy { ProgressView(restoring ? "Checking backup" : "Preparing your file") }
      }
    }.chefForm().navigationTitle("Backup and restore").navigationBarTitleDisplayMode(.inline)
      .disabled(store.busy)
      .fileExporter(
        isPresented: $exporting, document: file, contentType: .chefBackup,
        defaultFilename: "myChef-" + KitchenFormat.day()
      ) { result in
        file = nil
        switch result {
        case .failure(let error): store.failure = error.localizedDescription
        case .success: store.notify("Encrypted backup saved.")
        }
      }
      .fileImporter(
        isPresented: $importing, allowedContentTypes: [.chefBackup], allowsMultipleSelection: false
      ) { result in
        store.run {
          guard let url = try result.get().first else { return }
          let phrase = passphrase
          clearSecrets()
          preview = try await store.device.inspectBackup(url, passphrase: phrase)
        }
      }
      .confirmationDialog(
        "Replace the kitchen on this iPhone?", isPresented: $replace, titleVisibility: .visible
      ) {
        if let preview {
          Button("Replace device kitchen", role: .destructive) {
            store.run { try await store.restoreKitchen(preview) }
          }
        }
      } message: {
        Text(
          "This removes current device meals and photos and cancels cooking alerts. Connected accounts stay separate. You can't undo this without another backup."
        )
      }
  }
  @ViewBuilder private func review(_ details: BackupPreview) -> some View {
    Section("Backup contents") {
      LabeledContent("Saved", value: details.date.formatted(date: .abbreviated, time: .shortened))
      LabeledContent("Plans", value: String(details.plans))
      LabeledContent("Pantry items", value: String(details.items))
      LabeledContent("Journal meals", value: String(details.meals))
      LabeledContent(
        "Photos", value: details.includesPhotos ? String(details.photoCount) : "Excluded")
    }
    Section {
      Text(
        details.settings.isEmpty
          ? "No exclusions saved" : details.settings.joined(separator: ", ").label)
      Toggle("I reviewed these dietary settings", isOn: $reviewDiet)
    } header: {
      Text("Dietary settings in the backup")
    } footer: {
      Text(
        "Restore replaces your current settings. Verify restrictions, package labels and pantry amounts before cooking."
      )
    }
    Section {
      Button("Restore this backup", role: .destructive) { replace = true }.disabled(!reviewDiet)
      Button("Cancel") { reset() }
    } footer: {
      Text(
        "Back up your current kitchen first if you want to keep it. Only open a file you created.")
    }
  }
  private func clearSecrets() {
    passphrase = ""
    repeatPassphrase = ""
  }
  private func reset() {
    preview = nil
    reviewDiet = false
    clearSecrets()
  }
}
