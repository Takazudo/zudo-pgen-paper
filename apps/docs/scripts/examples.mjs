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

// Compile the actual snippets in the workspace so imports resolve through exports.
const dir = mkdtempSync(".examples-");
try {
  const pages = (locale) =>
    globSync("**/*.mdx", { cwd: "src/content/docs" + locale }).sort();
  const files = pages("");
  deepStrictEqual(pages("-ja"), files, "Translation paths differ");
  let count = 0;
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
    for (const code of snippets) {
      writeFileSync(
        join(dir, file.replaceAll("/", "-") + "-" + ++count + ".ts"),
        code,
      );
    }
  }
  ok(count, "Missing examples");
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      extends: "../../../tsconfig.base.json",
      include: ["*.ts"],
    }),
  );
  execFileSync("tsc", ["-p", dir], { stdio: "inherit" });
  const compiled = globSync("*.js", { cwd: dir });
  deepStrictEqual(compiled.length, count);
  for (const file of compiled)
    execFileSync(process.execPath, [join(dir, file)], {
      stdio: "inherit",
      timeout: 10000,
    });
  console.log(
    `Checked ${count} examples shared across ${files.length} page pairs`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
