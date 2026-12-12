# myChef

I started working on myChef with three classmates at Illinois. The part I kept coming back to was the shopping list. If I swap tonight's dinner, what do I still need to buy? What if I already bought the groceries, or I was counting on the leftovers for tomorrow?

I kept working on those questions after the course. Today myChef runs on iPhone and the web. Pick a few dinners, adjust them to fit your kitchen, shop for what you're missing and pick up where you left off while cooking.

**[Download the offline demo](https://github.com/Saavan07/myChef/raw/refs/heads/main/demo/myChef-demo.zip)** · [Run on iPhone](#run-on-iphone) · [Run the web app](#run-the-web-app) · [Test results](docs/verification-current.md)

<p align="center">
  <img alt="Today's dinner on iPhone, lemon paprika salmon" src="docs/images/ios-today.webp" width="31%">
  <img alt="A proposed vegan dinner plan with a grocery estimate and reserved leftovers" src="docs/images/ios-draft.webp" width="31%">
  <img alt="A cooking step with an option to read aloud or ask a question" src="docs/images/ios-cook.webp" width="31%">
</p>

## Try a week in two minutes

Unzip the [demo](demo/myChef-demo.zip) and open `myChef.html` in a desktop browser. It starts with a sample kitchen. Everything runs in the tab. Reload to start over.

1. Open **Ask myChef** and enter "Plan 3 vegan dinners for 2 under $20 with leftovers". Review the ingredients and save the plan.
2. Return to **Today** and ask "Swap today for a different dinner". Expand **Shopping changes** to see which amounts change before picking a replacement.
3. Check **Shopping**, then go back to **Today** and start cooking. Type "Set a timer for five minutes". Move ahead one step, close the recipe and resume it.
4. Record dinner and make a shareable card with a tip. A friend can open the recipe from the card and adapt it to their kitchen.

The demo needs no installation, account or API key. Use the iPhone app to keep a private kitchen or the connected app to try shared lists and photo messages.

![The offline demo with tonight's dinner, five days of meals, a shopping list and a starter pantry](docs/images/web-demo-today.webp)

## What changes when dinner changes

- **Pantry.** Paste a list like `1 1/2 cups rice, 8 tbsp rice, 4 eggs`. Check the combined amounts and mark food to use first. The planner counts each amount once across the week.
- **Planner.** Plan one to seven dinners for one to eight people. Choose a cooking time, dietary settings, budget and nights for leftovers. Keep the meals you like, swap one ingredient, build a bowl or replan the open nights.
- **Shopping.** Compare store prices you enter, see whole packages alongside the quantities you need and try a cheaper swap. Checking an item marks it in the store. Confirm what you bought to update the pantry and record a receipt.
- **Cooking.** Follow scaled instructions, ask about ingredients or substitutions, pause a timer and resume a saved step. Review what you used when you finish. Serving leftovers never deducts the original ingredients twice.
- **Journal.** Add your own photo, notes, portions and actual cooking time. Cook a favorite again. Your previous batches help myChef estimate how long the next one might take.
- **Friends.** Share a recipe or week with a code or QR card. With connected accounts, exchange cooked meals, photos and tips, reply to a friend, copy a plan or check off a shared shopping list together.

[See a grocery estimate, a meal swap and a shared dinner](docs/verification-current.md) · [How the planner and cooking companion work](docs/how-it-works.md)

## Run on iPhone

Open [ios/myChef.xcodeproj](ios/myChef.xcodeproj) in Xcode, choose the **myChef** scheme and select an iPhone simulator. Press **Run**. I tested with Xcode 26.1.1. The app targets iOS 17 and later.

The app opens a private kitchen on the device. The recipes, planner, cooking guide and journal work offline. No Node installation or server is needed. Use **Kitchen settings** to create a password-protected backup before erasing or moving your kitchen.

To try two accounts, start the web app below. A Debug build in Simulator can sign in to that server. The device and connected kitchens stay separate. Device and Release builds default to local use unless configured with an HTTPS server. See [connection and backup details](docs/how-it-works.md).

## Run the web app

With Docker Desktop running, open a terminal in the repository root and run this command.

```sh
docker compose up --build -d --wait
```

Open [myChef on localhost](http://127.0.0.1:4000/) and select **Try a sample week** or create an account. The sample expires in 24 hours unless you save it. Both services run locally. The web container starts without external API keys. Run `docker compose down` to stop it and retain your kitchen. On a Mac, you can also double-click [Start-myChef.command](Start-myChef.command) in Finder after cloning. Use `docker compose up --build -d --wait` again after updating the code.

### Run from source

For frontend or server development, stop the web container, then use Node.js 24, npm and Docker Compose.

```sh
npm ci
docker compose -p mychef-cooking-week -f compose.local.yml up -d --wait
cp -n backend/.env.example backend/.env
npm start
```

Express serves both the React app and the API at [the same address](http://127.0.0.1:4000/). Both launch options share the same local database. MySQL 8.4 uses `127.0.0.1:23316`. The example credentials are for local development only. Back up any existing database before starting the automatic migration.

Stop the app with Control-C. Stop MySQL and keep your data with `docker compose -p mychef-cooking-week -f compose.local.yml down`.

The local helper supports specific requests and runs without an AI service. AI swaps, AI bowl suggestions and in-app Google Places search are optional. See [setup, privacy and cost controls](docs/how-it-works.md) before enabling them.

## Check the build

Use Node.js 24 and Docker for these checks.

```sh
npm ci
npm run check
npm run ios:check
npx playwright install chromium
npm run verify
```

The last command runs the complete web and API checks with a temporary MySQL container and simulated AI responses. On a Mac, use `npm run verify -- --iphone` to include the SwiftUI tests. [Reproduction details and screenshots](docs/verification-current.md) cover the test environment and the remaining physical-device checks.

## Where the project stands

I use 32 measured recipes, including 27 dinners, plus a bowl builder and recipe variations. Nutrition is estimated from [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/). Grocery estimates use example prices and your own observations. The recipe images are [generated illustrations](docs/recipe-art.md). The photos you add to your journal are separate.

Dietary filters check listed ingredients. Check the actual ingredients, labels and cross-contact risks before cooking, especially for [food allergies](https://www.fda.gov/food/food-labeling-nutrition/food-allergies). Use a thermometer and follow [safe cooking temperatures](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures).

This is a working development build. My next step is [a week of real cooking on a physical iPhone](docs/field-test.md). There is no public server, App Store listing or subscription.

## Project history

Ayush Chandra, Sam Tewari, Tanish Mittal and I built the original web prototype for CS 222 at the University of Illinois Urbana-Champaign in Spring 2026. I worked on the frontend and [shopping list logic](https://github.com/Saavan07/myChef/commit/1458c7636f40cf36b028e7dcdf87d7d026950106). This repository preserves our team history alongside my later work on the iPhone app, web interface and shared planning engine. I used AI assistance for development and testing.

[Team baseline and continuation](docs/project-baseline.md) · [Publication history](docs/publication-history.md) · [Release checklist](docs/release-checklist.md)
