const { randomUUID } = require("node:crypto");
const { getPool } = require("./db");
const auth = require("./auth");
const d = require("./meal-domain");
const k = require("./kitchen-domain");

const m = require("./market");
const studio = require("./recipe-studio");
const journal = require("./journal");
const core = require("./kitchen-core");
const { cooking } = core;
const fields = [
  "kitchen",
  "dietary_preferences",
  "dietary_restrictions",
  "pantry",
  "favorites",
  "shopping_list_items",
  "meal_plans",
  "meal_history",
];
function parse(value) {
  return typeof value === "string" ? JSON.parse(value) : value || [];
}
function mapUser(row) {
  const user = { id: row.id, username: row.username };
  for (const field of fields) user[field] = parse(row[field]);
  user.kitchen = {
    recipes: [],
    prices: [],
    ...(row.kitchen ? parse(row.kitchen) : {}),
  };
  user.pantry = user.pantry.map((item, index) =>
    typeof item === "string"
      ? { id: `legacy-${index}`, name: item, quantity: null, unit: "count" }
      : item,
  );
  user.shopping_list_items = user.shopping_list_items.map((item) => ({
    ...item,
    unit: d.normalizeUnit(item.unit),
  }));
  return user;
}
function mapRecipe(row) {
  return {
    ...row,
    ingredients: parse(row.ingredients),
    steps: parse(row.steps),
    dietary_tags: parse(row.dietary_tags),
    base_servings: row.base_servings,
  };
}
async function recipes(db = getPool(), user) {
  const [rows] = await db.query("SELECT * FROM recipes ORDER BY id");
  return studio.withKitchen(rows.map(mapRecipe), user);
}
async function readUser(id, db = getPool(), lock = false) {
  const [rows] = await db.execute(
    `SELECT * FROM users WHERE id = ?${lock ? " FOR UPDATE" : ""}`,
    [id],
  );
  if (!rows.length) throw new d.InputError("Account not found.", 404);
  return mapUser(rows[0]);
}
async function mutate(id, changedFields, operation) {
  const db = await getPool().getConnection();
  try {
    await db.beginTransaction();
    const user = await readUser(id, db, true);
    const result = await operation(user, db);
    if (changedFields.some((field) => !fields.includes(field)))
      throw new Error("Invalid update field");
    await db.execute(
      `UPDATE users SET ${changedFields.map((field) => `${field} = ?`).join(", ")} WHERE id = ?`,
      [...changedFields.map((field) => JSON.stringify(user[field])), id],
    );
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}
function installUserRoutes(app, { assistant } = {}) {
  app.post("/register", auth.limitAuthentication, async (req, res) => {
    const { username, password } = require("./account-routes").credentials(
      req.body,
    );
    const id = randomUUID();
    try {
      await getPool().execute(
        `INSERT INTO users (id, username, password, dietary_preferences, dietary_restrictions, pantry, favorites, shopping_list_items, meal_plans, meal_history) VALUES (?, ?, ?, '[]', '[]', '[]', '[]', '[]', '[]', '[]')`,
        [id, username, await auth.hashPassword(password)],
      );
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY")
        throw new d.InputError("That username is already taken.", 409);
      throw error;
    }
    await auth.createSession(req, res, id);
    res.status(201).json({ user_id: id, username });
  });
  app.post("/login", auth.limitAuthentication, async (req, res) => {
    const username = d.text(req.body?.username, "Username", 40);
    const password = req.body?.password;
    if (typeof password !== "string" || password.length > 128)
      throw new d.InputError("Enter a valid password.");
    const [rows] = await getPool().execute(
      "SELECT id, username, password FROM users WHERE username = ?",
      [username],
    );
    const user = rows[0];
    // Use the same expensive verification even when the username does not exist.
    const placeholder =
      "scrypt$32768$8$3$" + "0".repeat(32) + "$" + "0".repeat(128);
    const valid = await auth.verifyPassword(
      password,
      user?.password || placeholder,
    );
    if (!user || !valid)
      throw new d.InputError("Username or password is incorrect.", 401);
    await auth.createSession(req, res, user.id);
    res.json({ user_id: user.id, username: user.username });
  });
  app.get("/session/current", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const account = await auth.session(req);
    res.json(
      account
        ? {
            user_id: account.id,
            username: account.username,
            guest: account.guest,
          }
        : null,
    );
  });
  app.get("/session", auth.authenticate, (req, res) =>
    res.json({
      user_id: req.account.id,
      username: req.account.username,
      guest: req.account.guest,
    }),
  );
  app.post("/logout", async (req, res) => {
    await auth.revokeSession(req, res);
    res.json({ message: "Signed out." });
  });
  app.use("/users/:userId", auth.authenticate, auth.owner);

  app.get("/recipes", async (req, res) => {
    const all = await recipes();
    res.json(
      req.query.tag
        ? all.filter((r) => r.dietary_tags.includes(req.query.tag))
        : all,
    );
  });
  app.get("/recipes/:recipeId", async (req, res) => {
    const recipe = (await recipes()).find((r) => r.id === req.params.recipeId);
    if (!recipe) throw new d.InputError("Recipe not found.", 404);
    res.json(recipe);
  });
  app.get("/dietary-options", async (_req, res) =>
    res.json(core.dietaryOptions(await recipes())),
  );
  app.get("/users/:userId/preferences", async (req, res) => {
    const user = await readUser(req.account.id);
    res.json({
      dietary_preferences: user.dietary_preferences,
      dietary_restrictions: user.dietary_restrictions,
    });
  });
  app.post("/users/:userId/preferences", async (req, res) => {
    const settings = d.preferences(req.body || {}, await recipes());
    res.json(
      await mutate(
        req.account.id,
        ["dietary_preferences", "dietary_restrictions"],
        (user) => {
          Object.assign(user, settings);
          return settings;
        },
      ),
    );
  });
  app.get("/users/:userId/pantry", async (req, res) =>
    res.json(k.pantryResult(await readUser(req.account.id))),
  );
  app.post("/users/:userId/pantry", async (req, res) => {
    const item = d.ingredient(req.body);
    res.json(
      await mutate(req.account.id, ["pantry"], (user) => {
        if (req.body?.pantry_revision !== undefined)
          k.checkPantry(user, req.body.pantry_revision);
        user.pantry = d.addPantry(user.pantry, item);
        if (
          user.pantry.length > 200 ||
          user.pantry.some((p) => p.quantity > 100000)
        )
          throw new d.InputError(
            "Your pantry is full. Remove unused entries first.",
          );
        return k.pantryResult(user);
      }),
    );
  });
  app.patch("/users/:userId/pantry/:itemId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["pantry"], (user) =>
        k.setPantryAmount(user, req.params.itemId, req.body || {}),
      ),
    ),
  );
  app.delete("/users/:userId/pantry/:itemId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["pantry"], (user) => {
        user.pantry = user.pantry.filter((i) => i.id !== req.params.itemId);
        return k.pantryResult(user);
      }),
    ),
  );
  app.get("/users/:userId/favorites", async (req, res) => {
    const user = await readUser(req.account.id);
    res.json(
      (await recipes(getPool(), user)).filter((r) =>
        user.favorites.includes(r.id),
      ),
    );
  });
  app.post("/users/:userId/favorites/:recipeId", async (req, res) => {
    res.json(
      await mutate(req.account.id, ["favorites"], async (user, db) => {
        const recipe = (await recipes(db, user)).find(
          (r) => r.id === req.params.recipeId,
        );
        if (!recipe) throw new d.InputError("Recipe not found.", 404);
        if (!d.matchesDiet(recipe, user))
          throw new d.InputError(
            "This recipe conflicts with your dietary settings.",
            422,
          );
        user.favorites = [...new Set([...user.favorites, req.params.recipeId])];
        return { favorites: user.favorites };
      }),
    );
  });
  app.delete("/users/:userId/favorites/:recipeId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["favorites"], (user) => {
        user.favorites = user.favorites.filter(
          (id) => id !== req.params.recipeId,
        );
        return { favorites: user.favorites };
      }),
    ),
  );
  app.get("/users/:userId/shopping-list/manual", async (req, res) =>
    res.json({ items: (await readUser(req.account.id)).shopping_list_items }),
  );
  app.post("/users/:userId/shopping-list/manual", async (req, res) => {
    const item = { ...d.ingredient(req.body), id: randomUUID() };
    res.json(
      await mutate(req.account.id, ["shopping_list_items"], (user) => {
        if (user.shopping_list_items.length >= 100)
          throw new d.InputError(
            "Remove some extra shopping items before adding more.",
          );
        user.shopping_list_items.push(item);
        return { item };
      }),
    );
  });
  app.delete("/users/:userId/shopping-list/manual/:itemId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["shopping_list_items"], (user) => {
        user.shopping_list_items = user.shopping_list_items.filter(
          (i) => i.id !== req.params.itemId,
        );
        return { items: user.shopping_list_items };
      }),
    ),
  );
  app.post("/users/:userId/meal-plan/generate", async (req, res) => {
    res.json(
      await mutate(
        req.account.id,
        ["meal_plans", "meal_history"],
        async (user, db) => {
          if (user.meal_plans.length >= 100)
            throw new d.InputError(
              "You have reached 100 saved plans. Remove an old plan before creating another.",
            );
          const plan = m.generate(
            req.body || {},
            user,
            await recipes(db, user),
            await journal.history(user, db),
          );
          user.meal_plans.push(plan);
          user.meal_history = [...user.meal_history, ...plan.recipe_ids].slice(
            -700,
          );
          return plan;
        },
      ),
    );
  });
  app.get("/users/:userId/meal-plans", async (req, res) =>
    res.json((await readUser(req.account.id)).meal_plans),
  );
  app.delete("/users/:userId/meal-plans/:planId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["meal_plans"], async (user, db) => {
        const plan = user.meal_plans.find((p) => p.id === req.params.planId);
        if (!plan) throw new d.InputError("Plan not found.", 404);
        if (req.body?.version !== undefined)
          d.checkVersion(plan, req.body.version);
        await journal.archive(user, plan, db);
        user.meal_plans = user.meal_plans.filter(
          (p) => p.id !== req.params.planId,
        );
        return { message: "Plan removed." };
      }),
    ),
  );
  for (const auto of [false, true])
    app.post(
      `/users/:userId/meal-plans/:planId/${auto ? "swap-auto" : "swap"}`,
      async (req, res) =>
        res.json(
          await mutate(req.account.id, ["meal_plans"], async (user, db) =>
            d.swapPlan(
              d.planFrom(user, req.params.planId),
              req.body || {},
              user,
              await recipes(db, user),
              auto,
            ),
          ),
        ),
    );
  app.patch("/users/:userId/meal-plans/:planId", async (req, res) =>
    res.json(
      await mutate(req.account.id, ["meal_plans"], async (user, db) => {
        const plan = d.planFrom(user, req.params.planId);
        return core.editPlan(
          user,
          plan,
          req.body || {},
          req.body?.action === "replan" ? await recipes(db, user) : [],
          req.body?.action === "replan" ? await journal.history(user, db) : [],
        );
      }),
    ),
  );
  app.get("/users/:userId/meal-plans/:planId/candidates", async (req, res) => {
    const user = await readUser(req.account.id);
    const plan = d.planFrom(user, req.params.planId);
    res.json(
      d.matchingRecipes(await recipes(getPool(), user), user, plan.max_minutes),
    );
  });
  app.get(
    "/users/:userId/meal-plans/:planId/shopping-list",
    async (req, res) => {
      const user = await readUser(req.account.id);
      const plan = d.planFrom(user, req.params.planId);
      const all = await recipes(getPool(), user);
      d.preferences(user, all);
      const warnings = k
        .remainingEntries(plan)
        .filter((e) => e.kind === "cook")
        .filter(
          (e) =>
            !d.eligible(
              all.find((r) => r.id === e.recipe_id) || { ingredients: [] },
              user,
              plan.max_minutes,
            ),
        )
        .map(
          (e) =>
            `${e.date}: this saved dinner no longer matches your settings. Swap it before using this list.`,
        );
      res.json({
        ...(warnings.length
          ? { shopping_list_items: [], already_have_items: [] }
          : d.shoppingList(plan, all, user.pantry, user.shopping_list_items)),
        warnings,
        pantry_revision: k.pantryRevision(user.pantry),
      });
    },
  );
  app.patch(
    "/users/:userId/meal-plans/:planId/shopping-list",
    async (req, res) =>
      res.json(
        await mutate(req.account.id, ["meal_plans"], async (user, db) => {
          const plan = d.planFrom(user, req.params.planId);
          return core.tick(user, plan, req.body || {}, await recipes(db, user));
        }),
      ),
  );
  app.post("/users/:userId/meal-plans/:planId/purchases", async (req, res) =>
    res.json(
      await mutate(
        req.account.id,
        ["pantry", "shopping_list_items", "meal_plans"],
        async (user, db) =>
          k.recordPurchases(
            user,
            d.planFrom(user, req.params.planId),
            req.body || {},
            await recipes(db, user),
          ),
      ),
    ),
  );
  app.post(
    "/users/:userId/meal-plans/:planId/cooking/:entryId/finish",
    async (req, res) =>
      res.json(
        await mutate(
          req.account.id,
          ["pantry", "meal_plans"],
          async (user, db) =>
            k.finishDinner(
              user,
              d.planFrom(user, req.params.planId),
              req.params.entryId,
              req.body || {},
              await recipes(db, user),
            ),
        ),
      ),
  );
  app.delete(
    "/users/:userId/meal-plans/:planId/cooking/:entryId/finish",
    async (req, res) =>
      res.json(
        await mutate(
          req.account.id,
          ["pantry", "meal_plans"],
          async (user, db) => {
            const result = k.undoDinner(
              user,
              d.planFrom(user, req.params.planId),
              req.params.entryId,
              req.body || {},
            );
            await db.execute(
              "DELETE FROM kitchen_shares WHERE entry_id=? AND owner_id=?",
              [req.params.entryId, user.id],
            );
            await db.execute(
              "DELETE FROM meal_photos WHERE entry_id=? AND user_id=?",
              [req.params.entryId, user.id],
            );
            return result;
          },
        ),
      ),
  );
  app.patch(
    "/users/:userId/meal-plans/:planId/cooking/:entryId/feedback",
    async (req, res) =>
      res.json(
        await mutate(req.account.id, ["meal_plans"], (user) => {
          const plan = d.planFrom(user, req.params.planId);
          return core.updateNotes(plan, req.params.entryId, req.body || {});
        }),
      ),
  );
  app.get(
    "/users/:userId/meal-plans/:planId/cooking/:entryId",
    async (req, res) => {
      const user = await readUser(req.account.id);
      const plan = d.planFrom(user, req.params.planId);
      res.json(
        cooking(plan, req.params.entryId, await recipes(getPool(), user), user),
      );
    },
  );
  app.patch(
    "/users/:userId/meal-plans/:planId/cooking/:entryId",
    async (req, res) =>
      res.json(
        await mutate(req.account.id, ["meal_plans"], async (user, db) => {
          const plan = d.planFrom(user, req.params.planId);
          return core.advance(
            user,
            plan,
            req.params.entryId,
            req.body || {},
            await recipes(db, user),
          );
        }),
      ),
  );
  const services = { readUser, recipes, mutate, cooking, assistant };
  require("./kitchen-routes").install(app, services);
  require("./circle-routes").install(app, services);
  require("./account-routes").install(app, services);
  require("./assistant-routes").installAssistantRoutes(
    app,
    { readUser, recipes, mutate },
    assistant,
  );
}
module.exports = { installUserRoutes, readUser, recipes, mutate };
