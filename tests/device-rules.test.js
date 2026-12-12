const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { seedRecipes } = require("../backend/seedRecipes");
const { catalog } = require("../backend/kitchen-core");
const studio = require("../backend/recipe-studio");

function kitchen() {
  const env = vm.createContext({
    myChefUUID: randomUUID,
    myChefDigest: (value) => createHash("sha256").update(value).digest("hex"),
  });
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "../ios/Rules/Rules.js"), "utf8"),
    env,
  );
  let state = "";
  return (route, body = {}, method = "GET") => {
    const reply = JSON.parse(
      env.myChefRules.run(state, method, route, JSON.stringify(body)),
    );
    if (reply.error)
      throw Object.assign(new Error(reply.error), { status: reply.status });
    if (reply.state) state = reply.state;
    return JSON.parse(reply.data);
  };
}
const steps = [
  { instruction: "Heat the oil.", tip: "Use medium heat.", timer_minutes: 1 },
  { instruction: "Add rice." },
];
const cooking = {
  progress: { step: 0 },
  recipe: { steps },
  entry: { servings: 2 },
  usage: [
    { name: "rice", unit: "cup", quantity: 1.5 },
    { name: "olive oil", unit: "tbsp", quantity: 0.5 },
    { name: "garlic", unit: "clove", quantity: 2 },
    { name: "chicken breast", unit: "oz", quantity: 8 },
  ],
};
const local = kitchen();
const ask = (command, context = cooking) =>
  local("/voice", { command, cooking: context, now: 1000 });
test("the shipped iPhone catalog matches server recipes, nutrition and studio choices", () => {
  assert.deepEqual(
    local("/catalog"),
    JSON.parse(JSON.stringify(catalog(studio.withKitchen(seedRecipes)))),
  );
});
test("the companion separates oven settings from thermometer readings and does not guess", () => {
  const salmon = {
    ...cooking,
    recipe: seedRecipes.find((r) => r.name.toLowerCase().includes("salmon")),
  };
  assert.match(
    ask("What temperature?", salmon).text,
    /oven to 425 F .*internal temperature of 145 F/,
  );
  assert.match(
    ask("What temperature should the oven be?", salmon).text,
    /oven to 425 F/,
  );
  assert.doesNotMatch(
    ask("What should I preheat my oven to?", salmon).text,
    /145 F/,
  );
  for (const question of [
    "Internal temperature",
    "How do I know when it's done?",
    "Is it done?",
    "What temperature should it reach?",
  ]) {
    const text = ask(question, salmon).text;
    assert.match(text, /145 F/);
    assert.doesNotMatch(text, /425 F/);
  }
  const veg = {
    ...cooking,
    recipe: { steps: salmon.recipe.steps.slice(0, 1) },
  };
  assert.match(ask("Internal temperature", veg).text, /doesn't specify/);
  assert.match(ask("What temperature?", cooking).text, /doesn't specify/);
  const leftover = {
    ...cooking,
    recipe: {
      steps: [
        {
          instruction:
            "Reheat your reserved portion until it reaches 165 F (74 C).",
        },
      ],
    },
  };
  assert.match(ask("how can I tell if it is done?", leftover).text, /165 F/);
});

test("a timer can be paused, extended and restored without silent restarts", () => {
  const running = { ...cooking, progress: { step: 0, timer_ends_at: 60500 } };
  const held = { ...cooking, progress: { step: 0, timer_paused_seconds: 60 } };
  assert.deepEqual(ask("pause the timer", running), {
    kind: "pause",
    seconds: 60,
  });
  assert.deepEqual(ask("add one minute to my timer", running), {
    kind: "extend",
    seconds: 60,
  });
  assert.deepEqual(ask("extend the timer by 30 seconds", held), {
    kind: "extend",
    seconds: 30,
  });
  assert.deepEqual(ask("resume my timer", held), {
    kind: "resume",
    seconds: 60,
  });
  assert.match(ask("time left", held).text, /paused with 1 minute/);
  for (const request of [
    "add two minutes to my timer",
    "pause timer",
    "resume timer",
  ])
    assert.equal(ask(request).kind, "answer");
  assert.equal(ask("resume timer", running).kind, "answer");
  assert.equal(ask("pause the timer", held).kind, "answer");
  assert.equal(ask("extend the timer by 24 hours", held).kind, "answer");
  assert.equal(ask("add 2 or 3 minutes to my timer", running).kind, "answer");
  const request = kitchen();
  const p = request(
    "/meal-plan/generate",
    {
      start_date: "2026-12-14",
      days: 1,
      servings: 1,
      leftovers: false,
      max_minutes: 30,
    },
    "POST",
  );
  const path = "/meal-plans/" + p.id + "/cooking/" + p.entries[0].id;
  const config = {
    version: p.version,
    revision: 0,
    completed: false,
    step: 0,
    timer_ends_at: null,
    timer_paused_seconds: 30,
  };
  for (const extra of [
    { timer_ends_at: Date.now() + 3000 },
    { timer_paused_seconds: 0 },
    { timer_paused_seconds: 86401 },
    { timer_paused_seconds: 0.5 },
  ]) {
    assert.throws(() => request(path, { ...config, ...extra }, "PATCH"), {
      status: 400,
    });
  }
  request(path, config, "PATCH");
  assert.equal(request(path).progress.timer_paused_seconds, 30);
  assert.throws(() => request(path, config, "PATCH"), { status: 409 });
  const resumed = request(
    path,
    {
      ...config,
      revision: 1,
      timer_paused_seconds: null,
      timer_ends_at: Date.now() + 30000,
    },
    "PATCH",
  );
  assert.equal(resumed.progress.timer_paused_seconds, null);
  assert.ok(resumed.progress.timer_ends_at > Date.now());
});

test("voice timers preserve decimals and handle compound, suggested and spoken durations", () => {
  for (const [command, seconds] of Object.entries({
    "set a timer": 60,
    "set a timer for five minutes": 300,
    "start a five minute timer": 300,
    "Start a 5-minute timer.": 300,
    "set a timer for 1.5 minutes": 90,
    "set a timer for 1.25 minutes": 75,
    "set a timer for one minute and a half": 90,
    "set a timer for one and a half minutes": 90,
    "set a timer for half an hour": 1800,
    "please set a timer for twenty-five minutes": 1500,
    "set a timer for two hours, five minutes and 30 seconds": 7530,
    "start timer for 10 min 5 sec": 605,
    "timer 15s": 15,
    "set a timer for a minute": 60,
    "set a timer for 24 hours": 86400,
    "set the timer to 1 second": 1,
    "cancel the timer": null,
  }))
    assert.deepEqual(ask(command), { kind: "timer", seconds }, command);
  for (const command of [
    "set a timer for 0 minutes",
    "set a timer for 25 hours",
    "set a timer for 0.1 seconds",
    "set a timer for -2 minutes",
    "start a 3 to 5 minute timer",
    "set a timer for 5 minutes and",
    "set a timer for 1.5.5 minutes",
    "start timer for 12 minutes or maybe 16",
    "start a timer for 5 minutes 6 minutes",
    "set timer for 5 minutes and end cooking",
  ])
    assert.equal(ask(command).kind, "answer", command);
});
test("the speaking guide reports a recorded swap, scaled amounts and current progress without completing the meal", () => {
  assert.equal(
    ask("How many cups of rice do I need?").text,
    "1 1/2 cups rice for this batch.",
  );
  assert.equal(
    ask("How much olive oil?").text,
    "1/2 tbsp olive oil for this batch.",
  );
  assert.equal(
    ask("how many cloves of garlic").text,
    "2 cloves garlic for this batch.",
  );
  assert.match(ask("How much chicken?").text, /8 oz chicken breast/);
  assert.equal(
    ask("How much rice?").spoken,
    "1 and one half cups of rice for this batch.",
  );
  assert.equal(
    ask("How much olive oil?").spoken,
    "one half of a tablespoon of olive oil for this batch.",
  );
  assert.equal(
    ask("Read ingredients").spoken,
    "1 and one half cups of rice, one half of a tablespoon of olive oil, 2 cloves of garlic, 8 ounces of chicken breast",
  );
  assert.match(
    ask("what changed?", {
      ...cooking,
      recipe: { steps, substitution: { from: "salmon", to: "tofu" } },
    }).text,
    /tofu in place of salmon/,
  );
  assert.equal(ask("read step two").text, steps[1].instruction);
  assert.deepEqual(ask("go to step two"), { kind: "step", step: 1 });
  assert.equal(ask("repeat").text, steps[0].instruction);
  assert.equal(ask("what's next?").text, steps[1].instruction);
  assert.equal(
    ask("next step", { ...cooking, progress: { step: 1 } }).kind,
    "answer",
  );
  assert.equal(ask("finish cooking").kind, "answer");
  assert.equal(
    ask("time left", {
      ...cooking,
      progress: { step: 1, timer_ends_at: 61500 },
    }).text,
    "Timer has 1 minute and 1 second left.",
  );
  const ambiguous = {
    ...cooking,
    usage: [
      ...cooking.usage,
      { name: "rice noodles", quantity: 5, unit: "oz" },
      { name: "sesame oil", quantity: 1, unit: "tbsp" },
    ],
  };
  assert.match(ask("How much oil?", ambiguous).text, /More than one/);
  assert.match(ask("How much rice?", ambiguous).text, /1 1\/2 cups/);
});
test("offline kitchen checks revisions and keeps a meal photo through archiving", () => {
  const request = kitchen();
  const write = (route, fields = {}, method = "POST") =>
    request(route, fields, method);
  const p = write("/meal-plan/generate", {
    start_date: "2026-12-14",
    days: 2,
    servings: 2,
    max_minutes: 30,
    leftovers: true,
    recipe_id: "d1",
  });
  const event = p.entries[0].id;
  const root = "/meal-plans/" + p.id,
    cook = root + "/cooking/" + event;
  const c = request(cook);
  const advance = {
    version: 1,
    revision: 0,
    timer_ends_at: null,
    completed: false,
    step: 1,
  };
  write(cook, advance, "PATCH");
  assert.throws(() => write(cook, advance, "PATCH"), { status: 409 });
  assert.equal(request(cook).progress.step, 1);
  write(cook + "/finish", {
    version: 1,
    pantry_revision: c.pantry_revision,
    used_ingredients: c.usage.map(({ key, quantity }) => ({ key, quantity })),
    feedback: { notes: "Less salt" },
  });
  const photo = randomUUID();
  write("/history/" + event + "/photo", { revision: photo }, "PUT");
  write(root, { version: 2 }, "DELETE");
  const state = request("/kitchen");
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].photo, photo);
  assert.equal(state.history[0].plan_id, null);
  assert.equal(state.plans.length, 0);
  write("/history/" + event, {}, "DELETE");
  assert.deepEqual(request("/kitchen").history, []);
});

test("restores only recognized recipe IDs and measured data with no timers, sharing or account state", () => {
  const request = kitchen();
  request(
    "/studio/save",
    { recipe_id: "bowl.rice.chickpeas.broccoli.lemon" },
    "POST",
  );
  request(
    "/preferences",
    { dietary_preferences: ["vegan"], dietary_restrictions: ["soy"] },
    "POST",
  );
  request("/pantry", { name: "rice", quantity: 1, unit: "cup" }, "POST");
  const p = request(
    "/meal-plan/generate",
    {
      recipe_id: "bowl.rice.chickpeas.broccoli.lemon",
      start_date: "2026-12-14",
      days: 4,
      pattern: "cclc",
      leftovers: true,
      max_minutes: 35,
      servings: 2,
    },
    "POST",
  );
  const path = "/meal-plans/" + p.id + "/cooking/" + p.entries[0].id;
  request(
    path,
    {
      version: 1,
      step: 1,
      completed: false,
      timer_ends_at: Date.now() + 60000,
    },
    "PATCH",
  );
  const source = request("/export");
  const safe = request("/backup");
  assert.equal(safe.meal_plans[0].progress[p.entries[0].id].step, 1);
  assert.equal(
    safe.meal_plans[0].progress[p.entries[0].id].timer_ends_at,
    null,
  );
  assert.deepEqual(safe.favorites, source.favorites);
  assert.deepEqual(safe.kitchen.recipes, source.kitchen.recipes);
  assert.deepEqual(safe.pantry, source.pantry);
  assert.deepEqual(request("/export"), source);
  const { restore } = require("../ios/Rules/restore");
  const fresh = kitchen()("/export");
  const normalize = (raw) => restore(raw, () => structuredClone(fresh));
  const contaminated = structuredClone(source);
  Object.assign(contaminated, {
    username: "external",
    session: "token",
    circle: { people: ["user"] },
  });
  contaminated.meal_plans[0].entries[0].steps = ["Injected instructions"];
  contaminated.kitchen.helper_receipts = ["foo"];
  assert.deepEqual(normalize(contaminated), safe);
  for (const breakRecord of [
    (u) => (u.schema = 3),
    (u) => (u.dietary_preferences = ["invalid"]),
    (u) => (u.kitchen.recipes = ["not-a-real-dish"]),
    (u) => (u.kitchen.prices = [null]),
    (u) => (u.photos[Object.keys(u.meal_plans[0].progress)[0]] = "../../file"),
    (u) => (u.meal_plans[0].progress[p.entries[0].id].step = 200),
    (u) =>
      (u.meal_plans[0].entries[2].source_entry_id =
        u.meal_plans[0].entries[0].id),
    (u) => (u.meal_plans[0].entries[2].date = "2026-12-19"),
    (u) => (u.meal_plans[0].entries[1].recipe_id = "unknown"),
    (u) => u.meal_plans.push(u.meal_plans[0]),
    (u) => (u.meal_plans[0].entries[0].id = "../../file"),
    (u) => (u.pantry[0].quantity = -2),
    (u) => (u.pantry[0].unit = "invalid"),
  ]) {
    const bad = structuredClone(source);
    breakRecord(bad);
    assert.throws(() => normalize(bad));
  }
});

test("archived meals, purchase records, photos and undo information survive a kitchen backup", () => {
  const local = kitchen();
  const p = local(
    "/meal-plan/generate",
    {
      start_date: "2026-12-14",
      days: 2,
      leftovers: true,
      recipe_id: "d1",
      max_minutes: 35,
      servings: 2,
    },
    "POST",
  );
  const root = "/meal-plans/" + p.id;
  const rice = local("/kitchen").list.shopping_list_items.find(
    (i) => i.name === "rice",
  );
  local(
    root + "/shopping-list",
    { version: 1, key: rice.key, checked: true },
    "PATCH",
  );
  const before = local("/kitchen");
  local(
    root + "/purchases",
    {
      version: p.version,
      operation_id: randomUUID(),
      pantry_revision: before.pantry_revision,
      items: [{ key: rice.key, quantity: 3 }],
    },
    "POST",
  );
  const path = root + "/cooking/" + p.entries[0].id;
  const data = local(path);
  local(
    path + "/finish",
    {
      version: 1,
      pantry_revision: data.pantry_revision,
      used_ingredients: data.usage.map((i) => ({
        key: i.key,
        quantity: i.quantity,
      })),
      feedback: { notes: "Cook the rice ahead." },
    },
    "POST",
  );
  const photo = randomUUID();
  local("/history/" + p.entries[0].id + "/photo", { revision: photo }, "PUT");
  let checked = local("/backup");
  assert.equal(checked.meal_plans[0].purchases[0].items[0].quantity, 3);
  assert.equal(
    checked.meal_plans[0].completions[p.entries[0].id].deducted[0].quantity,
    2,
  );
  assert.equal(checked.photos[p.entries[0].id], photo);
  local(root, { version: 2 }, "DELETE");
  checked = local("/backup");
  assert.equal(checked.meal_plans.length, 0);
  assert.equal(checked.archive[0].feedback.notes, "Cook the rice ahead.");
  assert.equal(checked.photos[p.entries[0].id], photo);
});
test("the cook can ask for per-serving nutrition with an unavailable fiber fallback", () => {
  const recipe = studio.withKitchen(seedRecipes).find((r) => r.id === "d1");
  const context = { ...cooking, recipe };
  assert.match(
    ask("How much protein per serving?", context).text,
    /21 grams of protein/,
  );
  assert.match(ask("How many calories?", context).text, /561 calories/);
  assert.match(
    ask("How much fiber?", {
      ...cooking,
      recipe: { ...recipe, nutrition: { ...recipe.nutrition, fiber: null } },
    }).text,
    /isn't available/,
  );
  assert.match(ask("Nutrition", cooking).text, /isn't available/);
});
