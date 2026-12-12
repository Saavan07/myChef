# Before a public release

My first audience is students who cook a few nights a week, shop on a budget and often have food left over. The smallest release I would test is the private iPhone kitchen. It already handles planning, groceries, cooking, photos, journal entries, portable cards and backups without creating an account. The connected version adds work for hosting, privacy and moderation.

## Decide whether the private kitchen is ready

- [ ] Complete the [one-week cooking trial](field-test.md) on a physical phone. Check the smallest supported screen, large text, VoiceOver, dark appearance, poor connectivity, interruptions and low storage. Check that every essential action works without granting microphone, photo or notification access.
- [ ] Review the 32 core recipes and every variation with real ingredients. Verify servings, cooking methods, allergens, nutrition assumptions, cooking temperatures and how the app handles stale or uncertain leftovers. Resolve safety and data-loss issues before inviting testers.
- [ ] Restore an encrypted photo backup on another device. Confirm the archive limits, interrupted writes, wrong-password handling, import preview and erase behavior. Keep the password out of support requests.
- [ ] Agree on rights to the team code, branding, assets, data and any commercial use. Check the intended name and bundle identifier, third-party licenses and notices. Permission to publish the original source is a separate question from commercial rights.
- [ ] Prepare a support channel, a hosted privacy policy linked in the app and listing, accurate [App Store privacy details](https://developer.apple.com/app-store/app-privacy-details/), an age rating, and a review of the [privacy manifest](../ios/myChef/PrivacyInfo.xcprivacy). Check required-reason APIs in the final archive against [Apple's documentation](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api).
- [ ] Review [Apple's encryption questions](https://developer.apple.com/help/app-store-connect/manage-app-information/determine-and-upload-app-encryption-documentation/) for the encrypted file format before selecting an export compliance answer. Confirm the [current build requirements](https://developer.apple.com/support/upcoming-requirements/) and [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
- [ ] After authorization, choose the developer team and signing setup. Validate a signed archive, test on hardware and prepare accurate screenshots, review notes and a private beta plan. The current Release check only compiles the app. No submission or distribution has taken place.

## Additional work for a hosted kitchen

- [ ] Deploy behind HTTPS with production cookies, restricted origins, correct proxy configuration, protected server keys, rate limits and database access controls. Establish backups, test restores, monitor outages and define retention for photos, account data, abuse reports and logs.
- [ ] Check the complete sign-in, recovery, export and [in-app account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/) flows on production-like infrastructure. Include old sessions, copies retained by recipients and the limits of deletion from backups.
- [ ] Add and validate content filtering for photos, messages and reviews. Staff a reporting queue with a response process, enforcement, appeals and published contact information. The current block and report controls are only part of [App Review Guideline 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content).
- [ ] Review data sent to Apple Maps, Google Places, browser speech providers and OpenAI. Explain each optional service at the point of use, obtain applicable consent, and verify that declining leaves local features usable. See [Apple's privacy guidelines](https://developer.apple.com/app-store/review/guidelines/#privacy).
- [ ] Validate store coverage, package sizes and availability before displaying any third-party inventory. Label stale prices. Establish data rights and supplier terms first.
- [ ] Provide reviewers with a working service and test access. Test latency, duplicate submissions, interrupted uploads, expired sessions, abusive traffic, cross-account access, deletion and recovery after an outage.

## Measure value before setting a price

I would keep the plan, list, recipe instructions, private journal and local helper available without a subscription. The first question for a paid feature is whether optional AI saves time or gets someone through a difficult dinner more often than the free helper.

1. With permission for paid calls, run the same realistic tasks with the local helper and the optional model. Include success, ambiguity, a dietary conflict, a stale plan and a retry. Measure outcomes and completion time. Keep raw prompts and names out of the study record.
2. Use `npm run usage -- 30` and the exact rates for the model billed. Calculate uncached input, cached input and output separately. Reconcile missing counters and failed calls against the provider bill. The current simulated usage tests cannot establish a real cost per diner.
3. Measure cost per useful result, median and high-usage weeks, photo storage, traffic, hosting, support and moderation. Count actual repeat use over several weeks. A cheaper model can cost more per successful dinner if people need repeated attempts.
4. Decide whether a capped paid feature makes sense after measuring retention, price sensitivity and costs. Review the applicable [App Store purchase rules](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase) before implementation. No paywall, payments, ad SDK or unlimited usage promise is included.

## Deferred ideas

A public campus feed would require enough opt-in activity to make a trend meaningful, privacy protection for small groups and active moderation. The current product starts with an individual sharing a meal with a friend. Cooking videos would need tested recipes and rights-cleared footage. Guided steps, spoken instructions and recoverable timers cover the first cooking trial.

[How it works](how-it-works.md) · [Verification](verification-current.md) · [Project history](project-baseline.md)
