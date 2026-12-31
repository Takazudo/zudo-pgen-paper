// This smoke qualifies only its own allocation. Every later diagnostic must
// independently repeat admission. No gallery fixtures, retries or warm-ups.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync, statfsSync } from "node:fs";
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Worker } from "node:worker_threads";

let paper,
  chromium,
  stage = "guard";
const read = (path) => readFileSync(path, "utf8");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const record = (receipt) => console.log(JSON.stringify(receipt));
const dist = "apps/demo/dist/";
const variant = "@jitl/quickjs-singlefile-browser-release-sync";
const version = "161.0.8219.4";

const plan = {
  source: "function draw(p, g) { p.line(g.points[0], g.points[1]); }",
  input: {
    width: 1200,
    height: 800,
    seed: 43,
    count: 64,
    palette: ["#57e7fb", "#8270ff", "#f36acb", "#ffb284"],
    points: [
      { x: 100, y: 200 },
      { x: 899, y: 399 },
    ],
    closed: false,
  },
};

// Independent S and Q receipts agree on the extracted Linux x64 binary
// for Playwright FFmpeg revision 1013. Never derive this pin at runtime.
const ffmpegSha256 =
  "e829f7f8c497178109f4a388247b778a86637bf075d7bba5834c797a9d61a269";

function verifyFFmpeg(bytes, trusted) {
  assert.match(trusted, /^[a-f0-9]{64}$/);
  assert.ok(Buffer.isBuffer(bytes));
  assert.equal(bytes.subarray(0, 4).toString("hex"), "7f454c46");
  const actual = sha(bytes);
  assert.equal(actual, trusted);
  return actual;
}

async function pins() {
  assert.equal(process.env.GITHUB_REPOSITORY, "Takazudo/zudo-pgen-paper");
  assert.equal(process.env.GITHUB_EVENT_NAME, "push");
  assert.equal(
    process.env.GITHUB_REF,
    "refs/heads/diag/paper-runner-smoke-c3514653-1260",
  );
  assert.equal(process.env.GITHUB_RUN_ATTEMPT, "1");
  assert.equal(process.env.GITHUB_RUN_NUMBER, "1");
  assert.equal(process.env.PAPER_RUNNER, "github-hosted");
  assert.equal(process.env.PAPER_NPM, "11.21.3");
  assert.equal(process.platform, "linux");
  assert.equal(process.arch, "x64");
  assert.equal(process.version, "v26.15.0");
  assert.match(read("/etc/os-release"), /^VERSION_ID="24\.04"$/m);
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.ok(process.getuid() !== 0);
  entering("ffmpeg-identity-hold");
  assert.match(ffmpegSha256, /^[a-f0-9]{64}$/);
  entering("imports");
  paper = await import("@takazudo/zudo-pgen-paper");
  ({ chromium } = await import("playwright-core"));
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
  const ffmpeg = manifest.browsers.find((b) => b.name === "ffmpeg");
  assert.equal(ffmpeg.revision, "1013");
  entering("executable-resolution");
  const binary = chromium.executablePath();
  assert.ok(
    binary.startsWith(process.env.PLAYWRIGHT_BROWSERS_PATH + "/chromium-1260/"),
  );
  entering("executable-read");
  const chromiumHash = sha(readFileSync(binary));
  assert.equal(
    chromiumHash,
    "845dfc68a3c00704d449ff4073a2ac633603fc02348d841f6130b56bc4e442ee",
  );
  entering("ffmpeg-read");
  const ff = readFileSync(
    join(process.env.PLAYWRIGHT_BROWSERS_PATH, "ffmpeg-1013", "ffmpeg-linux"),
  );
  const ffmpegHash = verifyFFmpeg(ff, ffmpegSha256);
  entering("guest-limits");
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
    chromium: chromiumHash,
    ffmpegRevision: ffmpeg.revision,
    ffmpeg: ffmpegHash,
  });
  return binary;
}

// This host function runs unchanged in Node and as an external browser module.
// Observe the existing worker protocol. Only the stock runner owns the timers.
async function sample(api, spawn, plan) {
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
    id: "line",
    source: plan.source,
    input: plan.input,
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
  assert.ok(stat.length === 8 && stat.every(Number.isSafeInteger));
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
  let memoryLevels = 0;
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
      memoryLevels++;
      const max = read(join(dir, "memory.max")).trim();
      if (max !== "max")
        free = Math.min(
          free,
          Number(max) - Number(read(join(dir, "memory.current"))),
        );
    }
  }
  assert.ok(memoryLevels > 0);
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
  for (const r of [a, b]) {
    assert.ok(Number.isFinite(r.elapsed) && r.elapsed >= 0);
    assert.ok(Number.isSafeInteger(r.ticks) && r.ticks >= 0);
    assert.ok(Number.isSafeInteger(r.idle) && r.idle >= 0 && r.idle <= r.ticks);
  }
  const elapsed = b.elapsed - a.elapsed;
  assert.ok(Number.isFinite(elapsed) && elapsed > 0);
  const ticks = b.ticks - a.ticks;
  const idleTicks = b.idle - a.idle;
  assert.ok(ticks > 0 && idleTicks >= 0 && idleTicks <= ticks);
  return {
    ms: elapsed,
    throttleEvents: b.throttled - a.throttled,
    stealTicks: b.steal - a.steal,
    pressureUs: b.pressure - a.pressure,
    busy: (ticks - idleTicks) / ticks,
  };
}

function capacity(r) {
  assert.equal(r.cpus, 4);
  assert.match(r.affinity, /^0-3$/);
  assert.ok(r.quotas.length > 0);
  for (const q of r.quotas) {
    assert.match(q, /^(max|[1-9][0-9]*) [1-9][0-9]*$/);
    const [limit, period] = q.split(" ");
    assert.ok(limit === "max" || Number(limit) >= 4 * Number(period));
  }
  for (const v of [r.freeMiB, r.diskMiB])
    assert.ok(Number.isSafeInteger(v) && v >= 4096);
  for (const v of [r.pressure, r.throttled, r.steal, r.ticks, r.idle])
    assert.ok(Number.isSafeInteger(v) && v >= 0);
  assert.ok(r.ticks >= r.idle);
}
function pressureOK(d, idle) {
  // Keep the original rounded bound and also require unrounded compliance.
  const limit = (idle ? 10 : 50) * Math.min(d.ms, Math.round(d.ms));
  return d.pressureUs >= 0 && d.pressureUs <= limit;
}

function quiet(d, idle) {
  // Admission requires <=5% CPU use and <=1% CPU pressure over three seconds.
  // Allow <=5% pressure while running. Physical CPU exclusivity is unknown.
  return (
    d.throttleEvents === 0 &&
    d.stealTicks === 0 &&
    pressureOK(d, idle) &&
    Number.isFinite(d.busy) &&
    d.busy >= 0 &&
    d.busy <= 1 &&
    (!idle || d.busy <= 0.05)
  );
}

// Never forward arbitrary console data into the job log.
function receipt(result) {
  const { outcome, readyMs, hostRoundTripMs, hostTotalMs } = result;
  const allowed = [
    "ok",
    "vm-timeout",
    "response-watchdog",
    "startup-watchdog",
    "INVALID_INPUT",
    "INVALID_COMMAND",
    "LIMIT_EXCEEDED",
    "EXECUTION_FAILED",
    "UNSUPPORTED_VERSION",
    "CANCELLED",
  ];
  assert.ok(allowed.includes(outcome));
  for (const ms of [readyMs, hostRoundTripMs, hostTotalMs])
    assert.ok(ms === null || (Number.isFinite(ms) && ms >= 0));
  const timing = { outcome, readyMs, hostRoundTripMs, hostTotalMs };
  if (outcome !== "ok") return timing;
  const { drawing, marks } = result;
  assert.match(drawing, /^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(marks) && marks >= 0);
  return { ...timing, drawing, marks };
}

function gate(a, b, idle) {
  capacity(a);
  capacity(b);
  assert.deepEqual(a.quotas, b.quotas);
  assert.equal(a.affinity, b.affinity);
  const d = delta(a, b);
  assert.ok(quiet(d, idle));
  return d;
}

function idleGate(samples) {
  assert.equal(samples.length, 31);
  for (let i = 1; i <= 30; i++)
    assert.ok(gate(samples[i - 1], samples[i], true).ms >= 100);
  const total = gate(samples[0], samples[30], true);
  assert.ok(total.ms >= 3000);
  return total;
}

function verifyLine(result, expected) {
  const r = receipt(result);
  assert.equal(r.outcome, "ok");
  assert.equal(r.marks, 1);
  assert.equal(r.drawing, expected);
  for (const t of [r.readyMs, r.hostRoundTripMs, r.hostTotalMs])
    assert.ok(Number.isFinite(t) && t >= 0);
}

async function once(runtime, run) {
  entering(runtime + "-admission");
  const samples = [resources()];
  capacity(samples[0]);
  record({ runtime, before: samples[0] });
  for (let i = 1; i <= 30; i++) {
    const last = samples.at(-1);
    await sleep(100);
    const next = resources();
    record({ runtime, slice: i, ...delta(last, next) });
    gate(last, next, true);
    samples.push(next);
  }
  record({ runtime, idle: idleGate(samples) });
  const before = samples.at(-1);
  entering(runtime + "-line");
  const result = receipt(await run());
  const after = resources();
  record({ runtime, after, ...result, counters: delta(before, after) });
  entering(runtime + "-pressure");
  gate(before, after, false);
  entering(runtime + "-output");
  verifyLine(result, expected);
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

    "button.onclick = async () => {",
    "  button.disabled = true;",
    "  const result = await sample(paper, spawn, plan);",
    '  console.info("line " + JSON.stringify(result));',

    "};",
    "button.disabled = false;",
  ].join("\n");
}

// Only emit literals. Playwright startup errors can contain full launch
// arguments, paths, process output and remediation suggestions.
function classify(error) {
  if (stage === "ffmpeg-identity-hold") return "missing-trusted-ffmpeg-hash";
  if (error?.name === "TimeoutError") return "host-timeout";
  if (stage === "executable-read") {
    if (error?.code === "ENOENT") return "missing-before-launch";
    if (error?.code === "EACCES" || error?.code === "EPERM")
      return "read-denied";
    return "read-failed";
  }
  if (stage === "executable-resolution") return "resolution-failed";
  if (stage === "sandboxed-launch") {
    const text = error instanceof Error ? error.message.slice(0, 8192) : "";
    if (/Chromium sandboxing failed!|No usable sandbox!/.test(text))
      return "sandbox-unavailable";
    if (
      text.includes("Host system is missing dependencies") ||
      text.includes("error while loading shared libraries")
    )
      return "missing-dependency";
    if (
      error?.code === "ENOENT" ||
      /executable (doesn't exist|not found)|spawn .* ENOENT/i.test(text)
    )
      return "missing-executable";
    if (/EACCES|EPERM|Permission denied/.test(text)) return "access-denied";
    if (/process did exit|browser has been closed/.test(text))
      return "browser-exited";
  }
  if (stage === "browser-version" && error?.code === "ERR_ASSERTION")
    return "version-mismatch";
  if (stage === "page-policy" && error?.code === "ERR_ASSERTION")
    return "policy-mismatch";
  if (stage.endsWith("-admission")) return "admission-inconclusive";
  return "unclassified";
}

function entering(name) {
  stage = name;
  record({ stage, event: "start" });
}

async function browserSmoke(plan, binary) {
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
    blocked = null,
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
    entering("loopback-listen");
    await new Promise((resolve, reject) =>
      server.once("error", reject).listen(0, "127.0.0.1", resolve),
    );
    origin = "http://127.0.0.1:" + server.address().port;
    entering("sandboxed-launch");
    browser = await chromium.launch({
      executablePath: binary,
      chromiumSandbox: true,
      headless: true,
    });
    entering("browser-version");
    const actual = browser.version();
    assert.equal(actual, version);
    record({ browser: version });
    entering("page-create");
    const page = await browser.newPage({
      bypassCSP: false,
      serviceWorkers: "block",
    });
    entering("page-setup");
    page.setDefaultTimeout(9000);
    page.on("crash", () => {
      blocked ??= "page-crash";
    });
    page.on("pageerror", () => {
      blocked ??= "page-error";
    });
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text()))
        blocked ??= "policy-violation";
    });
    await page.route("**/*", (route) => {
      if (new URL(route.request().url()).origin === origin)
        return route.continue();
      blocked ??= "off-origin";
      return route.abort();
    });
    entering("page-navigation");
    const response = await page.goto(origin);
    assert.equal(response?.status(), 200);
    entering("page-policy");
    assert.equal(
      await response.headerValue("content-security-policy"),
      pagePolicy,
    );
    entering("page-ready");
    const button = page.locator("button:enabled");
    await button.waitFor();
    assert.ok(!blocked);
    await once("chromium", async () => {
      // Subscribe before the single click. Avoid DOM polling during the run.
      const prefix = "line ";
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
    assert.ok(!blocked && served === 1);
    entering("browser-close");
  } catch (error) {
    if (blocked) record({ stage, signal: blocked });
    throw error;
  } finally {
    try {
      await browser?.close();
    } catch (error) {
      if (stage === "browser-close") throw error;
      record({ stage: "browser-close", outcome: "cleanup-failure" });
    } finally {
      server.close();
      server.closeAllConnections();
    }
  }
}

let expected;
async function hosted() {
  try {
    const binary = await pins();
    entering("reference");
    // Trusted built-in API call, independent of the guest text.
    const reference = paper.buildDrawing(
      (p, g) => {
        p.line(g.points[0], g.points[1]);
      },
      plan.input,
      paper.GUEST_LIMITS,
    );
    assert.equal(reference.commands.length, 1);
    expected = sha(
      JSON.stringify(paper.parseDrawing(reference, paper.GUEST_LIMITS)),
    );
    const cpu = read("/proc/cpuinfo").match(/^model name\s*:\s*(.+)$/m)[1];
    record({ cpu, expected, scope: "this allocation only" });
    await browserSmoke(plan, binary);
    await once("node", () =>
      sample(
        paper,
        () =>
          new Worker(
            new URL("../../apps/demo/test/worker.mjs", import.meta.url),
          ),
        plan,
      ),
    );
    record({
      outcome: "smoke-pass",
      scope: "this allocation only; repeat admission for any later diagnostic",
    });
  } catch (error) {
    record({ stage, outcome: "rejected", category: classify(error) });
    process.exitCode = 1;
  }
}

function selfTest() {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    elapsed: i * 100,
    cpus: 4,
    affinity: "0-3",
    quotas: ["max 100000", "400000 100000"],
    freeMiB: 4096,
    diskMiB: 4096,
    pressure: i * 1000,
    throttled: 0,
    steal: 0,
    ticks: i * 40,
    idle: i * 38,
  }));
  const a = rows[0],
    b = rows[1];
  assert.equal(idleGate(rows).ms, 3000);
  assert.equal(gate(a, { ...b, pressure: 5000 }, false).pressureUs, 5000);
  let rejected = 0;
  const reject = (fn) => {
    assert.throws(fn);
    rejected++;
  };
  reject(() => idleGate(rows.slice(1)));
  const start = { ...a, ticks: 100, idle: 90 };
  for (const [ticks, idle] of [
    [99, 89],
    [140, 88],
    [140, 135],
    [100, 90],
    [undefined, 90],
    [140, undefined],
    [Infinity, 90],
    [140, NaN],
    [140, 141],
    [140.5, 91],
  ]) {
    for (const isIdle of [false, true])
      reject(() => gate(start, { ...b, ticks, idle }, isIdle));
  }
  const active = { ...b, ticks: 140, idle: 92 };
  assert.equal(gate(start, active, false).busy, 0.95);
  reject(() => gate(start, active, true));
  // Synthetic byte strings exercise only the verifier, never an executable.
  const mock = Buffer.from("7f454c4601", "hex");
  const other = Buffer.from("7f454c4602", "hex");
  const nonElf = Buffer.from("invalid");
  const mockPin = sha(mock);
  assert.match(ffmpegSha256, /^[a-f0-9]{64}$/);
  reject(() => verifyFFmpeg(mock, ffmpegSha256));
  assert.equal(verifyFFmpeg(mock, mockPin), mockPin);
  reject(() => verifyFFmpeg(mock, null));
  reject(() => verifyFFmpeg(undefined, mockPin));
  reject(() => verifyFFmpeg(nonElf, sha(nonElf)));
  reject(() => verifyFFmpeg(other, mockPin));
  reject(() => verifyFFmpeg(mock, sha(other)));
  reject(() => capacity({ ...a, quotas: [] }));
  reject(() => capacity({ ...a, quotas: ["399999 100000"] }));
  reject(() => capacity({ ...a, throttled: undefined }));
  reject(() => capacity({ ...a, freeMiB: NaN }));
  reject(() => capacity({ ...a, diskMiB: Infinity }));
  reject(() => gate(a, { ...b, quotas: ["max 100000"] }, false));
  reject(() => gate(a, { ...b, pressure: undefined }, false));
  reject(() => gate(a, { ...b, elapsed: NaN }, false));
  reject(() => gate(a, { ...b, idle: 41 }, true));
  reject(() => gate(a, { ...b, elapsed: 99.9, pressure: 1000 }, true));
  reject(() => gate(a, { ...b, elapsed: 100.4, pressure: 1001 }, true));
  for (const change of [
    { cpus: 3 },
    { cpus: 5 },
    { freeMiB: 4095 },
    { diskMiB: 4095 },
    { quotas: [] },
    { quotas: ["399999 100000"] },
    { pressure: undefined },
    { pressure: 1001 },
    { steal: 1 },
    { throttled: 1 },
    { elapsed: 99 },
    { idle: 37 },
    { affinity: "0-2" },
    { ticks: 0 },
  ]) {
    const bad = rows.slice();
    bad[1] = { ...b, ...change };
    reject(() => idleGate(bad));
  }
  for (const change of [
    { pressure: 5001 },
    { elapsed: 10.6, pressure: 540 },
    { elapsed: 10.4, pressure: 515 },
    { elapsed: 0 },
    { steal: 1 },
    { throttled: 1 },
  ]) {
    reject(() => gate(a, { ...b, ...change }, false));
  }
  const good = {
    outcome: "ok",
    readyMs: 10,
    hostRoundTripMs: 6,
    hostTotalMs: 16,
    marks: 1,
    drawing: "a".repeat(64),
  };
  verifyLine(good, good.drawing);
  for (const change of [
    { marks: 2 },
    { drawing: "b".repeat(64) },
    { outcome: "vm-timeout" },
    { outcome: "startup-watchdog" },
    { outcome: "response-watchdog" },
    { hostRoundTripMs: null },
  ]) {
    reject(() => verifyLine({ ...good, ...change }, good.drawing));
  }
  stage = "sandboxed-launch";
  assert.equal(
    classify(new Error("executable doesn't exist at path")),
    "missing-executable",
  );
  assert.equal(
    classify(new Error("Chromium sandboxing failed!")),
    "sandbox-unavailable",
  );
  stage = "executable-read";
  assert.equal(classify({ code: "ENOENT" }), "missing-before-launch");
  assert.ok(!client("/worker.js").includes("plan.schedule"));
  record({ offline: "pass", rejected });
}
if (process.argv.length === 3 && process.argv[2] === "--self-test") selfTest();
else if (process.argv.length === 3 && process.argv[2] === "--hosted")
  await hosted();
else process.exitCode = 2;
