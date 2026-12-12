const d = require("./meal-domain");
const {
  recipe,
  ingredient: i,
  step,
  riceStep,
  seedRecipes,
} = require("./seedRecipes");
const m = require("./market");

// Each slot includes the measured ingredients and their preparation. A proposal
// selects components, never cooking temperatures, arbitrary prose or new foods.
const sets = {
  base: {
    rice: ["Rice", [i("rice", 0.75, "cup")], riceStep, 30],
    noodles: [
      "Rice noodle",
      [i("rice noodles", 6, "oz")],
      step(
        "Cook rice noodles using the timing on the package. Drain and set aside.",
      ),
      20,
    ],
    pasta: [
      "Pasta",
      [i("pasta", 6, "oz")],
      step("Boil the pasta according to the package and drain."),
      25,
    ],
    greens: [
      "Spinach",
      [i("spinach", 5, "cup")],
      step("Rinse and dry the spinach. Divide it between bowls."),
      15,
    ],
  },
  protein: {
    chickpeas: [
      "Chickpea",
      [i("chickpeas", 15, "oz")],
      step(
        "Drain and rinse the canned chickpeas. Simmer with a splash of water for 5 minutes and drain.",
        "",
        5,
      ),
      5,
    ],
    beans: [
      "Black bean",
      [i("black beans", 15, "oz")],
      step(
        "Drain and rinse the canned black beans. Warm in a pan with a splash of water until hot.",
      ),
      5,
    ],
    tofu: [
      "Crispy tofu",
      [i("tofu", 12, "oz"), i("olive oil", 1, "tbsp")],
      step(
        "Press the tofu dry, cube it and brown in hot olive oil over medium heat, turning for about 10 minutes.",
        "",
        10,
      ),
      10,
    ],
    chicken: [
      "Chicken",
      [i("chicken breast", 0.75, "lb"), i("olive oil", 1, "tbsp")],
      step(
        "Slice the chicken on a separate board. Wash hands, board and knife. Saute in olive oil until the thickest pieces reach 165 F (74 C).",
        "Check several pieces with a clean food thermometer.",
      ),
      15,
    ],
  },
  vegetable: {
    cucumber: [
      "Cucumber",
      [i("cucumber", 1), i("tomato", 1)],
      step("Wash and dice the cucumber and tomato. Set aside in a clean bowl."),
      4,
    ],
    broccoli: [
      "Broccoli",
      [i("broccoli", 3, "cup")],
      step(
        "Rinse and chop broccoli. Steam over simmering water until tender, about 6 minutes.",
        "",
        6,
      ),
      6,
    ],
    carrot: [
      "Carrot",
      [i("carrot", 2), i("bell pepper", 1)],
      step(
        "Wash the vegetables. Peel the carrots into ribbons and slice the bell pepper.",
      ),
      5,
    ],
    corn: [
      "Corn",
      [i("corn", 1, "cup")],
      step(
        "Drain the canned corn. Warm in a saucepan with a little water and drain again.",
      ),
      4,
    ],
  },
  sauce: {
    lemon: [
      "Lemon",
      [i("lemon juice", 2, "tbsp"), i("parsley", 2, "tbsp")],
      step("Wash and chop parsley and stir it into the lemon juice."),
    ],
    salsa: [
      "Salsa",
      [i("salsa", 0.5, "cup")],
      step("Spoon the salsa over the top."),
    ],
    sesame: [
      "Sesame",
      [i("soy sauce", 2, "tbsp"), i("sesame seeds", 2, "tsp")],
      step(
        "Stir the sesame seeds into the soy sauce and drizzle over the bowls.",
      ),
    ],
    peanut: [
      "Peanut",
      [i("peanut butter", 2, "tbsp"), i("lemon juice", 1, "tbsp")],
      step(
        "Whisk peanut butter, lemon juice and a little warm water into a sauce. Drizzle over each serving.",
      ),
    ],
  },
};
const slots = Object.keys(sets);
const options = Object.fromEntries(
  slots.map((k) => [
    k,
    Object.entries(sets[k]).map(([id, [name, ingredients]]) => ({
      id,
      name,
      ingredients: ingredients.map((x) => x.name),
    })),
  ]),
);
function bowl(input) {
  const keys = slots.map((k) => input?.[k]);
  if (
    keys.some(
      (v, index) =>
        typeof v !== "string" || !Object.hasOwn(sets[slots[index]], v),
    )
  )
    throw new d.InputError("Choose a base, protein, vegetable and sauce.");
  const [base, protein, veg, sauce] = keys.map(
    (v, index) => sets[slots[index]][v],
  );
  const ingredients = [...base[1], ...protein[1], ...veg[1], ...sauce[1]];
  const tags = input.protein === "chicken" ? [] : ["vegetarian", "vegan"];
  if (!ingredients.some((x) => x.allergens.includes("wheat")))
    tags.push("gluten-free");
  const id = "bowl." + keys.join(".");
  const minutes = Math.max(base[3], protein[3] + veg[3] + 6);
  const steps = [
    base[2],
    veg[2],
    protein[2],
    step("Divide the base, vegetables and cooked protein between bowls."),
    sauce[2],
  ];
  if (input.sauce === "lemon")
    steps.push(step("Spoon the lemon and parsley dressing over each bowl."));
  const result = recipe(
    id,
    sauce[0] +
      " " +
      protein[0].toLowerCase() +
      " " +
      base[0].toLowerCase() +
      " bowl with " +
      veg[0].toLowerCase(),
    2,
    minutes,
    ingredients,
    steps,
    tags,
  );
  return m.details({
    ...result,
    custom: true,
    image: "bowl",
    components: Object.fromEntries(slots.map((k, index) => [k, keys[index]])),
  });
}
const swaps = [
  ["d1", "black beans", "pinto beans"],
  ["d2", "chickpeas", "white beans"],
  ["d4", "chickpeas", "white beans"],
  ["d5", "white beans", "chickpeas"],
  ["d6", "black beans", "pinto beans"],
  ["n02", "chickpeas", "white beans"],
  ["n07", "black beans", "pinto beans"],
  ["n08", "chickpeas", "white beans"],
  ["n09", "black beans", "pinto beans"],
  ["n12", "cucumber", "carrot", 2],
  ["n15", "spinach", "kale", 2],
  ["d7", "broccoli", "zucchini", 1, "count"],
  ["d2", "spinach", "kale", 2],
  ["n11", "mozzarella", "feta", 0.5, "cup"],
];
function substitute(base, [id, from, to, quantity, unit]) {
  const label = to[0].toUpperCase() + to.slice(1);
  const single = (a) =>
    a === "chickpeas"
      ? "chickpea"
      : a === "black beans"
        ? "black bean"
        : a === "white beans"
          ? "white bean"
          : a === "pinto beans"
            ? "pinto bean"
            : a;
  const replace = (s) =>
    s.replaceAll(new RegExp(from + "|" + single(from), "gi"), (match) => {
      const value = match.toLowerCase() === from ? to : single(to);
      return /^[A-Z]/.test(match)
        ? value[0].toUpperCase() + value.slice(1)
        : value;
    });
  const ingredients = base.ingredients.map((x) =>
    x.name === from ? i(to, quantity ?? x.quantity, unit ?? x.unit) : x,
  );
  const steps = base.steps.map((s) => ({
    ...s,
    instruction: replace(s.instruction),
    tip: replace(s.tip),
  }));
  if (to === "kale")
    steps.unshift(
      step(
        "Wash the kale, discard tough stems and slice the leaves very thinly. Allow a few extra minutes for the leaves to soften.",
      ),
    );
  if (to === "zucchini")
    steps[0].instruction =
      "Heat the oven to 425 F (220 C). Wash and cube the sweet potato and zucchini. Drain and rinse canned chickpeas.";
  const name = replace(base.name).replace("Pinto beans ", "Pinto bean ");
  return m.details({
    ...base,
    id: id + "." + to.replaceAll(" ", "-"),
    image: base.id,
    cuisine: m.cuisine(base.id),
    name:
      name === base.name ? base.name + " with " + label.toLowerCase() : name,
    ingredients,
    steps,
    custom: true,
    substitution: { from, to, original: id },
    prep_time_minutes: base.prep_time_minutes + (to === "kale" ? 5 : 0),
  });
}
function variants(all) {
  return swaps.flatMap((rule) => {
    const original = all.find((r) => r.id === rule[0]);
    return original ? [substitute(original, rule)] : [];
  });
}
function resolve(id, all = seedRecipes) {
  if (typeof id !== "string") throw new d.InputError("Choose a recipe.");
  const found = all.find((r) => r.id === id);
  if (found) return m.details(found);
  const parts = id.split(".");
  if (parts.length === 5 && parts[0] === "bowl")
    return bowl(
      Object.fromEntries(slots.map((name, index) => [name, parts[index + 1]])),
    );
  const variant = variants(all).find((r) => r.id === id);
  if (variant) return variant;
  throw new d.InputError("Recipe not found.", 404);
}
function withKitchen(all, user) {
  const custom = user?.kitchen?.recipes || [];
  const result = all.map(m.details);
  for (const id of custom)
    if (!result.some((r) => r.id === id)) result.push(resolve(id, all));
  return result;
}
function remember(user, r) {
  if (!r.custom || user.kitchen.recipes.includes(r.id)) return;
  if (user.kitchen.recipes.length >= 500)
    throw new d.InputError(
      "Your recipe collection is full. Remove an unused recipe first.",
      409,
    );
  user.kitchen.recipes.push(r.id);
}
function preview(payload, user, all) {
  const result = payload.components
    ? bowl(payload.components)
    : resolve(payload.recipe_id, all);
  const max = d.number(
    payload.max_minutes ?? 120,
    "Cooking time",
    10,
    120,
    true,
  );
  d.preferences(user, all);
  if (!d.eligible(result, user, max))
    throw new d.InputError(
      "That combination conflicts with your diet or time limit. Try different ingredients.",
      422,
    );
  return m.explain(
    result,
    user,
    payload.servings ? d.number(payload.servings, "People", 1, 8, true) : 1,
  );
}
function combinations(selected = {}) {
  for (const key of Object.keys(selected))
    if (!slots.includes(key) || !Object.hasOwn(sets[key], selected[key]))
      throw new d.InputError("Choose a supported ingredient.");
  let pool = [{}];
  for (const slot of slots)
    pool = pool.flatMap((p) =>
      (selected[slot] ? [selected[slot]] : Object.keys(sets[slot])).map(
        (k) => ({ ...p, [slot]: k }),
      ),
    );
  return pool.map(bowl);
}
function suggest(payload, user, all) {
  const limit = d.number(
    payload.max_minutes ?? 30,
    "Cooking time",
    10,
    120,
    true,
  );
  const servings = d.number(payload.servings ?? 1, "People", 1, 8, true);
  if (!m.goals.includes(payload.goal ?? "pantry"))
    throw new d.InputError("Choose a supported cooking goal.");
  d.preferences(user, all);
  const eligible = combinations(payload.components || {}).filter((r) =>
    d.eligible(r, user, limit),
  );
  const choices = m.ranked(eligible, user, {
    goal: payload.goal ?? "pantry",
    servings,
  });
  if (!choices.length)
    throw new d.InputError(
      "No bowls match all your choices. Try more time or clear an ingredient.",
      422,
    );
  return choices.slice(0, 3).map((x) => m.explain(x.recipe, user, servings));
}
module.exports = {
  options,
  slots,
  bowl,
  combinations,
  variants,
  resolve,
  withKitchen,
  remember,
  preview,
  suggest,
};
