// A portable code contains public recipe IDs and portion controls only. Always
// resolve the cooking steps locally, even when a friend sent the entire message.
const { createHash } = require("node:crypto");
const d = require("./meal-domain");
const m = require("./market");
const s = require("./recipe-studio");
const { shop } = require("./kitchen-core");
const { seedRecipes } = require("./seedRecipes");
const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const invalid = () =>
  new d.InputError(
    "Paste one complete myChef code starting with MC1/. Ask your friend for a fresh copy if needed.",
  );
function parse(code) {
  if (
    typeof code !== "string" ||
    code.length > 650 ||
    !/^MC1\/[RW]\/[a-z0-9.,/-]+$/.test(code.trim())
  )
    throw invalid();
  const fields = code.trim().split("/");
  const week = fields[1] === "W";
  if (fields.length !== (week ? 7 : 3)) throw invalid();
  const ids = fields.at(-1).split(",");
  if (ids.length > 7 || ids.some((id) => !/^[a-z][a-z0-9.-]{0,75}$/.test(id)))
    throw invalid();
  let plan = null;
  if (week) {
    if (
      !/^[1-7]$/.test(fields[2]) ||
      !/^[1-8]$/.test(fields[3]) ||
      !/^[1-9]\d{1,2}$/.test(fields[4]) ||
      Number(fields[4]) > 120 ||
      !/^(?:[01]|c[cl]{0,6})$/.test(fields[5])
    )
      throw invalid();
    plan = {
      days: Number(fields[2]),
      servings: Number(fields[3]),
      max_minutes: Number(fields[4]),
      leftovers: fields[5] === "1" || fields[5].includes("l"),
      ...(fields[5].startsWith("c") ? { pattern: fields[5] } : {}),
    };
    if (plan.leftovers && plan.days === 1) throw invalid();
    const pattern = d.batchPattern(plan.days, plan.leftovers, plan.pattern);
    if (ids.length !== pattern.replaceAll("l", "").length) throw invalid();
  } else if (ids.length !== 1) throw invalid();
  try {
    const dishes = ids.map((id) => s.resolve(id, seedRecipes));
    if (
      week &&
      dishes.some(
        (r) =>
          r.meal_type !== "dinner" || r.prep_time_minutes > plan.max_minutes,
      )
    )
      throw invalid();
    return { plan, dishes };
  } catch {
    throw invalid();
  }
}
function alternative(original, user, all, limit, stock, servings, used) {
  if (original.meal_type !== "dinner") return null;
  const base = original.substitution?.original || original.id;
  const pool = all
    .concat(s.variants(seedRecipes))
    .filter((r) => d.eligible(r, user, limit));
  if (original.components) {
    try {
      pool.push(
        ...s.suggest(
          { servings, goal: "pantry", max_minutes: limit },
          user,
          all,
        ),
      );
    } catch (error) {
      if (!(error instanceof d.InputError)) throw error;
    }
  }
  const ingredients = new Set(original.ingredients.map((i) => i.name));
  const ranked = m.ranked(pool, user, {
    stock,
    servings,
    used,
    goal: "pantry",
  });
  let best = null,
    score = -Infinity;
  for (const item of ranked) {
    const r = item.recipe;
    const overlap = r.ingredients.filter((i) => ingredients.has(i.name)).length;
    const fraction =
      overlap / (r.ingredients.length + ingredients.size - overlap);
    const total =
      item.rank +
      (r.substitution?.original === base ? 500 : 0) +
      (original.cuisine === r.cuisine ? 35 : 0) +
      fraction * 175;
    if (total > score) {
      score = total;
      best = r;
    }
  }
  return best;
}
function preview(input, user, all) {
  const { plan, dishes } = parse(input.code);
  d.preferences(user, all);
  const prefs = d.forPlan(
    user,
    user.meal_plans.find((p) => p.id === input.plan_id),
  );
  const servings = plan
    ? d.number(input.servings ?? plan.servings, "People", 1, 8, true)
    : dishes[0].base_servings;
  if (plan) {
    d.dateString(input.start_date);
    if (
      input.local_date &&
      d.dateString(input.start_date) < d.dateString(input.local_date)
    )
      throw new d.InputError("Choose today or a later date.");
  }
  const rows = [],
    used = [];
  let stock = user.pantry,
    allowed = true;
  const batches = plan
    ? d.batchPattern(plan.days, plan.leftovers, plan.pattern).match(/cl?/g)
    : ["c"];
  for (const [index, dish] of dishes.entries()) {
    const count = servings * batches[index].length;
    const conflict = !d.matchesDiet(dish, user);
    let chosen = dish;
    if (conflict && input.adapt === true) {
      chosen =
        alternative(
          dish,
          user,
          all,
          plan?.max_minutes ?? Math.max(35, dish.prep_time_minutes),
          stock,
          count,
          used,
        ) ?? dish;
    }
    const ok = d.matchesDiet(chosen, user);
    if (!ok) allowed = false;
    else {
      stock = m.evaluate(chosen, user, count, stock).stock;
      used.push(chosen.id);
    }
    const displayed = m.explain(chosen, user, count);
    rows.push({
      original: dish.name,
      changed: chosen.id !== dish.id,
      conflict,
      dish: { ...displayed, fits_plan: d.matchesDiet(chosen, prefs) },
    });
  }
  let total = null,
    items = [];
  if (allowed && plan) {
    const combined = all.concat(rows.map((x) => x.dish));
    const copy = m.generate(
      { ...plan, servings, recipe_ids: used, start_date: input.start_date },
      user,
      combined,
    );
    const list = shop(copy, user, combined);
    items = list.shopping_list_items.map(d.formatItem);
    if (!list.estimate.unpriced) total = list.estimate.cents;
  }
  const data = {
    kind: plan ? "plan" : "recipe",
    plan,
    servings,
    rows,
    allowed,
    total_cents: total,
    items,
  };
  return {
    ...data,
    preview_id: hash([
      input.code,
      input.adapt === true,
      plan ? input.start_date : null,
      plan ? servings : null,
      data,
      user.dietary_preferences,
      user.dietary_restrictions,
      user.pantry,
    ]),
  };
}
function save(input, user, all) {
  if (
    typeof input.preview_id !== "string" ||
    !/^[a-f0-9]{64}$/.test(input.preview_id)
  )
    throw new d.InputError("Review the code before saving it.");
  const key = input.operation_id;
  if (
    typeof key !== "string" ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key)
  )
    throw new d.InputError("Review the code again to save it.");
  const stamp = hash([
    input.preview_id,
    input.code,
    input.start_date,
    input.local_date,
    input.servings,
    input.adapt,
  ]);
  const recent = user.kitchen.imports || [];
  const saved = recent.find((x) => x.key === key);
  if (saved) {
    if (saved.stamp !== stamp)
      throw new d.InputError("Review changes before saving a new copy.", 409);
    return { ...saved.result, replayed: true };
  }
  const receipt = preview(input, user, all);
  if (!receipt.allowed)
    throw new d.InputError(
      "Review the ingredients that conflict with your settings before saving.",
      422,
    );
  if (receipt.preview_id !== input.preview_id)
    throw new d.InputError(
      "Your kitchen changed. Preview the code again.",
      409,
    );
  if (receipt.plan && user.meal_plans.length >= 100)
    throw new d.InputError("Remove an older plan before adding another.");
  const result = {};
  const dishes = receipt.rows.map((x) => x.dish);
  const newItems = dishes
    .filter((r) => r.custom && !user.kitchen.recipes.includes(r.id))
    .map((r) => r.id);
  if (user.kitchen.recipes.length + new Set(newItems).size > 500)
    throw new d.InputError("Remove an unused recipe to make room.");
  if (receipt.plan) {
    const plan = m.generate(
      {
        ...receipt.plan,
        start_date: input.start_date,
        servings: receipt.servings,
        recipe_ids: dishes.map((r) => r.id),
      },
      user,
      all.concat(dishes),
    );
    user.meal_plans.push(plan);
    result.plan_id = plan.id;
  } else {
    result.recipe_id = dishes[0].id;
    user.favorites = [...new Set([...user.favorites, result.recipe_id])];
  }
  for (const r of dishes) s.remember(user, r);
  user.kitchen.imports = [...recent, { key, stamp, result }].slice(-32);
  return result;
}
module.exports = { parse, preview, save };
