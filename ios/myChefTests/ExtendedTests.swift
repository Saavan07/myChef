import ImageIO
import UIKit
import XCTest

@testable import myChef

@MainActor final class ExtendedTests: XCTestCase {
  private var root: URL!
  private var store: KitchenStore!
  private let day = "2026-12-14"
  override func setUp() async throws {
    root = URL.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    store = KitchenStore(storage: Sandbox(root: root), server: ConnectedKitchen(server: nil))
    await store.start()
    XCTAssertNil(store.failure)
  }
  override func tearDown() async throws {
    if FileManager.default.fileExists(atPath: root.path) {
      try FileManager.default.removeItem(at: root)
    }
    store = nil
  }
  private func prepare() async throws -> Plan {
    try await store.write(
      "/price-book",
      fields: [
        "name": "rice", "unit": "cup", "store": "Market", "quantity": 3, "cents": 500,
        "stock": "available",
      ])
    let p: Plan = try await store.request(
      "/meal-plan/generate", method: "POST",
      fields: [
        "start_date": day, "days": 3, "servings": 2, "leftovers": true, "recipe_id": "d1",
        "max_minutes": 35, "store": "Market", "goal": "pantry", "budget_cents": 1100,
      ])
    try await store.refresh(p.id)
    return p
  }
  func testReviewSeveralPantryFoods() async throws {
    let revision = try XCTUnwrap(store.kitchen?.pantryRevision)
    var fields: [String: Any] = [
      "text": "2 cups of spinach, 3 cloves garlic\n1 1/2 cups rice, 8 tbsp rice",
      "pantry_revision": revision,
    ]
    let preview: StockPreview = try await store.request(
      "/pantry/preview", method: "POST", fields: fields)
    XCTAssertEqual(preview.rows.count, 3)
    XCTAssertEqual(preview.rows.last?.after, 2)
    XCTAssertTrue(store.kitchen?.pantry.isEmpty == true)
    fields["use_first"] = [preview.rows[0].key]
    fields["preview_id"] = preview.previewId
    try await store.write("/pantry/stock", fields: fields)
    try await store.refresh()
    XCTAssertEqual(store.kitchen?.pantry.count, 3)
    XCTAssertTrue(store.kitchen?.pantry.first?.useFirst == true)
    XCTAssertEqual(store.kitchen?.recipe("d1")?.priority, ["spinach"])
    do {
      try await store.write("/pantry/stock", fields: fields)
      XCTFail("Duplicate stock")
    } catch { XCTAssertEqual((error as? KitchenError)?.status, 409) }
  }
  func testDinnerCardExchange() async throws {
    let r = try XCTUnwrap(store.kitchen?.recipe("d1"))
    let photo = try DinnerImage.render(
      recipe: r, photo: nil, tip: "A squeeze of lemon goes a long way.")
    let bytes = try XCTUnwrap(photo.pngData())
    let attachment = XCTAttachment(data: bytes, uniformTypeIdentifier: "public.png")
    attachment.name = "NativeCard"
    attachment.lifetime = .keepAlways
    add(attachment)
    XCTAssertEqual(photo.cgImage?.width, 1080)
    XCTAssertEqual(photo.cgImage?.height, 1350)
    XCTAssertEqual(try DinnerImage.code(in: bytes), "MC1/R/d1")
    let web = try XCTUnwrap(
      Bundle(for: Self.self).url(forResource: "dinner-card", withExtension: "jpg"))
    XCTAssertEqual(try DinnerImage.code(in: Data(contentsOf: web)), "MC1/R/d2")
    let sample = "MC1/W/3/2/35/1/d1,n01"
    XCTAssertEqual(
      try DinnerImage.code(in: XCTUnwrap(DinnerImage.symbol(sample)?.pngData())), sample)
    let other = try XCTUnwrap(DinnerImage.symbol("https://example.com")?.pngData())
    XCTAssertThrowsError(try DinnerImage.code(in: other))
    XCTAssertThrowsError(try DinnerImage.code(in: Data()))
  }
  func testActualPurchasesOnlyOnceAndReplanning() async throws {
    let p = try await prepare()
    let k = try XCTUnwrap(store.kitchen)
    let list = try XCTUnwrap(k.list)
    XCTAssertEqual(list.estimate?.recorded, 1)
    XCTAssertEqual(k.plan?.overview?.batches, 2)
    XCTAssertEqual(k.plan?.overview?.reheats, 1)
    XCTAssertNotNil(k.plan?.overview?.average?.protein)
    let rice = try XCTUnwrap(list.shoppingListItems.first { $0.name == "rice" })
    XCTAssertEqual(rice.source, "recorded")
    try await store.write(
      p.path + "/shopping-list", method: "PATCH",
      fields: ["version": p.version, "key": rice.key, "checked": true])
    let payload: [String: Any] = [
      "version": 1, "operation_id": UUID().uuidString.lowercased(),
      "pantry_revision": k.pantryRevision, "items": [["key": rice.key, "quantity": 3]],
      "total_cents": try ReceiptAmount.cents("7.43"),
    ]
    try await store.write(p.path + "/purchases", fields: payload)
    try await store.write(p.path + "/purchases", fields: payload)
    try await store.refresh()
    XCTAssertEqual(store.plan?.purchases?.count, 1)
    XCTAssertEqual(store.kitchen?.list?.spending?.spentCents, 743)
    XCTAssertThrowsError(try ReceiptAmount.cents("3.495"))
    XCTAssertThrowsError(try ReceiptAmount.cents("-1"))
    XCTAssertTrue(try ReceiptAmount.cents("") is NSNull)
    XCTAssertEqual(store.kitchen?.pantry.first?.quantity, 3)
    let answer: Suggestion = try await store.request(
      "/companion", method: "POST",
      fields: [
        "message": "Swap Monday for something quicker using spinach", "local_date": day,
        "plan_id": p.id,
      ])
    XCTAssertEqual(answer.action, "swap")
    let dish = try XCTUnwrap(answer.recipes.first)
    XCTAssertEqual(store.plan?.entries[0].recipeId, "d1")
    try await store.write(
      p.path + "/swap",
      fields: ["version": p.version, "entry_id": p.entries[0].id, "new_recipe_id": dish.id])
    try await store.refresh()
    XCTAssertEqual(store.plan?.entries[1].recipeId, dish.id)
    XCTAssertEqual(store.plan?.entries[0].recipeId, dish.id)
    try await store.write(
      p.path, method: "PATCH",
      fields: ["version": 2, "action": "lock", "locked": true, "entry_id": p.entries[0].id])
    try await store.write(p.path, method: "PATCH", fields: ["version": 3, "action": "replan"])
    try await store.refresh()
    XCTAssertEqual(store.plan?.entries[0].recipeId, dish.id)
    XCTAssertEqual(store.plan?.entries[1].recipeId, dish.id)
    XCTAssertTrue(store.plan?.entries[0].locked == true)
    let id = try XCTUnwrap(store.plan?.purchases?.first?.id)
    try await store.write(
      p.path, method: "PATCH",
      fields: ["version": 4, "action": "receipt", "receipt_id": id, "total_cents": 645])
    try await store.refresh()
    XCTAssertEqual(store.kitchen?.list?.spending?.spentCents, 645)
    XCTAssertEqual(store.kitchen?.pantry.first?.quantity, 3)
  }
  func testDietChangeClosesShoppingAndCooking() async throws {
    let plan = try await prepare()
    try await store.write(
      "/preferences", fields: ["dietary_preferences": [], "dietary_restrictions": ["rice"]])
    try await store.refresh()
    XCTAssertFalse(try XCTUnwrap(store.kitchen?.list?.warnings).isEmpty)
    XCTAssertTrue(store.kitchen?.list?.shoppingListItems.isEmpty == true)
    do {
      let _: Cooking = try await store.request(plan.path + "/cooking/" + plan.entries[0].id)
      XCTFail("Excluded dinner started")
    } catch { XCTAssertEqual((error as? KitchenError)?.status, 422) }
  }
  func testJournalPhotoArchiveReplayAndDeletion() async throws {
    let p = try await prepare()
    let path = p.path + "/cooking/" + p.entries[0].id
    let c: Cooking = try await store.request(path)
    let used = c.usage.map { ["key": $0.key!, "quantity": $0.quantity] as [String: Any] }
    try await store.write(
      path + "/finish",
      fields: [
        "version": p.version, "used_ingredients": used, "pantry_revision": c.pantryRevision,
        "feedback": ["actual_minutes": 21, "portions": "about_right", "notes": "Added lime."],
      ])
    try await store.refresh()
    let meal = try XCTUnwrap(store.kitchen?.history.first)
    let original = try XCTUnwrap(FoodImage.image(named: c.recipe.image)?.pngData())
    let jpeg = try PhotoProcessor.jpeg(original)
    XCTAssertTrue(jpeg.starts(with: [0xff, 0xd8]))
    try await store.photo(jpeg, for: meal)
    let first = try XCTUnwrap(store.kitchen?.history.first?.photo)
    try await store.photo(jpeg, for: meal)
    let second = try XCTUnwrap(store.kitchen?.history.first?.photo)
    XCTAssertNotEqual(first, second)
    let prior = try await store.device.image(first)
    XCTAssertNil(prior)
    try await store.write(p.path, method: "DELETE", fields: ["version": 2])
    try await store.refresh()
    let archived = try XCTUnwrap(store.kitchen?.history.first)
    XCTAssertNil(archived.planId)
    XCTAssertEqual(archived.feedback.actualMinutes, 21)
    XCTAssertEqual(store.kitchen?.recipe(meal.recipeId)?.experience?.minutes, 21)
    XCTAssertEqual(archived.photo, second)
    let data = try await store.device.image(second)
    XCTAssertEqual(data, jpeg)
    let copy: Plan = try await store.request(
      "/history/" + meal.id + "/again", method: "POST",
      fields: ["start_date": day, "local_date": day, "servings": 4, "max_minutes": 45])
    XCTAssertEqual(copy.entries.first?.recipeId, meal.recipeId)
    XCTAssertEqual(copy.entries.first?.servings, 4)
    try await store.write("/history/" + meal.id, method: "DELETE")
    try await store.refresh()
    XCTAssertTrue(store.kitchen?.history.isEmpty == true)
    XCTAssertNil(store.kitchen?.recipe(meal.recipeId)?.experience)
    let removed = try await store.device.image(second)
    XCTAssertNil(removed)
  }
  func testUpdatingPriceSourceAndFindingCheaperDinner() async throws {
    let p = try await prepare()
    try await store.write(
      p.path, method: "PATCH", fields: ["version": p.version, "action": "store", "store": NSNull()])
    try await store.refresh(p.id)
    XCTAssertNil(store.plan?.store)
    XCTAssertEqual(store.kitchen?.list?.estimate?.recorded, 0)
    let list = try XCTUnwrap(store.kitchen?.list?.estimate?.cents)
    var fields: [String: Any] = [
      "message": "Find a cheaper swap", "plan_id": p.id, "local_date": day,
    ]
    let review: Suggestion = try await store.request("/companion", method: "POST", fields: fields)
    fields["recipe_id"] = try XCTUnwrap(review.recipes.first?.id)
    fields["operation_id"] = UUID().uuidString
    fields["proposal_id"] = try XCTUnwrap(review.proposalId)
    try await store.write("/companion/apply", fields: fields)
    try await store.refresh(p.id)
    XCTAssertLessThan(try XCTUnwrap(store.kitchen?.list?.estimate?.cents), list)
  }
  func testHelperCanRebuildOneIngredientWithLeftovers() async throws {
    let p = try await prepare()
    var request: [String: Any] = [
      "plan_id": p.id, "local_date": day,
      "message": "Replace black beans with pinto beans on Monday",
    ]
    let idea: Suggestion = try await store.request("/companion", method: "POST", fields: request)
    let first = try XCTUnwrap(idea.recipes.first)
    XCTAssertEqual(first.dish?.substitution?.to, "pinto beans")
    XCTAssertEqual(store.plan?.entries.first?.recipeId, "d1")
    request["operation_id"] = UUID().uuidString
    request["recipe_id"] = first.id
    request["proposal_id"] = try XCTUnwrap(idea.proposalId)
    try await store.write("/companion/apply", fields: request)
    try await store.refresh(p.id)
    XCTAssertEqual(store.plan?.entries[1].recipeId, "d1.pinto-beans")
    XCTAssertTrue(
      store.kitchen?.list?.shoppingListItems.contains { $0.name == "pinto beans" } == true)
    let choices: Suggestion = try await store.request(
      "/companion", method: "POST",
      fields: [
        "message": "Make a high protein bowl with tofu and spinach in 30 minutes",
        "local_date": day,
      ])
    XCTAssertEqual(choices.recipes.first?.dish?.components?["protein"], "tofu")
    XCTAssertEqual(choices.recipes.first?.dish?.components?["base"], "greens")
  }
  func testOfflineHelperDraftAndReceiptStayValidAcrossRelaunch() async throws {
    var fields: [String: Any] = [
      "local_date": day, "message": "Plan 5 vegan dinners for 2 under $35 with leftovers",
    ]
    let preview: Suggestion = try await store.request("/companion", method: "POST", fields: fields)
    let draft = try XCTUnwrap(preview.draft)
    XCTAssertEqual(draft.budgetCents, 3500)
    XCTAssertEqual(draft.dates.count, 5)
    XCTAssertNil(store.plan)
    fields["operation_id"] = UUID().uuidString
    fields["proposal_id"] = try XCTUnwrap(preview.proposalId)
    let result: PlanCopy = try await store.request(
      "/companion/apply", method: "POST", fields: fields)
    store = KitchenStore(storage: Sandbox(root: root), server: ConnectedKitchen(server: nil))
    await store.start()
    let receipt: PlanCopy = try await store.request(
      "/companion/apply", method: "POST", fields: fields)
    XCTAssertEqual(receipt.planId, result.planId)
    try await store.refresh(result.planId)
    let p = try XCTUnwrap(store.plan)
    XCTAssertEqual(store.kitchen?.plans.count, 1)
    XCTAssertEqual(p.entries.map { $0.recipeId }, draft.dates.map { $0.recipeId })
    XCTAssertEqual(store.kitchen?.list?.estimate?.cents, draft.quote.totalCents)
    XCTAssertEqual(p.filters?.dietaryPreferences, ["vegan"])
    XCTAssertEqual(store.kitchen?.dietaryPreferences, [])
    let denied: Suggestion = try await store.request(
      "/companion", method: "POST",
      fields: ["message": "Add 2 eggs", "local_date": day, "plan_id": p.id])
    XCTAssertNil(denied.proposalId)
    var rice: [String: Any] = [
      "plan_id": p.id, "local_date": day, "message": "Add 2 cups of rice to my list",
    ]
    let extra: Suggestion = try await store.request("/companion", method: "POST", fields: rice)
    rice["proposal_id"] = try XCTUnwrap(extra.proposalId)
    rice["operation_id"] = UUID().uuidString
    try await store.write("/companion/apply", fields: rice)
    try await store.write("/companion/apply", fields: rice)
    try await store.refresh()
    let items = try XCTUnwrap(store.kitchen?.list?.shoppingListItems)
    XCTAssertEqual(items.filter { $0.manual == true && $0.name == "rice" }.count, 1)
  }
  func testOfflinePlanCodeAdaptsConflictsAndChecksTheList() async throws {
    let p = try await prepare()
    let code = p.code
    XCTAssertTrue(code.hasPrefix("MC1/W/3/2/35/1/d1,"))
    XCTAssertFalse(code.contains(p.id))
    XCTAssertFalse(code.contains(day))
    XCTAssertFalse(code.contains("Market"))
    try await store.write(
      "/preferences",
      fields: ["dietary_preferences": ["vegan"], "dietary_restrictions": ["black beans"]])
    var data: [String: Any] = [
      "code": code, "start_date": day, "servings": 1, "operation_id": UUID().uuidString,
    ]
    let first: CodePreview = try await store.request("/cards/preview", method: "POST", fields: data)
    XCTAssertFalse(first.allowed)
    data["adapt"] = true
    let adapted: CodePreview = try await store.request(
      "/cards/preview", method: "POST", fields: data)
    XCTAssertTrue(adapted.allowed)
    XCTAssertTrue(adapted.rows[0].changed)
    XCTAssertEqual(adapted.rows[0].dish.id, "d1.pinto-beans")
    data["preview_id"] = adapted.previewId
    let target: SavedCode = try await store.request("/cards/save", method: "POST", fields: data)
    try await store.write("/cards/save", fields: data)
    try await store.refresh(target.planId)
    XCTAssertEqual(store.kitchen?.plans.count, 2)
    XCTAssertEqual(store.plan?.entries[0].recipeId, "d1.pinto-beans")
    XCTAssertEqual(store.plan?.entries[1].recipeId, "d1.pinto-beans")
    XCTAssertEqual(store.plan?.entries[0].servings, 2)
    XCTAssertEqual(store.kitchen?.list?.estimate?.cents, adapted.totalCents)
  }
  func testIrregularBatchScheduleAndCookingFresh() async throws {
    let p: Plan = try await store.request(
      "/meal-plan/generate", method: "POST",
      fields: [
        "start_date": day, "days": 5, "servings": 2, "leftovers": true, "pattern": "clccl",
        "max_minutes": 35,
      ])
    XCTAssertTrue(p.code.contains("/clccl/"))
    XCTAssertEqual(p.entries.map(\.servings), [4, 2, 2, 4, 2])
    try await store.write(
      p.path, method: "PATCH",
      fields: [
        "action": "fresh", "entry_id": p.entries[1].id, "new_recipe_id": "d1", "version": p.version,
      ])
    try await store.refresh(p.id)
    let changed = try XCTUnwrap(store.plan)
    XCTAssertEqual(changed.entries.map(\.servings), [2, 2, 2, 4, 2])
    XCTAssertTrue(changed.code.contains("/ccccl/"))
    XCTAssertNil(changed.entries[1].sourceEntryId)
    XCTAssertEqual(changed.entries[1].recipeId, "d1")
    let imported: CodePreview = try await store.request(
      "/cards/preview", method: "POST", fields: ["code": changed.code, "start_date": day])
    XCTAssertTrue(imported.allowed)
    XCTAssertEqual(imported.totalCents, store.kitchen?.list?.estimate?.cents)
  }
  func testBackupRestoresMealsFiltersPhotosAndProgressInAnotherKitchen() async throws {
    let p = try await prepare()
    try await store.write("/pantry", fields: ["name": "lime", "quantity": 1, "unit": "count"])
    let path = p.path + "/cooking/" + p.entries[0].id
    let c: Cooking = try await store.request(path)
    let used = c.usage.map { ["key": $0.key!, "quantity": $0.quantity] as [String: Any] }
    try await store.write(
      path + "/finish",
      fields: [
        "version": 1, "pantry_revision": c.pantryRevision, "used_ingredients": used,
        "feedback": ["notes": "Try a little lime next time."],
      ])
    try await store.refresh()
    let meal = try XCTUnwrap(store.kitchen?.history.first)
    let image = try XCTUnwrap(FoodImage.image(named: c.recipe.image)?.pngData())
    try await store.photo(PhotoProcessor.jpeg(image), for: meal)
    let old = try XCTUnwrap(store.kitchen?.history.first?.photo)
    try await store.write(
      p.path + "/cooking/" + p.entries[2].id, method: "PATCH",
      fields: [
        "version": 2, "step": 1, "completed": false,
        "timer_ends_at": Int64(Date().addingTimeInterval(300).timeIntervalSince1970 * 1000),
      ])
    try await store.write(
      "/preferences", fields: ["dietary_preferences": ["vegan"], "dietary_restrictions": ["soy"]])
    let secret = "test kitchen phrase 55"
    let bytes = try await store.device.encryptedBackup(secret)
    XCTAssertNil(bytes.range(of: Data("Try a little lime".utf8)))
    let another = KitchenStore(
      storage: Sandbox(root: root.appendingPathComponent("new")),
      server: ConnectedKitchen(server: nil))
    await another.start()
    let file = root.appendingPathComponent("recipe.mychef")
    try bytes.write(to: file)
    let check = try await another.device.inspectBackup(file, passphrase: secret)
    XCTAssertEqual(check.settings, ["vegan", "no soy"])
    XCTAssertEqual(check.plans, 1)
    XCTAssertEqual(check.meals, 1)
    XCTAssertEqual(check.items, 1)
    XCTAssertEqual(check.photoCount, 1)
    XCTAssertTrue(another.kitchen?.history.isEmpty == true)
    try await another.restoreKitchen(check)
    let newID = try XCTUnwrap(another.kitchen?.history.first?.photo)
    XCTAssertNotEqual(newID, old)
    let photo = try await another.device.image(newID)
    XCTAssertNotNil(photo)
    XCTAssertEqual(another.kitchen?.history.first?.feedback.notes, "Try a little lime next time.")
    XCTAssertEqual(another.kitchen?.prices.first?.store, "Market")
    XCTAssertEqual(another.plan?.progress?[p.entries[2].id]?.step, 1)
    XCTAssertNil(another.plan?.progress?[p.entries[2].id]?.timerEndsAt)
    let compact = try await store.device.encryptedBackup(secret, includePhotos: false)
    let second = try await another.device.inspectBackup(compact, passphrase: secret)
    XCTAssertEqual(second.photoCount, 0)
    try await another.restoreKitchen(second)
    let pruned = try await another.device.image(newID)
    XCTAssertNil(pruned)
    XCTAssertNil(another.kitchen?.history.first?.photo)
    XCTAssertEqual(another.kitchen?.history.count, 1)
  }

  func testInvalidOrStaleBackupCannotReplaceCurrentData() async throws {
    let secret = "not a real passphrase"
    _ = try await prepare()
    let before = try await store.device.exportData()
    let bytes = try await store.device.encryptedBackup(secret)
    let different = try await store.device.encryptedBackup(secret)
    XCTAssertNotEqual(bytes, different)
    var altered = bytes
    altered[altered.count - 1] ^= 1
    for (data, key) in [
      (bytes, "different passphrase"), (altered, secret), (before, secret), (Data(), secret),
    ] {
      do {
        _ = try await store.device.inspectBackup(data, passphrase: key)
        XCTFail("Unsafe backup accepted")
      } catch { XCTAssertTrue(error is KitchenError) }
    }
    let preview = try await store.device.inspectBackup(bytes, passphrase: secret)
    let verified = try await store.device.exportData()
    XCTAssertEqual(before, verified)
    try await store.write("/pantry", fields: ["name": "lime", "quantity": 1, "unit": "count"])
    do {
      try await store.restoreKitchen(preview)
      XCTFail("Overwrote a newer kitchen")
    } catch { XCTAssertTrue(error is KitchenError) }
    try await store.refresh()
    XCTAssertEqual(store.kitchen?.pantry.first?.name, "lime")
    XCTAssertThrowsError(try BackupCipher.encrypt(before, passphrase: "short"))
    try Sandbox(root: root).write(Data(), to: "kitchen.json")
    do {
      try await store.write("/favorites/d1")
      XCTFail("Replaced empty kitchen")
    } catch { XCTAssertTrue(error is KitchenError) }
    let recovery = try await store.device.inspectBackup(bytes, passphrase: secret)
    try await store.restoreKitchen(recovery)
    XCTAssertEqual(store.kitchen?.plans.count, 1)
  }
  func testFailsClosedOnUnreadableState() async throws {
    let bad = Data("{\"schema\":999}".utf8)
    try Sandbox(root: root).write(bad, to: "kitchen.json")
    do {
      try await store.write("/favorites/n01")
      XCTFail("Unexpected write")
    } catch {}
    XCTAssertEqual(try Data(contentsOf: root.appendingPathComponent("kitchen.json")), bad)
  }
  func testNonLocalAddressesRejected() async throws {
    let connected = ConnectedKitchen(server: URL(string: "https://mychef.invalid"))
    do {
      _ = try await connected.perform("//another.invalid")
      XCTFail("Accepted host change")
    } catch { XCTAssertTrue(error is KitchenError) }
  }
}
