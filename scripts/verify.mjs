// Exercise a clone without touching the developer's MySQL data or API keys.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const name = "mychef-check-" + randomUUID();
const native = process.argv.includes("--iphone");
const simulator = process.env.MYCHEF_SIMULATOR || "iPhone 17 Pro";
const env = {
  ...process.env,
  NODE_ENV: "test",
  API_HOST: "127.0.0.1",
  API_PORT: native ? "4001" : "0",
  DB_HOST: "127.0.0.1",
  DB_NAME: "mychef_local",
  DB_USER: "mychef_local",
  DB_PASSWORD: "local-development-only",
  GOOGLE_MAPS_API_KEY: "",
  OPENAI_API_KEY: "",
  OPENAI_MODEL: "",
  ASSISTANT_DAILY_LIMIT: "20",
  ASSISTANT_SERVICE_DAILY_LIMIT: "100",
  ASSISTANT_RATES_JSON: "{}",
  WEB_ORIGINS: "",
};
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
let server,
  current,
  stopping = false,
  created = false;
async function run(command, args, quiet = false) {
  if (stopping) throw Error("Checks interrupted.");
  const child = spawn(command, args, {
    env,
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  current = child;
  let output = "",
    errors = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (errors += chunk));
  const [code] = await once(child, "close");
  current = undefined;
  if (code !== 0) throw Error(errors.trim() || command + " failed.");
  return output.trim();
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    stopping = true;
    current?.kill("SIGTERM");
    server?.kill("SIGTERM");
  });
}
async function start() {
  server = spawn(process.execPath, ["backend/server.js"], {
    env,
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  // Only use the port confirmed by this child. An existing server must never
  // receive the fixture accounts, even if the simulator port is occupied.
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error("API startup timed out.")),
      60000,
    );
    server.once("error", reject);
    server.once("exit", () => {
      clearTimeout(timeout);
      reject(Error("Test API stopped."));
    });
    server.once("message", (message) => {
      clearTimeout(timeout);
      if (
        !Number.isInteger(message.port) ||
        message.port <= 0 ||
        (native && message.port !== 4001)
      )
        return reject(Error("Unexpected test API port."));
      resolve(message.port);
    });
  });
  env.MYCHEF_SMOKE_BASE_URL = "http://127.0.0.1:" + port;
}
try {
  await run(npm, ["run", "check"]);
  await run(npm, ["run", "ios:check"]);
  await run(process.execPath, ["scripts/demo.mjs", "--pack", "--check"]);
  await run(process.execPath, ["scripts/demo-check.mjs"]);
  await run(npm, ["run", "build"]);
  console.log("Starting temporary MySQL 8.4 in " + name);
  await run(
    "docker",
    [
      "run",
      "--detach",
      "--rm",
      "--name",
      name,
      "--publish",
      "127.0.0.1::3306",
      "--label",
      "mychef.purpose=disposable-verification",
      "--env",
      "MYSQL_DATABASE=" + env.DB_NAME,
      "--env",
      "MYSQL_USER=" + env.DB_USER,
      "--env",
      "MYSQL_PASSWORD=" + env.DB_PASSWORD,
      "--env",
      "MYSQL_RANDOM_ROOT_PASSWORD=yes",
      "mysql:8.4",
    ],
    true,
  );
  created = true;
  const binding = await run("docker", ["port", name, "3306/tcp"], true);
  const port = /^127\.0\.0\.1:(\d+)$/.exec(binding)?.[1];
  if (!port) throw Error("No loopback port for the disposable database.");
  env.DB_PORT = port;
  for (let attempt = 0; ; attempt++) {
    try {
      await run(
        "docker",
        [
          "exec",
          name,
          "mysqladmin",
          "ping",
          "--silent",
          "--protocol=tcp",
          "-h127.0.0.1",
        ],
        true,
      );
      break;
    } catch (error) {
      if (stopping || attempt >= 120) throw error;
      await wait(1000);
    }
  }
  await run(process.execPath, ["scripts/migration-check.cjs"]);
  await start();
  await run(npm, ["run", "test:integration"]);
  await run(npm, ["run", "test:browser"]);
  if (native) {
    env.TEST_RUNNER_MYCHEF_CONNECTED_TESTS = "1";
    await run("xcodebuild", [
      "-project",
      "ios/myChef.xcodeproj",
      "-scheme",
      "myChef",
      "-destination",
      "platform=iOS Simulator,name=" + simulator,
      "test",
      "-parallel-testing-enabled",
      "NO",
      "-collect-test-diagnostics",
      "never",
    ]);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (server?.exitCode === null && !server.signalCode) server.kill("SIGTERM");
  if (created) {
    const cleanup = spawn("docker", ["rm", "--force", "--volumes", name], {
      stdio: "inherit",
    });
    const [status] = await once(cleanup, "close");
    if (status !== 0) {
      console.error(
        "Check whether the temporary container still exists: " + name,
      );
      process.exitCode = 1;
    }
  }
}
