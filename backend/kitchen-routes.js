const { randomUUID } = require("node:crypto");
const express = require("express");
const sharp = require("sharp");
const { getPool } = require("./db");
const { throttle } = require("./auth");
const d = require("./meal-domain");
const k = require("./kitchen-domain");
const m = require("./market");
const s = require("./recipe-studio");
const j = require("./journal");
const { shopping } = require("./assistant-domain");
const { feed } = require("./circle-routes");
const provider = require("./assistant-provider");

function shop(plan, user, all) {
  const list = shopping(user, plan, all);
  const prices = user.kitchen.prices;
  const stores = [...new Set(prices.map((i) => i.store))];
  const active = m.quote(list.shopping_list_items, prices, plan.store);
  const comparisons = stores.map((store) => {
    const { items, ...summary } = m.quote(
      list.shopping_list_items,
      prices,
      store,
    );
    return summary;
  });
  const { items, ...estimate } = active;
  return { ...list, shopping_list_items: items, comparisons, estimate };
}

async function photo(bytes) {
  if (
    !Buffer.isBuffer(bytes) ||
    !(
      bytes.subarray(0, 3).toString("hex") === "ffd8ff" ||
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
      (bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP")
    )
  )
    throw new d.InputError("Choose a JPEG, WebP or PNG photo.");
  try {
    const source = sharp(bytes, {
      limitInputPixels: 25000000,
      failOn: "error",
    });
    const info = await source.metadata();
    if (!["jpeg", "webp", "png"].includes(info.format) || info.pages > 1)
      throw new Error("Unsupported image");
    return await source
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 83 })
      .toBuffer();
  } catch {
    throw new d.InputError(
      "Use a still JPEG, WebP or PNG photo up to 25 megapixels and 5 MB.",
    );
  }
}

function install(app, { readUser, recipes, mutate, assistant = provider }) {
  const base = "/users/:userId";
  app.get("/catalog", async (_req, res) => {
    const all = await recipes();
    const guest = { pantry: [], favorites: [], kitchen: { prices: [] } };
    res.json({
      recipes: all.map((r) => m.explain(r, guest)),
      options: s.options,
      cuisines: [...Object.keys(m.cuisines), "Everyday"],
      units: Object.keys(d.units),
    });
  });
  app.get(base + "/kitchen", async (req, res) => {
    const db = getPool();
    const user = await readUser(req.account.id, db);
    const all = await recipes(db, user);
    const plans = user.meal_plans.filter((p) => p.entries);
    const plan = plans.find((p) => p.id === req.query.plan) || plans.at(-1);
    const events = await j.history(user, db);
    const prices = user.kitchen.prices;
    const eligible = m.ranked(
      all.filter((r) => d.eligible(r, user)),
      user,
      {
        servings: plan?.servings || 1,
        goal: plan?.goal || "balanced",
        recent: events.map((r) => r.recipe_id),
        cuisines: plan?.cuisines,
        store: plan?.store,
      },
    );
    let list = null;
    if (plan) {
      try {
        d.preferences(user, all);
        list = shop(plan, user, all);
      } catch (error) {
        if (!(error instanceof d.InputError)) throw error;
        list = {
          warnings: [error.message],
          already_have_items: [],
          shopping_list_items: [],
          comparisons: [],
          estimate: null,
        };
      }
    }
    const [usage] = await db.execute(
      "SELECT model,SUM(requests) AS requests,SUM(measured) AS measured,SUM(input_tokens) AS input_tokens,SUM(output_tokens) AS output_tokens FROM assistant_usage WHERE user_id=? AND day>=DATE_SUB(UTC_DATE(),INTERVAL 29 DAY) GROUP BY model",
      [user.id],
    );
    const circle = req.account.guest
      ? { people: [], items: [] }
      : await feed(user.id);
    const shared = new Set(
      circle.items.flatMap((x) =>
        x.body.recipe_id ? [x.body.recipe_id] : x.body.plan?.recipe_ids || [],
      ),
    );
    for (const id of shared)
      if (!all.some((r) => r.id === id))
        all.push({ ...s.resolve(id, all), shared_only: true });
    res.json({
      user_id: user.id,
      username: user.username,
      guest: req.account.guest,
      dietary_preferences: user.dietary_preferences,
      dietary_restrictions: user.dietary_restrictions,
      ...k.pantryResult(user),
      favorites: user.favorites,
      manual: user.shopping_list_items,
      prices,
      recipes: all.map((r) =>
        m.explain(r, user, plan?.servings || 1, plan?.store),
      ),
      variants: s
        .variants(all)
        .filter((r) => d.eligible(r, user))
        .map((r) => m.explain(r, user, plan?.servings || 1, plan?.store)),
      recommendations: eligible
        .slice(0, 10)
        .map((x) => ({ id: x.recipe.id, reasons: x.reasons })),
      plans: plans.map((p) => ({
        id: p.id,
        start_date: p.start_date,
        servings: p.servings,
        count: p.entries.length,
        completed: Object.keys(p.completions || {}).length,
      })),
      legacy: user.meal_plans
        .filter((p) => !p.entries)
        .map((p) => ({ id: p.id, count: p.recipe_ids?.length || 0 })),
      plan: plan || null,
      list,
      history: events,
      circle,
      usage: usage.map((row) => ({
        model: row.model,
        requests: Number(row.requests),
        measured: Number(row.measured),
        input_tokens: Number(row.input_tokens),
        output_tokens: Number(row.output_tokens),
      })),
      assistant: !req.account.guest && assistant.configured(),
      stores: !req.account.guest && Boolean(process.env.GOOGLE_MAPS_API_KEY),
    });
  });
  app.get(base + "/history", async (req, res) =>
    res.json(await j.history(await readUser(req.account.id), getPool())),
  );
  app.post(base + "/history/:entryId/again", async (req, res) => {
    const payload = req.body || {};
    d.dateString(payload.local_date);
    res.json(
      await mutate(req.account.id, ["meal_plans"], async (user, db) => {
        const event = (await j.history(user, db)).find(
          (r) => r.entry_id === req.params.entryId,
        );
        if (!event) throw new d.InputError("Cooking record not found.", 404);
        const all = await recipes(db, user),
          recipe = s.resolve(event.recipe_id, all);
        if (payload.plan_id) return j.destination(user, payload, recipe, all);
        if (user.meal_plans.length >= 100)
          throw new d.InputError(
            "Remove an old plan before creating another.",
            409,
          );
        if (!payload.start_date || payload.start_date < payload.local_date)
          throw new d.InputError("Choose today or a later date.", 422);
        const plan = m.generate(
          {
            start_date: payload.start_date,
            servings: payload.servings,
            max_minutes: payload.max_minutes ?? 120,
            days: 1,
            leftovers: false,
            recipe_id: recipe.id,
          },
          user,
          all,
        );
        user.meal_plans.push(plan);
        return plan;
      }),
    );
  });
  app.delete(base + "/history/:entryId", async (req, res) => {
    const id = req.params.entryId;
    res.json(
      await mutate(req.account.id, ["kitchen"], async (user, db) => {
        const [result] = await db.execute(
          "DELETE FROM meal_archive WHERE entry_id=? AND user_id=?",
          [id, user.id],
        );
        if (!result.affectedRows)
          throw new d.InputError(
            "Undo this dinner in its original plan first, or choose an archived record.",
            409,
          );
        await db.execute(
          "DELETE FROM meal_photos WHERE entry_id=? AND user_id=?",
          [id, user.id],
        );
        await db.execute(
          "DELETE FROM kitchen_shares WHERE entry_id=? AND owner_id=?",
          [id, user.id],
        );
        return { removed: true };
      }),
    );
  });
  const photoPath = base + "/history/:entryId/photo";
  app.get(photoPath, async (req, res) => {
    const [[p]] = await getPool().execute(
      "SELECT photo FROM meal_photos WHERE entry_id=? AND user_id=?",
      [req.params.entryId, req.account.id],
    );
    if (!p) throw new d.InputError("Photo not found.", 404);
    res.type("image/jpeg").send(p.photo);
  });
  async function changePhoto(req, res) {
    const id = req.params.entryId;
    const image = req.method === "PUT" ? await photo(req.body) : null;
    res.json(
      await mutate(req.account.id, ["kitchen"], async (user, db) => {
        if (!(await j.history(user, db)).some((e) => e.entry_id === id))
          throw new d.InputError("Cooking record not found.", 404);
        const [[count]] = await db.execute(
          "SELECT COUNT(*) AS total FROM meal_photos WHERE user_id=? AND entry_id<>?",
          [user.id, id],
        );
        if (image && count.total >= (req.account.guest ? 3 : 100))
          throw new d.InputError(
            "Remove an older photo before adding another.",
            409,
          );
        // Replacing a photo never grants previous recipients access to its replacement.
        await db.execute(
          "UPDATE kitchen_shares SET body=JSON_REMOVE(body,'$.photo') WHERE owner_id=? AND entry_id=?",
          [user.id, id],
        );
        await db.execute(
          "DELETE FROM meal_photos WHERE user_id=? AND entry_id=?",
          [user.id, id],
        );
        const revision = image ? randomUUID() : null;
        if (image)
          await db.execute(
            "INSERT INTO meal_photos(entry_id,user_id,revision,photo) VALUES(?,?,?,?)",
            [id, user.id, revision, image],
          );
        return { photo: revision };
      }),
    );
  }
  app.put(
    photoPath,
    throttle("photos", 15, 5, (r) => r.account.id),
    express.raw({
      type: ["image/jpeg", "image/png", "image/webp"],
      limit: "5mb",
    }),
    changePhoto,
  );
  app.delete(photoPath, changePhoto);
  app.post(base + "/price-book", async (req, res) => {
    const obs = m.observation(req.body || {});
    res.json(
      await mutate(req.account.id, ["kitchen"], (user) => {
        const prices = user.kitchen.prices.filter(
          (p) =>
            p.store !== obs.store ||
            d.ingredientKey(p) !== d.ingredientKey(obs),
        );
        if (
          prices.length >= 300 ||
          new Set([...prices, obs].map((i) => i.store)).size > 12
        )
          throw new d.InputError(
            "Your price book holds 300 observations across 12 stores.",
          );
        const record = { ...obs, id: randomUUID() };
        user.kitchen.prices = [record, ...prices];
        return record;
      }),
    );
  });
  app.delete(base + "/price-book/:id", async (req, res) => {
    res.json(
      await mutate(req.account.id, ["kitchen"], (user) => {
        user.kitchen.prices = user.kitchen.prices.filter(
          (x) => x.id !== req.params.id,
        );
        return { removed: true };
      }),
    );
  });
  app.post(
    base + "/studio/suggest",
    throttle("studio", 50, 1, (r) => r.account.id),
    async (req, res) => {
      const user = await readUser(req.account.id);
      res.json(s.suggest(req.body || {}, user, await recipes(undefined, user)));
    },
  );
  app.post(base + "/studio/preview", async (req, res) => {
    const user = await readUser(req.account.id);
    res.json(s.preview(req.body || {}, user, await recipes(undefined, user)));
  });
  app.post(base + "/studio/save", async (req, res) => {
    const payload = req.body || {};
    res.json(
      await mutate(
        req.account.id,
        ["kitchen", "favorites", "meal_plans"],
        async (user, db) => {
          const all = await recipes(db, user);
          const recipe = s.preview(payload, user, all);
          s.remember(user, recipe);
          if (payload.plan_id) {
            if (!all.some((r) => r.id === recipe.id)) all.push(recipe);
            j.destination(user, payload, recipe, all);
          } else user.favorites = [...new Set([...user.favorites, recipe.id])];
          return { recipe_id: recipe.id };
        },
      ),
    );
  });
  app.delete(base + "/studio/:id", async (req, res) => {
    res.json(
      await mutate(
        req.account.id,
        ["kitchen", "favorites"],
        async (user, db) => {
          const id = req.params.id;
          if (
            user.meal_plans.some((p) => p.recipe_ids?.includes(id)) ||
            (await j.history(user, db)).some((e) => e.recipe_id === id)
          )
            throw new d.InputError(
              "A plan or journal entry still uses this recipe.",
              409,
            );
          user.kitchen.recipes = user.kitchen.recipes.filter((x) => x !== id);
          user.favorites = user.favorites.filter((x) => x !== id);
          return { removed: true };
        },
      ),
    );
  });
  require("./companion").install(app, { readUser, recipes, assistant });
}
module.exports = { install, photo, shop };
