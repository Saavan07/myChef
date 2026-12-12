const { randomUUID } = require("node:crypto");
const { getPool } = require("./db");
const d = require("./meal-domain");
const k = require("./kitchen-domain");
const s = require("./recipe-studio");
const { history } = require("./journal");
const { member } = require("./account-routes");
const { throttle } = require("./auth");

const links =
  "((requester=? AND recipient=?) OR (requester=? AND recipient=?))";
function pair(a, b) {
  return [a, b, b, a];
}
function chat(value, max = 400) {
  return value == null || value === "" ? "" : d.text(value, "Message", max);
}
const unavailable = () =>
  new d.InputError("This connection or share is unavailable.", 404);

async function friends(db, a, b, lock = false) {
  const [rows] = await db.execute(
    "SELECT state FROM connections WHERE " +
      links +
      (lock ? " FOR UPDATE" : ""),
    pair(a, b),
  );
  if (rows.length !== 1 || rows[0].state !== "friends") throw unavailable();
}
async function inTransaction(run) {
  const db = await getPool().getConnection();
  try {
    await db.beginTransaction();
    const result = await run(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}
async function relation(db, me, handle, action, reason) {
  const name = d.text(handle, "Username", 40);
  const [targets] = await db.execute(
    "SELECT u.id FROM users u LEFT JOIN guest_kitchens g ON g.user_id=u.id WHERE u.username=? AND g.user_id IS NULL",
    [name],
  );
  const them = targets[0]?.id;
  if (!them || me === them) throw unavailable();
  // Serialize requests for the same pair in a stable order, even if both people invite at once.
  for (const id of [me, them].sort())
    await db.execute("SELECT id FROM users WHERE id=? FOR UPDATE", [id]);
  const [existing] = await db.execute(
    "SELECT * FROM connections WHERE " + links + " FOR UPDATE",
    pair(me, them),
  );
  const link = existing[0];
  if (existing.some((r) => r.state === "blocked" && r.requester !== me))
    throw unavailable();
  switch (action) {
    case "invite":
      if (link)
        throw new d.InputError(
          "You already have a connection or request with that cook.",
          409,
        );
      await db.execute(
        "INSERT INTO connections(requester,recipient,state) VALUES (?,?,'pending')",
        [me, them],
      );
      break;
    case "accept":
      if (link?.state !== "pending" || link.recipient !== me)
        throw unavailable();
      await db.execute(
        "UPDATE connections SET state='friends' WHERE requester=? AND recipient=?",
        [them, me],
      );
      break;
    case "remove":
    case "block":
    case "report":
      if (!link) throw unavailable();
      if (action === "report")
        await db.execute(
          "INSERT INTO kitchen_reports(id,reporter,subject,reason) VALUES (?,?,?,?)",
          [randomUUID(), me, them, d.text(reason, "Reason for report", 400)],
        );
      await db.execute(
        "DELETE FROM kitchen_shares WHERE (owner_id=? AND recipient_id=?) OR (owner_id=? AND recipient_id=?)",
        pair(me, them),
      );
      await db.execute(
        "DELETE FROM connections WHERE " + links,
        pair(me, them),
      );
      if (action !== "remove")
        await db.execute(
          "INSERT INTO connections(requester,recipient,state) VALUES(?,?,'blocked')",
          [me, them],
        );
      break;
    default:
      throw new d.InputError("Unknown friend action.");
  }
  return { action };
}
function snapshot(plan) {
  return {
    days: plan.entries.length,
    servings: plan.servings,
    max_minutes: plan.max_minutes,
    leftovers: plan.entries.some((e) => e.kind === "leftover"),
    pattern: plan.entries
      .map((e) => (e.kind === "leftover" ? "l" : "c"))
      .join(""),
    recipe_ids: plan.entries
      .filter((e) => e.kind === "cook")
      .map((e) => e.recipe_id),
  };
}
function publicList(user, plan, all) {
  k.ensureRemainingMealsMatch(plan, all, user);
  return d
    .shoppingList(plan, all, user.pantry, user.shopping_list_items)
    .shopping_list_items.map(({ key, name, quantity, unit, checked }) => ({
      key,
      name,
      quantity,
      unit,
      checked,
    }));
}
async function fetchShare(db, id, me, lock = false) {
  const [[row]] = await db.execute(
    "SELECT * FROM kitchen_shares WHERE id=? AND (owner_id=? OR recipient_id=?)" +
      (lock ? " FOR UPDATE" : ""),
    [id, me, me],
  );
  if (!row) throw unavailable();
  await friends(db, row.owner_id, row.recipient_id, lock);
  return row;
}
async function feed(id, db = getPool()) {
  const [people] = await db.execute(
    "SELECT u.username, c.state, (c.requester=?) AS sent FROM connections c JOIN users u ON u.id=IF(c.requester=?,c.recipient,c.requester) WHERE (c.requester=? OR c.recipient=?) AND (state<>'blocked' OR requester=?) ORDER BY u.username",
    [id, id, id, id, id],
  );
  const [items] = await db.execute(
    "SELECT s.id,s.kind,s.body,s.created_at, a.username AS sender,b.username AS recipient, (s.owner_id=?) AS sent FROM kitchen_shares s JOIN users a ON a.id=s.owner_id JOIN users b ON b.id=s.recipient_id WHERE s.owner_id=? OR s.recipient_id=? ORDER BY s.created_at DESC LIMIT 100",
    [id, id, id],
  );
  const [comments] = items.length
    ? await db.query(
        "SELECT r.id,r.share_id, u.username,r.body,r.created_at FROM share_replies r JOIN users u ON r.user_id=u.id WHERE share_id IN (?) ORDER BY created_at",
        [items.map((x) => x.id)],
      )
    : [[]];
  return {
    people: people.map((p) => ({ ...p, sent: !!p.sent })),
    items: items.map((item) => ({
      ...item,
      sent: !!item.sent,
      replies: comments.filter((c) => c.share_id === item.id),
    })),
  };
}
function install(app, { readUser, recipes, mutate }) {
  const base = "/users/:userId/circle";
  app.use(
    base,
    member,
    throttle("circle", 150, 1, (r) => r.account.id),
  );
  app.get(base, async (req, res) => res.json(await feed(req.account.id)));
  app.post(
    base + "/people",
    throttle("friend-actions", 30, 10, (r) => r.account.id),
    async (req, res) => {
      const { username, action, reason } = req.body || {};
      res.json(
        await inTransaction((db) =>
          relation(db, req.account.id, username, action, reason),
        ),
      );
    },
  );
  app.post(base + "/shares", async (req, res) => {
    const id = req.account.id;
    const payload = req.body || {};
    const { kind } = payload;
    const message = chat(payload.message);
    const result = await inTransaction(async (db) => {
      const [[other]] = await db.execute(
        "SELECT id FROM users WHERE username=?",
        [d.text(payload.username, "Friend", 40)],
      );
      if (!other) throw unavailable();
      const user = await readUser(id, db, true);
      await friends(db, id, other.id, true);
      const all = await recipes(db, user);
      let body = { message },
        planId = null,
        entryId = null;
      if (kind === "recipe") {
        const recipe = all.find((r) => r.id === payload.recipe_id);
        if (!recipe) throw unavailable();
        body.recipe_id = recipe.id;
      } else if (kind === "photo") {
        const event = (await history(user, db)).find(
          (e) => e.entry_id === payload.entry_id,
        );
        if (!event) throw unavailable();
        if (payload.photo && !event.photo)
          throw new d.InputError("Save a photo before including it.");
        entryId = event.entry_id;
        body = {
          ...body,
          recipe_id: event.recipe_id,
          photo: payload.photo === true ? event.photo : null,
        };
      } else if (kind === "plan" || kind === "shopping") {
        const plan = d.planFrom(user, payload.plan_id);
        d.checkVersion(plan, payload.version);
        if (kind === "plan") body.plan = snapshot(plan);
        else {
          publicList(user, plan, all);
          planId = plan.id;
          body.start_date = plan.start_date;
        }
      } else throw new d.InputError("Choose what to share.");
      const shareId = randomUUID();
      await db.execute(
        "INSERT INTO kitchen_shares (id,owner_id,recipient_id,kind,body,plan_id,entry_id) VALUES (?,?,?,?,?,?,?)",
        [shareId, id, other.id, kind, JSON.stringify(body), planId, entryId],
      );
      return { id: shareId };
    });
    res.status(201).json(result);
  });
  app.delete(base + "/shares/:shareId", async (req, res) => {
    const id = req.account.id;
    await getPool().execute(
      "DELETE FROM kitchen_shares WHERE id=? AND (owner_id=? OR recipient_id=?)",
      [req.params.shareId, id, id],
    );
    res.json({ removed: true });
  });
  app.post(base + "/shares/:shareId/replies", async (req, res) => {
    await inTransaction(async (db) => {
      const share = await fetchShare(
        db,
        req.params.shareId,
        req.account.id,
        true,
      );
      const [[count]] = await db.execute(
        "SELECT COUNT(*) AS total FROM share_replies WHERE share_id=?",
        [share.id],
      );
      if (count.total >= 50)
        throw new d.InputError("This conversation is full.");
      await db.execute(
        "INSERT INTO share_replies(id,share_id,user_id,body) VALUES(?,?,?,?)",
        [
          randomUUID(),
          share.id,
          req.account.id,
          d.text(req.body?.message, "Reply", 400),
        ],
      );
    });
    res.status(201).json({ saved: true });
  });
  app.get(base + "/shares/:shareId/photo", async (req, res) => {
    const db = getPool(),
      share = await fetchShare(db, req.params.shareId, req.account.id);
    if (!share.entry_id || !share.body.photo) throw unavailable();
    const [[photo]] = await db.execute(
      "SELECT p.photo FROM meal_photos p JOIN kitchen_shares s ON s.owner_id=p.user_id AND s.entry_id=p.entry_id WHERE s.id=? AND p.revision=?",
      [share.id, share.body.photo],
    );
    if (!photo) throw unavailable();
    res.type("image/jpeg").send(photo.photo);
  });
  app.get(base + "/shares/:shareId/list", async (req, res) => {
    const db = getPool(),
      share = await fetchShare(db, req.params.shareId, req.account.id);
    if (share.kind !== "shopping") throw unavailable();
    const owner = await readUser(share.owner_id, db);
    const plan = d.planFrom(owner, share.plan_id);
    res.json({
      version: plan.version,
      items: publicList(owner, plan, await recipes(db, owner)),
    });
  });
  app.patch(base + "/shares/:shareId/list", async (req, res) => {
    const row = await fetchShare(getPool(), req.params.shareId, req.account.id);
    if (row.kind !== "shopping") throw unavailable();
    res.json(
      await mutate(row.owner_id, ["meal_plans"], async (owner, db) => {
        const share = await fetchShare(db, row.id, req.account.id, true);
        const plan = d.planFrom(owner, share.plan_id);
        d.checkVersion(plan, req.body?.version);
        const all = await recipes(db, owner);
        const list = publicList(owner, plan, all);
        const { key, checked } = req.body;
        if (typeof checked !== "boolean" || !list.some((i) => i.key === key))
          throw new d.InputError("That list changed. Refresh it first.", 409);
        plan.checked = plan.checked.filter((k) => k !== key);
        if (checked) plan.checked.push(key);
        return { version: plan.version, items: publicList(owner, plan, all) };
      }),
    );
  });
  app.post(base + "/shares/:shareId/save", async (req, res) => {
    const me = req.account.id;
    const result = await mutate(
      me,
      ["favorites", "kitchen", "meal_plans"],
      async (user, db) => {
        const share = await fetchShare(db, req.params.shareId, me, true);
        const all = await recipes(db, user);
        const plan = share.body.plan;
        if (share.kind === "shopping") throw unavailable();
        const selected = (plan ? plan.recipe_ids : [share.body.recipe_id]).map(
          (id) => s.resolve(id, all),
        );
        d.preferences(user, all);
        if (selected.some((r) => !d.matchesDiet(r, user)))
          throw new d.InputError(
            "This share conflicts with your dietary settings. Try a different recipe.",
            422,
          );
        for (const r of selected) s.remember(user, r);
        if (!plan) {
          user.favorites = [...new Set([...user.favorites, selected[0].id])];
          return { recipe_id: selected[0].id };
        }
        if (user.meal_plans.length >= 100)
          throw new d.InputError(
            "Remove an old plan before saving another.",
            409,
          );
        const copy = require("./market").generate(
          {
            ...plan,
            start_date: req.body?.start_date,
            servings: req.body?.servings ?? plan.servings,
          },
          user,
          await recipes(db, user),
        );
        user.meal_plans.push(copy);
        return { plan_id: copy.id };
      },
    );
    res.json(result);
  });
}
module.exports = { install, feed, snapshot, publicList };
