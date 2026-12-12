import XCTest

final class KitchenJourney: XCTestCase {
  private let app = XCUIApplication()
  override func setUpWithError() throws {
    continueAfterFailure = false
    app.launchEnvironment["MYCHEF_TEST_ID"] = UUID().uuidString
    app.launch()
  }
  private func capture(_ title: String) {
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = title
    shot.lifetime = .keepAlways
    add(shot)
  }
  private func show(
    _ element: XCUIElement, swipes: Int = 0, file: StaticString = #filePath, line: UInt = #line
  ) {
    if !element.waitForExistence(timeout: swipes > 0 ? 3 : 16) && swipes == 0 {
      XCTFail("Missing element \(element)", file: file, line: line)
      return
    }
    for _ in 0..<swipes {
      if element.exists && element.isHittable { return }
      app.swipeUp()
    }
    XCTAssertTrue(element.waitForExistence(timeout: 8), file: file, line: line)
  }
  private func tap(
    _ name: String, swipes: Int = 0, file: StaticString = #filePath, line: UInt = #line
  ) {
    let target = app.buttons[name].firstMatch
    show(target, swipes: swipes, file: file, line: line)
    target.tap()
  }
  private func tab(_ name: String) {
    let button = app.tabBars.buttons[name].firstMatch
    show(button)
    button.tap()
  }
  private func text(_ part: String) -> XCUIElement {
    app.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] %@", part)).firstMatch
  }
  func testPlanShopCookAndResume() {
    show(app.buttons["Plan my week"])
    capture("Today")
    tap("Plan my week")
    show(app.navigationBars["Plan your week"])
    tap("Plan 5 dinners", swipes: 5)
    show(text("0 of 5 served"))
    _ = text("Dinner plan saved.").waitForNonExistence(timeout: 6)
    capture("Plan")
    tab("Shopping")
    show(text("0 of "))
    let item = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Check '")).firstMatch
    show(item, swipes: 3)
    item.tap()
    show(text("1 of "))
    capture("Groceries")
    tap("Review purchases")
    tap("Add to pantry")
    show(text("0 of "))
    tab("Today")
    tap("Start cooking")
    show(text("Step 1 of"))
    capture("Cook")
    tap("Next step")
    show(text("Step 2 of"))
    app.terminate()
    app.launch()
    tap("Resume cooking")
    show(text("Step 2 of"))
    tap("Previous step")
    show(text("Step 1 of"))
    tap("Already cooked? Review dinner", swipes: 6)
    tap("Record dinner", swipes: 6)
    show(text("Dinner recorded"))
    tap("See journal & add photo")
    show(app.buttons["Cook again"], swipes: 2)
    capture("Journal")
  }
  func testHelperPreviewAndSave() {
    tap("Ask myChef")
    tap("Plan 5 vegan dinners for 2 under $35 with leftovers")
    tap("Ask myChef", swipes: 4)
    show(text("Grocery target"), swipes: 3)
    capture("Draft")
    tap("Save this plan", swipes: 7)
    show(text("0 of 5 served"))
    show(text("For this plan only (vegan)"))
    tab("Shopping")
    show(text("0 of "))
  }
  func testSettingsAndKitchenHelper() {
    tap("Kitchen settings")
    let diet = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Dietary settings'"))
      .firstMatch
    show(diet)
    diet.tap()
    tap("Vegan")
    tap("Save dietary settings")
    tap("Close")
    tap("Ask myChef")
    tap("Find dinners with spinach")
    tap("Ask myChef", swipes: 3)
    show(text("These ideas fit"))
    capture("Ideas")
    tap("Close")
    tab("Recipes")
    show(text("Recipes"))
    capture("Recipes")
  }
}
