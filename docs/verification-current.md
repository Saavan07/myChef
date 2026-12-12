# myChef verification

I tested the December 12, 2026 build on macOS with Node 24.24, MySQL 8.4, Chrome through Playwright, Xcode 26.1.1 and an iPhone 17 Pro simulator. The [offline demo](../demo/myChef-demo.zip) and [iOS source](../ios) use the same recipe and planning rules as the API.

## What passed locally

| Check | What I verified |
| --- | --- |
| TypeScript and [89 automated tests](../tests) | Strict type checking, application rules, dated plans, dietary conflicts, quantities, receipts, timer commands, nutrition, budgets, recipe cards, recovery and comparison with the bundled iPhone rules. |
| [Docker launcher](../Start-myChef.command) | Built for Linux arm64, started the app on loopback, repeated the API and browser suites against the container and checked that the Mac launcher reused the existing development database. No host Node installation is needed to run it. |
| [Migration](../scripts/migration-check.cjs) | Built the older schema, upgraded a legacy password, kept the pantry, favorites and old plan, checked the original catalog archive and ran migration twice. |
| 322 requests against a real MySQL database | [88 account and planning requests](../scripts/smoke-local.mjs), [61 shopping and cooking requests](../scripts/kitchen-cycle-local.mjs), [28 assistant requests](../scripts/assistant-check.mjs) and [145 kitchen and sharing requests](../scripts/kitchen-plus.mjs). The assistant provider was simulated. |
| [Usage accounting](../scripts/usage-check.cjs) | Simulated simultaneous reservations, daily limits across features and users, missing usage, account deletion and cost estimates with supplied token rates. |
| [21 iOS tests](../ios/myChefTests) | 17 local tests, one test with separate connected accounts and three [UI journeys](../ios/myChefUITests/KitchenJourney.swift). Relaunch at the saved cooking step, record dinner, open the journal, apply filters and save an assistant proposal. |
| Release compilation | Built for a generic arm64 iPhone with signing disabled. No archive upload, device signing or distribution. |
| [Browser journeys](../scripts/browser-check.mjs) | At 390 and 1440 pixels, create an account, edit settings, compose a meal, review a pantry list, plan, lock, replan, record shopping, pause and resume a timer, finish dinner, undo, save a photo and cook again. |
| [Two browser sessions](../scripts/sharing-browser.mjs) | Convert a guest, exchange requests and replies, update a live list, save a friend's recipe and revoke access. Reload offline, verify public recipes appear without the private kitchen, then reconnect. |
| [Assistant](../scripts/assistant-browser.mjs) | Run local previews and confirmed changes, simulate clarification and an interrupted response, retry safely, reject a dietary conflict and compose a bowl. |
| [Accessibility and voice](../scripts/accessibility-browser.mjs) | Check 320, 768 and 1024 pixel layouts and scan selected screens with axe. No serious or critical violations in those scans. Simulate partial, final and stopped speech recognition and check the text sent for speech. |
| [Standalone demo](../scripts/demo-check.mjs) | At 390 and 1440 pixels, open the extracted HTML offline, plan, swap, shop, time, resume, log dinner, exchange cards and reload. The browser made zero network requests during these flows. |

Both dependency installs reported zero known vulnerabilities in the npm audit at the time of the run. This is a point-in-time dependency check. The app still needs a production security review.

## What I checked beyond the happy path

- [Budget tests](../tests/budget.test.js) compare at least 200 candidate replacements with independently regenerated shopping lists. They cover overlapping groceries, package sizes, missing prices and protected meals. The planner can report a target it cannot reach.
- [Recipe tests](../tests/kitchen-plus.test.js) enumerate all 256 bowl combinations and 14 variations. They check the resulting ingredients, steps and dietary tags. A recipe still needs real cooks to validate flavor, time and yield.
- [Cooking tests](../tests/device-rules.test.js) distinguish oven settings from internal food temperatures. The guide answers from the recipe and declines to guess. Audio and microphone quality require a device.
- [Import tests](../tests/recipe-card.test.js) check malformed codes, dietary conflicts and changes between preview and confirmation. A browser card and an iPhone card crossed platforms. The visible captions and tips are separate from the recipe reference.
- [Native backup tests](../ios/myChefTests/ExtendedTests.swift) include another kitchen, photos, a wrong password, tampering and a stale restore preview. No personal kitchen or production account was used for the tests.

## Screens from the tests

The first three images show the iPhone planner, a grocery checklist and a private journal entry. Recipe art is illustrative. The journal lets you attach a real photo after cooking.

<p align="center">
  <img src="images/ios-plan.webp" alt="Five dinners for two with the current estimated cost" width="31%">
  <img src="images/ios-groceries.webp" alt="Shopping checklist and a button to confirm purchases" width="31%">
  <img src="images/ios-journal.webp" alt="Black bean rice bowl journal entry with a photo option" width="31%">
</p>

These show a recipe library filtered by a saved vegan preference on iPhone, a cheaper meal preview on mobile web, and two test accounts exchanging a recipe and live shopping list. The dollar amounts are sample estimates.

<p align="center">
  <img src="images/ios-recipes.webp" alt="iPhone recipe grid after a dietary change" width="31%">
  <img src="images/web-cheaper.webp" alt="Shopping quantities before and after replacing salmon with pasta" width="31%">
  <img src="images/web-friends.webp" alt="A friend's recipe, reply and live list on mobile web" width="31%">
</p>

![A draft meal plan in the desktop web helper](images/web-helper-week.webp)

[Browser dinner card](images/dinner-card.jpg) · [iPhone dinner card](images/ios-dinner-card.jpg)

## Reproduce the checks

Use a clean checkout with Node 24 and Docker running locally. For the native tests, install Xcode and the desired iOS simulator runtime. Use these commands from the repository root.

```sh
npm ci
npx playwright install chromium
npm run verify
```

The [verification runner](../scripts/verify.mjs) checks the rules and the ZIP, runs the offline demo with networking disabled, builds the web app and starts its own MySQL 8.4 container on a temporary loopback port. It loads a test fixture, starts the API, runs the integration and browser checks and removes the test container and volume. It clears external API keys for those child processes. This keeps repeated sign-in tests separate from development accounts and their request limits. To use an installed Chrome, set `MYCHEF_BROWSER_CHANNEL=chrome`.

Use `npm run verify -- --iphone` on a Mac to include all native tests. This mode needs a free port 4001. The default simulator is `iPhone 17 Pro`. Override it with `MYCHEF_SIMULATOR`. For a quicker run, use `npm run check` or run the myChef tests directly in Xcode. The connected iPhone test is skipped unless its test server is explicitly enabled.

For a hardware-targeted compile without signing, run the following command.

```sh
xcodebuild -project ios/myChef.xcodeproj -scheme myChef -configuration Release \
  -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

[GitHub Actions](../.github/workflows/cooking-week.yml) runs TypeScript, Node, the migration, MySQL integration checks, Chromium journeys and the offline demo. Its Linux job checks that the bundled iOS rules match their sources. Native Xcode tests run separately on a Mac.

## Limits of this evidence

No paid model calls or live price feeds were used. The tests do not establish real-world food safety, accurate nutrition for a particular brand, speech recognition in a loud kitchen, locked-screen alert delivery, or a subscription price. See [the field test](field-test.md) and [release checklist](release-checklist.md) for those decisions.

[Current app](../README.md) · [October prototype](verification.md) · [First cooking week](cooking-week-verification.md)
