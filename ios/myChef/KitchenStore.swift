import Observation
import SwiftUI

enum KitchenTab: String, CaseIterable {
  case today = "Today"
  case planner = "Planner"
  case recipes = "Recipes"
  case shopping = "Shopping"
  case more = "More"
  var icon: String {
    switch self {
    case .today: "house"
    case .planner: "calendar"
    case .recipes: "book"
    case .shopping: "basket"
    case .more: "ellipsis.circle"
    }
  }
}
enum ShareTarget: Hashable {
  case recipe(Recipe)
  case meal(Meal)
  case plan, shopping
}
enum Destination: Hashable, Identifiable {
  case account, login, register, recover, diet, privacy, security, backup
  case recipe(Recipe)
  case newPlan(Recipe?, Meal?)
  case schedule(Recipe, Meal?)
  case swap(Entry)
  case manage
  case studio([String: String]?)
  case companion, savings
  case cook(Entry)
  case pantry, stockList
  case stock(String?)
  case extra, prices, stores
  case journal
  case meal(Meal)
  case friends
  case portable(String?)
  case share(ShareTarget)
  case sharedList(String)
  var id: Self { self }
}

@MainActor @Observable
final class KitchenStore {
  private(set) var kitchen: Kitchen?
  private(set) var catalog: Catalog?
  private(set) var options: DietOptions?
  private(set) var account: Session?
  private(set) var busy = false
  var failure: String?
  var toast: String?
  var tab: KitchenTab = .today
  var sheet: Destination?
  var route: [Destination] = []
  private var generation = 0
  private var toastTask: Task<Void, Never>?
  let device: DeviceKitchen
  let server: ConnectedKitchen
  private let storage: Sandbox
  private var selected: String?
  var connected: Bool { account != nil }
  var connectedAvailable: Bool { server.server != nil }
  var prefix: String { account.map { "/users/" + $0.userId } ?? "" }
  var plan: Plan? { kitchen?.plan }
  var isMember: Bool { connected && kitchen?.guest == false }
  var myRecipes: [Recipe] {
    (kitchen?.recipes ?? []).filter { $0.sharedOnly != true && $0.matchesDiet != false }
  }
  var people: [Friend] { kitchen?.circle.friends ?? [] }
  init(storage: Sandbox = Sandbox(), server: ConnectedKitchen = ConnectedKitchen()) {
    self.storage = storage
    self.device = DeviceKitchen(storage: storage)
    self.server = server
  }
  func go(_ tab: KitchenTab) {
    close()
    self.tab = tab
  }
  func show(_ destination: Destination) {
    toast = nil
    if sheet == nil {
      route = []
      sheet = destination
    } else {
      route.append(destination)
    }
  }
  func back() { if route.isEmpty { close() } else { route.removeLast() } }
  func close() {
    route = []
    sheet = nil
  }
  func notify(_ message: String) {
    toastTask?.cancel()
    toast = message
    toastTask = Task { [weak self] in
      try? await Task.sleep(for: .seconds(3))
      if !Task.isCancelled { self?.toast = nil }
    }
  }
  func run(_ operation: @escaping @MainActor () async throws -> Void) {
    guard !busy else { return }
    busy = true
    failure = nil
    toast = nil
    Task {
      defer { busy = false }
      do { try await operation() } catch is CancellationError {} catch { await present(error) }
    }
  }
  func present(_ error: Error) async {
    if let issue = error as? KitchenError {
      if issue.status == 409 { try? await refresh() }
      if issue.status == 401 && connected { try? await useDevice() }
    }
    if error is DecodingError {
      #if DEBUG
        print("myChef decode", String(describing: error))
      #endif
      failure = "Couldn't read this kitchen. Check that your app and server are up to date."
    } else {
      failure = error.localizedDescription
    }
  }
  func start() async {
    guard kitchen == nil && !busy else { return }
    busy = true
    failure = nil
    defer { busy = false }
    do {
      catalog = try await request("/catalog")
      options = try await request("/dietary-options")
      selected = try storage.data("selection").map { String(decoding: $0, as: UTF8.self) }
      try await refresh()
      if connectedAvailable, try storage.data("connected") != nil {
        do {
          let response = try await server.perform("/session/current")
          if let member = try Self.decode(Session?.self, from: response) {
            try await connect(member)
          } else {
            try storage.remove("connected")
          }
        } catch { notify("Using your device kitchen. Reconnect in Settings.") }
      }
    } catch { await present(error) }
  }
  static func decode<T: Decodable>(_ type: T.Type, from data: Data) throws -> T {
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    return try decoder.decode(type, from: data)
  }
  func request<T: Decodable>(_ path: String, method: String = "GET", fields: [String: Any] = [:])
    async throws -> T
  {
    let body = try JSONSerialization.data(withJSONObject: fields)
    let data: Data
    if connected && path != "/voice" {
      let target = path.hasPrefix("/stores/") ? path : prefix + path
      data = try await server.perform(target, method: method, body: method == "GET" ? nil : body)
    } else {
      data = try await device.perform(path, method: method, body: body)
    }
    return try Self.decode(T.self, from: data)
  }
  func write(_ path: String, method: String = "POST", fields: [String: Any] = [:]) async throws {
    let _: NoContent = try await request(path, method: method, fields: fields)
  }
  func refresh(_ id: String? = nil) async throws {
    generation += 1
    let ticket = generation
    let plan = id ?? selected ?? ""
    let state: Kitchen
    if connected {
      state = try await request("/kitchen?plan=" + plan)
    } else {
      state = try await request("/kitchen", fields: ["plan": plan])
    }
    guard ticket == generation else { return }
    if let old = kitchen?.plan,
      state.plan?.id == old.id || !state.plans.contains(where: { $0.id == old.id })
    {
      for (id, progress) in old.progress ?? [:] where progress.timerEndsAt != nil {
        if state.plan?.progress?[id]?.timerEndsAt != progress.timerEndsAt {
          CookingAlert.cancel(id)
        }
      }
    }
    kitchen = state
    selected = state.plan?.id
    if !connected {
      if let selected, selected != plan || id != nil {
        try storage.write(Data(selected.utf8), to: "selection")
      }
      if selected == nil { try storage.remove("selection") }
    }
  }
  func refreshQuietly() async {
    guard !busy, connected else { return }
    do { try await refresh() } catch is CancellationError {} catch { await present(error) }
  }
  func change(
    _ path: String, _ fields: [String: Any] = [:], method: String = "POST", notice: String? = nil,
    then: (() -> Void)? = nil
  ) {
    run { [self] in
      try await write(path, method: method, fields: fields)
      try await refresh()
      then?()
      if let notice { notify(notice) }
    }
  }
  func connect(_ user: Session) async throws {
    let data = try await server.perform("/users/" + user.userId + "/kitchen")
    let snapshot = try Self.decode(Kitchen.self, from: data)
    guard snapshot.userId == user.userId else {
      throw KitchenError("Could not verify this session.")
    }
    try storage.write(Data([1]), to: "connected")
    CookingAlert.reset()
    generation += 1
    account = user
    kitchen = snapshot
    selected = snapshot.plan?.id
    go(.today)
  }
  func signIn(_ mode: Destination, username: String, password: String, code: String = "")
    async throws
  {
    let path = mode == .register ? "/register" : mode == .recover ? "/recover" : "/login"
    let body = try JSONSerialization.data(withJSONObject: [
      "username": username.trimmed, "password": password, "code": code,
    ])
    let data = try await server.perform(path, method: "POST", body: body)
    if mode == .recover {
      back()
      notify("Password reset. Sign in again.")
      return
    }
    try await connect(Self.decode(Session.self, from: data))
    if mode == .register { show(.diet) } else { notify("Opened your connected kitchen.") }
  }
  func useDevice() async throws {
    CookingAlert.reset()
    server.forgetSession()
    try storage.remove("connected")
    generation += 1
    account = nil
    kitchen = nil
    selected = try storage.data("selection").map { String(decoding: $0, as: UTF8.self) }
    go(.today)
    try await refresh()
  }
  func signOut() async throws {
    _ = try await server.perform("/logout", method: "POST")
    try await useDevice()
    notify("Back in your private device kitchen.")
  }
  func restoreKitchen(_ preview: BackupPreview) async throws {
    guard !connected else { throw KitchenError("Return to the device kitchen before restoring.") }
    try await device.restore(preview)
    generation += 1
    selected = nil
    CookingAlert.reset()
    if catalog == nil { catalog = try await request("/catalog") }
    if options == nil { options = try await request("/dietary-options") }
    try await refresh()
    go(.today)
    notify(
      "Restored your device kitchen. Review dietary settings and pantry amounts before cooking.")
  }
  func removeKitchen(password: String) async throws {
    if connected {
      try await write("", method: "DELETE", fields: ["confirm": "DELETE", "password": password])
    } else {
      try await device.erase()
      try storage.remove("selection")
    }
    try await useDevice()
    notify("Kitchen removed.")
  }
  func toggle(_ recipe: Recipe) {
    guard let kitchen else { return }
    let saved = kitchen.favorites.contains(recipe.id)
    if !saved && (recipe.custom == true || recipe.sharedOnly == true) {
      change("/studio/save", ["recipe_id": recipe.id], notice: "Saved to your recipes.")
    } else {
      change(
        "/favorites/" + recipe.id, method: saved ? "DELETE" : "POST",
        notice: saved ? "Removed from favorites." : "Saved to favorites.")
    }
  }
  func photo(_ data: Data, for meal: Meal) async throws {
    if connected {
      _ = try await server.perform(
        prefix + "/history/" + meal.id + "/photo", method: "PUT", body: data, media: "image/jpeg")
    } else {
      try await device.savePhoto(data, for: meal.id)
    }
    try await refresh()
  }
  func image(_ path: String, revision: String) async throws -> Data? {
    if connected { return try await server.perform(prefix + path) }
    return try await device.image(revision)
  }
  func command(_ text: String, session: Cooking) async throws -> VoiceOutcome {
    let encoder = JSONEncoder()
    encoder.keyEncodingStrategy = .convertToSnakeCase
    let data = try encoder.encode(session)
    return try await request(
      "/voice",
      fields: [
        "command": text, "cooking": try JSONSerialization.jsonObject(with: data),
        "now": Int(Date.now.timeIntervalSince1970 * 1000),
      ])
  }
}
