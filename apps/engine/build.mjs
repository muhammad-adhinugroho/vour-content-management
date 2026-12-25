// Bundles the engine into dist/ (or the folder given as the first argument).
import { build } from "esbuild";
import { cpSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const out = path.resolve(process.argv[2] ?? path.join(here, "dist"));

await build({
  absWorkingDir: here,
  entryPoints: ["src/server.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: path.join(out, "server.js"),
  external: ["playwright", "@libsql/client"],
  banner: { js: 'import { createRequire } from "module"; const require = createRequire(import.meta.url);' },
  logLevel: "info",
});

// The reverse-engineer pipeline runs these as separate processes, resolved next to server.js.
for (const helper of ["py", "scaffold-style.mjs"]) {
  cpSync(path.join(here, "src/reverse-engineer", helper), path.join(out, helper), {
    recursive: true,
    filter: (file) => path.basename(file) !== "__pycache__",
  });
}
