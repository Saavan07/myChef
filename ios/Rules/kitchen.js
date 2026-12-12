// A transactional adapter for the on-device kitchen. The caller commits state
// only after a successful command. No URLs, network access or dynamic code input.
const { randomUUID } = require("node:crypto");
const d = require("../../backend/meal-domain");
const k = require("../../backend/kitchen-domain");
const m = require("../../backend/market");
const s = require("../../backend/recipe-studio");
const j = require("../../backend/journal");
const core = require("../../backend/kitchen-core");
const cards = require("../../backend/recipe-card");
const { local } = require("../../backend/local-helper");
const { seedRecipes } = require("../../backend/seedRecipes");
const { interpretCooking } = require("../../frontend/src/voice.ts");

function fresh() {
  return {
    schema: 1,
    id: "device",
    username: "On this iPhone",
    dietary_preferences: [],
    dietary_restrictions: [],
    pantry: [],
    favorites: [],
    kitchen: { recipes: [], prices: [] },
    meal_plans: [],
    shopping_list_items: [],
    archive: [],
    photos: {},
  };
}
function history(user) {
  return [...j.active(user), ...user.archive]
    .map((event) => ({ ...event, photo: user.photos[event.entry_id] ?? null }))
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
}
function addPlan(user, options, all) {
  if (user.meal_plans.length >= 100)
    throw new d.InputError(
      "Remove an older plan first. You can keep 100 active plans.",
    );
  const plan = m.generate(options, user, all, history(user));
  user.meal_plans.push(plan);
  return plan;
}
function execute(user, method, path, body) {
  const [name, id, action, entryId, command] = path.split("/").slice(1);
  const all = s.withKitchen(seedRecipes, user);
  if (path === "/catalog") return core.catalog(all);
  if (path === "/dietary-options") return core.dietaryOptions(all);
  if (path === "/kitchen")
    return core.snapshot(user, all, history(user), body.plan);
  if (path === "/preferences") {
    const result = d.preferences(body, all);
    Object.assign(user, result);
    return result;
  }
  if (name === "favorites") {
    const r = all.find((x) => x.id === id);
    if (method === "DELETE")
      user.favorites = user.favorites.filter((x) => x !== id);
    else {
      if (!r || !d.matchesDiet(r, user))
        throw new d.InputError(
          "This recipe conflicts with your dietary settings.",
          422,
        );
      user.favorites = [...new Set([...user.favorites, id])];
    }
    return { favorites: user.favorites };
  }
  if (name === "pantry") {
    if (method === "POST" && ["preview", "stock"].includes(id))
      return require("../../backend/pantry").update(user, id, body);
    if (id) return k.setPantryAmount(user, id, body);
    if (body.pantry_revision !== undefined)
      k.checkPantry(user, body.pantry_revision);
    user.pantry = d.addPantry(user.pantry, body);
    if (
      user.pantry.length > 200 ||
      user.pantry.some((i) => i.quantity > 100000)
    )
      throw new d.InputError(
        "Your pantry is full. Remove unused entries first.",
      );
    return k.pantryResult(user);
  }
  if (name === "shopping-list" && id === "manual") {
    if (method === "DELETE")
      user.shopping_list_items = user.shopping_list_items.filter(
        (i) => i.id !== action,
      );
    else {
      if (user.shopping_list_items.length >= 100)
        throw new d.InputError("Remove some extras first.");
      user.shopping_list_items.push({
        ...d.ingredient(body),
        id: randomUUID(),
      });
    }
    return { items: user.shopping_list_items };
  }
  if (name === "price-book") {
    if (method === "DELETE")
      user.kitchen.prices = user.kitchen.prices.filter((x) => x.id !== id);
    else {
      const obs = m.observation(body);
      const prices = user.kitchen.prices.filter(
        (i) =>
          i.store !== obs.store || d.ingredientKey(i) !== d.ingredientKey(obs),
      );
      if (
        prices.length >= 300 ||
        new Set([...prices, obs].map((p) => p.store)).size > 12
      )
        throw new d.InputError(
          "Your price book holds 300 observations across 12 stores.",
        );
      user.kitchen.prices = [{ ...obs, id: randomUUID() }, ...prices];
    }
    return { prices: user.kitchen.prices };
  }
  if (path === "/cards/preview") return cards.preview(body, user, all);
  if (path === "/cards/save") return cards.save(body, user, all);
  if (path === "/companion")
    return local(
      body,
      user,
      body.plan_id ? d.planFrom(user, body.plan_id) : null,
      all,
      history(user),
    );
  if (path === "/companion/apply")
    return require("../../backend/kitchen-requests").confirm(
      body,
      user,
      all,
      history(user),
      local,
    );
  if (path === "/studio/suggest") return s.suggest(body, user, all);
  if (path === "/studio/preview") return s.preview(body, user, all);
  if (path === "/studio/save") {
    const recipe = s.preview(body, user, all);
    s.remember(user, recipe);
    if (body.plan_id)
      j.destination(user, body, recipe, s.withKitchen(seedRecipes, user));
    else user.favorites = [...new Set([...user.favorites, recipe.id])];
    return { recipe_id: recipe.id };
  }
  if (name === "studio" && method === "DELETE") {
    if (
      user.meal_plans.some((p) => p.recipe_ids.includes(id)) ||
      history(user).some((e) => e.recipe_id === id)
    )
      throw new d.InputError(
        "A plan or journal entry still uses this recipe.",
        409,
      );
    user.kitchen.recipes = user.kitchen.recipes.filter((x) => x !== id);
    user.favorites = user.favorites.filter((x) => x !== id);
    return { removed: true };
  }
  if (path === "/meal-plan/generate") return addPlan(user, body, all);
  if (name === "meal-plans") {
    const plan = d.planFrom(user, id);
    if (method === "DELETE" && !action) {
      d.checkVersion(plan, body.version);
      user.archive.push(
        ...j
          .active({ meal_plans: [plan] })
          .map((e) => ({ ...e, plan_id: null })),
      );
      user.meal_plans = user.meal_plans.filter((p) => p.id !== id);
      return { removed: true };
    }
    if (!action) return core.editPlan(user, plan, body, all, history(user));
    if (action === "swap" || action === "swap-auto")
      return core.swap(plan, body, user, all, action === "swap-auto");
    if (action === "shopping-list") return core.tick(user, plan, body, all);
    if (action === "purchases") return k.recordPurchases(user, plan, body, all);
    if (action === "cooking") {
      if (command === "finish") {
        if (method === "DELETE") {
          const result = k.undoDinner(user, plan, entryId, body);
          delete user.photos[entryId];
          return result;
        }
        return k.finishDinner(user, plan, entryId, body, all);
      }
      if (command === "feedback") return core.updateNotes(plan, entryId, body);
      if (method === "PATCH")
        return core.advance(user, plan, entryId, body, all);
      return core.cooking(plan, entryId, all, user);
    }
  }
  if (name === "history") {
    const item = history(user).find((e) => e.entry_id === id);
    if (!item) throw new d.InputError("Meal not found.", 404);
    if (action === "again") {
      const recipe = s.resolve(item.recipe_id, all);
      d.dateString(body.local_date);
      if (body.plan_id) return j.destination(user, body, recipe, all);
      if (body.start_date < body.local_date)
        throw new d.InputError("Choose today or a later date.");
      return addPlan(
        user,
        { ...body, days: 1, leftovers: false, recipe_id: recipe.id },
        all,
      );
    }
    if (action === "photo") {
      if (method === "DELETE") delete user.photos[id];
      else user.photos[id] = body.revision;
      return { photo: user.photos[id] ?? null };
    }
    if (item.plan_id)
      throw new d.InputError(
        "Undo this dinner in its original plan first.",
        409,
      );
    user.archive = user.archive.filter((e) => e.entry_id !== id);
    delete user.photos[id];
    return { removed: true };
  }
  throw new d.InputError("This feature requires a connected kitchen.", 403);
}
function run(state, method, path, parameters) {
  try {
    const user = state ? JSON.parse(state) : fresh();
    if (user.schema !== 1)
      throw new d.InputError("This kitchen needs a newer version of myChef.");
    if (path === "/backup" && method === "GET") {
      const clean = require("./restore").restore(user, fresh);
      return JSON.stringify({ data: JSON.stringify(clean) });
    }
    if (path === "/export" && method === "GET")
      return JSON.stringify({ data: JSON.stringify(user) });
    const body = JSON.parse(parameters || "{}");
    const value =
      path === "/voice"
        ? interpretCooking(body.command, body.cooking, body.now)
        : execute(user, method, path, body);
    const changed =
      method !== "GET" &&
      ![
        "/companion",
        "/cards/preview",
        "/voice",
        "/studio/suggest",
        "/studio/preview",
      ].includes(path);
    return JSON.stringify({
      data: JSON.stringify(value),
      state: changed ? JSON.stringify(user) : null,
    });
  } catch (error) {
    return JSON.stringify({
      error: error.message,
      status: error.status || 500,
    });
  }
}
module.exports = { run, fresh };
