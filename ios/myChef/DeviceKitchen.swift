import CryptoKit
import Foundation
import JavaScriptCore

struct KitchenError: LocalizedError {
  let message: String
  var status = 0
  init(_ message: String, status: Int = 0) {
    self.message = message
    self.status = status
  }
  var errorDescription: String? { message }
}

struct Sandbox {
  let root: URL
  init(root: URL? = nil) {
    var path =
      root ?? URL.applicationSupportDirectory.appending(path: "myChef", directoryHint: .isDirectory)
    #if DEBUG && targetEnvironment(simulator)
      if root == nil, let id = ProcessInfo.processInfo.environment["MYCHEF_TEST_ID"],
        let uuid = UUID(uuidString: id)
      {
        path = URL.temporaryDirectory.appending(
          path: "kitchen-" + uuid.uuidString, directoryHint: .isDirectory)
      }
    #endif
    self.root = path
  }
  func file(_ name: String) -> URL { root.appendingPathComponent(name) }
  func create() throws {
    var folder = root
    try FileManager.default.createDirectory(
      at: folder, withIntermediateDirectories: true,
      attributes: [.protectionKey: FileProtectionType.complete])
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try folder.setResourceValues(values)
  }
  func data(_ name: String) throws -> Data? {
    let url = file(name)
    do { return try Data(contentsOf: url) } catch let error as CocoaError
      where error.code == .fileReadNoSuchFile
    { return nil }
  }
  func write(_ data: Data, to name: String) throws {
    try create()
    try data.write(to: file(name), options: [.atomic, .completeFileProtection])
  }
  func remove(_ name: String) throws {
    do { try FileManager.default.removeItem(at: file(name)) } catch let error as CocoaError
      where error.code == .fileNoSuchFile
    { return }
  }
}

// JavaScriptCore runs only the bundled, versioned kitchen rules. No web view,
// remote scripts or network bridge. Commands cross the boundary as JSON data.
actor DeviceKitchen {
  let storage: Sandbox
  private var context: JSContext?
  let filename = "kitchen.json"
  private struct Envelope: Decodable {
    let state, data, error: String?
    let status: Int?
  }
  init(storage: Sandbox = Sandbox()) { self.storage = storage }

  private func engine() throws -> JSContext {
    if let context { return context }
    guard let url = Bundle.main.url(forResource: "Rules", withExtension: "js"),
      let engine = JSContext()
    else {
      throw KitchenError("Kitchen rules are missing. Reinstall this build.")
    }
    let uuid: @convention(block) () -> String = { UUID().uuidString.lowercased() }
    let digest: @convention(block) (String) -> String = { value in
      SHA256.hash(data: Data(value.utf8)).map { String(format: "%02x", $0) }.joined()
    }
    engine.setObject(uuid, forKeyedSubscript: "myChefUUID" as NSString)
    engine.setObject(digest, forKeyedSubscript: "myChefDigest" as NSString)
    engine.evaluateScript(try String(contentsOf: url, encoding: .utf8), withSourceURL: url)
    guard engine.exception == nil, engine.objectForKeyedSubscript("myChefRules")?.isObject == true
    else {
      throw KitchenError("The bundled kitchen rules could not start.")
    }
    context = engine
    return engine
  }

  func perform(_ path: String, method: String = "GET", body: Data = Data("{}".utf8)) throws -> Data
  {
    let current = try storage.data(filename)
    let reply = try evaluate(current, path: path, method: method, body: body)
    guard let payload = reply.data else {
      throw KitchenError("The kitchen returned an empty response.")
    }
    if let next = reply.state {
      try storage.write(Data(next.utf8), to: filename)
      if method == "DELETE" { try? prunePhotos(state: next) }
    }
    return Data(payload.utf8)
  }

  func checkBackup(_ data: Data) throws -> Data {
    let reply = try evaluate(data, path: "/backup", method: "GET", body: Data())
    guard let clean = reply.data?.data(using: .utf8) else {
      throw KitchenError("Could not verify this kitchen.")
    }
    return clean
  }

  func previewKitchen(_ data: Data) throws -> Kitchen {
    let reply = try evaluate(data, path: "/kitchen", method: "GET", body: Data())
    guard let value = reply.data?.data(using: .utf8) else {
      throw KitchenError("Could not read this backup.")
    }
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    return try decoder.decode(Kitchen.self, from: value)
  }

  private func evaluate(_ current: Data?, path: String, method: String, body: Data) throws
    -> Envelope
  {
    let engine = try engine()
    guard current?.isEmpty != true else {
      throw KitchenError("The saved kitchen is empty. No changes were made.")
    }
    let previous = current.map { String(decoding: $0, as: UTF8.self) } ?? ""
    let input = String(decoding: body, as: UTF8.self)
    engine.exception = nil
    guard
      let result = engine.objectForKeyedSubscript("myChefRules")?.invokeMethod(
        "run", withArguments: [previous, method, path, input])?.toString(), engine.exception == nil
    else {
      throw KitchenError("Unable to run the kitchen rules. No changes saved.")
    }
    let reply = try JSONDecoder().decode(Envelope.self, from: Data(result.utf8))
    if let error = reply.error { throw KitchenError(error, status: reply.status ?? 400) }
    return reply
  }

  func exportData() throws -> Data {
    try storage.data(filename) ?? perform("/export")
  }
  func erase() throws {
    try storage.remove(filename)
    try prunePhotos(state: "{}")
  }
  func image(_ revision: String) throws -> Data? {
    guard let uuid = UUID(uuidString: revision) else { return nil }
    return try storage.data(uuid.uuidString + ".jpg")
  }
  func savePhoto(_ data: Data, for entry: String) throws {
    let revision = UUID().uuidString
    let name = revision + ".jpg"
    try storage.write(data, to: name)
    do {
      let fields = try JSONSerialization.data(withJSONObject: ["revision": revision])
      _ = try perform("/history/" + entry + "/photo", method: "PUT", body: fields)
    } catch {
      try? storage.remove(name)
      throw error
    }
    if let state = try storage.data(filename) {
      try? prunePhotos(state: String(decoding: state, as: UTF8.self))
    }
  }
  func prunePhotos(state: String) throws {
    guard FileManager.default.fileExists(atPath: storage.root.path) else { return }
    let items = try FileManager.default.contentsOfDirectory(
      at: storage.root, includingPropertiesForKeys: nil)
    for url in items where url.pathExtension == "jpg" {
      let id = url.deletingPathExtension().lastPathComponent
      if UUID(uuidString: id) != nil && !state.contains(id) {
        try storage.remove(url.lastPathComponent)
      }
    }
  }
}
