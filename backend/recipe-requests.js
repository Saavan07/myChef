// Recognize only requests we can satisfy with measured recipes. A missing
// substitution must never silently turn into an unrelated dinner.
const d = require("./meal-domain");
const m = require("./market");
const s = require("./recipe-studio");
const requests = require("./kitchen-requests");
const answer = (message) => ({ action: "answer", message, recipes: [] });
const supported = (name) =>
  !!m.food(name) ||
  Object.hasOwn(d.families, name) ||
  Object.hasOwn(d.exclusionGroups, name);
const term = (name) => d.normalizeName(name.replace(/^(the|my|some) /, ""));
function hasFood(item, name) {
  return (
    d.ingredientMatches(item.name, name) ||
    (Object.hasOwn(d.exclusionGroups, name) &&
      d.exclusionGroups[name].some((tag) => item.allergens?.includes(tag)))
  );
}
function present(dish, name) {
  return dish.ingredients.some((i) => hasFood(i, name));
}

function reviewed(
  proposals,
  { target, current, user, plan, all, history },
  { goal, limit, servings, message },
) {
  const candidates = proposals.filter(
    (r) => r.id !== current?.id && d.eligible(r, user, limit),
  );
  const options = target
    ? m.replacementOptions(user, plan, target, all)
    : { store: plan?.store };
  const ranked = m
    .ranked(candidates, user, {
      ...options,
      goal,
      history,
      servings,
      max_minutes: limit,
    })
    .slice(0, 3);
  if (!ranked.length)
    return answer(
      "I couldn't match those ingredients, time and dietary settings. Try a different ingredient or check the recipe studio. Nothing changed.",
    );
  const ideas = ranked.map(({ recipe, reasons, facts }) => ({
    id: recipe.id,
    dish: m.explain(recipe, user, servings, options.store),
    reasons,
    missing_cents: facts.missing_cents,
    servings,
  }));
  if (!target) return { action: "suggest", recipes: ideas, message };
  const extended = [
    ...all,
    ...ranked
      .map((x) => x.recipe)
      .filter((r) => !all.some((a) => a.id === r.id)),
  ];
  return requests.stamp(
    {
      action: "swap",
      message:
        message +
        " Review the list before changing " +
        target.date +
        " and any linked leftovers.",
      entry_id: target.id,
      version: plan.version,
      recipes: requests.previewChanges(user, plan, target, ideas, extended),
    },
    user,
    plan,
  );
}

function substitution(input, ctx) {
  const { current, target, plan, all } = ctx;
  if (
    /^(?:please )?(?:swap|replace|change|switch) (?:for|with|to)\b/.test(input)
  )
    return null;
  const m1 = input.match(
    /^(?:please )?(?:swap|replace|change|switch) (.+?) (?:for|with|to) (.+)$/,
  );
  const m2 = input.match(
    /^(?:please )?(?:use|substitute) (.+?) (?:instead of|for) (.+)$/,
  );
  const invalid = () =>
    answer(
      'I can only change ingredients with an available recipe variation. Try "Replace black beans with pinto beans on Monday" or choose another dinner.',
    );
  if (!m1 && !m2)
    return /\b(instead of|substitute)\b/.test(input) ? invalid() : null;
  const from = term(m1 ? m1[1] : m2[2]),
    to = term(m1 ? m1[2] : m2[1]);
  if (
    !supported(from) &&
    !m2 &&
    /^(?:a |the |my )?(?:dinner|meal|it|this|tonight|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)(?:'s dinner)?$/.test(
      from,
    )
  )
    return null;
  if (!supported(from) || !supported(to) || from === to || !target || !current)
    return invalid();
  if (!present(current, from))
    return answer(
      "That dinner doesn't list " +
        from +
        ". Open its recipe to check your options.",
    );
  let variations = [];
  if (current.components) {
    // Vary one slot only. Some pairs (such as carrots and bell peppers)
    // travel together, so the full list of changes is always previewed.
    for (const key of s.slots) {
      const slot = s.options[key].find((v) => v.id === current.components[key]);
      if (!slot.ingredients.some((i) => d.ingredientMatches(i, from))) continue;
      for (const option of s.options[key]) {
        if (!option.ingredients.some((i) => d.ingredientMatches(i, to)))
          continue;
        variations.push(s.bowl({ ...current.components, [key]: option.id }));
      }
    }
  } else if (current.substitution) {
    if (current.substitution.from === to && current.substitution.to === from)
      variations = [s.resolve(current.substitution.original, all)];
  } else {
    variations = s
      .variants(all)
      .filter(
        (r) =>
          r.substitution.original === current.id &&
          r.substitution.from === from &&
          r.substitution.to === to,
      );
  }
  const proposals = variations.filter(
    (r) => !present(r, from) && present(r, to),
  );
  if (!proposals.length) return invalid();
  return reviewed(proposals, ctx, {
    servings: target.servings,
    limit: plan.max_minutes,
    goal: "pantry",
    message:
      "Use " +
      to +
      " in place of " +
      from +
      " in " +
      current.name +
      "? Check the updated steps and quantities.",
  });
}

function compose(input, ctx) {
  const { target, plan, user, all } = ctx;
  const invalid = () =>
    answer(
      'Try "Make a high protein bowl with tofu and spinach in 30 minutes". Choose ingredients from the recipe studio.',
    );
  let line = input
    .replace(/^(?:please )?(?:(?:can|could|would) you )?/, "")
    .replace(
      /^(?:(?:build|make|find|create|suggest|show|give|design|cook|prepare) (?:me )?|i want |i'd like )/,
      "",
    )
    .replace(
      /^(?:swap|change|replace|switch) (?:it |dinner |the meal )?(?:with|for|to) /,
      "",
    )
    .replace(/\bhigh-protein\b/g, "high protein")
    .replace(/\bgluten free\b/g, "gluten-free");
  const speed = line.match(
    /\b(under |less than |in |within |up to |at most )?(\d{1,3})[ -]?(?:minutes?|mins?)\b/,
  );
  let limit = target ? plan.max_minutes : 45;
  if (speed) {
    const requested =
      Number(speed[2]) - Number(["under ", "less than "].includes(speed[1]));
    if (requested < 10 || requested > 120) return invalid();
    limit = target ? Math.min(limit, requested) : requested;
    line = line.replace(speed[0], " ");
  }
  const goal = /\bhigh protein\b/.test(line)
    ? "protein"
    : /\b(?:quick|fast)\b/.test(line)
      ? "quick"
      : /\b(?:budget|cheap|affordable)\b/.test(line)
        ? "budget"
        : "pantry";
  const diets = d.diets.filter((name) =>
    (" " + line + " ").includes(" " + name + " "),
  );
  for (const diet of diets) line = line.replace(diet, " ");
  line = line
    .replace(
      /\b(?:a|an|some|high protein|quick|fast|cheap|budget|affordable|please|dinner|recipe|ideas?|bowls?)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  const excluded = [];
  for (const match of line.matchAll(
    /\b(?:no|without|avoid|excluding) (.+?)(?= and (?:no|without|avoid|excluding) | using | with |$)/g,
  )) {
    for (const item of match[1].split(/ and | or |, */)) {
      const name = term(item);
      if (!supported(name)) return invalid();
      excluded.push(name);
    }
    line = line.replace(match[0], " ");
  }
  line = line
    .replace(/\b(?:using|with|use|and|from|my pantry|my|the)\b/g, " ")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const components = {};
  const aliases = {
    chickpeas: ["chickpea"],
    beans: ["black bean"],
    noodles: ["rice noodle"],
    carrot: ["carrots", "bell peppers"],
    cucumber: ["tomatoes", "cucumbers"],
    sesame: ["sesame seed"],
    peanut: ["peanuts"],
    chicken: ["chicken breasts"],
  };
  const options = s.slots
    .flatMap((slot) =>
      s.options[slot].flatMap((o) =>
        [
          ...new Set([
            o.name.toLowerCase(),
            o.id,
            ...o.ingredients.filter((name) => name !== "olive oil"),
            ...(aliases[o.id] || []),
          ]),
        ].map((word) => ({ slot, id: o.id, word })),
      ),
    )
    .sort((a, b) => b.word.length - a.word.length);
  while (line.length) {
    const found = options.find((o) => (line + " ").startsWith(o.word + " "));
    if (
      !found ||
      (components[found.slot] && components[found.slot] !== found.id)
    )
      return invalid();
    components[found.slot] = found.id;
    line = line.slice(found.word.length).trim();
  }
  const prefs = d.preferences(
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
  const servings = target?.servings || plan?.servings || 2;
  return reviewed(
    s.combinations(components),
    { ...ctx, user: { ...user, ...prefs } },
    {
      goal,
      limit,
      servings,
      message:
        "I matched the ingredients to a measured bowl. Costs cover " +
        servings +
        (servings === 1 ? " serving." : " servings.") +
        " Open a recipe for the quantities and steps.",
    },
  );
}
function recipeRequest(input, ctx) {
  const line = input
    .replace(
      /\b(?:(?:on|for|in) )?(?:today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)(?:'s)?\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  // A dish already named in the catalog still goes through the regular search.
  if (
    /\bbowls?\b/.test(line) &&
    !ctx.all.some((r) => line.includes(r.name.toLowerCase()))
  )
    return compose(line, ctx);
  return substitution(line, ctx);
}
module.exports = { recipeRequest };
