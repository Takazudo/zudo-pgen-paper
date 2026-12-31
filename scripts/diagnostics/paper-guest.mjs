// Public, synthetic comparison only. Never load the author's module on the host.
// The two sizes preserve all eight selected canopy anchors and both line ends.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync, statfsSync } from "node:fs";
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Worker } from "node:worker_threads";
import * as paper from "@takazudo/zudo-pgen-paper";
import { chromium } from "playwright-core";
import { format } from "prettier";
import { parameters } from "../../apps/demo/src/templates.ts";

const read = (path) => readFileSync(path, "utf8");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const record = (receipt) => console.log(JSON.stringify(receipt));
const dist = "apps/demo/dist/";
const variant = "@jitl/quickjs-singlefile-browser-release-sync";
const version = "161.0.8219.4";
// The open generator is the public gallery-space.test.mjs dense section.
// The closed sawtooth is synthetic. Neither generator reads a saved gesture.
const generators = {
  open: (i) => ({ x: 110 + Math.floor(i / 4), y: 100 + (i % 600) }),
  closed: (i) => ({ x: 100 + Math.floor(i / 5), y: 200 + (i % 200) }),
};

// Ten pairs per fixture and size. Rotate the four cells, then mirror both
// cell order and arm order. Each arm leads five times in every cell.
const cells = [
  ["open", 4000],
  ["closed", 257],
  ["closed", 4000],
  ["open", 257],
];
const schedule = [];
const pairsPerCell = 10;
for (let pair = 1; pair <= pairsPerCell; pair++) {
  const offset = Math.floor((pair - 1) / 2) % cells.length;
  const order = [...cells.slice(offset), ...cells.slice(0, offset)];
  if (pair % 2 === 0) order.reverse();
  for (const [fixture, size] of order) {
    const arms = pair % 2 ? ["line", "canopy"] : ["canopy", "line"];
    for (const arm of arms)
      schedule.push({ attempt: schedule.length + 1, fixture, size, pair, arm });
  }
}

function pins() {
  assert.equal(process.env.GITHUB_REPOSITORY, "Takazudo/zudo-pgen-paper");
  assert.equal(process.env.GITHUB_EVENT_NAME, "push");
  assert.equal(
    process.env.GITHUB_REF,
    "refs/heads/diag/paper-guest-6b5dfff69025-b555d923830d-01",
  );
  assert.equal(process.env.GITHUB_RUN_ATTEMPT, "1");
  assert.equal(process.env.GITHUB_RUN_NUMBER, "1");
  assert.equal(process.env.PAPER_RUNNER, "github-hosted");
  assert.equal(process.env.PAPER_NPM, "11.21.3");
  assert.equal(process.platform, "linux");
  assert.equal(process.arch, "x64");
  assert.equal(process.version, "v26.15.0");
  assert.match(read("/etc/os-release"), /^VERSION_ID="24\.04"$/m);
  const lock = JSON.parse(read("package-lock.json")).packages;
  for (const [name, expected] of [
    [variant, "0.32.0"],
    ["quickjs-emscripten-core", "0.32.0"],
    ["playwright-core", "1.66.1"],
  ]) {
    const root = "node_modules/" + name;
    assert.equal(JSON.parse(read(root + "/package.json")).version, expected);
    assert.equal(lock[root].version, expected);
    record({ name, version: expected, integrity: lock[root].integrity });
  }
  const quickjs = sha(
    readFileSync(
      "node_modules/" + variant + "/dist/emscripten-module.browser.mjs",
    ),
  );
  assert.equal(
    quickjs,
    "87a860137228c270aec26d601e5cc7756a30bb5620d3bea3c577ff490d766337",
  );
  const manifest = JSON.parse(
    read("node_modules/playwright-core/browsers.json"),
  );
  const build = manifest.browsers.find((b) => b.name === "chromium");
  assert.equal(build.revision, "1260");
  assert.equal(build.browserVersion, version);
  const binary = chromium.executablePath();
  assert.ok(
    binary.startsWith(process.env.PLAYWRIGHT_BROWSERS_PATH + "/chromium-1260/"),
  );
  assert.deepEqual(paper.GUEST_LIMITS, {
    maxSourceBytes: 12000,
    maxInputBytes: 131072,
    maxOutputBytes: 300000,
    maxMemoryBytes: 6291456,
    timeoutMs: 80,
    maxCommands: 192,
    maxVertices: 4000,
  });
  record({
    node: process.version,
    npm: process.env.PAPER_NPM,
    quickjs,
    revision: build.revision,
    chromium: sha(readFileSync(binary)),
  });
}

async function fixtures() {
  const raw = read("public-source/apps/demo/src/gallery/space.ts");
  const body = raw.split('id: "pg-space-canopy-ribs",')[1].split("\n  },")[0];
  const draw = body.split("    draw: ")[1];
  assert.ok(draw.endsWith("\n    },"));
  assert.equal(
    sha(draw.slice(0, -1)),
    "d41507cbf618c1e9d704b6dd6c394bc19954551b8915c7d8c3236e66cd981719",
  );
  // Match apps/demo/gallery.mjs formatSource without importing author code.
  const canopy = (
    await format(draw.slice(0, -1), { parser: "babel", printWidth: 42 })
  ).trim();
  assert.ok(canopy.startsWith("function draw(p, g) {"));
  const sources = {
    line: "function draw(p, g) { p.line(g.points[0], g.points[g.points.length - 1]); }",
    canopy,
  };
  const inputs = {};
  const index = (n, i) => Math.round((i * (n - 1)) / 7);
  for (const [fixture, generate] of Object.entries(generators)) {
    const closed = fixture === "closed";
    const dense = Array.from({ length: 4000 }, (_, i) => generate(i));
    const short = Array.from(
      { length: 257 },
      (_, i) => dense[Math.round((i * 3999) / 256)],
    );
    // Both lengths select eight contacts in F08, including the line ends.
    for (let i = 0; i < 8; i++) short[index(257, i)] = dense[index(4000, i)];
    inputs[fixture] = {};
    for (const points of [dense, short]) {
      const size = points.length;
      const input = parameters(
        { count: 64, palette: "Iris" },
        { points, closed },
      );
      assert.equal(input.closed, closed);
      assert.equal(input.count, 64);
      for (let i = 0; i < 8; i++)
        assert.deepEqual(input.points[index(size, i)], dense[index(4000, i)]);
      const json = JSON.stringify(input);
      const bytes = Buffer.byteLength(json);
      assert.ok(bytes <= paper.GUEST_LIMITS.maxInputBytes);
      // Three digits per coordinate, 18 bytes per point with separator.
      if (closed) assert.equal(bytes, 125 + 18 * size);
      inputs[fixture][size] = input;
      record({
        fixture,
        size,
        closed,
        count: input.count,
        bytes,
        input: sha(json),
      });
    }
  }
  record({
    pairsPerCell,
    privateCases: "unavailable",
    line: sha(sources.line),
    canopy: sha(canopy),
    lineBytes: Buffer.byteLength(sources.line),
    canopyBytes: Buffer.byteLength(canopy),
    samplesPerRuntime: schedule.length,
  });
  return { inputs, sources, schedule };
}

// This host function runs unchanged in Node and as an external browser module.
// Observe the existing worker protocol. Only the stock runner owns the timers.
async function sample(api, spawn, plan, n) {
  const { fixture, arm, size } = plan.schedule[n];
  let ready, sent, reply, status, exit;
  const start = performance.now();
  const runner = api.createGuestRunner(api.createDrawingBuilder, () => {
    const worker = spawn();
    return {
      postMessage(request) {
        sent = performance.now();
        worker.postMessage(request);
      },
      addEventListener(type, listener) {
        const receive = (event) => {
          if (type === "message") {
            if (event.data.status === "ready") ready = performance.now();
            else {
              reply = performance.now();
              status = event.data.status;
            }
          }
          listener(event);
        };
        if (worker.on) worker.on(type, (data) => receive({ data }));
        else worker.addEventListener(type, receive);
      },
      terminate() {
        exit = worker.terminate();
      },
    };
  });
  const result = await runner.run({
    id: String(n),
    source: plan.sources[arm],
    input: plan.inputs[fixture][size],
    limits: api.GUEST_LIMITS,
  });
  const end = performance.now();
  await exit;
  const ms = (delta) =>
    Number.isFinite(delta) ? Math.round(delta * 100) / 100 : null;
  // Host clocks include scheduling and message transfer. Only a worker
  // timeout response identifies a VM deadline. No VM duration is observed.
  const timing = {
    readyMs: ms(ready - start),
    hostRoundTripMs: ms(reply - sent),
    hostTotalMs: ms(end - start),
  };
  if (!result.ok) {
    let outcome = result.error.code;
    if (outcome === "TIMEOUT")
      outcome =
        status === "timeout"
          ? "vm-timeout"
          : sent !== undefined
            ? "response-watchdog"
            : "startup-watchdog";
    return { ...timing, outcome };
  }
  const bytes = new TextEncoder().encode(JSON.stringify(result.drawing));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const drawing = Array.from(digest, (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  return {
    ...timing,
    outcome: "ok",
    drawing,
    marks: result.drawing.commands.length,
  };
}

// Read counters only at boundaries. No polling process competes with the worker.
function resources() {
  const stat = read("/proc/stat")
    .split("\n")[0]
    .trim()
    .split(/\s+/)
    .slice(1, 9)
    .map(Number);
  const pressure = Number(
    read("/proc/pressure/cpu").match(/^some .* total=(\d+)/m)[1],
  );
  const available = Number(
    read("/proc/meminfo").match(/^MemAvailable:\s+(\d+)/m)[1],
  );
  const disk = statfsSync(".");
  const group = read("/proc/self/cgroup").match(/^0::(\/.*)$/m)[1];
  const root = "/sys/fs/cgroup";
  const quotas = [];
  let throttled = 0;
  let free = available * 1024;
  let dir = root;
  for (const child of group.split("/").filter(Boolean)) {
    assert.notEqual(child, "..");
    dir = join(dir, child);
    read(join(dir, "cgroup.controllers"));
    // A controller may be enabled on the parent but not delegated further.
    const files = globSync("*.max", { cwd: dir });
    if (files.includes("cpu.max")) {
      const max = read(join(dir, "cpu.max")).trim();
      quotas.push(max);
      const count = read(join(dir, "cpu.stat")).match(/^nr_throttled (\d+)$/m);
      assert.ok(count);
      throttled += Number(count[1]);
    }
    if (files.includes("memory.max")) {
      const max = read(join(dir, "memory.max")).trim();
      if (max !== "max")
        free = Math.min(
          free,
          Number(max) - Number(read(join(dir, "memory.current"))),
        );
    }
  }
  return {
    elapsed: performance.now(),
    cpus: availableParallelism(),
    quotas,
    affinity: read("/proc/self/status").match(
      /^Cpus_allowed_list:\s+([0-9,-]+)/m,
    )[1],
    freeMiB: Math.floor(free / 1048576),
    diskMiB: Math.floor((disk.bavail * disk.bsize) / 1048576),
    pressure,
    throttled,
    steal: stat[7],
    idle: stat[3],
    ticks: stat.reduce((a, b) => a + b),
  };
}

function delta(a, b) {
  const elapsed = b.elapsed - a.elapsed;
  return {
    ms: Math.round(elapsed),
    throttleEvents: b.throttled - a.throttled,
    stealTicks: b.steal - a.steal,
    pressureUs: b.pressure - a.pressure,
    busy: 1 - (b.idle - a.idle) / (b.ticks - a.ticks),
  };
}

function adequate(r) {
  return (
    r.freeMiB >= 4096 &&
    r.diskMiB >= 4096 &&
    r.cpus >= 4 &&
    r.quotas.every((q) => {
      const [limit, period] = q.split(" ");
      return limit === "max" || Number(limit) >= 4 * Number(period);
    })
  );
}

function quiet(d, idle) {
  // Admission requires <=5% CPU use and <=1% CPU pressure over three seconds.
  // Allow <=5% pressure while running. Physical CPU exclusivity is unknown.
  return (
    d.throttleEvents === 0 &&
    d.stealTicks === 0 &&
    d.pressureUs >= 0 &&
    d.pressureUs <= (idle ? 10 : 50) * d.ms &&
    (!idle || d.busy <= 0.05)
  );
}

let stage = "pins",
  attempted = 0,
  completed = 0,
  failures = 0;
const environment = { node: "unobserved", chromium: "unobserved" };
const digests = new Map();

async function series(runtime, run) {
  stage = runtime + "-admission";
  const before = resources();
  record({ stage, before });
  await sleep(3000);
  const start = resources();
  const baseline = delta(before, start);
  record({ stage, baseline, start });
  const admitted = adequate(before) && adequate(start) && quiet(baseline, true);
  environment[runtime] = admitted ? "incomplete" : "unqualified";
  assert.ok(admitted);
  stage = runtime + "-samples";
  let clean = true;
  let observed = 0;
  try {
    for (const [n, entry] of schedule.entries()) {
      const pre = resources();
      attempted++;
      let result;
      try {
        result = await run(n);
      } catch {
        record({
          runtime,
          ...entry,
          outcome: "harness-failure",
          counters: delta(pre, resources()),
        });
        throw new Error();
      }
      const post = resources();
      const counters = delta(pre, post);
      if (result.outcome === "ok") {
        const { arm, fixture } = entry;
        assert.match(result.drawing, /^[a-f0-9]{64}$/);
        // Seven or eight panels, four section paths and eight beams.
        const panels = fixture === "closed" ? 8 : 7;
        const expected = arm === "line" ? 1 : panels + 4 + 8;
        // Match both sizes and both runtimes, never compare different shapes.
        const key = fixture + "/" + arm;
        if (!digests.has(key)) digests.set(key, result.drawing);
        if (digests.get(key) !== result.drawing || result.marks !== expected)
          result.outcome = "drawing-mismatch";
      }
      completed++;
      observed++;
      if (result.outcome !== "ok") failures++;
      const lowPressure = quiet(counters, false);
      clean &&= lowPressure && adequate(pre) && adequate(post);
      record({ runtime, ...entry, ...result, counters, lowPressure });
      assert.ok(
        adequate(post) &&
          counters.throttleEvents === 0 &&
          counters.stealTicks === 0,
      );
    }
  } finally {
    const after = resources();
    const interval = delta(start, after);
    const stable =
      adequate(after) &&
      after.affinity === start.affinity &&
      JSON.stringify(after.quotas) === JSON.stringify(start.quotas) &&
      quiet(interval, false);
    if (!stable || !clean) environment[runtime] = "unqualified";
    else if (observed === schedule.length) environment[runtime] = "qualified";
    record({
      runtime,
      after,
      interval,
      stable,
      environment: environment[runtime],
    });
  }
}

// The page is a small same-policy host for the actual built demo worker.
// Guest text is JSON data. There is no inline script or page-code injection.
function client(path) {
  return [
    'import * as paper from "/paper/index.js";',
    sample.toString(),
    "const spawn = () => new Worker(" +
      JSON.stringify(path) +
      ', {type:"module"});',
    'const plan = await (await fetch("/plan.json")).json();',
    'const button = document.querySelector("button");',
    "let n = 0;",
    "button.onclick = async () => {",
    "  button.disabled = true;",
    "  const result = await sample(paper, spawn, plan, n);",
    '  console.info("sample-" + n++ + " " + JSON.stringify(result));',
    "  button.disabled = n === plan.schedule.length;",
    "};",
    "button.disabled = false;",
  ].join("\n");
}

async function browserSeries(plan) {
  stage = "browser-policy";
  const pagePolicy =
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'";
  const workerPolicy =
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'";
  assert.ok(
    read("apps/demo/pages/index.tsx").includes('content="' + pagePolicy + '"'),
  );
  assert.equal(
    read(dist + "_headers").trimEnd(),
    "/assets/client/paper-worker-*.js\n  Content-Security-Policy: " +
      workerPolicy,
  );
  const files = globSync("assets/client/paper-worker-*.js", { cwd: dist });
  assert.equal(files.length, 1);
  const path = "/" + files[0];
  const worker = readFileSync(dist + files[0]);
  record({ worker: sha(worker), pagePolicy, workerPolicy });
  const html =
    '<!doctype html><button disabled>Run</button><script type="module" src="/client.js"></script>';
  const routes = new Map([
    ["/", ["text/html", html]],
    ["/plan.json", ["application/json", JSON.stringify(plan)]],
    ["/client.js", ["text/javascript", client(path)]],
    [path, ["text/javascript", worker]],
  ]);
  for (const file of globSync("**/*.js", { cwd: "packages/paper/dist" })) {
    if (file !== "worker.js")
      routes.set("/paper/" + file, [
        "text/javascript",
        readFileSync("packages/paper/dist/" + file),
      ]);
  }

  let browser,
    origin,
    blocked = false,
    served = 0;
  const server = createServer((req, res) => {
    const route = routes.get(req.url);
    if (
      req.method !== "GET" ||
      "http://" + req.headers.host !== origin ||
      !route
    ) {
      res.writeHead(404).end();
      return;
    }
    if (req.url === path) served++;
    res.writeHead(200, {
      "Content-Type": route[0],
      "Content-Security-Policy": req.url === path ? workerPolicy : pagePolicy,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(route[1]);
  });
  try {
    await new Promise((resolve, reject) =>
      server.once("error", reject).listen(0, "127.0.0.1", resolve),
    );
    origin = "http://127.0.0.1:" + server.address().port;
    stage = "sandboxed-launch";
    browser = await chromium.launch({
      executablePath: chromium.executablePath(),
      chromiumSandbox: true,
      headless: true,
    });
    assert.equal(browser.version(), version);
    record({ browser: browser.version() });
    stage = "browser-host";
    const page = await browser.newPage({
      bypassCSP: false,
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(9000);
    page.on("pageerror", () => {
      blocked = true;
    });
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) blocked = true;
    });
    await page.route("**/*", (route) => {
      if (new URL(route.request().url()).origin === origin)
        return route.continue();
      blocked = true;
      return route.abort();
    });
    const response = await page.goto(origin);
    assert.equal(
      await response.headerValue("content-security-policy"),
      pagePolicy,
    );
    const button = page.locator("button:enabled");
    await button.waitFor();
    assert.ok(!blocked);
    await series("chromium", async (n) => {
      // Subscribe before the single click. Avoid DOM polling during the run.
      const prefix = "sample-" + n + " ";
      const [message] = await Promise.all([
        page.waitForEvent("console", {
          predicate: (msg) =>
            msg.type() === "info" && msg.text().startsWith(prefix),
          timeout: 9000,
        }),
        button.click(),
      ]);
      assert.ok(!blocked);
      return JSON.parse(message.text().slice(prefix.length));
    });
    assert.ok(!blocked && served > 0);
  } finally {
    try {
      await browser?.close();
    } finally {
      server.close();
      server.closeAllConnections();
    }
  }
}

try {
  pins();
  stage = "fixtures";
  const plan = await fixtures();
  stage = "machine";
  const cpu = read("/proc/cpuinfo").match(/^model name\s*:\s*(.+)$/m)[1];
  record({ cpu, platform: "ubuntu-24.04", architecture: process.arch });
  const spawn = () =>
    new Worker(new URL("../../apps/demo/test/worker.mjs", import.meta.url));
  await series("node", (n) => sample(paper, spawn, plan, n));
  await browserSeries(plan);
  stage = "complete";
} catch {
  record({ stage, outcome: "inconclusive" });
} finally {
  const planned = 2 * schedule.length;
  const qualified = Object.values(environment).every((v) => v === "qualified");
  const complete = stage === "complete" && completed === planned;
  const sampleResult = failures ? "fail" : complete ? "pass" : "incomplete";
  record({
    stage,
    planned,
    attempted,
    completed,
    failures,
    sampleResult,
    environment,
    environmentQualified: qualified,
    notAttempted: planned - attempted,
    missingResults: attempted - completed,
  });
  if (!qualified || !complete || failures) process.exitCode = 1;
}
