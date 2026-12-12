import { build } from "esbuild";
import { zipSync, strToU8 } from "fflate";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const pub = join(root, "frontend/public");
const assets = {};
for (const file of [
  "mark.svg",
  ...(await readdir(join(pub, "food")))
    .sort()
    .filter((f) => f.endsWith(".webp"))
    .map((f) => "food/" + f),
]) {
  const type = file.endsWith(".webp") ? "webp" : "svg+xml";
  assets["/" + file] =
    "data:image/" +
    type +
    ";base64," +
    (await readFile(join(pub, file))).toString("base64");
}
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ["frontend/demo/index.js"],
  outdir: "dist/preview",
  write: false,
  minify: true,
  bundle: true,
  jsx: "automatic",
  format: "iife",
  target: ["es2022", "safari16"],
  legalComments: "inline",
  loader: { ".woff2": "dataurl" },
  alias: { "node:crypto": "./frontend/demo/crypto.js" },
  define: {
    __INLINE_ASSETS__: JSON.stringify(assets),
    "process.env.NODE_ENV": '"production"',
  },
});
const js = outputFiles
  .find((f) => f.path.endsWith(".js"))
  .text.replace(/<\/script/gi, "<\\/script");
const css = outputFiles.find((f) => f.path.endsWith(".css")).text;
const notices = [];
for (const pkg of [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "@fontsource-variable/dm-sans",
  "@fontsource-variable/fraunces",
  "@noble/hashes",
  "jsqr",
]) {
  const license = await readFile(
    join(root, "node_modules", pkg, "LICENSE"),
    "utf8",
  );
  notices.push(pkg + "\n" + license);
}
notices.push(await readFile(join(root, "docs/qr-license.txt"), "utf8"));
const policy =
  "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'; script-src 'sha256-" +
  createHash("sha256").update(js).digest("base64") +
  "'";
const output =
  '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="' +
  policy +
  '"><title>myChef | Offline demo</title><link rel="icon" href="' +
  assets["/mark.svg"] +
  '"><style>' +
  css +
  '</style></head><body><div id="root"></div><noscript>Enable JavaScript to try the kitchen.</noscript><script>' +
  js +
  "</script><pre hidden>" +
  notices.join("\n\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
  "</pre></body></html>\n";
const filename = "myChef.html";
await mkdir(join(root, "dist"), { recursive: true });
await writeFile(join(root, "dist", filename), output);
console.log(
  "Open dist/" +
    filename +
    " in a browser (" +
    (Buffer.byteLength(output) / 1e6).toFixed(2) +
    " MB).",
);
if (process.argv.includes("--pack")) {
  const archive = zipSync(
    { [filename]: strToU8(output) },
    { level: 7, mtime: new Date(2026, 0, 1) },
  );
  const demo = join(root, "demo/myChef-demo.zip");
  await mkdir(join(root, "demo"), { recursive: true });
  if (process.argv.includes("--check")) {
    if (!(await readFile(demo)).equals(Buffer.from(archive)))
      throw Error("Run npm run demo:pack to update the offline demo.");
  } else await writeFile(demo, archive);
  console.log(
    "Demo ZIP SHA-256",
    createHash("sha256").update(archive).digest("hex"),
  );
}
