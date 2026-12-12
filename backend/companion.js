const d = require("./meal-domain");
const { history } = require("./journal");
const { getPool } = require("./db");
const { confirm } = require("./kitchen-requests");
const s = require("./recipe-studio");
const provider = require("./assistant-provider");
const { member } = require("./account-routes");
const { throttle } = require("./auth");
const { reserve } = require("./usage");

const { local } = require("./local-helper");

function install(app, { readUser, recipes, mutate, assistant = provider }) {
  const base = "/users/:userId";
  app.post(
    base + "/companion",
    throttle("companion", 50, 1, (r) => r.account.id),
    async (req, res) => {
      const user = await readUser(req.account.id);
      const plan = req.body?.plan_id
        ? d.planFrom(user, req.body.plan_id)
        : null;
      res.json(
        local(
          req.body || {},
          user,
          plan,
          await recipes(undefined, user),
          await history(user, getPool()),
        ),
      );
    },
  );
  app.post(
    base + "/companion/apply",
    throttle("helper-confirm", 40, 1, (r) => r.account.id),
    async (req, res) => {
      res.json(
        await mutate(
          req.account.id,
          ["kitchen", "meal_plans", "shopping_list_items"],
          async (user, db) =>
            confirm(
              req.body || {},
              user,
              await recipes(db, user),
              await history(user, db),
              local,
            ),
        ),
      );
    },
  );
  app.post(
    base + "/studio/compose",
    member,
    throttle("compose", 6, 1, (r) => r.account.id),
    async (req, res) => {
      const user = await readUser(req.account.id);
      if (!assistant.configured() || !assistant.compose)
        throw new d.InputError(
          "AI is off. Build a bowl with the local ingredient picker.",
          503,
        );
      const request = d.text(req.body?.message, "Recipe idea", 400);
      const all = await recipes(undefined, user);
      const payload = { ...req.body, components: {} };
      const suggestions = s.suggest(payload, user, all);
      const context = {
        options: s.options,
        diets: user.dietary_preferences,
        exclusions: user.dietary_restrictions,
        pantry: user.pantry.map((p) => p.name),
        minutes: payload.max_minutes ?? 30,
        suggestions: suggestions.map((r) => r.components),
      };
      const selected = await assistant.compose(
        context,
        request,
        await reserve(user.id, "bowl", assistant !== provider),
      );
      if (!selected?.possible)
        throw new d.InputError(
          "That request doesn't fit the available ingredients. Try changing your selections.",
          422,
        );
      const current = await readUser(user.id);
      res.json(
        s.preview(
          {
            components: selected,
            servings: payload.servings,
            max_minutes: payload.max_minutes ?? 30,
          },
          current,
          await recipes(undefined, current),
        ),
      );
    },
  );
}
module.exports = { install, local };
