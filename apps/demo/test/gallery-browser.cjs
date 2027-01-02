// Exercise the built demo against its generated files. No worker runs during browsing.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const url = new URL(process.argv[2]);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
const evidence = process.env.GALLERY_EVIDENCE;

async function save(page, id) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#" + id),
  ]);
  return fs.readFile(await download.path());
}
async function shot(page, name) {
  if (evidence)
    await page.screenshot({
      path: path.join(evidence, name + ".png"),
      fullPage: true,
    });
}
async function setup(browser, width, locale, colorScheme) {
  const page = await browser.newPage({
    locale,
    colorScheme,
    viewport: { width, height: width > 760 ? 900 : 844 },
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  const requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/works/")) requests.push(path);
  });
  await page.addInitScript(() => {
    window.jobs = { started: 0, ended: 0 };
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        window.jobs.started++;
        const start = performance.now();
        const receipt = (window.lastJob = {
          readyMs: null,
          replyMs: null,
          status: "starting",
        });
        this.addEventListener("message", ({ data }) => {
          const elapsed = performance.now() - start;
          if (data.status === "ready") receipt.readyMs = elapsed;
          else receipt.replyMs = elapsed;
          receipt.status = data.status;
        });
      }
      terminate() {
        window.jobs.ended++;
        super.terminate();
      }
    };
  });
  await page.goto(url.href);
  await page.waitForSelector("[data-tool]");
  assert.deepEqual(requests, []);
  assert.equal(await page.textContent("#total"), "4");
  assert.match(await page.textContent("#stats"), /^130 /);
  assert.equal(
    await page.locator("[data-tool=rect][aria-pressed=true]").count(),
    1,
  );
  for (const [id, n] of [
    ["standard", 3],
    ["collection", 4],
    ["mine", 0],
  ])
    assert.equal(await page.locator("#" + id + " button").count(), n);
  const jobs = () => page.evaluate(() => window.jobs);
  const finish = async () => {
    const { started, ended } = await jobs();
    assert.equal(started, ended);
    assert.deepEqual(errors, []);
    await page.close();
  };
  return { page, jobs, requests, finish };
}

async function checkLayout(page) {
  assert.ok(
    await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll("#gallery,#workCards,#workCards button"),
      ].every((el) => el.scrollWidth <= el.clientWidth + 1),
    ),
  );
  assert.ok(
    await page.evaluate(() =>
      [...document.querySelectorAll("[data-work]")].every((card) => {
        const canvas = card.querySelector("canvas").getBoundingClientRect();
        return (
          canvas.width > 0 &&
          Math.abs(canvas.height * 1.5 - canvas.width) < 1 &&
          card.scrollHeight <= card.clientHeight + 1 &&
          card.lastElementChild.getBoundingClientRect().bottom <=
            card.getBoundingClientRect().bottom
        );
      }),
    ),
    "Thumbnails and descriptions must fit inside their cards",
  );
}

async function boundaries(browser, width, index) {
  const { page, jobs, finish } = await setup(browser, width, "en", "light");
  await page.route(
    "**/works/index.json",
    (route) => route.fulfill({ json: index.slice(1) }),
    { times: 1 },
  );
  await page.route(
    "**/works/index.json",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.route(
    "**/works/" + index[0].slug + ".json",
    (route) => route.fulfill({ json: [{ id: "broken" }] }),
    { times: 1 },
  );
  await page.click("#works");
  await page.waitForSelector("#workRetry");
  await checkLayout(page);
  await page.click("#workRetry");
  await page.waitForSelector("#workRetry");
  assert.equal(await page.locator("[data-work]").count(), 0);
  await page.click("#workRetry");
  await page.waitForSelector("#workRetry");
  await page.click("#workRetry");
  await page.waitForSelector("[data-work]");
  await checkLayout(page);
  await page.fill("#workSearch", index[0].works[0].useJa);
  await page.waitForSelector("[data-work]");
  await page.fill("#workSearch", "____missing____");
  await page.waitForFunction(() =>
    /No /.test(document.querySelector("#workStatus").textContent),
  );
  assert.equal(await page.locator("[data-work]").count(), 0);
  await page.click("#workReset");
  await page.keyboard.press("Tab");
  assert.ok(
    await page.evaluate(() =>
      document.querySelector("#gallery").contains(document.activeElement),
    ),
  );
  await page.keyboard.press("Control+Enter");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#works:focus");
  await page.click("#help");
  await page.waitForSelector("#dialog[open]");
  await page.keyboard.press("Escape");
  assert.deepEqual(await jobs(), { started: 0, ended: 0 });
  await finish();
}

async function matrix(browser, index, width, locale, theme) {
  const { page, jobs, requests, finish } = await setup(
    browser,
    width,
    locale,
    theme,
  );
  const key = [width, locale, theme].join("-");
  const failures = [];
  const ja = locale === "ja";
  await shot(page, key);
  await page.click("#works");
  await page.waitForFunction(() =>
    /件中|Showing/.test(document.querySelector("#workStatus").textContent),
  );
  await checkLayout(page);
  assert.equal(requests.length, 2);
  await shot(page, key + "-gallery");
  await page.click("#gallery form button");
  await page.waitForSelector("#works:focus");
  const initial = await save(page, "json");
  for (const { slug, works } of index) {
    const entries = await (
      await page.request.get(new URL("/works/" + slug + ".json", url).href)
    ).json();
    for (const [i, work] of works.entries()) {
      const { source, drawing } = entries[i];
      const before = await jobs();
      await page.click("#works");
      if (!i && (await page.inputValue("#workCategory")) !== slug)
        await page.selectOption("#workCategory", slug);
      const card = page.locator('[data-work="' + work.id + '"]');
      await card.waitFor();
      assert.equal(await page.locator("[data-work]").count(), 10);
      const title = work[ja ? "ja" : "name"];
      const use = work[ja ? "useJa" : "useEn"];
      assert.equal(await card.locator("strong").textContent(), title);
      assert.equal(await card.locator("small").textContent(), use);
      const expected = await card.locator("canvas").evaluate((c) => {
        const pixels = c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height).data;
        if (!new Uint32Array(pixels.buffer).some((p) => p !== 0xff150c0c))
          throw Error("Blank thumbnail");
        return c.toDataURL();
      });
      if (!i) await shot(page, key + "-" + slug);
      await card.click();
      assert.equal(await page.textContent("#title"), title);
      assert.equal(await page.textContent("#usage"), use);
      assert.equal(await page.inputValue("#source"), source);
      assert.ok(await page.isHidden("#remix"));
      assert.ok(await page.isDisabled("#apply"));
      await page.click("#example");
      await page.check("#solo");
      assert.deepEqual(await jobs(), before);
      await page.click("#run");
      await page.waitForSelector("#stop", { state: "hidden" });
      if (!(await page.isEnabled("#apply"))) {
        // Preserve each failure and continue only from the unchanged committed scene.
        const failure = {
          key,
          id: work.id,
          message: await page.textContent("#status"),
          worker: await page.evaluate(() => window.lastJob),
        };
        console.error(failure);
        failures.push(failure);
        assert.deepEqual(await save(page, "json"), initial);
        await shot(page, key + "-failed-" + work.id);
        continue;
      }
      assert.ok(
        await page.evaluate(
          (img) => document.querySelector("#canvas").toDataURL() === img,
          expected,
        ),
        work.id + " preview differs",
      );
      if (!i) assert.deepEqual(await save(page, "json"), initial);
      await shot(page, key + "-" + work.id);
      await page.click("#apply");
      assert.equal(await page.textContent("#total"), "5");
      assert.equal(
        await page.textContent("#layers label:first-child span"),
        title,
      );
      await page.click("#undo");
      assert.equal(await page.textContent("#total"), "4");
      await page.click("#redo");
      const saved = JSON.parse(await save(page, "json"));
      assert.equal(saved.commands.length, 130 + drawing.commands.length);
      assert.deepEqual(Object.keys(saved).sort(), ["commands", "version"]);
      assert.doesNotMatch(JSON.stringify(saved), /function draw/);
      assert.deepEqual(
        saved.commands.slice(130).map((c) => c.type),
        drawing.commands.map((c) => c.type),
      );
      await page.click("#undo");
    }
  }
  assert.equal(new Set(requests).size, index.length + 1);
  assert.equal(requests.length, index.length + 1);
  await finish();
  console.log(
    key,
    index.length * 10 - failures.length,
    "works",
    failures.length,
    "failed",
  );
  return failures;
}

async function interactions(browser, index) {
  const { page, jobs, finish } = await setup(browser, 1440, "en", "dark");
  const works = index.flatMap((c) => c.works);
  const select = async (work) => {
    await page.click("#works");
    await page.fill("#workSearch", work.id);
    await page.click('[data-work="' + work.id + '"]');
  };
  const run = async (target = "#apply") => {
    await page.click("#run");
    await page.waitForSelector("#stop", { state: "hidden" });
    assert.ok(await page.isEnabled(target), await page.textContent("#status"));
  };
  // Hold a category response while a newer search replaces it.
  const pending = Promise.withResolvers();
  await page.route(
    "**/works/" + index[0].slug + ".json",
    (route) => pending.resolve(route),
    { times: 1 },
  );
  await page.click("#works");
  const route = await pending.promise;
  await page.fill("#workSearch", "____missing____");
  await page.waitForFunction(() =>
    document.querySelector("#workStatus").textContent.includes("No matches"),
  );
  await route.continue();
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator("[data-work]").count(), 0);
  await page.click("#gallery form button");
  await select(works.at(-1));
  await page.click("#language");
  assert.equal(await page.textContent("#title"), works.at(-1).ja);
  await page.click("#language");
  assert.equal((await jobs()).started, 0);
  await page.click("#example");
  await page.evaluate(() => {
    document.querySelector("#run").click();
    document.querySelector("[data-tool=rect]").click();
  });
  await page.waitForSelector("#stop", { state: "hidden" });
  assert.ok(await page.isDisabled("#apply"));
  const original = await save(page, "png");
  for (const kind of ["box", "pen", "pair"]) {
    const work = works.find((w) => w.kind === kind);
    await select(work);
    const c = await page.locator("#canvas").boundingBox();
    const at = (x, y) => [c.x + x * c.width, c.y + y * c.height];
    if (kind === "pair") {
      const refs = page.locator("#layers input");
      await refs.nth(3).check();
      await refs.nth(2).check();
    } else {
      await page.mouse.move(...at(0.2, 0.2));
      await page.mouse.down();
      await page.mouse.move(...at(0.75, 0.7), { steps: 3 });
      await page.mouse.up();
      if (kind === "pen") {
        await page.mouse.click(...at(0.6, 0.55));
        await page.mouse.click(...at(0.8, 0.2));
        await page.click("#finish");
      }
    }
    await run();
    assert.deepEqual(await save(page, "png"), original);
    await page.click("#works");
    await page.click("#gallery form button");
    assert.ok(await page.isEnabled("#apply"));
    const source = await page.inputValue("#source");
    assert.equal((await save(page, "js")).toString(), source);
    await page.click("#copy");
    assert.ok(await page.isDisabled("#works"));
    await page.fill("#source", "function draw(){throw Error()}");
    await page.click("#test");
    await page.waitForSelector("#status.error");
    assert.ok(await page.isDisabled("#register"));
    await page.fill("#source", source + "\n// Copy");
    await run("#register");
    await page.click("#register");
    await page.click("#apply");
    assert.notDeepEqual(await save(page, "png"), original);
    await page.click("#undo");
  }
  assert.equal(await page.locator("[data-tool=custom-7]").count(), 1);
  await finish();
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    const api = await browser.newContext();
    const index = await (
      await api.request.get(new URL("/works/index.json", url).href)
    ).json();
    await api.close();
    assert.equal(index.length, 10);
    const ids = index.flatMap(({ works }) => works.map(({ id }) => id));
    assert.equal(ids.length, 100);
    assert.equal(new Set(ids).size, 100);
    if (process.env.EXPECT_WORKS !== undefined)
      assert.equal(ids.length, Number(process.env.EXPECT_WORKS));
    console.log("Full gallery matrix", ids.length);
    if (evidence) await fs.mkdir(evidence, { recursive: true });
    for (const width of [374, 375, 760, 761, 1080, 1081])
      await boundaries(browser, width, index);
    await interactions(browser, index);
    const failures = [];
    for (const width of [1440, 390])
      for (const locale of ["en", "ja"])
        for (const theme of ["light", "dark"])
          failures.push(
            ...(await matrix(browser, index, width, locale, theme)),
          );
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
})();
