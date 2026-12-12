import XCTest

@testable import myChef

// Explicit opt-in. This fixed loopback port must point at a disposable API and database.
@MainActor final class ConnectedTests: XCTestCase {
  private var clients = [(KitchenStore, String, URL)]()
  override func setUpWithError() throws {
    try XCTSkipUnless(
      ProcessInfo.processInfo.environment["MYCHEF_CONNECTED_TESTS"] == "1",
      "Run the disposable server check with TEST_RUNNER_MYCHEF_CONNECTED_TESTS=1.")
  }
  private func member() async throws -> KitchenStore {
    let config = URLSessionConfiguration.ephemeral
    config.httpCookieAcceptPolicy = .onlyFromMainDocumentDomain
    config.httpShouldSetCookies = true
    let api = ConnectedKitchen(
      server: URL(string: "http://127.0.0.1:4001"), session: URLSession(configuration: config))
    let root = URL.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let store = KitchenStore(storage: Sandbox(root: root), server: api)
    let password = UUID().uuidString
    let handle = "ios-" + UUID().uuidString
    clients.append((store, password, root))
    await store.start()
    try await store.write("/favorites/n03")
    try await store.signIn(.register, username: handle, password: password)
    XCTAssertEqual(store.kitchen?.favorites, [])
    XCTAssertTrue(store.isMember)
    XCTAssertEqual(store.account?.username, handle)
    XCTAssertFalse(try XCTUnwrap(store.kitchen?.assistant))
    return store
  }
  override func tearDown() async throws {
    for (store, password, location) in clients {
      if store.connected { try await store.removeKitchen(password: password) }
      if FileManager.default.fileExists(atPath: location.path) {
        try FileManager.default.removeItem(at: location)
      }
    }
    clients = []
  }
  func testSharingAndSeparateKitchens() async throws {
    let a = try await member()
    let b = try await member()
    let sender = try XCTUnwrap(a.account?.username)
    let receiver = try XCTUnwrap(b.account?.username)
    try await a.write("/circle/people", fields: ["username": receiver, "action": "invite"])
    try await b.refresh()
    XCTAssertEqual(b.kitchen?.circle.people.first?.state, "pending")
    try await b.write("/circle/people", fields: ["username": sender, "action": "accept"])
    let day = KitchenFormat.day()
    let plan: Plan = try await a.request(
      "/meal-plan/generate", method: "POST",
      fields: [
        "start_date": day, "days": 2, "leftovers": true, "recipe_id": "n01", "servings": 2,
        "max_minutes": 45,
      ])
    try await a.refresh(plan.id)
    let share: [String: Any] = [
      "username": receiver, "plan_id": plan.id, "version": 1, "kind": "shopping",
      "message": "See you at the store.",
    ]
    try await a.write("/circle/shares", fields: share)
    try await b.refresh()
    let sent = try XCTUnwrap(b.kitchen?.circle.items.first)
    XCTAssertEqual(sent.sender, sender)
    let list: SharedList = try await b.request(sent.path + "/list")
    let first = try XCTUnwrap(list.items.first)
    try await b.write(
      sent.path + "/list", method: "PATCH",
      fields: ["key": first.key, "checked": true, "version": list.version])
    try await a.refresh()
    XCTAssertEqual(a.kitchen?.list?.checked.first?.key, first.key)
    let path = plan.path + "/cooking/" + plan.entries[0].id
    let cooking: Cooking = try await a.request(path)
    let command = try await a.command("next step", session: cooking)
    XCTAssertEqual(command.step, 1)
    let used = cooking.usage.map { ["quantity": $0.quantity, "key": $0.key!] as [String: Any] }
    try await a.write(
      path + "/finish",
      fields: [
        "version": 1, "pantry_revision": cooking.pantryRevision, "used_ingredients": used,
        "feedback": ["notes": "Test private note"],
      ])
    try await a.refresh()
    let finished = try XCTUnwrap(a.kitchen?.history.first)
    let jpg = try XCTUnwrap(
      FoodImage.image(named: cooking.recipe.image)?.jpegData(compressionQuality: 0.9))
    try await a.photo(jpg, for: finished)
    try await a.write(
      "/circle/shares",
      fields: [
        "username": receiver, "kind": "photo", "entry_id": finished.id, "photo": false,
        "message": "My dinner.",
      ])
    try await b.refresh()
    let item = try XCTUnwrap(b.kitchen?.circle.items.first { $0.kind == "photo" })
    XCTAssertNil(item.body.photo)
    XCTAssertTrue(b.kitchen?.history.isEmpty == true)
    try await b.write(item.path + "/save")
    try await b.refresh()
    XCTAssertEqual(b.kitchen?.favorites, [finished.recipeId])
    try await a.write("/circle/people", fields: ["username": receiver, "action": "block"])
    do {
      let _: SharedList = try await b.request(sent.path + "/list")
      XCTFail("List survived block")
    } catch { XCTAssertEqual((error as? KitchenError)?.status, 404) }
    for (store, password, _) in clients {
      try await store.removeKitchen(password: password)
      XCTAssertFalse(store.connected)
      XCTAssertEqual(store.kitchen?.favorites, ["n03"])
    }
  }
}
