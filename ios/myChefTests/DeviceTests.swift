import XCTest

@testable import myChef

@MainActor final class DeviceTests: XCTestCase {
  private var directory: URL!
  private var store: KitchenStore!
  override func setUp() async throws {
    directory = URL.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    store = KitchenStore(storage: Sandbox(root: directory), server: ConnectedKitchen(server: nil))
    await store.start()
    XCTAssertNil(store.failure)
  }
  override func tearDown() async throws {
    if FileManager.default.fileExists(atPath: directory.path) {
      try FileManager.default.removeItem(at: directory)
    }
    store = nil
  }
  func testDeviceAndConnectedKitchensAreSeparate() async throws {
    let k = try XCTUnwrap(store.kitchen)
    XCTAssertFalse(k.connected)
    XCTAssertEqual(k.recipes.count, 32)
    XCTAssertEqual(store.catalog?.recipes.count, 32)
    XCTAssertEqual(store.options?.diets.count, 3)
    XCTAssertEqual(k.recipes.filter(\.dinner).count, 27)
    for r in k.recipes {
      XCTAssertNotNil(
        Bundle.main.url(forResource: r.image, withExtension: "webp", subdirectory: "food"))
    }
    XCTAssertTrue(k.history.isEmpty)
    XCTAssertFalse(store.connectedAvailable)
  }
  func testPrecisePantryAndStaleTimerAcrossRelaunch() async throws {
    try await store.write(
      "/preferences",
      fields: ["dietary_preferences": ["vegan", "gluten-free"], "dietary_restrictions": ["soy"]])
    try await store.write("/pantry", fields: ["name": "rice", "quantity": 16, "unit": "tbsp"])
    let plan: Plan = try await store.request(
      "/meal-plan/generate", method: "POST",
      fields: [
        "start_date": "2026-12-14", "days": 2, "servings": 2, "leftovers": true, "recipe_id": "d1",
        "max_minutes": 35,
      ])
    try await store.refresh(plan.id)
    let k = try XCTUnwrap(store.kitchen)
    XCTAssertFalse(store.myRecipes.contains { $0.id == "r7" })
    XCTAssertEqual(k.list?.shoppingListItems.first { $0.name == "rice" }?.quantity, 1)
    XCTAssertEqual(plan.entries[0].servings, 4)
    let path = plan.path + "/cooking/" + plan.entries[0].id
    let session: Cooking = try await store.request(path)
    XCTAssertEqual(session.usage.first { $0.name == "rice" }?.quantity, 2)
    let when = Int64(Date().addingTimeInterval(300).timeIntervalSince1970 * 1000)
    let fields: [String: Any] = [
      "version": 1, "revision": 0, "step": 1, "timer_ends_at": when, "completed": false,
    ]
    try await store.write(path, method: "PATCH", fields: fields)
    do {
      try await store.write(path, method: "PATCH", fields: fields)
      XCTFail("Stale revision accepted")
    } catch { XCTAssertEqual((error as? KitchenError)?.status, 409) }
    let again = KitchenStore(
      storage: Sandbox(root: directory), server: ConnectedKitchen(server: nil))
    await again.start()
    let restored: Cooking = try await again.request(path)
    XCTAssertEqual(restored.progress.timerEndsAt, when)
    XCTAssertEqual(restored.progress.step, 1)
    let step = try await again.command("Next step", session: restored)
    XCTAssertEqual(step.step, 2)
    let rice = try await again.command("How much rice?", session: restored)
    XCTAssertTrue(rice.text?.contains("2 cup") == true)
    XCTAssertTrue(rice.spoken?.contains("2 cups of rice") == true)
    XCTAssertEqual(KitchenFormat.measure(0.875, "cup"), "7/8 cup")
    XCTAssertEqual(KitchenFormat.measure(0.0625, "tsp"), "1/16 tsp")
    XCTAssertEqual(KitchenFormat.measure(0.375, "clove"), "3/8 clove")
    let timer = try await again.command("set a timer for five minutes", session: restored)
    XCTAssertEqual(timer.seconds, 300)
    let pause = try await again.command("pause the timer", session: restored)
    XCTAssertEqual(pause.kind, "pause")
    let remaining = try XCTUnwrap(pause.seconds)
    XCTAssertTrue((1...300).contains(remaining))
    try await again.write(
      path, method: "PATCH",
      fields: [
        "version": 1, "revision": 1, "step": 1, "completed": false, "timer_ends_at": NSNull(),
        "timer_paused_seconds": remaining,
      ])
    let paused: Cooking = try await store.request(path)
    XCTAssertNil(paused.progress.deadline)
    XCTAssertEqual(paused.progress.timerPausedSeconds, remaining)
    let more = try await store.command("add a minute to my timer", session: paused)
    XCTAssertEqual(more.kind, "extend")
    XCTAssertEqual(more.seconds, 60)
    let resume = try await store.command("resume timer", session: paused)
    XCTAssertEqual(resume.seconds, remaining)
    let used = restored.usage.map { ["key": $0.key!, "quantity": $0.quantity] as [String: Any] }
    let finish: [String: Any] = [
      "version": 1, "pantry_revision": restored.pantryRevision,
      "feedback": ["notes": "Less salsa next time."], "used_ingredients": used,
    ]
    try await again.write(path + "/finish", fields: finish)
    try await again.write(path + "/finish", fields: finish)
    try await again.refresh()
    let done = try XCTUnwrap(again.kitchen)
    XCTAssertEqual(done.history.count, 1)
    XCTAssertTrue(done.pantry.isEmpty)
    XCTAssertTrue(done.list?.shoppingListItems.isEmpty == true)
    try await again.write(
      path + "/finish", method: "DELETE",
      fields: ["version": 2, "pantry_revision": done.pantryRevision])
    try await again.refresh()
    XCTAssertEqual(again.kitchen?.pantry.first?.quantity, 16)
    XCTAssertTrue(again.kitchen?.history.isEmpty == true)
  }
  func testStudioAndCompanionUseSavedSettings() async throws {
    try await store.write(
      "/preferences",
      fields: ["dietary_preferences": ["vegan"], "dietary_restrictions": ["soy", "peanut"]])
    let result: [Recipe] = try await store.request(
      "/studio/suggest", method: "POST", fields: ["components": ["protein": "chickpeas"]])
    let recipe = try XCTUnwrap(result.first)
    XCTAssertEqual(recipe.components?["protein"], "chickpeas")
    try await store.write("/studio/save", fields: ["recipe_id": recipe.id])
    try await store.refresh()
    XCTAssertTrue(store.kitchen?.favorites.contains(recipe.id) == true)
    let ideas: Suggestion = try await store.request(
      "/companion", method: "POST",
      fields: ["message": "Find dinners with spinach", "local_date": KitchenFormat.day()])
    XCTAssertFalse(ideas.recipes.isEmpty)
    XCTAssertFalse(ideas.recipes.contains { $0.id == "r4" })
    do {
      try await store.write("/studio/save", fields: ["recipe_id": "bowl.rice.chicken.corn.salsa"])
      XCTFail("Diet conflict accepted")
    } catch { XCTAssertEqual((error as? KitchenError)?.status, 422) }
    try await store.removeKitchen(password: "")
    XCTAssertTrue(store.kitchen?.favorites.isEmpty == true)
  }
}
