# A first week with myChef

I want to find out whether a student can plan once, make a realistic grocery run and still adapt when dinner changes. Start with one kitchen and food you already know how to prepare. Use the device kitchen on a physical iPhone. Keep the receipt and a separate timer handy.

## Before dinner

1. Set dietary preferences. Add any exclusions. Check a recipe you already know conflicts with them. Check a compatible recipe too.
2. Add a few measured groceries. A useful test is `1 1/2 cups rice, 8 tbsp rice, 2 cups spinach`. If starting with no rice, the review should show two cups. Mark spinach to use first.
3. Open **Ask myChef**. Try "Plan 5 vegan dinners for 2 under $35 with leftovers" or adjust it to fit the household. Review the ingredients and the grocery estimate.
4. Keep one favorite. Replace a different meal and look at what leaves the list. Verify that its leftover night still makes sense. Check whether your saved settings stayed the same.
5. Compare at least three real package prices with the estimates. Mark an item unavailable at one store. Take a screenshot of the planned total before shopping. Keep any private or payment information out of test notes.

## Cook, interrupt and return

| Night | Try | Look for |
| --- | --- | --- |
| 1 | Shop from the list. Buy a larger package than planned. Enter the actual amount and receipt total. Cook a batch for tonight and tomorrow. | One stock increase, one deduction and the right number of reserved portions. |
| 2 | Reheat the portion if it was stored safely. Otherwise choose to cook fresh. | The recorded dinner stays in the journal. A reheat does not subtract raw ingredients again. |
| 3 | Ask for a different dinner or an ingredient swap. Ask "What changed?" and "How much rice?" when appropriate. Put the app in the background and resume it. | The recipe, food amounts and instructions agree. The saved step survives the interruption. |
| 4 | Take a photo, add a private note and make a dinner card with a different public tip. Try importing that card into another test kitchen. | The tip and intended image are visible. Private notes and account details stay out. The other kitchen gets its own dietary check. |
| 5 | Cook a favorite again. Compare remaining stock, total spend and actual cooking times with the estimates. | Dinner history is intact, changes are understandable and meal preferences improve the next plan. |

For a connected test, use two test accounts on a development server. Share a list and toggle a grocery from the second client. Confirm the first sees it. Revoke the share, refresh the second client and confirm the checklist cannot be changed. Verify that the owner alone can record purchases.

## Listen and interrupt safely

Do this part with the stove off first. Set a separate timer, then try ten short commands in a quiet room and ten near ordinary kitchen noise. Include a quantity, a substitution, a cooking temperature, the current step and a timer. Record the exact phrase, expected action, actual action and delay. Repeat with speech permission denied, a Bluetooth route change, a phone call, a locked screen and no network. Test notification permission both ways. Avoid recording anyone's audio.

For a timer, try pausing, adding a minute, resuming, locking, reopening and cancelling. Check that an old notification never fires after cancellation. Use a test kitchen to verify that an encrypted backup restores to another device and that an incorrect password cannot replace the current kitchen.

## What to record

| Date and dish | Servings planned / actual | Minutes planned / actual | Missing grocery or unit correction | Spent / estimated | Next change |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

Keep quantities and pack prices separate. A jar bought this week may cover more than one week. Count how often you change an ingredient, abandon a draft, need a second grocery trip, mishear a step or have to correct the app. Record which feature you voluntarily use again.

## Stop conditions

Stop using the affected feature if it recommends an excluded ingredient, loses a saved dinner, changes stock twice, gives an incorrect temperature or changes a timer from an incomplete command. Save the exact reproduction steps without personal data.

Filters cannot verify ingredient labels or cross-contact. Follow [FDA food allergy guidance](https://www.fda.gov/food/food-labeling-nutrition/food-allergies), [safe handling practices](https://www.foodsafety.gov/keep-food-safe/4-steps-to-food-safety) and [minimum internal temperatures](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures). Refrigerate perishables within two hours, or one hour above 90 F. Use refrigerated leftovers within four days and reheat to 165 F. Discard questionable food. A recorded timestamp cannot establish safe storage. [FoodSafety.gov guidance for leftovers](https://www.foodsafety.gov/print/pdf/node/23#page=3).

[Current checks](verification-current.md) · [Release decisions](release-checklist.md)
