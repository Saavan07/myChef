import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import { base, withBrowser } from "./web-test.mjs";
await withBrowser(async (client) => {
  const {
    page,
    layout,
    click,
    nav,
    sheet,
    text,
    dialog,
    field,
    button,
    closed,
  } = await client({ width: 768, height: 900 });
  const issues = [];
  const audit = async (label) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const v of violations) {
      console.log(
        label,
        v.impact,
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary?.slice(0, 235),
      );
      if (v.impact === "serious" || v.impact === "critical")
        issues.push([label, v.id]);
    }
  };
  // Browser APIs simulated without requesting a microphone or playing system audio.
  await page.addInitScript(() => {
    window.commands = [];
    window.spoken = [];
    window.SpeechRecognition = class {
      start() {
        window.commands.push("start");
        window.hearing = this;
      }
      abort() {
        window.commands.push("abort");
        window.hearing = null;
        this.onend?.();
      }
    };
    window.speechSynthesis.speak = (utterance) =>
      window.spoken.push(utterance.text);
  });
  const say = async (sentence) => {
    await sheet("Speak");
    await page.evaluate((text) => {
      const s = window.hearing;
      s.onresult({
        results: [Object.assign([{ transcript: text }], { isFinal: true })],
      });
      s.onend();
    }, sentence);
  };
  await page.goto(base);
  await text("What's for dinner?");
  await audit("Welcome");
  await click("Save Lemon paprika salmon");
  await text(/Saved to favorites in your sample kitchen/);
  await sheet("Close");
  await button("Unsave Lemon paprika salmon").waitFor();
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    for (const tab of [
      "Today",
      "Recipes",
      "Planner",
      "Shopping",
      "Pantry",
      "Friends",
      "Journal",
    ]) {
      await nav(tab);
      await layout(tab, false);
      if (width === 768) await audit(tab);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await nav("Today");
  await click("Start cooking");
  await text("Cooking companion");
  await audit("Cook");
  await say("how much rice");
  assert.match(
    (await page.evaluate(() => window.spoken)).at(-1),
    /cups? of rice for this batch/,
  );
  await sheet("Speak");
  await page.evaluate(() => {
    const rec = window.hearing;
    rec.onresult({
      results: [
        Object.assign([{ transcript: "next step" }], { isFinal: false }),
      ],
    });
    rec.onend();
    rec.onresult({
      results: [
        Object.assign([{ transcript: "next step" }], { isFinal: true }),
      ],
    });
  });
  await text(/^Step 1 of/i, dialog);
  await say("next step");
  await text(/^Step 2 of/i, dialog);
  await say("start a five minute timer");
  await button("Clear timer", dialog).waitFor();
  await say("how much time is left");
  assert.match((await page.evaluate(() => window.spoken)).at(-1), /^Timer/);
  await say("pause my timer");
  await button("Resume timer", dialog).waitFor();
  await say("extend the timer by two minutes");
  await text(/Timer paused with [67] minutes/, dialog);
  await say("resume the timer");
  await button("Pause timer", dialog).waitFor();
  await say("cancel the timer");
  await button("Start", dialog).waitFor();
  await sheet("Speak");
  await page.keyboard.press("Escape");
  await closed();
  assert.equal(await page.evaluate(() => window.hearing === null), true);
  await click("Kitchen settings");
  await sheet(/^Dietary preferences/);
  await audit("Dietary settings");
  await sheet("Close");
  await nav("Planner");
  await click("New plan");
  await audit("Planner form");
  await field(/^Grocery target/).fill("12");
  await sheet("Close");
  assert.deepEqual(issues, []);
  console.log(
    "Checked 320, 768 and 1024px layouts plus accessibility scans and simulated speech controls.",
  );
});
