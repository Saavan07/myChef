const test = require("node:test"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const cards = require("../backend/recipe-card");
const { seedRecipes } = require("../backend/seedRecipes");
const s = require("../backend/recipe-studio");
const d = require("../backend/meal-domain");
const { shop } = require("../backend/kitchen-core");
const all = s.withKitchen(seedRecipes);
const user = () => ({
  pantry: [{ name: "rice", unit: "cup", quantity: 1 }],
  favorites: [],
  meal_plans: [],
  shopping_list_items: [],
  kitchen: { recipes: [], prices: [] },
  dietary_preferences: ["vegan"],
  dietary_restrictions: ["black beans"],
});
const data = {
  code: "MC1/W/3/2/35/1/d1,n01",
  start_date: "2026-12-17",
  local_date: "2026-12-14",
  servings: 1,
};
test("recipe codes import reviewed ingredients and directions, without accepting private text or arbitrary links", () => {
  for (const r of [...all, ...s.variants(seedRecipes)])
    assert.equal(cards.parse("MC1/R/" + r.id).dishes[0].id, r.id);
  for (const code of [
    "MC2/R/d1",
    "MC1/R/not-a-recipe",
    "MC1/R/r2,d1",
    "MC1/W/1/2/20/1/d1",
    "MC1/W/1/2/10/0/d1",
    "MC1/W/1/2/30/0/r9",
    "MC1/R/d1/extra",
    "MC1/R/__proto__",
    "MC1/W/0/2/20/0/d1",
    "MC1/W/3/2/35/1/d1",
    "MC1/R/bowl.rice.tofu.broccoli.random",
    "https://mychef.invalid/",
    "MC1/R/d1#secret",
    "MC1/R/r2\nMy own directions",
    "MC1/R/" + "d".repeat(700),
    {},
    undefined,
  ])
    assert.throws(() => cards.parse(code), { status: 400 });
});
test("a plan with dietary conflicts only imports after a separate, visible replacement review", () => {
  const u = user(),
    before = structuredClone(u);
  const request = { ...data, operation_id: randomUUID() };
  const blocked = cards.preview(request, u, all);
  assert.equal(blocked.allowed, false);
  assert.deepEqual(blocked.items, []);
  assert.throws(
    () => cards.save({ ...request, preview_id: blocked.preview_id }, u, all),
    { status: 422 },
  );
  request.adapt = true;
  const offered = cards.preview(request, u, all);
  assert.equal(offered.allowed, true);
  assert.equal(offered.rows[0].dish.id, "d1.pinto-beans");
  assert(
    offered.rows.every(
      (row) => row.changed && row.conflict && d.eligible(row.dish, u, 35),
    ),
  );
  assert.deepEqual(u, before);
  request.preview_id = offered.preview_id;
  assert.throws(() => cards.save({ ...request, servings: 8 }, u, all), {
    status: 409,
  });
  const receipt = cards.save(
    { ...request, entries: [{ recipe_id: "r2" }] },
    u,
    all,
  );
  const p = u.meal_plans[0];
  assert.equal(receipt.plan_id, p.id);
  assert.equal(p.entries[0].servings, 2);
  assert.equal(p.entries[1].recipe_id, p.entries[0].recipe_id);
  assert.equal(p.start_date, request.start_date);
  assert.equal(p.servings, 1);
  assert.equal(p.store, null);
  assert.equal(p.budget_cents, null);
  assert.deepEqual(u.kitchen.recipes, ["d1.pinto-beans"]);
  const list = shop(p, u, s.withKitchen(seedRecipes, u));
  assert.equal(offered.total_cents, list.estimate.cents);
  assert.deepEqual(offered.items, list.shopping_list_items.map(d.formatItem));
  assert.equal(
    cards.save(request, u, s.withKitchen(seedRecipes, u)).replayed,
    true,
  );
  assert.equal(u.meal_plans.length, 1);
  assert.throws(() => cards.save({ ...request, servings: 2 }, u, all), {
    status: 409,
  });
});
test("a bowl can move between private kitchens. A changed pantry or preference requires a fresh check", () => {
  const u = user();
  const id = "bowl.rice.tofu.broccoli.lemon";
  const req = { code: "MC1/R/" + id, operation_id: randomUUID() };
  const offered = cards.preview(req, u, all);
  assert.equal(offered.allowed, true);
  assert.equal(offered.rows[0].dish.components.protein, "tofu");
  req.preview_id = offered.preview_id;
  u.dietary_restrictions.push("soy");
  assert.throws(() => cards.save(req, u, all), { status: 422 });
  u.dietary_restrictions.pop();
  u.pantry = [];
  assert.throws(() => cards.save(req, u, all), { status: 409 });
  req.preview_id = cards.preview(req, u, all).preview_id;
  assert.equal(cards.save(req, u, all).recipe_id, id);
  assert.deepEqual(u.favorites, [id]);
  assert.deepEqual(u.kitchen.recipes, [id]);
  assert.equal(u.meal_plans.length, 0);
});
test("adapting a plan keeps compatible meals intact and enforces the time limit", () => {
  const u = user();
  const result = cards.preview(
    { ...data, adapt: true, code: "MC1/W/3/4/30/0/r1,d1,n02" },
    u,
    all,
  );
  assert.equal(result.allowed, true);
  assert.deepEqual(
    result.rows.map((x) => x.dish.id),
    ["r1", "d1.pinto-beans", "n02"],
  );
  assert.deepEqual(
    result.rows.map((x) => x.changed),
    [false, true, false],
  );
  const impossible = cards.preview(
    { ...data, adapt: true, code: "MC1/W/1/1/12/0/n08" },
    u,
    all,
  );
  assert(!impossible.allowed);
  assert.throws(
    () => cards.preview({ ...data, start_date: "2026-12-13" }, u, all),
    { status: 400 },
  );
});

test("an irregular cooking week round-trips exactly and scales servings for its recipient", () => {
  const u = user();
  u.dietary_preferences = [];
  u.dietary_restrictions = [];
  for (const bad of ["clllc", "lclcc", "cc", "clcla", "clclcc", "01cc"]) {
    assert.throws(() => cards.parse("MC1/W/5/2/35/" + bad + "/d1,n01,d1"), {
      status: 400,
    });
  }
  const request = {
    ...data,
    code: "MC1/W/5/2/35/cclcl/d1,n01,d1",
    servings: 3,
    operation_id: randomUUID(),
  };
  const result = cards.preview(request, u, all);
  assert.equal(result.allowed, true);
  cards.save({ ...request, preview_id: result.preview_id }, u, all);
  const p = u.meal_plans[0];
  assert.deepEqual(
    p.entries.map((e) => e.servings),
    [3, 6, 3, 6, 3],
  );
  assert.deepEqual(p.recipe_ids, ["d1", "n01", "n01", "d1", "d1"]);
  assert.equal(result.total_cents, shop(p, u, all).estimate.cents);
});
