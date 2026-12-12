const { randomBytes, randomUUID, createHash } = require("node:crypto");
const { getPool } = require("./db");
const d = require("./meal-domain");
const auth = require("./auth");
const journal = require("./journal");
const { generate } = require("./market");
const hash = (value) => createHash("sha256").update(value).digest("hex");
function password(value) {
  if (typeof value !== "string" || value.length < 12 || value.length > 128)
    throw new d.InputError("Use a password between 12 and 128 characters.");
  return value;
}
async function confirm(db, id, value) {
  const [[row]] = await db.execute(
    "SELECT password FROM users WHERE id=? FOR UPDATE",
    [id],
  );
  if (
    !row ||
    typeof value !== "string" ||
    value.length > 128 ||
    !(await auth.verifyPassword(value, row.password))
  )
    throw new d.InputError("Your current password is incorrect.", 403);
}
function member(req, _res, next) {
  if (req.account.guest)
    throw new d.InputError(
      "Save your guest kitchen as a regular account first.",
      403,
    );
  next();
}
async function cleanGuests() {
  await getPool().query(
    "DELETE users FROM users INNER JOIN guest_kitchens g ON g.user_id=users.id WHERE g.expires_at <= NOW()",
  );
}
function credentials(data) {
  const username = d.text(data?.username, "Username", 40);
  if (
    !/^[A-Za-z0-9_-]{3,40}$/.test(username) ||
    username.toLowerCase().startsWith("guest-")
  )
    throw new d.InputError(
      "Choose 3-40 letters, numbers, underscores or hyphens. The guest prefix is reserved.",
    );
  return { username, password: password(data?.password) };
}
function install(app, { readUser, recipes, mutate }) {
  const base = "/users/:userId";
  app.post("/guest", auth.limitAuthentication, async (req, res) => {
    const date = req.body?.start_date;
    d.dateString(date);
    await cleanGuests();
    const id = randomUUID(),
      username = "guest-" + id.slice(0, 24);
    const pantry = [];
    for (const [name, quantity, unit] of [
      ["rice", 1, "cup"],
      ["olive oil", 3, "tbsp"],
      ["salt", 2, "tsp"],
      ["garlic", 4, "clove"],
      ["spinach", 2, "cup"],
    ])
      d.addPantry(pantry, { name, quantity, unit });
    const user = {
      pantry,
      meal_plans: [],
      favorites: ["n02", "d6", "n11"],
      dietary_preferences: [],
      dietary_restrictions: [],
      kitchen: { prices: [] },
    };
    const plan = generate(
      {
        start_date: date,
        servings: 2,
        days: 5,
        max_minutes: 35,
        leftovers: false,
        recipe_ids: ["n01", "n02", "d6", "n11", "r4"],
      },
      user,
      await recipes(),
    );
    const db = await getPool().getConnection();
    try {
      await db.beginTransaction();
      await db.execute(
        "INSERT INTO users (id,username,password,dietary_preferences,dietary_restrictions,pantry,favorites,shopping_list_items,meal_plans,meal_history) VALUES (?,?,?,'[]','[]',?,?,'[]',?,'[]')",
        [
          id,
          username,
          await auth.hashPassword(randomBytes(32).toString("hex")),
          JSON.stringify(pantry),
          JSON.stringify(user.favorites),
          JSON.stringify([plan]),
        ],
      );
      await db.execute(
        "INSERT INTO guest_kitchens(user_id,expires_at) VALUES (?,DATE_ADD(NOW(), INTERVAL 24 HOUR))",
        [id],
      );
      await db.commit();
    } catch (error) {
      await db.rollback();
      throw error;
    } finally {
      db.release();
    }
    await auth.createSession(req, res, id);
    res.status(201).json({ user_id: id, username, guest: true });
  });
  app.post(base + "/claim", auth.limitAuthentication, async (req, res) => {
    if (!req.account.guest)
      throw new d.InputError("This kitchen is already saved.", 409);
    const { username, password: secret } = credentials(req.body);
    const encoded = await auth.hashPassword(secret);
    const id = req.account.id;
    try {
      await mutate(id, ["kitchen"], async (_user, db) => {
        const [removed] = await db.execute(
          "DELETE FROM guest_kitchens WHERE user_id=? AND expires_at>NOW()",
          [id],
        );
        if (!removed.affectedRows)
          throw new d.InputError(
            "That guest kitchen has expired or was already saved.",
            409,
          );
        await db.execute("UPDATE users SET username=?, password=? WHERE id=?", [
          username,
          encoded,
          id,
        ]);
        await db.execute("DELETE FROM sessions WHERE user_id=?", [id]);
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY")
        throw new d.InputError("That username is taken.", 409);
      throw error;
    }
    await auth.createSession(req, res, id);
    res.json({ user_id: id, username, guest: false });
  });
  app.post(
    base + "/recovery-code",
    member,
    auth.limitAuthentication,
    async (req, res) => {
      const code = randomBytes(20).toString("hex"),
        id = req.account.id;
      await mutate(id, ["kitchen"], async (_user, db) => {
        await confirm(db, id, req.body?.password);
        await db.execute(
          "INSERT INTO recovery_codes (user_id,code_hash) VALUES(?,?) ON DUPLICATE KEY UPDATE code_hash=VALUES(code_hash)",
          [id, hash(code)],
        );
      });
      res.json({ code });
    },
  );
  app.post("/recover", auth.limitAuthentication, async (req, res) => {
    const username = d.text(req.body?.username, "Username", 40);
    const secret = password(req.body?.password);
    const code = d.text(req.body?.code, "Recovery code", 60);
    const db = await getPool().getConnection();
    try {
      await db.beginTransaction();
      const [[row]] = await db.execute(
        "SELECT u.id FROM users u JOIN recovery_codes c ON u.id=c.user_id WHERE u.username=? AND c.code_hash=? FOR UPDATE",
        [username, hash(code)],
      );
      if (!row)
        throw new d.InputError("Invalid recovery code or username.", 403);
      await db.execute("UPDATE users SET password=? WHERE id=?", [
        await auth.hashPassword(secret),
        row.id,
      ]);
      await db.execute("DELETE FROM recovery_codes WHERE user_id=?", [row.id]);
      await db.execute("DELETE FROM sessions WHERE user_id=?", [row.id]);
      await db.commit();
    } catch (error) {
      await db.rollback();
      throw error;
    } finally {
      db.release();
    }
    res.json({
      message: "Password reset. Sign in and save a new recovery code.",
    });
  });
  app.post(
    base + "/password",
    member,
    auth.limitAuthentication,
    async (req, res) => {
      const id = req.account.id,
        next = password(req.body?.new_password);
      await mutate(id, ["kitchen"], async (_user, db) => {
        await confirm(db, id, req.body?.password);
        await db.execute("UPDATE users SET password=? WHERE id=?", [
          await auth.hashPassword(next),
          id,
        ]);
        await db.execute("DELETE FROM sessions WHERE user_id=?", [id]);
        await db.execute("DELETE FROM recovery_codes WHERE user_id=?", [id]);
      });
      await auth.createSession(req, res, id);
      res.json({
        message:
          "Password changed. Other sessions and old recovery codes are revoked.",
      });
    },
  );
  app.get(base + "/export", async (req, res) => {
    const user = await readUser(req.account.id);
    const db = getPool();
    const history = await journal.history(user, db, { complete: true });
    delete user.kitchen.helper_receipts;
    const [reviews] = await db.execute(
      "SELECT facility_id,rating,comment,created_at FROM reviews WHERE user_id=?",
      [user.id],
    );
    const [sent] = await db.execute(
      "SELECT kind,body,created_at FROM kitchen_shares WHERE owner_id=?",
      [user.id],
    );
    const [replies] = await db.execute(
      "SELECT body,created_at FROM share_replies WHERE user_id=?",
      [user.id],
    );
    res
      .attachment("mychef.json")
      .json({ ...user, history, reviews, sent, replies });
  });
  app.delete(base, auth.limitAuthentication, async (req, res) => {
    const id = req.account.id;
    if (req.body?.confirm !== "DELETE")
      throw new d.InputError("Type DELETE to confirm.");
    const db = await getPool().getConnection();
    try {
      await db.beginTransaction();
      if (req.account.guest) {
        const [[guest]] = await db.execute(
          "SELECT * FROM guest_kitchens WHERE user_id=? FOR UPDATE",
          [id],
        );
        if (!guest) throw new d.InputError("Sign in again.", 409);
      } else await confirm(db, id, req.body?.password);
      await db.execute("DELETE FROM users WHERE id=?", [id]);
      await db.commit();
    } catch (e) {
      await db.rollback();
      throw e;
    } finally {
      db.release();
    }
    await auth.revokeSession(req, res);
    res.json({ message: "Account removed." });
  });
}
module.exports = { install, member, cleanGuests, credentials };
