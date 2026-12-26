import { execFileSync } from "node:child_process";
import { deepStrictEqual, ok } from "node:assert";
import {
  globSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { checkBrowser } from "./browser.mjs";

// Compile the actual snippets in the workspace so imports resolve through exports.
const dir = mkdtempSync(".examples-");
try {
  const pages = (locale) =>
    globSync("**/*.mdx", { cwd: "src/content/docs" + locale }).sort();
  const files = pages("");
  deepStrictEqual(pages("-ja"), files, "Translation paths differ");
  const entries = { node: [], browser: [], worker: [] };
  for (const file of files) {
    const examples = (locale) =>
      [
        ...readFileSync(
          "src/content/docs" + locale + "/" + file,
          "utf8",
        ).matchAll(/^```(?:ts|typescript|js|javascript)\s*\n([\s\S]*?)^```/gm),
      ].map((match) => match[1]);
    const snippets = examples("");
    deepStrictEqual(examples("-ja"), snippets, file);
    for (const [i, code] of snippets.entries()) {
      const target = code.startsWith("// paper-worker.ts")
        ? "worker"
        : code.startsWith("// browser")
          ? "browser"
          : "node";
      const name =
        target === "worker"
          ? "paper-worker"
          : file.replaceAll("/", "-").replace(".mdx", "") + "-" + i;
      entries[target].push(name);

      writeFileSync(join(dir, name + ".ts"), code);
    }
  }
  const runBrowser =
    process.argv.includes("--browser") || process.env.GITHUB_ACTIONS === "true";
  deepStrictEqual(entries.worker, ["paper-worker"]);
  for (const [target, names] of Object.entries(entries)) {
    ok(names.length, "Missing " + target + " examples");
    const lib =
      target === "node" ? [] : [target === "worker" ? "WebWorker" : "DOM"];
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({
        extends: "../../../tsconfig.base.json",
        compilerOptions: { lib: ["ES2022", ...lib] },
        files: names.map((name) => name + ".ts"),
      }),
    );
    execFileSync("tsc", ["-p", dir], { stdio: "inherit" });
  }
  for (const name of entries.node)
    execFileSync(process.execPath, [join(dir, name + ".js")], {
      stdio: "inherit",
      timeout: 10000,
    });
  await checkBrowser(
    [...entries.browser, ...entries.worker].map((name) =>
      join(dir, name + ".js"),
    ),
    runBrowser,
  );
  console.log(
    `Ran ${entries.node.length} Node examples, ${runBrowser ? "ran" : "bundled"} ${entries.browser.length} browser examples and one worker across ${files.length} page pairs`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
