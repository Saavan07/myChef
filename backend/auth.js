const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { getPool } = require("./db");

const scrypt = promisify(crypto.scrypt);
const cookieName = "mychef_session";
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
const digest = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$32768$8$3$${salt}$${key.toString("hex")}`;
}

async function verifyPassword(password, encoded) {
  const parts = String(encoded).split("$");
  if (parts.length !== 6 || parts.slice(0, 4).join("$") !== "scrypt$32768$8$3")
    return false;
  if (!/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{128}$/.test(parts[5]))
    return false;
  const key = await scrypt(password, parts[4], 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  return crypto.timingSafeEqual(key, Buffer.from(parts[5], "hex"));
}

function sessionToken(req) {
  const token = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(token || "") ? token : null;
}

async function revokeSession(req, res) {
  const token = sessionToken(req);
  if (token)
    await getPool().execute("DELETE FROM sessions WHERE token_hash = ?", [
      digest(token),
    ]);
  res.clearCookie(cookieName, cookieOptions);
}

async function createSession(req, res, userId) {
  await revokeSession(req, res);
  await getPool().execute("DELETE FROM sessions WHERE expires_at <= NOW()");
  const token = crypto.randomBytes(32).toString("hex");
  await getPool().execute(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    [digest(token), userId, new Date(Date.now() + lifetime)],
  );
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime });
}

async function session(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const [rows] = await getPool().execute(
    "SELECT users.id, users.username, (g.user_id IS NOT NULL) AS guest FROM sessions JOIN users ON users.id = sessions.user_id LEFT JOIN guest_kitchens g ON g.user_id=users.id WHERE token_hash = ? AND sessions.expires_at > NOW() AND (g.expires_at IS NULL OR g.expires_at>NOW())",
    [digest(token)],
  );
  return rows.length ? { ...rows[0], guest: Boolean(rows[0].guest) } : null;
}
async function authenticate(req, res, next) {
  req.account = await session(req);
  if (!req.account)
    return res
      .status(401)
      .json({
        detail: sessionToken(req)
          ? "Your session has expired. Please sign in again."
          : "Please sign in to continue.",
      });
  res.set("Cache-Control", "no-store");
  next();
}

function owner(req, res, next) {
  if (req.params.userId !== req.account.id)
    return res
      .status(403)
      .json({ detail: "This account belongs to another user." });
  next();
}

// MySQL arbitrates concurrent attempts across app instances. Store only a digest of the network address.
function throttle(scope, maximum, minutes, key = (req) => req.ip) {
  return async (req, res, next) => {
    const db = getPool();
    const bucket = digest(scope + "|" + key(req));
    await db.execute(
      "INSERT INTO request_limits(bucket,attempts,expires_at) VALUES (?,1,DATE_ADD(NOW(),INTERVAL ? MINUTE)) ON DUPLICATE KEY UPDATE attempts=IF(expires_at<=NOW(),1,attempts+1), expires_at=IF(expires_at<=NOW(),VALUES(expires_at),expires_at)",
      [bucket, minutes],
    );
    const [[row]] = await db.execute(
      "SELECT attempts,GREATEST(1,TIMESTAMPDIFF(SECOND,NOW(),expires_at)) AS wait_seconds FROM request_limits WHERE bucket=?",
      [bucket],
    );
    if (row?.attempts > maximum) {
      res.set("Retry-After", String(row.wait_seconds));
      return res.status(429).json({
        detail: "Too many requests. Please try again in a few minutes.",
      });
    }
    if (Math.random() < 0.02)
      await db.query(
        "DELETE FROM request_limits WHERE expires_at <= NOW() LIMIT 200",
      );
    next();
  };
}
const limitAuthentication = throttle("accounts", 45, 15);
module.exports = {
  hashPassword,
  verifyPassword,
  authenticate,
  session,
  owner,
  createSession,
  revokeSession,
  limitAuthentication,
  throttle,
};
