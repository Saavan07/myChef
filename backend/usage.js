const { getPool } = require("./db");
const { InputError } = require("./meal-domain");

// Reserve calls before network I/O. Count failed attempts separately from measured token usage.
async function reserve(id) {
  const model = (process.env.OPENAI_MODEL || "gpt-4.1-mini-2025-04-14").slice(
    0,
    128,
  );
  const parsed = Number(process.env.ASSISTANT_DAILY_LIMIT ?? 20);
  const limit =
    Number.isInteger(parsed) && parsed >= 0 && parsed <= 200 ? parsed : 20;
  const db = getPool();
  const [[{ day }]] = await db.query(
    "SELECT DATE_FORMAT(UTC_DATE(),'%Y-%m-%d') AS day",
  );
  const key = [id, day, model];
  await db.execute(
    "INSERT IGNORE INTO assistant_usage(user_id,day,model) VALUES (?,?,?)",
    key,
  );
  const [result] = await db.execute(
    "UPDATE assistant_usage SET requests=requests+1 WHERE user_id=? AND day=? AND model=? AND requests<?",
    [...key, limit],
  );
  if (!result.affectedRows)
    throw new InputError(
      "Daily AI limit reached. Use the local kitchen tools or try again tomorrow.",
      429,
    );
  return {
    onUsage: async (usage) => {
      if (
        !Number.isSafeInteger(usage?.input_tokens) ||
        !Number.isSafeInteger(usage?.output_tokens) ||
        usage.input_tokens < 0 ||
        usage.output_tokens < 0
      )
        return;
      await db.execute(
        "UPDATE assistant_usage SET measured=measured+1,input_tokens=input_tokens+?,output_tokens=output_tokens+? WHERE user_id=? AND day=? AND model=?",
        [usage.input_tokens, usage.output_tokens, ...key],
      );
    },
  };
}
module.exports = { reserve };
