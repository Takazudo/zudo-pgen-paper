import { build } from "esbuild";
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";

// Keep the page and the dedicated worker on one synthetic origin. No server,
// credentials, or user-supplied source are involved in these checks.
export async function checkBrowser(entries, run) {
  const { outputFiles } = await build({
    entryPoints: entries,
    bundle: true,
    format: "esm",
    platform: "browser",
    outdir: "browser",
    write: false,
  });
  if (!run) return;
  const executablePath =
    process.env.CHROME_PATH ||
    ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((path) =>
      existsSync(path),
    );
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    const modules = new Map(
      outputFiles.map((file) => [file.path.split(/[\\/]/).pop(), file.text]),
    );
    await page.context().route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://localhost") return route.abort();
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><title>Paper examples</title>",
        });
      const body = modules.get(url.pathname.slice(1));
      return body
        ? route.fulfill({ contentType: "text/javascript", body })
        : route.abort();
    });
    await page.goto("http://localhost/");
    for (const name of modules.keys()) {
      if (name === "paper-worker.js") continue;
      await page.evaluate((path) => import(path).then(() => true), "/" + name);
      console.log("Chromium passed", name);
    }
  } finally {
    await browser.close();
  }
}
