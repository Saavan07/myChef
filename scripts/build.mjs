import { build, context } from "esbuild";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
const watch = process.argv.includes("--watch");
const options = {
  entryPoints: ["frontend/src/main.tsx"],
  bundle: true,
  outdir: "frontend/public/assets",
  entryNames: "mychef",
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target: ["es2022", "safari16"],
  format: "esm",
  jsx: "automatic",
  legalComments: "external",
  define: {
    "process.env.NODE_ENV": JSON.stringify(
      watch ? "development" : "production",
    ),
  },
  loader: { ".woff2": "file" },
  logLevel: "info",
};
await mkdir(options.outdir, { recursive: true });
for (const font of ["dm-sans", "fraunces"]) {
  await copyFile(
    "node_modules/@fontsource-variable/" + font + "/LICENSE",
    options.outdir + "/" + font + "-license.txt",
  );
}
await copyFile(
  "node_modules/jsqr/LICENSE",
  options.outdir + "/jsqr-license.txt",
);
await copyFile("docs/qr-license.txt", options.outdir + "/qr-license.txt");
if (watch) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  const { metafile } = await build({ ...options, metafile: true });
  const root = "frontend/public";
  const files = [
    "/",
    "/app-config.js",
    "/app.webmanifest",
    "/catalog",
    "/dietary-options",
    "/mark.svg",
    "/icon-192.png",
    "/icon-512.png",
    ...Object.keys(metafile.outputs)
      .map((path) => path.slice(root.length))
      .filter((p) => /\.(css|js|woff2)$/.test(p)),
    ...(await readdir(root + "/food"))
      .filter((f) => f.endsWith(".webp"))
      .map((name) => "/food/" + name),
  ].sort();
  const worker = await readFile("frontend/src/worker.js", "utf8");
  const hash = createHash("sha256")
    .update(worker)
    .update(JSON.stringify(files));
  for (const f of files.filter(
    (f) => f.includes(".") && f !== "/app-config.js",
  ))
    hash.update(await readFile(root + f));
  for (const path of [
    root + "/index.html",
    "backend/seedRecipes.js",
    "backend/dinners.js",
    "backend/foods.json",
    "backend/market.js",
    "backend/recipe-studio.js",
    "backend/meal-domain.js",
    "backend/kitchen-core.js",
    "backend/kitchen-domain.js",
  ])
    hash.update(await readFile(path));
  await writeFile(
    root + "/worker.js",
    worker
      .replace("__ASSET_VERSION__", hash.digest("hex").slice(0, 16))
      .replace("__PUBLIC_FILES__", JSON.stringify(files)),
  );
}
