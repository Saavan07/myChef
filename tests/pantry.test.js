const test = require("node:test");
const assert = require("node:assert/strict");
const k = require("../backend/kitchen-domain");
const d = require("../backend/meal-domain");
const m = require("../backend/market");
const core = require("../backend/kitchen-core");
const all = require("../backend/recipe-studio").withKitchen(
  require("../backend/seedRecipes").seedRecipes,
);
const { update } = require("../backend/pantry");
const user = () => ({
  pantry: [{ id: "a", name: "rice", quantity: 1, unit: "cup" }],
  favorites: [],
  dietary_preferences: [],
  dietary_restrictions: [],
  kitchen: { prices: [] },
});
const start = (u, text) => ({
  pantry_revision: k.pantryRevision(u.pantry),
  text,
});
test("review merges repeated foods into the existing units without changing stock", () => {
  const u = user();
  const input = start(
    u,
    "1 1/2 cups rice, 8 tbsp of rice, 2 eggs\n3 cloves garlic\n1/2 pound tofu, 8 oz tofu",
  );
  const { rows, preview_id } = update(u, "preview", input);
  assert.deepEqual(u, user());
  assert.equal(rows.length, 4);
  assert.deepEqual(
    rows.map((i) => i.after),
    [3, 2, 3, 1],
  );
  assert.equal(rows[3].after_unit, "lb");
  const fields = { ...input, preview_id, use_first: ["garlic|clove"] };
  for (const change of [
    { text: "2 eggs" },
    { preview_id: "another" },
    { use_first: ["rice|mass"] },
  ]) {
    assert.throws(
      () => update(u, "stock", { ...fields, ...change }),
      d.InputError,
    );
    assert.deepEqual(u, user());
  }
  update(u, "stock", fields);
  assert.equal(u.pantry[2].use_first, true);
  assert.throws(() => update(u, "stock", fields), { status: 409 });
  assert.equal(u.pantry[0].quantity, 3);
  k.setPantryAmount(u, u.pantry[2].id, {
    quantity: 2,
    use_first: false,
    pantry_revision: k.pantryRevision(u.pantry),
  });
  assert.equal(u.pantry[2].use_first, undefined);
});
test("unsupported foods, guessed units, malformed fractions and overfull lists fail as a group", () => {
  for (const line of [
    "",
    ",",
    "15 cans black beans",
    "2 cups salad",
    "2 rice",
    "3 7/4 cups rice",
    "1/0 cups rice",
    "-1 egg",
    "1000 kg tofu, 99999 oz tofu, 9000 kg tofu, 99999 kg tofu",
    "2 cups rice, 4 cups onions",
    "2 tbsp rice, 3 apples",
    Array(41).fill("1 egg").join(","),
  ]) {
    const u = user();
    assert.throws(
      () => update(u, "preview", start(u, line)),
      d.InputError,
      line,
    );
    assert.deepEqual(u, user());
  }
});
test("use-first ranking spends pantry amounts once, never supersedes exclusions and survives finish and undo", () => {
  const u = user();
  d.addPantry(u.pantry, {
    name: "spinach",
    unit: "cup",
    quantity: 1,
    use_first: true,
  });
  const plan = m.generate(
    {
      days: 2,
      servings: 2,
      leftovers: false,
      start_date: "2026-12-14",
      max_minutes: 35,
    },
    u,
    all,
  );
  const first = plan.entries[0],
    dish = all.find((r) => r.id === first.recipe_id);
  const facts = m.evaluate(dish, u, 2);
  assert.deepEqual(facts.priority, ["spinach"]);
  assert.deepEqual(m.evaluate(dish, u, 2, facts.stock).priority, []);
  const c = core.cooking(plan, first.id, all, u);
  k.finishDinner(
    u,
    plan,
    first.id,
    {
      version: plan.version,
      pantry_revision: c.pantry_revision,
      used_ingredients: c.usage,
    },
    all,
  );
  assert(!u.pantry.some((i) => i.name === "spinach"));
  k.undoDinner(u, plan, first.id, {
    version: plan.version,
    pantry_revision: k.pantryRevision(u.pantry),
  });
  assert(u.pantry.find((i) => i.name === "spinach").use_first);
  u.dietary_restrictions = ["spinach"];
  m.replan(plan, u, all);
  for (const e of plan.entries)
    assert(
      !all
        .find((r) => r.id === e.recipe_id)
        .ingredients.some((i) => i.name === "spinach"),
    );
});
