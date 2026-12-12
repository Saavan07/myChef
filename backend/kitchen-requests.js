// Deterministic previews work with the same measured ingredients online and
// offline. Recompute from the original request before applying any selection.
const { createHash, randomUUID } = require("node:crypto");
const d = require("./meal-domain");
const { measure } = require("../shared/measures");
const m = require("./market");
const k = require("./kitchen-core");
const studio = require("./recipe-studio");
const { ingredient } = require("./seedRecipes");
const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const answer = (message) => ({ action: "answer", message, recipes: [] });
const dollar = (n) => "$" + (n / 100).toFixed(2);
const knownFoods = new Set([
  ...Object.keys(require("./foods.json")),
  ...Object.keys(d.families),
]);
const withSpace = (line, phrase) =>
  (" " + line + " ").includes(" " + phrase + " ");
const counts =
  "zero one two three four five six seven eight nine ten eleven twelve".split(
    " ",
  );
function normalizeCounts(text) {
  return text.replace(
    /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
    (match) => String(counts.indexOf(match)),
  );
}

function stamp(result, user, plan) {
  if (!["draft", "swap", "extra"].includes(result.action)) return result;
  const signature = hash([
    result,
    user.dietary_preferences,
    user.dietary_restrictions,
    user.pantry,
    user.shopping_list_items,
    user.kitchen?.prices,
    plan?.id,
    plan?.version,
    plan?.checked,
    plan?.progress,
  ]);
  return { ...result, proposal_id: signature };
}
function summarize(list) {
  return {
    total_cents: list.estimate?.unpriced
      ? null
      : (list.estimate?.cents ?? null),
    count: list.shopping_list_items.length,
    items: list.shopping_list_items.map((i) => d.formatItem(i)),
    unpriced: list.estimate?.unpriced || 0,
  };
}
function difference(before, after) {
  if (after.warnings.length)
    return { message: after.warnings[0], added: [], removed: [], changed: [] };
  const valid = before.warnings.length === 0;
  const { total_cents: old } = summarize(before),
    { total_cents: next } = summarize(after);
  const map = (list) =>
    new Map(
      list.shopping_list_items
        .filter((i) => !i.manual)
        .map((i) => [d.ingredientKey(i), i]),
    );
  const a = map(before),
    b = map(after);
  const added = [],
    removed = [],
    changed = [];
  for (const [id, item] of b) {
    const prev = a.get(id);
    if (!prev) added.push(d.formatItem(item));
    else if (Math.abs(m.convert(prev, item.unit) - item.quantity) > 0.000001)
      changed.push(
        item.name + " from " + measure(prev) + " to " + measure(item),
      );
  }
  for (const [id, item] of a) if (!b.has(id)) removed.push(d.formatItem(item));
  const delta = old != null && next != null && valid ? next - old : null;
  const note =
    next == null
      ? "Some items have no price."
      : "Estimated list total is " +
        dollar(next) +
        "." +
        (delta
          ? " That's " +
            dollar(Math.abs(delta)) +
            (delta < 0 ? " less." : " more.")
          : "");
  return {
    added,
    removed,
    changed,
    message: (valid ? "" : "Restores your list. ") + note,
    total_cents: next,
    delta_cents: delta,
  };
}
function previewChanges(user, plan, entry, ideas, all) {
  const before = k.shop(plan, user, all);
  return ideas.map((idea) => {
    const copy = structuredClone(plan);
    d.swapPlan(
      copy,
      { entry_id: entry.id, version: copy.version, new_recipe_id: idea.id },
      user,
      all,
    );
    const after = k.shop(copy, user, all);
    return { ...idea, changes: difference(before, after) };
  });
}
function cheaper(user, plan, all) {
  if (!plan)
    return answer("Plan a dinner first so I can compare grocery lists.");
  user = d.forPlan(user, plan);
  const before = k.shop(plan, user, all);
  if (before.warnings.length) return answer(before.warnings[0]);
  if (before.estimate.unpriced)
    return answer(
      "I can't compare complete totals yet. Check your unpriced or unavailable items in Shopping.",
    );
  const options = plan.entries.filter(
    (entry) =>
      entry.kind === "cook" &&
      !entry.locked &&
      !plan.completions?.[entry.id] &&
      !plan.progress?.[entry.id],
  );
  if (!options.length)
    return answer(
      "All cooking days are kept, started or finished. I left them alone.",
    );
  const cart = require("./budget").basket(user, plan, all, m.price);
  const choices = d.matchingRecipes(all, user, plan.max_minutes);
  const move = cart.best(options, choices);
  if (!move)
    return answer(
      "I couldn't lower the grocery total in one swap without repeating a dinner. Your plan is unchanged.",
    );
  const { entry, dish, previous } = move;
  const article = m.replacementOptions(user, plan, entry, all);
  const details = m.evaluate(
    dish,
    user,
    entry.servings,
    article.stock,
    plan.store,
  );
  const ideas = previewChanges(
    user,
    plan,
    entry,
    [
      {
        id: dish.id,
        reasons: [dish.cuisine + " dinner"],
        missing_cents: details.missing_cents,
        servings: entry.servings,
      },
    ],
    all,
  );
  const delta = ideas[0].changes.delta_cents;
  if (delta == null || delta >= 0)
    return answer("I couldn't verify a lower total. Your plan is unchanged.");
  return stamp(
    {
      action: "swap",
      entry_id: entry.id,
      version: plan.version,
      message:
        "Swap " +
        previous.name +
        " on " +
        entry.date +
        " for " +
        dish.name +
        " to save an estimated " +
        dollar(-delta) +
        " on your list." +
        (plan.entries.some((e) => e.source_entry_id === entry.id)
          ? " Its leftover night changes too."
          : "") +
        " I used your pantry and " +
        (plan.store
          ? "your recorded prices where available, plus example prices."
          : "example prices.") +
        " Whole packages may cost more.",
      recipes: ideas,
    },
    user,
    plan,
  );
}
function extraRequest(raw, user, plan, all) {
  if (!/^(?:please )?(?:add|put|buy|pick up)\b/.test(raw)) return null;
  if (!plan)
    return answer(
      "Create a dinner plan before adding an extra to your shopping list.",
    );
  const input = normalizeCounts(raw)
    .replace(/^(?:please )?(?:add|put|buy|pick up) /, "")
    .replace(
      / (?:to|on|onto) (?:my |the |our )?(?:shopping |grocery )?list$/,
      "",
    );
  const match = input.match(/^(\d{1,5}(?:\.\d{1,3})?|\d{1,2}\/\d{1,2}) (.+)$/);
  const example = () =>
    answer(
      'Give me one measured ingredient, such as "Add 2 cups of rice to my list". Use Shopping to enter other extras.',
    );
  if (!match) return example();
  const [n, den = 1] = match[1].split("/").map(Number);
  let rest = match[2],
    unit = "count";
  const first = d.normalizeUnit(rest.split(" ")[0]);
  if (Object.hasOwn(d.units, first)) {
    unit = first;
    rest = rest.split(" ").slice(1).join(" ").replace(/^of /, "");
  }
  const name = d.normalizeName(rest);
  if (
    !m.food(name) ||
    !Number.isFinite(n / den) ||
    n / den < 0.001 ||
    n / den > 100000
  )
    return example();
  const tagged = ingredient(name, n / den, unit);
  const tags = tagged.allergens;
  const meat = [
    "chicken breast",
    "ground beef",
    "turkey",
    "ground turkey",
    "caesar dressing",
    "salmon",
    "shrimp",
  ].includes(name);
  const labels = [];
  if (!meat) labels.push("vegetarian");
  if (
    !meat &&
    !["egg", "dairy", "milk"].some((tag) => tags.includes(tag)) &&
    name !== "honey"
  )
    labels.push("vegan");
  if (!tags.includes("wheat") && !tags.includes("gluten"))
    labels.push("gluten-free");
  if (
    !d.matchesDiet(
      { base_servings: 1, dietary_tags: labels, ingredients: [tagged] },
      user,
    )
  )
    return answer(
      "That item conflicts with your dietary settings. Your shopping list is unchanged.",
    );
  const list = k.shop(plan, user, all);
  if (list.warnings.length) return answer(list.warnings[0]);
  const item = d.ingredient(tagged);
  const price = m.price(item, user.kitchen.prices, plan.store);
  if (price.unavailable)
    return answer(
      "Your selected store is marked out of that item. Check your price book.",
    );
  return stamp(
    {
      action: "extra",
      message:
        "Add " +
        d.formatItem(item) +
        " as an extra?" +
        (price.cents == null
          ? " No matching price."
          : " About " +
            dollar(price.cents) +
            " at " +
            (price.source === "example"
              ? "example prices"
              : "your recorded price") +
            ".") +
        " Extras appear on every plan until bought or removed. Check the package for allergens.",
      item,
      recipes: [],
    },
    user,
    plan,
  );
}
function draftRequest(raw, user, plan, all, today, history) {
  if (
    !/^(?:please )?(?:plan\b|(?:create|make|build) (?:me )?(?:a |my )?(?:meal plan|week|\d+\b))/.test(
      normalizeCounts(raw),
    )
  )
    return null;
  const unsupported = () =>
    answer(
      'Try "Plan 5 vegan dinners for 2 under $35 with leftovers". I can also use a start day, minutes per meal or a specific ingredient to skip.',
    );
  let input = normalizeCounts(raw)
    .replace(/^please /, "")
    .replace(/gluten free/g, "gluten-free")
    .replace(
      /,\s*(?=(?:no|avoid|without|excluding|starting|with|under|for|in|on)\b)/g,
      " ",
    )
    .replace(/(\d+)[- ](days?|nights?|dinners?)\b/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (
    /(?:^|\s)(?:-|\+)\s*(?:\d|\$)|\d\s*-\s*\d+(?![\d-])\b/.test(
      input.replace(/\b20\d\d-\d\d-\d\d\b/g, ""),
    ) ||
    /\b(?:\d+(?:\.\d+)?)\s*(?:to|through)\s*\d+/.test(input)
  )
    return unsupported();
  if (
    /\b(?:keto|paleo|halal|kosher|pescatarian|sodium|calories?|diabetic|diabetes|low carb|low fat|low sugar|\S+-free)\b/.test(
      input.replaceAll("gluten-free", ""),
    )
  )
    return unsupported();
  if (
    /\b(?:or|except|only|breakfast|lunch|instead|change|swap|my current|edit|replace|replan)\b/.test(
      input,
    )
  )
    return unsupported();
  if ((input.match(/\bleftovers?\b/g) || []).length > 1) return unsupported();
  input = input.replace(/\b(?:no|without) leftovers?\b/, "").trim();
  const leftovers = /\bleftovers?\b/.test(input);
  const minutes = input.match(
    /\b(under |less than |within |at most |in )?(\d{1,3})[ -](?:min|mins|minutes?)\b/,
  );
  const max = minutes
    ? Number(minutes[2]) - Number(["under ", "less than "].includes(minutes[1]))
    : 30;
  if (max < 10 || max > 120)
    return answer("Choose a time between 10 and 120 minutes per dinner.");
  const price =
    input.match(/\$\s?(\d+(?:\.\d{1,2})?)(?![\d.])/) ||
    input.match(/\b(\d+(?:\.\d{1,2})?) dollars?\b/);
  const budget = price ? Math.round(Number(price[1]) * 100) : null;
  if (
    (input.includes("$") && !price?.[0].includes("$")) ||
    (price && !budget) ||
    budget > 1000000 ||
    (/\bper (person|meal|day|dinner)\b/.test(input) && price)
  )
    return answer(
      "Use one grocery target for the plan, like $35. It guides choices and isn't a guaranteed checkout price.",
    );
  const explicit = input.match(/\b20\d\d-\d\d-\d\d\b/);
  let size = input;
  for (const x of [minutes, price, explicit])
    if (x) size = size.replace(x[0], " ");
  size = size.replace(/\s+/g, " ").trim();
  const dayMatch = size.match(
    /\b(\d+) (?:(?:quick|fast|easy|cheap|affordable|budget|vegan|vegetarian|gluten-free|high protein|italian|east asian|south asian|mexican|mediterranean|weeknight) )*(?:dinners?|days?|nights?|meals?)\b/,
  );
  if (dayMatch) size = size.replace(dayMatch[0], " ");
  const peopleMatch =
    size.match(/\b(?:for |serves? )(\d+)\b/) ||
    size.match(/\b(\d+) (?:servings?|people|portions?)\b/);
  const days = Number(
    dayMatch?.[1] ?? (/\b(?:dinner|meal tonight)\b/.test(input) ? 1 : 5),
  );
  const servings = Number(peopleMatch?.[1] ?? plan?.servings ?? 2);
  if (!(days >= 1 && days <= 7 && servings >= 1 && servings <= 8))
    return answer("Choose 1 to 7 dinners for 1 to 8 people.");
  const goal =
    /\b(cheap|cheapest|affordable|budget)\b/.test(input) || budget != null
      ? "budget"
      : /\bprotein\b/.test(input)
        ? "protein"
        : /\b(quick|fast|easy)\b/.test(input)
          ? "quick"
          : input.includes("pantry")
            ? "pantry"
            : "balanced";
  const diets = d.diets.filter((t) => withSpace(input, t));
  const avoid = [
    ...input.matchAll(
      /\b(?:without|no|exclude|excluding|avoid|skip) (.+?)(?= for | under | in | with | starting | on | within | and (?:without|no|exclude|avoid|skip) |$)/g,
    ),
  ];
  const excluded = avoid.flatMap((x) =>
    x[1].split(/(?: and |,\s*)/).map(d.normalizeName),
  );
  if (
    excluded.some(
      (name) =>
        !knownFoods.has(name) && !Object.hasOwn(d.exclusionGroups, name),
    )
  )
    return answer(
      "I couldn't verify that exclusion. Choose an ingredient or group in dietary settings before planning.",
    );
  const normalized = d.preferences(
    {
      dietary_preferences: [
        ...new Set([...user.dietary_preferences, ...diets]),
      ],
      dietary_restrictions: [
        ...new Set([...user.dietary_restrictions, ...excluded]),
      ],
    },
    all,
  );
  const prefs = { ...user, ...normalized };
  const cuisines = Object.keys(m.cuisines).filter((t) =>
    withSpace(input, t.toLowerCase()),
  );
  const weekdays =
    "sunday monday tuesday wednesday thursday friday saturday".split(" ");
  const selected = weekdays.filter((w) => withSpace(input, w));
  const occurrences =
    input.match(
      /\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|tomorrow|today|tonight|20\d\d-\d\d-\d\d)\b/g,
    ) || [];
  if (occurrences.length > 1)
    return answer("Give me one start date for the plan.");
  let start = today;
  if (explicit) start = d.dateString(explicit[0]);
  else if (/\btomorrow\b/.test(input))
    start = new Date(today.getTime() + 86400000);
  else if (selected.length) {
    const away = (weekdays.indexOf(selected[0]) - today.getUTCDay() + 7) % 7;
    start = new Date(
      today.getTime() + 86400000 * (away || (input.includes("next ") ? 7 : 0)),
    );
  }
  if (start < today) return answer("Choose today or a later start date.");
  // Ignore only words accounted for by the controls, so unsupported instructions
  // (especially unknown restrictions) never silently disappear into a saved plan.
  let remainder = input;
  for (const x of avoid) remainder = remainder.replace(x[0], "");
  for (const x of [minutes, price, explicit])
    if (x) remainder = remainder.replace(x[0], "");
  for (const v of [
    ...diets,
    ...cuisines.map((t) => t.toLowerCase()),
    ...selected,
  ])
    remainder = remainder.replaceAll(v, "");
  remainder = remainder
    .replace(
      /\b(?:please|plan|me|a|the|my|our|week|weeknight|of|build|new|create|make|dinners?|meals?|nights?|days?|for|to|people|servings?|portions?|serves?|under|with|and|using|use|pantry|leftovers?|up|in|each|per|at|most|within|quick|fast|easy|cheap|affordable|budget|cheapest|high|protein|on|starting|start|next|today|tonight|tomorrow)\b/g,
      "",
    )
    .replace(/[,\s-]/g, "");
  if (dayMatch) remainder = remainder.replace(dayMatch[1], "");
  if (peopleMatch) remainder = remainder.replace(peopleMatch[1], "");
  if (remainder) return unsupported();
  const params = {
    start_date: start.toISOString().slice(0, 10),
    days,
    servings,
    max_minutes: max,
    leftovers: days > 1 && leftovers,
    goal,
    cuisines,
    budget_cents: budget,
    store: plan?.store || null,
  };
  const candidate = m.generate(params, prefs, all, history);
  const quote = summarize(k.shop(candidate, prefs, all));
  const filters = [...diets, ...excluded.map((t) => "no " + t), ...cuisines];
  const draft = {
    ...params,
    recipe_ids: candidate.entries
      .filter((e) => e.kind === "cook")
      .map((e) => e.recipe_id),
    dates: candidate.entries.map(({ date, kind, recipe_id }) => ({
      date,
      kind,
      recipe_id,
    })),
    quote,
    filters,
    preferences: {
      dietary_preferences: diets,
      dietary_restrictions: [...new Set(excluded)],
    },
  };
  const message =
    (days === 1 ? "Here's one dinner" : "Here are " + days + " dinners") +
    " for " +
    servings +
    (servings === 1 ? " person. " : " people. ") +
    (filters.length
      ? "I used these filters for this plan only (" + filters.join(", ") + "). "
      : "") +
    "Your saved preferences stay the same.";
  return stamp({ action: "draft", message, recipes: [], draft }, user, plan);
}
function confirm(payload, user, all, history, preview) {
  const { operation_id: id, proposal_id: proposal } = payload;
  if (
    typeof id !== "string" ||
    typeof proposal !== "string" ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ||
    !/^[0-9a-f]{64}$/.test(proposal)
  )
    throw new d.InputError("Ask again for a new preview.");
  const key = hash([
    proposal,
    payload.recipe_id,
    payload.message,
    payload.local_date,
    payload.plan_id,
  ]);
  const receipts = user.kitchen.helper_receipts || [];
  const existing = receipts.find((item) => item.id === id);
  if (existing) {
    if (existing.key !== key)
      throw new d.InputError(
        "Start a new request before applying a different change.",
        409,
      );
    return { ...existing.result, replayed: true };
  }
  const plan = payload.plan_id ? d.planFrom(user, payload.plan_id) : null;
  const result = preview(payload, user, plan, all, history);
  if (result.proposal_id !== proposal)
    throw new d.InputError(
      "Your kitchen changed since this preview. Ask again to see the latest choices.",
      409,
    );
  let planId = plan?.id;
  if (result.action === "draft") {
    if (user.meal_plans.length >= 100)
      throw new d.InputError("Remove an older plan before adding another.");
    const { preferences } = result.draft;
    const scoped = d.forPlan(user, { filters: preferences });
    const created = m.generate(result.draft, scoped, all, history);
    if (
      preferences.dietary_preferences.length ||
      preferences.dietary_restrictions.length
    )
      created.filters = preferences;
    user.meal_plans.push(created);
    planId = created.id;
  } else if (
    result.action === "swap" &&
    plan &&
    result.recipes.some((r) => r.id === payload.recipe_id)
  ) {
    // Only the freshly recomputed result can introduce a new recipe. Resolve
    // its stable ID again, never accept a dish or instructions from the client.
    const item = result.recipes.find((r) => r.id === payload.recipe_id);
    const addition =
      item.dish && !all.some((r) => r.id === item.id)
        ? studio.resolve(item.id, all)
        : null;
    d.swapPlan(
      plan,
      {
        version: result.version,
        entry_id: result.entry_id,
        new_recipe_id: payload.recipe_id,
      },
      user,
      addition ? [...all, addition] : all,
    );
    if (addition) studio.remember(user, addition);
  } else if (result.action === "extra" && plan) {
    if (user.shopping_list_items.length >= 100)
      throw new d.InputError("Remove some extra items first.");
    user.shopping_list_items.push({ ...result.item, id: randomUUID() });
  } else throw new d.InputError("Choose one of the previewed actions.", 422);
  const receipt = { plan_id: planId, action: result.action };
  user.kitchen.helper_receipts = [
    ...receipts,
    { id, key, result: receipt },
  ].slice(-32);
  return receipt;
}
module.exports = {
  stamp,
  previewChanges,
  cheaper,
  extraRequest,
  draftRequest,
  confirm,
  difference,
};
