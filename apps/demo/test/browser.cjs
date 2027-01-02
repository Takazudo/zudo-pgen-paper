// Optional browser pass after build, using Playwright from the test environment.
// Serve dist on localhost and run: node test/browser.cjs http://127.0.0.1:4127/
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("playwright");

async function exercise(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "en",
  });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const workers = (window.workers = { started: 0, ended: 0, requests: [] });
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        workers.started++;
      }
      postMessage(data) {
        workers.requests.push(data);
        super.postMessage(data);
      }
      terminate() {
        workers.ended++;
        super.terminate();
      }
    };
  });
  const jobs = () => page.evaluate(() => window.workers);
  const click = (id) => page.locator("#" + id).click();
  const select = (id) => page.locator('[data-tool="' + id + '"]').click();
  const stats = () => page.locator("#stats").textContent();
  async function run() {
    await click("run");
    await page.waitForFunction(() => document.querySelector("#stop").hidden);
    return page.locator("#status").textContent();
  }
  async function save(id) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click(id),
    ]);
    return fs.readFile(await file.path());
  }
  await page.goto(url);
  await page.waitForSelector("[data-tool]");
  assert.equal(await stats(), "130 marks");
  assert.equal((await jobs()).started, 0);
  assert.ok(await page.isDisabled("#run"));
  const initial = JSON.parse(await save("json"));
  assert.equal(initial.commands.length, 130);
  const canvas = await page.locator("#canvas").boundingBox();
  const point = (x, y) => [
    canvas.x + canvas.width * x,
    canvas.y + canvas.height * y,
  ];
  async function drag(x, y, u, v) {
    await page.mouse.move(...point(x, y));
    await page.mouse.down();
    await page.mouse.move(...point(u, v), { steps: 3 });
    await page.mouse.up();
  }
  await drag(0.2, 0.2, 0.8, 0.8);
  assert.equal((await jobs()).started, 0);
  assert.match(await run(), /Preview ready/);
  const box = (await jobs()).requests[0].input.box;
  assert.deepEqual(box, { x: 240, y: 160, width: 720, height: 480 });
  await click("copy");
  assert.equal((await jobs()).started, 1);
  const valid = "function draw(p,g){p.rect(g.box);p.ellipse(g.box)}";
  await page.fill("#source", valid);
  await page.fill("#name", "<test> " + "x".repeat(41));
  assert.ok(await page.isDisabled("#register"));
  for (const [body, code] of [
    ["while(true){}", "TIMEOUT"],
    ["p.rect(g.box,{ink:'invalid'})", "INVALID_COMMAND"],
    ["for(let i=0;i<193;i++)p.rect(g.box)", "LIMIT_EXCEEDED"],
    ["p.rect(g.box);fetch('/')", "EXECUTION_FAILED"],
    ["p.rect(g.box);return window", "EXECUTION_FAILED"],
    ["p.path(Array(4001).fill({x:0,y:0}))", "LIMIT_EXCEEDED|TIMEOUT"],
  ]) {
    await page.fill("#source", "function draw(p,g){" + body + "}");
    assert.match(await run(), new RegExp(code));
    assert.ok(await page.isDisabled("#register"));
    assert.equal(await stats(), "130 marks");
  }
  await page.fill("#source", valid);
  await page.evaluate(() => {
    document.querySelector("#run").click();
    document.querySelector("#stop").click();
  });
  assert.ok(await page.isDisabled("#register"));
  await page.locator("#source").press("Control+Enter");
  await page.waitForSelector("#register:enabled");
  assert.deepEqual(JSON.parse(await save("json")), initial);
  assert.equal((await save("js")).toString(), valid);
  assert.equal((await save("png")).toString("ascii", 1, 4), "PNG");
  assert.deepEqual((await jobs()).requests.at(-1).input.box, box);
  const before = (await jobs()).started;
  await click("register");
  assert.equal((await jobs()).started, before);
  assert.equal(await page.locator("#mine test").count(), 0);
  await click("apply");
  assert.equal(await stats(), "132 marks");
  await page.keyboard.press("Control+z");
  assert.equal(await stats(), "130 marks");
  await page.keyboard.press("Control+Shift+z");
  assert.equal(await stats(), "132 marks");
  const saved = JSON.parse(await save("json"));
  assert.doesNotMatch(JSON.stringify(saved), /function draw|<test>/);
  assert.deepEqual(
    saved.commands.slice(-2).map((c) => c.box),
    [box, box],
  );
  await select("rect");
  assert.doesNotMatch(await page.inputValue("#source"), /ellipse/);
  await select("custom-7");
  await drag(0.1, 0.3, 0.4, 0.5);
  assert.equal((await jobs()).started, before);
  assert.match(await run(), /Preview ready/);
  await click("clear");
  assert.equal(await stats(), "0 marks");
  await page.keyboard.press("p");
  await drag(0.2, 0.2, 0.3, 0.3);
  await page.mouse.click(...point(0.65, 0.5));
  await page.mouse.click(...point(0.4, 0.8));
  await page.mouse.click(...point(0.2, 0.2));
  assert.match(await run(), /Preview ready/);
  const pen = (await jobs()).requests.at(-1).input;
  assert.equal(pen.closed, true);
  assert.equal(pen.points[0].outDx, 120);
  await select("echo");
  await run();
  assert.deepEqual((await jobs()).requests.at(-1).input.points, pen.points);
  await click("apply");
  assert.equal(await stats(), "23 marks");
  await click("load");
  await select("bridge");
  const refs = page.locator("#layers input");
  await refs.nth(3).check();
  assert.ok(await page.isDisabled("#run"));
  await refs.nth(2).check();
  assert.match(await run(), /Preview ready/);
  const { input, limits } = (await jobs()).requests.at(-1);
  assert.deepEqual(Object.keys(input).sort(), [
    "count",
    "height",
    "palette",
    "seed",
    "targets",
    "width",
  ]);
  assert.deepEqual(input.targets, [
    { x: 69, y: 74, width: 421, height: 370 },
    { x: 706, y: 386, width: 425, height: 340 },
  ]);
  assert.equal(limits.timeoutMs, 200);
  assert.equal(limits.maxVertices, 4000);
  await click("apply");
  assert.equal(await stats(), "172 marks");
  const { started, ended } = await jobs();
  assert.equal(started, ended);
  assert.deepEqual(errors, []);
  console.log({ started, ended, marks: await stats() });
}
(async () => {
  const url = new URL(process.argv[2]);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    await exercise(browser, url.href);
  } finally {
    await browser.close();
  }
})();
