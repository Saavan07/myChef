import CommonCrypto
import CryptoKit
import Foundation
import Security
import SwiftUI
import UniformTypeIdentifiers

extension UTType {
  static let chefBackup = UTType(exportedAs: "com.saavankiran.mychef.backup", conformingTo: .data)
}

struct BackupFile: FileDocument {
  static var readableContentTypes: [UTType] { [.chefBackup] }
  let data: Data
  init(data: Data) { self.data = data }
  init(configuration: ReadConfiguration) throws {
    guard let contents = configuration.file.regularFileContents else { throw BackupCipher.invalid }
    data = contents
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}

// Version 1 fixes the salt size, KDF cost and algorithm. No work factor, file
// path, or routine is selected by an imported file. The header is authenticated.
enum BackupCipher {
  private static let signature = Data("myChef.backup.1\n".utf8)
  static let maximum = 64 * 1024 * 1024
  static let invalid = KitchenError("Couldn't open this backup. Check the file and passphrase.")
  static let tooBig = KitchenError("This backup exceeds 64 MB. Try a backup without photos.")
  private static func key(_ secret: String, salt: Data) throws -> SymmetricKey {
    let phrase = secret.precomposedStringWithCanonicalMapping
    guard (12...256).contains(phrase.count), phrase.utf8.count <= 1024, !phrase.trimmed.isEmpty
    else {
      throw KitchenError("Use a passphrase of 12 to 256 characters.")
    }
    let bytes = Array(salt)
    var derived = [UInt8](repeating: 0, count: 32)
    defer {
      _ = derived.withUnsafeMutableBytes { $0.initializeMemory(as: UInt8.self, repeating: 0) }
    }
    let status = phrase.withCString { pointer in
      CCKeyDerivationPBKDF(
        CCPBKDFAlgorithm(kCCPBKDF2), pointer, phrase.utf8.count,
        bytes, bytes.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600_000, &derived, 32)
    }
    guard status == kCCSuccess else { throw invalid }
    return SymmetricKey(data: derived)
  }
  static func encrypt(_ bytes: Data, passphrase: String) throws -> Data {
    var random = [UInt8](repeating: 0, count: 16)
    guard SecRandomCopyBytes(kSecRandomDefault, 16, &random) == errSecSuccess else { throw invalid }
    let salt = Data(random)
    let header = signature + salt
    guard bytes.count + header.count + 28 <= maximum else { throw tooBig }
    let secret = try key(passphrase, salt: salt)
    guard let sealed = try AES.GCM.seal(bytes, using: secret, authenticating: header).combined
    else { throw invalid }
    return header + sealed
  }
  static func decrypt(_ bytes: Data, passphrase: String) throws -> Data {
    let length = signature.count + 16
    guard bytes.count <= maximum, bytes.count > length + 28, bytes.starts(with: signature) else {
      throw invalid
    }
    let header = bytes.prefix(length)
    let secret = try key(passphrase, salt: header.suffix(16))
    do {
      let box = try AES.GCM.SealedBox(combined: bytes.dropFirst(length))
      return try AES.GCM.open(box, using: secret, authenticating: header)
    } catch { throw invalid }
  }
  static func read(_ url: URL) throws -> Data {
    let access = url.startAccessingSecurityScopedResource()
    defer { if access { url.stopAccessingSecurityScopedResource() } }
    guard url.isFileURL else { throw invalid }
    let values = try url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
    guard values.isRegularFile == true else { throw invalid }
    if let size = values.fileSize, size > maximum { throw tooBig }
    let stream = try FileHandle(forReadingFrom: url)
    defer { try? stream.close() }
    var data = Data()
    while let part = try stream.read(upToCount: 1024 * 1024), !part.isEmpty {
      guard data.count + part.count <= maximum else { throw tooBig }
      data.append(part)
    }
    return data
  }
}

struct BackupPreview: Identifiable {
  let id = UUID()
  let date: Date
  let plans, meals, items: Int
  let settings: [String]
  let includesPhotos: Bool
  fileprivate let state: Data
  fileprivate let pictures: [String: Data]
  fileprivate let previousHash: SHA256.Digest
  var photoCount: Int { pictures.count }
}

private struct Contents: Codable {
  let made: Date
  let state: Data
  let pictures: [String: Data]
  let includesPhotos: Bool
}
private struct PhotoIndex: Decodable {
  let photos: [String: String]
}

extension DeviceKitchen {
  private func replacePhotos(_ data: Data, with photos: [String: String]) throws -> Data {
    guard var root = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
      throw BackupCipher.invalid
    }
    root["photos"] = photos
    return try JSONSerialization.data(withJSONObject: root)
  }
  func encryptedBackup(_ passphrase: String, includePhotos: Bool = true) throws -> Data {
    var clean = try checkBackup(exportData())
    guard clean.count <= 8 * 1024 * 1024 else {
      throw KitchenError("Kitchen records exceed the 8 MB backup limit. Use JSON export instead.")
    }
    var images = [String: Data]()
    var bytes = clean.count
    if includePhotos {
      let index = try JSONDecoder().decode(PhotoIndex.self, from: clean)
      for (entry, revision) in index.photos {
        guard let picture = try image(revision) else {
          throw KitchenError(
            "A journal photo is unavailable. Retry or choose a backup without photos.")
        }
        bytes += picture.count
        guard bytes <= BackupCipher.maximum else { throw BackupCipher.tooBig }
        images[entry] = picture
      }
    } else {
      clean = try replacePhotos(clean, with: [:])
    }
    let contents = Contents(
      made: .now, state: clean, pictures: images, includesPhotos: includePhotos)
    let encoder = PropertyListEncoder()
    encoder.outputFormat = .binary
    return try BackupCipher.encrypt(encoder.encode(contents), passphrase: passphrase)
  }

  func inspectBackup(_ url: URL, passphrase: String) throws -> BackupPreview {
    try inspectBackup(BackupCipher.read(url), passphrase: passphrase)
  }
  func inspectBackup(_ data: Data, passphrase: String) throws -> BackupPreview {
    let opened = try BackupCipher.decrypt(data, passphrase: passphrase)
    let payload = try PropertyListDecoder().decode(Contents.self, from: opened)
    guard !payload.state.isEmpty, payload.state.count <= 8 * 1024 * 1024,
      payload.made.timeIntervalSinceReferenceDate.isFinite
    else { throw BackupCipher.invalid }
    var clean = try checkBackup(payload.state)
    let index = try JSONDecoder().decode(PhotoIndex.self, from: clean)
    guard Set(index.photos.keys) == Set(payload.pictures.keys),
      payload.includesPhotos || payload.pictures.isEmpty
    else { throw BackupCipher.invalid }
    // Give each import fresh image IDs so staging cannot overwrite current photos.
    var images = [String: Data]()
    var revisions = [String: String]()
    var total = 0
    for (entry, image) in payload.pictures {
      guard image.count <= 5 * 1024 * 1024, image.starts(with: [0xff, 0xd8]) else {
        throw BackupCipher.invalid
      }
      let revision = UUID().uuidString
      let photo = try PhotoProcessor.jpeg(image)
      total += photo.count
      guard total <= BackupCipher.maximum else { throw BackupCipher.tooBig }
      images[revision] = photo
      revisions[entry] = revision
    }
    clean = try replacePhotos(clean, with: revisions)
    let preview = try previewKitchen(clean)
    return BackupPreview(
      date: payload.made, plans: preview.plans.count, meals: preview.history.count,
      items: preview.pantry.count,
      settings: preview.dietaryPreferences + preview.dietaryRestrictions.map { "no " + $0 },
      includesPhotos: payload.includesPhotos, state: clean, pictures: images,
      previousHash: SHA256.hash(data: try storage.data(filename) ?? Data()))
  }

  func restore(_ preview: BackupPreview) throws {
    let current = try storage.data(filename) ?? Data()
    guard SHA256.hash(data: current) == preview.previousHash else {
      throw KitchenError("Your kitchen changed since the preview. Review the backup again.")
    }
    var staged = [String]()
    do {
      for (revision, photo) in preview.pictures {
        let name = revision + ".jpg"
        guard try storage.data(name) == nil else { throw BackupCipher.invalid }
        try storage.write(photo, to: name)
        staged.append(name)
      }
      try storage.write(preview.state, to: filename)
    } catch {
      for name in staged { try? storage.remove(name) }
      throw error
    }
    try? storage.remove("selection")
    try? prunePhotos(state: String(decoding: preview.state, as: UTF8.self))
  }
}
