// Run before zfb dev/build. Keep the guest VM entirely out of the UI bundle.
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const variant = import.meta
  .resolve("@jitl/quickjs-singlefile-browser-release-sync/package.json");
const notices = readFileSync(new URL("LICENSE", variant), "utf8");
await build({
  stdin: {
    contents: `import { startGuestWorker } from "@takazudo/zudo-pgen-paper/worker";
      await startGuestWorker(self);`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  minify: true,
  banner: { js: `/*!\n${notices}\n*/` },
  outfile: "public/dist/playground-worker.js",
});
