# How myChef works

[Back to myChef](../README.md) · [Checks and screenshots](verification-current.md) · [First week in a kitchen](field-test.md)

## One dinner in three places

I wanted to be able to change dinner while standing in a grocery aisle. A plan, the shopping list and the pantry each answer a different question. What do I intend to make? What should I buy? What do I actually have?

Consider a batch for two tonight with another two portions reserved for tomorrow. If the four portions need two cups of dry rice and I already have half a cup, the shopping list asks for 1 1/2 cups. If I buy a bag containing five cups, the pantry goes up by five after I confirm the purchase. If I use the planned amount, it ends at 3 1/2 cups. Reheating tomorrow's dinner leaves those 3 1/2 cups alone.

| Action | What changes |
| --- | --- |
| Swap an unstarted meal | Recompute the source batch, linked leftover dinner and missing groceries. Keep unrelated plans, manual extras and stock. Recheck changed shopping quantities. |
| Check an item | Update the checklist. A friend with a live list can help with this part. |
| Review purchases | Confirm quantities and an optional receipt total. Apply the stock change once. A later price correction leaves the stock alone. |
| Start cooking | Save the step and timer separately from servings and inventory. Protect the batch during replanning. |
| Record dinner | Confirm actual usage, note untracked food, deduct only measured stock and add a journal entry. Undo restores recorded deductions when the kitchen still matches. |
| Cook fresh on a leftover night | Recalculate the original batch if it can still change. Preserve completed meals, their usage and their history. |
| Cook again | Use a new plan and the current pantry. The old entry keeps its observations. |

The [meal domain](../backend/meal-domain.js) combines compatible units. Volume and mass stay separate because a cup of rice and a cup of spinach weigh different amounts. The [pantry importer](../backend/pantry.js) accepts up to 40 measured items at a time. It combines repeated names, previews final quantities, and rejects the entire import if an item needs clarification. The [quantity formatter](../shared/measures.js) turns stored numbers into kitchen fractions for display and expands short units for speech.

## Choosing dinners

1. Apply dietary preferences, exclusions, any additional filters for this plan, cooking time and recorded unavailability at the selected store. If there is no match, explain the conflict. Do not silently widen those settings.
2. Score candidates using stock on hand, ingredients marked to use first, preferred cuisines, favorites, recent dinners, feedback and the chosen goal. The goals are balanced, quick, budget, pantry and protein. Reserve pantry amounts across the week so two meals cannot both claim the same cup of rice.
3. Quote the combined grocery basket. If it exceeds the remaining target, search for lower-cost replacements while protecting explicit choices, kept meals and meals already underway. A local search can miss a better combination. The budget is a target, never a promise.
4. Show what changed. A cheaper replacement must have enough price information to support its estimated savings. Incomplete receipt totals and unpriced items stay visible.

See [ranking and price estimates](../backend/market.js), [basket search](../backend/budget.js) and [independent recalculation tests](../tests/budget.test.js). Time feedback uses up to three recent cooks. An unusually short cook does not shorten the written method or its timers. A weekly nutrition average counts a reheated dinner as another serving. The prep-time total counts each original batch once.

### Where the numbers come from

[market.csv](../backend/market.csv) maps 68 ingredients to a USDA FoodData Central ID, a recipe unit, an approximate gram weight, an illustrative US price in cents and an aisle. The bundled [nutrient data](../backend/foods.json) comes from [USDA FoodData Central's SR Legacy download](https://fdc.nal.usda.gov/download-datasets/). To rebuild it, run `python3 scripts/import-food.py /path/to/extracted-sr-legacy` with the CSV files in that folder. A missing nutrient stays unknown. Estimates depend on the reference food, conversion, brand, technique and yield.

Example prices describe the quantity needed. Enter the actual package size, price and availability for a store in the price book to compare buying whole packages. A store search locates stores. It supplies no grocery prices or inventory. On iPhone, search a campus, city or ZIP through Apple Maps. On the web, an optional server-side `GOOGLE_MAPS_API_KEY` enables in-app Places search and store reviews. The browser can also open a map search outside myChef. Reviews are visible to other signed-in users.

## Three ways to ask for help

| Tool | Example | Effect |
| --- | --- | --- |
| Ask myChef | "Plan 5 vegan dinners for 2 under $35 with leftovers" | Preview a week. Dietary constraints in this request stay with this plan. |
| Ask myChef | "Replace the black beans with pinto beans on Monday" | If Monday is an eligible black bean bowl, review the changed recipe, its method and groceries before saving. |
| Ask myChef | "A high protein bowl with tofu and spinach in 30 minutes" | Choose from measured combinations with matching ingredients and steps. |
| Ask myChef | "Find a cheaper swap" or "Add two cups of rice to my list" | Review a priced swap or an intentional extra. |
| Ask myChef | "How much protein is in Monday's dinner?" | Answer from the active plan without changing it. |
| Cooking companion | "How much rice?", "What changed?", "Read step two" or "What temperature should it reach?" | Answer from the scaled batch, saved substitution and recipe instructions. |
| Cooking companion | "Set a timer for five minutes", "Pause timer", "Resume timer" or "Add one minute" | Control one timer for this cooking session. Finish and inventory review require a deliberate action. |
| Optional AI | Ask for a meal swap in your own words or request a bowl suggestion | A clear AI swap can immediately replace one eligible dinner and linked leftovers. A bowl suggestion opens for review. |

The first two tools use [request parsers](../backend/local-helper.js) and [cooking commands](../frontend/src/voice.ts). On a device they run locally. In a connected kitchen the planning helper runs on the app server. Neither calls a paid model. Unsupported requests can require rewording. The [recipe studio](../backend/recipe-studio.js) combines four bases, proteins, vegetables and sauces for 256 possible bowls and supports 14 specific ingredient variations. The resulting recipe ID determines the ingredients and instructions on both platforms.

The iPhone companion uses [on-device recognition](https://developer.apple.com/documentation/speech/sfspeechrecognitionrequest/requiresondevicerecognition) when available for US English. Tap Speak for one command. Only final transcripts can trigger an action. The web uses the browser's speech APIs, which may send audio to a provider. Use typing and manual controls when speech is unavailable. Timer state is a deadline or a paused duration. The app can resume it after a restart. Enable iPhone notifications if you want a local alert. Browser audio and background scheduling can be interrupted. Use an independent kitchen timer for critical timing.

### Optional AI and usage

The example configuration has a blank `OPENAI_API_KEY`. To test live calls, set it only in the server's ignored `backend/.env`, select a compatible `OPENAI_MODEL` and restart the server. This incurs provider charges. Never include a key in the iOS build, JavaScript delivered to a browser or a shared file.

The [adapter](../backend/assistant-provider.js) uses the [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). It sends the request and relevant context, which may include diet, pantry, the active plan and recent conversation. The adapter sets `store: false`. Keep personal details out of the prompt. The provider selects an intent or components. Application code checks eligibility, version and quantities before committing. It controls cooking instructions and safety temperatures.

The default [attempt limits](../backend/usage.js) are 20 per account and 100 across the service per UTC day. `ASSISTANT_DAILY_LIMIT` and `ASSISTANT_SERVICE_DAILY_LIMIT` accept zero to disable calls. A reservation counts even when a provider call fails. Attempts across models and both features share the same limits. They bound requests, not dollar spend.

Run `npm run usage -- 30` against the configured database to see 30 days of aggregate usage without account identifiers. Provide `ASSISTANT_RATES_JSON` keyed by the exact model ID, with `input`, `cached` and `output` in dollars per million tokens. Missing rates or usage remain unknown. Compare results with provider invoices. Simulated checks stay separate. See [the measurement plan](release-checklist.md) before considering pricing.

## How state stays consistent

- [SwiftUI](../ios/myChef) uses a serialized [device kitchen](../ios/myChef/DeviceKitchen.swift) and JavaScriptCore to run the [shared rules](../ios/Rules/kitchen.js). The compiled bundle is committed for Xcode users. Regenerate it with `npm run ios:rules` when the inputs change.
- [React and TypeScript](../frontend/src) use the [Express API](../backend/server.js). Connected clients use authenticated HTTP-only session cookies. Writes require a myChef header and validate browser origins. Account-specific routes verify ownership. [Database updates](../backend/user-routes.js) lock records and check versions and pantry revisions. Bounded receipts let a client retry a recent confirmed operation without duplicating it.
- The [service worker](../frontend/src/worker.js) caches an allowlist of public assets for offline recipe reading. The browser remembers a selected plan ID. A connected account needs the server for private data and changes.
- The [single-file demo](../scripts/demo.mjs) packages the web interface with the device rules, a sample pantry, recipes, fonts and images. It keeps changes in memory. Run `npm run demo:pack` to refresh the ZIP after changing its inputs.
- [Docker Compose](../compose.yaml) builds a [non-root web container](../Dockerfile) with a read-only filesystem and a separate MySQL volume. It excludes local environment files. The default profile binds only to the loopback interface. If a port is occupied, run `MYCHEF_WEB_PORT=4100 MYCHEF_DB_PORT=23326 docker compose up --build -d --wait` and open port 4100. Keep the default web port for simulator sign-in.
- For development, use `npm run dev` and `npm run watch` in separate shells to watch the server and client. The optional split web server runs with `npm --prefix frontend ci` and `npm --prefix frontend start` after `npm run build`. Keep the same loopback hostname for both ports. The original `main.py` remains for course history.

## Private, connected and shared kitchens

**Device.** Local data stays in the iPhone app's protected storage and is excluded from automatic backup. Use a password-protected `.mychef` file if you need to move a kitchen. Save the passphrase separately. The [backup](../ios/myChef/KitchenBackup.swift) uses a random salt, PBKDF2-HMAC-SHA256 with 600,000 rounds and [CryptoKit AES-GCM](https://developer.apple.com/documentation/cryptokit/aes/gcm). Records are limited to 8 MB and the file to 64 MB. Photos are optional. A restore validates the data and previews what it will replace. Running timers and account credentials do not transfer. A plain JSON export is readable, unencrypted and separate from restore. Deleting a kitchen does not remove files you exported.

**Connected.** In Xcode, set the `MYCHEF_SERVER_URL` build setting to an HTTPS origin with no path or credentials to connect to a server you control. Simulator Debug builds default to `http://127.0.0.1:4000`. Signing in switches kitchens. It does not upload the private device kitchen. Store a recovery code before losing access to a connected account. Kitchen settings include account export, password change and deletion. Save photos separately from JSON.

**Friends.** [Connected sharing](../backend/circle-routes.js) requires accepted connections. A plan is a copy. A live list permits checking items and includes extras. It does not grant access to inventory or let a friend confirm purchases. A shared photo or tip is a deliberate choice. New uploads are decoded, resized and stripped of metadata. A recipient can retain copies. You can remove a share, block someone or report a concern. Reports need a human process before any public rollout.

**Cards.** To send dinner without an account, create a card from Journal and check its preview. Choose the illustration or your photo and include only a tip you want to share. The visible image is public to anyone who receives it. Its [code](../backend/recipe-card.js) carries recipe references and optional schedule settings. It omits account identifiers, photos, private notes and pantry data. Open **Friends** and **Open a code** to import text or a saved image. The app resolves the recipe against its own catalog and checks the recipient's kitchen before saving.

[Try a web card](images/dinner-card.jpg) · [Try an iPhone card](images/ios-dinner-card.jpg) · [QR library notice](qr-license.txt)
