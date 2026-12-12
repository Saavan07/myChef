const d = require("./meal-domain");
const foods = require("./foods.json");
const budgetSearch = require("./budget");

const cuisines = {
  Italian: ["r1", "d5", "n04", "n11", "n15"],
  "East Asian": ["r4", "d8", "n06", "n12"],
  Mexican: ["r5", "d1", "d6", "n03", "n07", "n09", "n13"],
  "South Asian": ["n02", "n05"],
  Mediterranean: ["r9", "d2", "d3", "d4", "n08", "n10", "n01"],
};
function cuisine(id) {
  return (
    Object.keys(cuisines).find((c) => cuisines[c].includes(id)) || "Everyday"
  );
}
function convert(item, to) {
  const from = d.units[d.normalizeUnit(item.unit)];
  const into = d.units[d.normalizeUnit(to)];
  if (!Array.isArray(from) || !Array.isArray(into) || from[0] !== into[0])
    return null;
  return (item.quantity * from[1]) / into[1];
}
function food(name) {
  return Object.hasOwn(foods, name) ? foods[name] : null;
}
function nutrition(recipe) {
  const result = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
  for (const ingredient of recipe.ingredients) {
    const f = food(ingredient.name);
    const amount = f && convert(ingredient, f.unit);
    if (amount == null) return null;
    for (const field in result) {
      // Some USDA rows omit fiber. Unknown nutrients must not become a zero.
      if (!Number.isFinite(f.per100g[field])) result[field] = null;
      else if (result[field] != null)
        result[field] +=
          (f.per100g[field] * f.grams * amount) / (100 * recipe.base_servings);
    }
  }
  for (const field in result)
    if (result[field] != null) result[field] = Math.round(result[field]);
  return result;
}
// One serving per diner, per scheduled date. A reserved dinner counts
// toward the average again, but its source batch only cooks once.
function overview(plan, all) {
  const recipes = new Map(all.map((r) => [r.id, r]));
  const batches = plan.entries.filter((e) => e.kind === "cook");
  const dinners = plan.entries.map((e) => recipes.get(e.recipe_id)?.nutrition);
  const known = dinners.length > 0 && dinners.every(Boolean);
  const average = known
    ? Object.fromEntries(
        ["kcal", "protein", "carbs", "fat", "fiber"].map((key) => [
          key,
          dinners.every((n) => Number.isFinite(n[key]))
            ? Math.round(
                dinners.reduce((sum, n) => sum + n[key], 0) / dinners.length,
              )
            : null,
        ]),
      )
    : null;
  return {
    batches: batches.length,
    reheats: plan.entries.length - batches.length,
    cooking_minutes: batches.every((e) => recipes.has(e.recipe_id))
      ? batches.reduce(
          (minutes, e) => minutes + recipes.get(e.recipe_id).prep_time_minutes,
          0,
        )
      : null,
    average,
  };
}
function observation(payload) {
  const item = d.ingredient(payload);
  const store = d.text(payload.store, "Store", 50);
  if (!["available", "unavailable"].includes(payload.stock))
    throw new d.InputError("Choose a stock status.");
  const cents =
    payload.cents == null
      ? null
      : d.number(payload.cents, "Package price in cents", 1, 1000000, true);
  if (cents == null && payload.stock === "available")
    throw new d.InputError("Enter the package price for an available item.");
  return {
    ...item,
    store,
    cents,
    stock: payload.stock,
    recorded_at: new Date().toISOString(),
  };
}
function price(item, prices = [], store = null) {
  const f = food(item.name);
  const obs =
    store &&
    prices.find(
      (p) => p.store === store && d.ingredientKey(p) === d.ingredientKey(item),
    );
  const source = obs || f;
  const amount = source && convert(item, source.unit);
  const cents =
    amount == null || source.cents == null || source.stock === "unavailable"
      ? null
      : Math.round((amount * source.cents) / (source.quantity || 1));
  return {
    ...item,
    aisle: f?.aisle || "Other",
    cents,
    source: obs ? "recorded" : cents == null ? "unknown" : "example",
    unavailable: obs?.stock === "unavailable",
    packages:
      obs && cents != null
        ? Math.max(1, Math.ceil(amount / obs.quantity - 1e-12))
        : null,
    pack_cents: obs?.cents ?? null,
  };
}
function quote(items, prices, store = null) {
  const rows = items.map((i) => price(i, prices, store));
  // An extra and a recipe may share the same retail package. Round only
  // after combining compatible amounts. Keep the two checklist rows separate.
  const boxes = new Map();
  for (const i of rows) {
    if (i.packages == null) continue;
    const key = d.ingredientKey(i);
    const group = boxes.get(key);
    if (group) group.quantity += convert(i, group.unit);
    else boxes.set(key, { name: i.name, quantity: i.quantity, unit: i.unit });
  }
  let packed = 0;
  for (const item of boxes.values()) {
    const cost = price(item, prices, store);
    packed += cost.packages * cost.pack_cents;
  }
  return {
    store,
    items: rows,
    cents: rows.reduce((s, i) => s + (i.cents ?? 0), 0),
    unpriced: rows.filter((i) => i.cents == null).length,
    unavailable: rows.filter((i) => i.unavailable).length,
    examples: rows.filter((i) => i.source === "example").length,
    recorded: rows.filter((i) => i.source === "recorded" && i.cents != null)
      .length,
    package_total: rows.every((i) => i.packages != null) ? packed : null,
  };
}
function evaluate(
  recipe,
  user,
  servings = 1,
  pantry = user.pantry,
  store = null,
) {
  const needed = [],
    covered = [];
  const stock = structuredClone(pantry || []);
  const priority = new Set();
  let fraction = 0;
  for (const i of recipe.ingredients) {
    const required = (i.quantity * servings) / recipe.base_servings;
    let remaining = required;
    for (const p of stock) {
      if (!p.quantity || d.ingredientKey(p) !== d.ingredientKey(i)) continue;
      const take = Math.min(remaining, convert(p, i.unit));
      if (p.use_first && take > 0) priority.add(i.name);
      p.quantity = Math.max(
        0,
        d.round(p.quantity - convert({ ...i, quantity: take }, p.unit)),
      );
      remaining = Math.max(0, d.round(remaining - take));
    }
    if (remaining > 0.000001) needed.push({ ...i, quantity: remaining });
    else covered.push(i.name);
    fraction += 1 - remaining / required;
  }
  const cost = quote(needed, user.kitchen?.prices || [], store);
  const total = quote(
    recipe.ingredients.map((i) => ({
      ...i,
      quantity: i.quantity / recipe.base_servings,
    })),
    user.kitchen?.prices || [],
    store,
  );
  return {
    stock,
    pantry_percent: Math.round((100 * fraction) / recipe.ingredients.length),
    priority: [...priority],
    covered,
    missing: needed.map((i) => i.name),
    cost_cents: total.unpriced ? null : total.cents,
    missing_cents: cost.unpriced ? null : cost.cents,
    unavailable: cost.unavailable,
    examples: cost.examples,
  };
}
// Derive advice from finished batches on each read. Undoing or deleting a
// record removes its influence immediately. Never use reheating times as prep.
function experience(id, events, servings = null) {
  const batches = events.filter(
    (e) =>
      e.recipe_id === id &&
      e.kind === "cook" &&
      (servings == null || e.servings === servings),
  );
  const times = batches
    .map((e) => e.feedback?.actual_minutes)
    .filter(
      (minutes) => Number.isInteger(minutes) && minutes > 0 && minutes <= 1440,
    )
    .slice(0, 3)
    .sort((a, b) => a - b);
  const portions =
    batches.find((e) => e.feedback?.portions)?.feedback.portions ?? null;
  if (!times.length && !portions) return null;
  const minutes =
    times.length === 2
      ? Math.round((times[0] + times[1]) / 2)
      : (times[Math.floor(times.length / 2)] ?? null);
  const time =
    minutes == null
      ? ""
      : times.length === 1
        ? "You logged " + minutes + " min last time."
        : "Your typical time is " +
          minutes +
          " min across " +
          times.length +
          " recent cooks.";
  const size = {
    about_right: "The portions felt right.",
    too_large: "You found the portions generous.",
    too_small: "You wanted larger portions.",
  }[portions];
  return {
    minutes,
    samples: times.length,
    portions,
    note: [time, size].filter(Boolean).join(" "),
  };
}
function ranked(recipes, user, options = {}) {
  const {
    servings = 1,
    stock = user.pantry,
    used = [],
    store = null,
    budget = null,
    slots = 1,
    cuisines = [],
    goal = "balanced",
    recent = [],
    history = [],
    max_minutes = 120,
  } = options;
  return recipes
    .map((recipe) => {
      const facts = evaluate(recipe, user, servings, stock, store);
      const favorite = user.favorites.includes(recipe.id);
      const flavor = cuisines.includes(recipe.cuisine);
      const repeats = used.filter((id) => id === recipe.id).length;
      const familiar = recent.slice(0, 5).includes(recipe.id);
      const money = facts.missing_cents ?? 30000;
      const protein = recipe.nutrition?.protein || 0;
      const memory = experience(recipe.id, history, servings);
      // A short recorded cook never shortens a recipe's stated time or timers.
      // Only use comparable batch sizes, with a bounded effect on ranking.
      const over = memory?.minutes
        ? Math.max(0, memory.minutes - recipe.prep_time_minutes)
        : 0;
      const late = memory?.minutes > max_minutes;
      const timePenalty =
        Math.min(30, over * (memory?.samples === 1 ? 0.5 : 1)) *
        (goal === "quick" ? 2 : late ? 1 : 0);
      const rank =
        (memory?.portions === "about_right" ? 6 : 0) -
        timePenalty +
        Math.min(facts.priority.length, 3) * 46 +
        (favorite ? 23 : 0) +
        (flavor ? 29 : 0) +
        facts.pantry_percent * (goal === "pantry" ? 1.6 : 0.54) +
        (goal === "protein" ? Math.min(50, protein) : 0) -
        repeats * 200 -
        (familiar ? 18 : 0) -
        (goal === "quick" ? recipe.prep_time_minutes * 3 : 0) -
        (goal === "budget" ? money / 10 : 0) -
        (budget != null ? Math.max(0, money - budget / slots) / 3 : 0);
      const reasons = [];
      if (facts.priority.length)
        reasons.push(
          "Uses " + facts.priority.slice(0, 2).join(" and ") + " first",
        );
      else if (facts.covered.length)
        reasons.push("Uses your " + facts.covered.slice(0, 2).join(" and "));
      if (favorite) reasons.push("Saved favorite");
      if (flavor) reasons.push(recipe.cuisine + " pick");
      if (goal === "protein" && protein)
        reasons.push("About " + protein + " g protein per serving");
      if (memory?.minutes && (goal === "quick" || late))
        reasons.push(memory.note);
      else if (goal === "quick" || recipe.prep_time_minutes <= 20)
        reasons.push(recipe.prep_time_minutes + " minutes");
      if (goal === "budget" || budget != null)
        reasons.push("Prioritizes lower grocery cost");
      if (!reasons.length) reasons.push(recipe.cuisine + " dinner");
      return { recipe, facts, rank, reasons };
    })
    .filter((x) => !x.facts.unavailable)
    .sort((a, b) => b.rank - a.rank || a.recipe.id.localeCompare(b.recipe.id));
}

// Leave the other unfinished batches their share of the pantry. A linked
// leftover already counts in the source batch's servings.
function replacementOptions(user, plan, target, all) {
  let stock = user.pantry;
  let budget = budgetSearch.spending(plan).remaining_cents;
  const used = [];
  if (budget != null)
    budget -= quote(
      user.shopping_list_items || [],
      user.kitchen?.prices || [],
      plan.store,
    ).cents;
  for (const e of plan.entries) {
    if (e.kind !== "cook" || e.id === target.id) continue;
    used.push(e.recipe_id);
    if (plan.completions?.[e.id]) continue;
    const dish = all.find((r) => r.id === e.recipe_id);
    if (!dish) continue;
    const facts = evaluate(dish, user, e.servings, stock, plan.store);
    stock = facts.stock;
    if (budget != null) budget -= facts.missing_cents || 0;
  }
  return {
    stock,
    budget,
    used,
    store: plan.store,
    cuisines: plan.cuisines,
    goal: plan.goal,
    servings: target.servings,
    max_minutes: plan.max_minutes,
  };
}

const goals = ["balanced", "quick", "budget", "pantry", "protein"];
function generate(payload, user, all, history = []) {
  const plan = d.generatePlan(payload, user, all);
  const candidates = d.matchingRecipes(all, user, plan.max_minutes);
  if (
    payload.recipe_ids !== undefined &&
    (!Array.isArray(payload.recipe_ids) ||
      payload.recipe_ids.length !==
        plan.entries.filter((e) => e.kind === "cook").length ||
      payload.recipe_ids.some((x) => typeof x !== "string" || !x))
  )
    throw new d.InputError("Provide one recipe for each cooking day.");
  const goal = payload.goal ?? "balanced";
  const flavors = payload.cuisines ?? [];
  if (
    !goals.includes(goal) ||
    !Array.isArray(flavors) ||
    flavors.length > 6 ||
    flavors.some((x) => !Object.hasOwn(cuisines, x) && x !== "Everyday")
  )
    throw new d.InputError("Choose a planning preference and cuisines.");
  const store = payload.store || null;
  if (store && !user.kitchen.prices.some((p) => p.store === store))
    throw new d.InputError("Choose a store from your price book.");
  const budget =
    payload.budget_cents == null
      ? null
      : d.number(payload.budget_cents, "Grocery target", 1, 1000000, true);
  const pinned = payload.recipe_id ?? null;
  if (
    pinned &&
    !all.find((r) => r.id === pinned && d.eligible(r, user, plan.max_minutes))
  )
    throw new d.InputError(
      "This meal doesn't fit your current diet or time limit.",
      422,
    );
  const used = [];
  let stock = user.pantry,
    remaining =
      budget == null
        ? null
        : budget -
          quote(
            user.shopping_list_items || [],
            user.kitchen?.prices || [],
            store,
          ).cents;
  const cook = plan.entries.filter((e) => e.kind === "cook");
  for (const [index, entry] of cook.entries()) {
    const proposed = payload.recipe_ids?.[index] || (!index && pinned);
    const available = proposed
      ? all.filter(
          (r) => r.id === proposed && d.eligible(r, user, plan.max_minutes),
        )
      : candidates;
    const choice = ranked(available, user, {
      servings: entry.servings,
      stock,
      used,
      store,
      budget: remaining,
      slots: cook.length - index,
      max_minutes: plan.max_minutes,
      history,
      cuisines: flavors,
      goal,
      recent: history.filter((h) => h.kind === "cook").map((h) => h.recipe_id),
    })[0];
    if (!choice)
      throw new d.InputError(
        "No matching dinner is available with these dietary, time and store settings. Try a different store or more time.",
        422,
      );
    entry.recipe_id = choice.recipe.id;
    used.push(entry.recipe_id);
    stock = choice.facts.stock;
    if (remaining != null) remaining -= choice.facts.missing_cents || 0;
  }
  Object.assign(plan, { goal, cuisines: flavors, store, budget_cents: budget });
  if (!payload.recipe_ids)
    budgetSearch.improve(
      user,
      plan,
      all,
      candidates,
      pinned ? cook.slice(1) : cook,
      price,
    );
  return d.syncPlan(plan);
}
// Reserve stock for kept dinners first. A meal that's already been cooked
// has already drawn from the pantry, including its leftover portions.
function replan(plan, user, all, history = []) {
  user = d.forPlan(user, plan);
  const candidates = d.matchingRecipes(all, user, plan.max_minutes);
  const cooking = plan.entries.filter((e) => e.kind === "cook");
  const open = cooking.filter(
    (e) => !plan.completions?.[e.id] && !plan.progress?.[e.id] && !e.locked,
  );
  const used = cooking.filter((e) => !open.includes(e)).map((e) => e.recipe_id);
  const recent = history
    .filter((h) => h.kind === "cook")
    .map((h) => h.recipe_id);
  let stock = user.pantry,
    budget = budgetSearch.spending(plan).remaining_cents;
  if (budget != null)
    budget -= quote(
      user.shopping_list_items || [],
      user.kitchen?.prices || [],
      plan.store,
    ).cents;
  function reserve(facts) {
    stock = facts.stock;
    if (budget != null) budget -= facts.missing_cents || 0;
  }
  for (const entry of cooking.filter(
    (e) => !open.includes(e) && !plan.completions?.[e.id],
  )) {
    const kept = candidates.find((r) => r.id === entry.recipe_id);
    if (!kept)
      throw new d.InputError(
        "Review the saved dinner on " +
          entry.date +
          " first. It conflicts with your settings.",
        422,
      );
    const facts = evaluate(kept, user, entry.servings, stock, plan.store);
    if (facts.unavailable)
      throw new d.InputError(
        "The kept dinner on " +
          entry.date +
          " needs an unavailable item. Review it or update the price book.",
        422,
      );
    reserve(facts);
  }
  for (const [index, entry] of open.entries()) {
    const choices = ranked(candidates, user, {
      servings: entry.servings,
      stock,
      used,
      store: plan.store,
      budget,
      slots: open.length - index,
      max_minutes: plan.max_minutes,
      history,
      cuisines: plan.cuisines,
      goal: plan.goal,
      recent,
    });
    const choice =
      choices.find((c) => c.recipe.id !== entry.recipe_id) || choices[0];
    if (!choice)
      throw new d.InputError(
        "No dinners match your diet, time and store settings. Your existing plan was kept.",
        422,
      );
    entry.recipe_id = choice.recipe.id;
    used.push(entry.recipe_id);
    reserve(choice.facts);
  }
  budgetSearch.improve(user, plan, all, candidates, open, price);
  return d.syncPlan(plan);
}
function details(recipe) {
  return {
    ...recipe,
    image: recipe.image || recipe.id,
    cuisine: recipe.cuisine || cuisine(recipe.id),
    nutrition: nutrition(recipe),
  };
}
function explain(recipe, user, servings = 1, store = null) {
  const { stock, ...facts } = evaluate(
    recipe,
    user,
    servings,
    user.pantry,
    store,
  );
  return {
    ...recipe,
    ...facts,
    matches_diet: d.matchesDiet(recipe, user),
    eligible: d.eligible(recipe, user),
  };
}
module.exports = {
  food,
  convert,
  nutrition,
  overview,
  observation,
  price,
  quote,
  evaluate,
  experience,
  ranked,
  replacementOptions,
  generate,
  replan,
  details,
  explain,
  goals,
  cuisines,
  cuisine,
};
