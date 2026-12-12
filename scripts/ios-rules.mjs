import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = fileURLToPath(new URL("../", import.meta.url));
const output = root + "ios/Rules/Rules.js";
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ["ios/Rules/kitchen.js"],
  platform: "browser",
  target: "safari17",
  bundle: true,
  write: false,
  format: "iife",
  globalName: "myChefRules",
  alias: { "node:crypto": "./ios/Rules/crypto.js" },
  banner: {
    js: "// Generated with npm run ios:rules. Edit ios/Rules/kitchen.js and the shared rules.\nvar structuredClone = (value) => JSON.parse(JSON.stringify(value));",
  },
  minify: false,
  legalComments: "inline",
});
const text = outputFiles[0].text.replace(/[ \t]+$/gm, "");
if (process.argv.includes("--check")) {
  assert.ok(
    (await readFile(output, "utf8")) === text,
    "Regenerate the iOS kitchen with npm run ios:rules",
  );
} else await writeFile(output, text);
