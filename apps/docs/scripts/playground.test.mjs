// After the docs build, run node apps/docs/scripts/playground.test.mjs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { GUEST_LIMITS } from "@takazudo/zudo-pgen-paper";

const executablePath =
  process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((path) =>
    existsSync(path),
  );
const browser = await chromium.launch({ executablePath });
try {
  for (const ja of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: ja ? 390 : 1440, height: 900 },
      colorScheme: ja ? "dark" : "light",
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Serve only this build. The worker still executes real QuickJS WASM.
    await page.context().route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://localhost") return route.abort();
      const file = new URL(
        "../dist" + url.pathname.replace(/\/$/, "/index.html"),
        import.meta.url,
      );
      return existsSync(file)
        ? route.fulfill({ path: file.pathname })
        : route.abort();
    });
    await page.addInitScript(() => {
      window.jobs = [];
      window.starts = window.stops = 0;
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          window.starts++;
        }
        postMessage(request) {
          window.jobs.push(structuredClone(request));
          super.postMessage(request);
        }
        terminate() {
          window.stops++;
          super.terminate();
        }
      };
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
    });
    await page.goto(
      "http://localhost" + (ja ? "/ja" : "") + "/docs/playground/",
    );
    const root = page.locator("[data-paper-playground]");
    const button = (name) => root.getByRole("button", { name, exact: true });
    const run = button(ja ? "実行" : "Run");
    const stop = button(ja ? "停止" : "Stop");
    const reset = button(ja ? "リセット" : "Reset");
    const editor = root.locator("textarea");
    const png = button("PNG");
    const alert = root.locator('[role="alert"]');
    const commands = async () =>
      JSON.parse(await root.locator("pre").textContent());
    const idle = () =>
      page.waitForFunction(
        () =>
          document.querySelectorAll("[data-paper-playground] button")[1]
            .disabled,
      );
    const success = async () => {
      await run.focus();
      await page.keyboard.press("Enter");
      await idle();
      assert.ok(await run.evaluate((el) => el === document.activeElement));
      assert.equal(await alert.innerText(), "");
      assert.ok(await png.isEnabled());
      const job = await page.evaluate(() => window.jobs.at(-1));
      assert.equal(job.source, await editor.inputValue());
      assert.deepEqual(job.limits, GUEST_LIMITS);
      assert.equal(await page.evaluate(() => window.starts - window.stops), 0);
    };
    assert.ok((await stop.isDisabled()) && (await png.isDisabled()));
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const counts = [96, 24, 32];
    for (const [i, count] of counts.entries()) {
      if (i) await root.locator("select").selectOption(String(i));
      assert.equal(await page.evaluate(() => window.starts), i);
      assert.ok(await png.isDisabled());
      await success();
      assert.equal((await commands()).length, count);
    }
    const original = await editor.inputValue();
    await root.locator("input[name=x]").fill("");
    await run.click();
    assert.ok(await alert.innerText());
    assert.equal(await page.evaluate(() => document.activeElement.name), "x");
    assert.equal(await page.evaluate(() => window.starts), 3);
    for (const [key, value] of Object.entries({
      x: 101,
      y: 203,
      count: 7,
      seed: 44,
    }))
      await root.locator("input[name=" + key + "]").fill(String(value));
    await editor.fill(
      "function draw(p,g){p.circle(g.box,g.count,{fill:'#663399'});}",
    );
    await button(ja ? "コードをコピー" : "Copy source").click();
    assert.equal(
      await page.evaluate(() => window.copied),
      await editor.inputValue(),
    );
    await success();
    assert.equal(await page.evaluate(() => window.jobs.at(-1).input.seed), 44);
    assert.deepEqual((await commands())[0].box, {
      x: 94,
      y: 196,
      width: 14,
      height: 14,
    });
    assert.deepEqual(
      await root
        .locator("canvas")
        .evaluate((c) => [
          ...c.getContext("2d").getImageData(101, 203, 1, 1).data,
        ]),
      [102, 51, 153, 255],
    );
    for (const format of ["PNG", "SVG"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        button(format).click(),
      ]);
      const bytes = readFileSync(await download.path());
      if (format === "SVG")
        assert.match(bytes.toString(), /<ellipse cx="101" cy="203"/);
      else
        assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    }
    for (const [source, pattern] of [
      ["function draw(", /failed|失敗/],
      ["function draw(){while(true){}}", /Timed out|時間切れ/],
      ["あ".repeat(4001), /Limit exceeded|上限/],
      [
        "function draw(p){for(let i=0;i<193;i++)p.circle({x:0,y:0},3)}",
        // The fixed VM deadline may fire before host-side geometry checks.
        /Limit exceeded|上限|Timed out|時間切れ/,
      ],
    ]) {
      await editor.fill(source);
      assert.ok(await png.isDisabled());
      await run.click();
      await idle();
      const message = await alert.innerText();
      assert.match(message, pattern);
      if (source.includes("193")) console.log("193 commands rejected", message);
      assert.deepEqual(await commands(), []);
      assert.ok(await png.isDisabled());
      await reset.click();
      assert.equal(await editor.inputValue(), original);
      await success();
    }
    // Click Stop during startup, before the worker can reply.
    await root.evaluate(async (el) => {
      const [run, stop] = el.querySelectorAll("button");
      run.click();
      await Promise.resolve();
      stop.click();
    });
    await idle();
    assert.match(
      await root.locator('[role="status"]').innerText(),
      /Stopped|停止/,
    );
    assert.deepEqual(await commands(), []);
    await success();
    // Reset cancels a pending run and prevents stale exports and diagnostics.
    await root.evaluate((el) => {
      const [run, , reset] = el.querySelectorAll("button");
      run.click();
      reset.click();
    });
    await idle();
    assert.deepEqual(await commands(), []);
    assert.equal(await alert.innerText(), "");
    assert.ok(await png.isDisabled());
    assert.equal(await page.evaluate(() => window.starts - window.stops), 0);
    assert.deepEqual(errors, []);
    console.log(
      ja ? "JA" : "EN",
      "playground passed",
      await page.evaluate(() => ({
        started: window.starts,
        terminated: window.stops,
      })),
    );
    await page.close();
  }
} finally {
  await browser.close();
}
