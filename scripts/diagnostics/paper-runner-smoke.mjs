// This smoke qualifies only its own allocation. Every later diagnostic must
// independently repeat admission. No gallery fixtures, retries or warm-ups.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, globSync, readFileSync, statfsSync } from "node:fs";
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
    "refs/heads/diag/paper-runner-smoke-sm05-88661840-2204-1260",
  );
  assert.equal(process.env.GITHUB_RUN_ATTEMPT, "1");
  assert.equal(process.env.GITHUB_RUN_NUMBER, "1");
  assert.equal(process.env.PAPER_RUNNER, "github-hosted");
  assert.equal(process.env.PAPER_NPM, "11.21.3");
  assert.equal(process.platform, "linux");
  assert.equal(process.arch, "x64");
  assert.equal(process.version, "v26.15.0");
  assert.match(read("/etc/os-release"), /^VERSION_ID="22\.04"$/m);
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.ok(process.getuid() !== 0);
  entering("ffmpeg-identity-hold");
  assert.match(ffmpegSha256, /^[a-f0-9]{64}$/);
  entering("imports");
  paper = await import("@takazudo/zudo-pgen-paper");
  ({ chromium } = await import("playwright-core"));
  entering("lock");
  const lock = JSON.parse(read("package-lock.json")).packages;
  for (const [name, expected] of [
    [variant, "0.32.0"],
    ["quickjs-emscripten-core", "0.32.0"],
    ["playwright-core", "1.66.1"],
  ]) {
    const root = "node_modules/" + name;
    assert.equal(JSON.parse(read(root + "/package.json")).version, expected);
    assert.equal(lock[root].version, expected);
    assert.ok(lock[root].integrity);
  }
  entering("quickjs");
  const quickjs = sha(
    readFileSync(
      "node_modules/" + variant + "/dist/emscripten-module.browser.mjs",
    ),
  );
  assert.equal(
    quickjs,
    "87a860137228c270aec26d601e5cc7756a30bb5620d3bea3c577ff490d766337",
  );
  entering("manifest");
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
  verifyFFmpeg(ff, ffmpegSha256);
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
  failedGate = "missing-counter";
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
  const snapshot = {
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
  failedGate = "none";
  return snapshot;
}

function delta(a, b) {
  failedGate = "invalid-counter";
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
  failedGate = "none";
  return {
    ms: elapsed,
    throttleEvents: b.throttled - a.throttled,
    stealTicks: b.steal - a.steal,
    pressureUs: b.pressure - a.pressure,
    busy: (ticks - idleTicks) / ticks,
  };
}

function capacity(r) {
  failedGate = "capacity";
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
  failedGate = "none";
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
  if (!quiet(d, idle))
    failedGate =
      d.throttleEvents !== 0
        ? "throttling"
        : d.stealTicks !== 0
          ? "steal"
          : !pressureOK(d, idle)
            ? "pressure"
            : "busy";
  assert.ok(quiet(d, idle));
  return d;
}

function idleGate(samples) {
  assert.equal(samples.length, 31);
  for (let i = 1; i <= 30; i++) {
    const d = gate(samples[i - 1], samples[i], true);
    if (d.ms < 100) failedGate = "short-interval";
    assert.ok(d.ms >= 100);
  }
  const total = gate(samples[0], samples[30], true);
  if (total.ms < 3000) failedGate = "short-interval";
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

// Only bounded counters are retained while sampling. Report after cleanup.
const stats = () => ({
  waitCount: 0,
  intervals: 0,
  attempts: 0,
  outcome: "none",
});
const measurements = { chromium: stats(), node: stats() };
let runtimeName = "none",
  signalName = "none",
  failedGate = "none";

// SM05 measures settled admission only. The two preparation endpoints
// cannot rule out transient changes between them. Busy and PSI during
// preparation are descriptive, never a basis for extending or selecting it.
function waitBounds(ms) {
  failedGate = "invalid-wait";
  assert.ok(Number.isFinite(ms));
  if (ms < 3000) failedGate = "wait-early";
  if (ms > 4000) failedGate = "wait-late";
  assert.ok(ms >= 3000 && ms <= 4000);
  failedGate = "none";
}

function verifyWait(m) {
  failedGate = "invalid-wait";
  assert.equal(m.waitCount, 1);
  assert.equal(m.samples[0], m.waitEnd);
  const { waitStart: a, waitEnd: b } = m;
  capacity(a);
  capacity(b);
  failedGate = "capacity";
  assert.equal(a.affinity, b.affinity);
  assert.deepEqual(a.quotas, b.quotas);
  const d = delta(a, b);
  failedGate = "invalid-counter";
  assert.deepEqual(m.wait, d);
  assert.ok(Number.isSafeInteger(d.pressureUs) && d.pressureUs >= 0);
  assert.ok(Number.isFinite(d.busy) && d.busy >= 0 && d.busy <= 1);
  failedGate = "throttling";
  assert.equal(d.throttleEvents, 0);
  failedGate = "steal";
  assert.equal(d.stealTicks, 0);
  waitBounds(m.sleepMs);
  waitBounds(d.ms);
  failedGate = "invalid-wait";
  assert.ok(a.elapsed <= m.sleepStart && m.sleepEnd <= b.elapsed);
  assert.equal(m.sleepMs, m.sleepEnd - m.sleepStart);
  assert.ok(m.sleepMs <= d.ms);
  failedGate = "none";
}

const host = {
  snapshot: resources,
  delay: sleep,
  now: () => performance.now(),
};
async function once(
  runtime,
  run,
  check = () => {},
  clock = host,
  m = measurements[runtime],
) {
  runtimeName = runtime;
  entering(runtime + "-wait");
  failedGate = "duplicate-wait";
  assert.equal(m.waitCount, 0);
  assert.equal(m.intervals, 0);
  assert.equal(m.attempts, 0);
  failedGate = "none";
  check();
  m.waitStart = clock.snapshot();
  m.resources = m.waitStart;
  capacity(m.waitStart);
  m.waitCount++;
  m.sleepStart = clock.now();
  await clock.delay(3000);
  m.sleepEnd = clock.now();
  m.sleepMs = m.sleepEnd - m.sleepStart;
  m.waitEnd = clock.snapshot();
  m.resources = m.waitEnd;
  const samples = (m.samples = [m.waitEnd]);
  m.wait = delta(m.waitStart, m.waitEnd);
  check();
  verifyWait(m);
  entering(runtime + "-admission");
  for (let i = 1; i <= 30; i++) {
    check();
    const last = samples.at(-1);
    await clock.delay(100);
    const next = clock.snapshot();
    m.resources = next;
    m.slice = delta(last, next);
    m.intervals = i;
    check();
    gate(last, next, true);
    if (m.slice.ms < 100) failedGate = "short-interval";
    assert.ok(m.slice.ms >= 100);
    samples.push(next);
  }
  m.total = delta(samples[0], samples[30]);
  idleGate(samples);
  verifyWait(m);
  check();
  const before = samples.at(-1);
  entering(runtime + "-line");
  m.attempts++;
  const result = receipt(await run());
  m.outcome = result.outcome;
  m.timing = result;
  entering(runtime + "-pressure");
  const after = clock.snapshot();
  m.active = delta(before, after);
  m.resources = after;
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
  if (failedGate !== "none") return failedGate;
  if (error?.code === "ENOENT") return "read-error";
  if (error?.code === "EACCES" || error?.code === "EPERM") return "read-denied";
  if (error?.code === "ERR_ASSERTION") return "assertion";
  if (stage.endsWith("-admission")) return "admission-inconclusive";
  return "unclassified";
}

function entering(name) {
  stage = name;
  failedGate = "none";
}

async function closeHosts(browser, server) {
  try {
    if (browser) {
      await browser.close();
      assert.ok(!browser.isConnected());
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    assert.ok(!server.listening);
  }
}

function checkPageSignal(blocked) {
  if (blocked) {
    failedGate = "page-signal";
    assert.fail();
  }
}

async function browserSmoke(plan, binary) {
  runtimeName = "chromium";
  entering("browser-policy");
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
    closing = false,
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
    entering("page-create");
    const page = await browser.newPage({
      bypassCSP: false,
      serviceWorkers: "block",
    });
    entering("page-setup");
    page.setDefaultTimeout(9000);
    page.on("close", () => {
      if (!closing) blocked ??= "page-error";
    });
    browser.on("disconnected", () => {
      if (!closing) blocked ??= "page-error";
    });
    const guardPage = () => {
      if (page.isClosed() || !browser.isConnected() || served !== 0)
        blocked ??= "page-error";
      checkPageSignal(blocked);
    };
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
    await once(
      "chromium",
      async () => {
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
      },
      guardPage,
    );
    assert.ok(!blocked && served === 1);
    entering("browser-close");
    closing = true;
  } catch (error) {
    if (blocked) signalName = blocked;
    throw error;
  } finally {
    try {
      await closeHosts(browser, server);
    } catch (error) {
      signalName = "cleanup-failure";
      if (stage === "browser-close") throw error;
    }
  }
  if (blocked) {
    signalName = blocked;
    failedGate = "page-signal";
    assert.fail();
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
    assert.ok(cpu);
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
    entering("complete");
  } catch (error) {
    process.exitCode = 1;
    publish(classify(error));
    return;
  }
  publish("pass");
}

function token(value, options) {
  assert.ok(options.split(" ").includes(value));
  return value;
}
function metric(value) {
  if (value == null || !Number.isFinite(value) || Math.abs(value) > 1e12)
    return "na";
  return String(Math.round(value * 1e6) / 1e6);
}
// Check the same six-decimal representation as the independent summary.
// Never use an epsilon to turn a failed interval into a pass.
function verifyReportedPrefix(total, slice) {
  for (const d of [total, slice]) {
    assert.ok(Number.isFinite(d.ms) && d.ms >= 0 && d.ms <= 120000);
    assert.ok(Number.isSafeInteger(d.pressureUs) && d.pressureUs >= 0);
  }
  const ns = Math.round(total.ms * 1e6) - Math.round(slice.ms * 1e6);
  const pressure = total.pressureUs - slice.pressureUs;
  assert.ok(ns >= 2900000000 && pressure >= 0 && pressure * 100000 <= ns);
}

// Recheck the retained samples after cleanup. A success label alone is
// insufficient, even if the caller supplies plausible aggregate values.
function verifyMeasurement(m) {
  verifyWait(m);
  assert.notEqual(metric(m.wait.pressureUs), "na");
  assert.equal(m.intervals, 30);
  assert.equal(m.attempts, 1);
  assert.equal(m.outcome, "ok");
  assert.deepEqual(m.total, idleGate(m.samples));
  assert.deepEqual(m.slice, gate(m.samples[29], m.samples[30], true));
  verifyReportedPrefix(m.total, m.slice);
  assert.deepEqual(m.active, gate(m.samples[30], m.resources, false));
  verifyLine(m.timing, expected);
  const { readyMs, hostRoundTripMs, hostTotalMs } = m.timing;
  assert.ok(readyMs <= hostTotalMs && hostRoundTripMs <= hostTotalMs);
  for (const value of [
    readyMs,
    hostRoundTripMs,
    hostTotalMs,
    m.resources.freeMiB,
    m.resources.diskMiB,
  ])
    assert.notEqual(metric(value), "na");
  for (const d of [m.slice, m.total, m.active]) {
    for (const value of Object.values(d)) assert.notEqual(metric(value), "na");
    assert.ok(Number(metric(d.ms)) > 0);
  }
}
function formatReport(category) {
  const phase = token(
    stage,
    "guard ffmpeg-identity-hold imports lock quickjs manifest executable-resolution executable-read ffmpeg-read guest-limits reference browser-policy loopback-listen sandboxed-launch browser-version page-create page-setup page-navigation page-policy page-ready browser-close chromium-wait node-wait chromium-admission chromium-line chromium-pressure chromium-output node-admission node-line node-pressure node-output complete",
  );
  const kind = token(
    category,
    "pass missing-trusted-ffmpeg-hash host-timeout missing-before-launch read-denied read-failed resolution-failed sandbox-unavailable missing-dependency missing-executable access-denied browser-exited version-mismatch policy-mismatch admission-inconclusive unclassified assertion missing-counter capacity invalid-counter throttling steal pressure busy short-interval read-error invalid-wait duplicate-wait wait-early wait-late page-signal",
  );
  const runtime = token(runtimeName, "none chromium node");
  assert.equal(phase === "complete", kind === "pass");
  if (kind === "pass") {
    assert.equal(runtime, "node");
    assert.equal(signalName, "none");
    verifyMeasurement(measurements.chromium);
    verifyMeasurement(measurements.node);
  }
  const parts = [
    "stage=" + phase,
    "class=" + kind,
    "runtime=" + runtime,
    "signal=" +
      token(
        signalName,
        "none off-origin page-crash page-error policy-violation cleanup-failure",
      ),
  ];
  for (const [key, m] of Object.entries(measurements)) {
    const name = token(key, "chromium node");
    assert.ok(
      Number.isInteger(m.intervals) && m.intervals >= 0 && m.intervals <= 30,
    );
    assert.ok(m.attempts === 0 || m.attempts === 1);
    parts.push(
      name + "Intervals=" + m.intervals,
      name + "Attempts=" + m.attempts,
      name +
        "Outcome=" +
        token(
          m.outcome,
          "none ok vm-timeout response-watchdog startup-watchdog INVALID_INPUT INVALID_COMMAND LIMIT_EXCEEDED EXECUTION_FAILED UNSUPPORTED_VERSION CANCELLED",
        ).replaceAll("_", "-"),
    );
    assert.ok(m.waitCount === 0 || m.waitCount === 1);
    parts.push(
      name + "WaitCount=" + m.waitCount,
      name + "SleepMs=" + metric(m.sleepMs),
      name + "WaitMs=" + metric(m.wait?.ms),
      name + "WaitPressureUs=" + metric(m.wait?.pressureUs),
      name + "WaitBusy=" + metric(m.wait?.busy),
      name +
        "WaitThrottleSteal=" +
        metric(m.wait?.throttleEvents) +
        "," +
        metric(m.wait?.stealTicks),
    );
    for (const k of ["cpus", "freeMiB", "diskMiB"])
      parts.push(name + k + "=" + metric(m.resources?.[k]));
    for (const k of ["readyMs", "hostRoundTripMs", "hostTotalMs"])
      parts.push(name + k + "=" + metric(m.timing?.[k]));
    for (const group of ["slice", "total", "active"]) {
      const d = m[group];

      for (const k of [
        "ms",
        "throttleEvents",
        "stealTicks",
        "pressureUs",
        "busy",
      ])
        parts.push(name + group + k + "=" + metric(d?.[k]));
    }
  }
  assert.equal(parts.length, 64);
  const line = parts.join(" ");
  assert.ok(line.length <= 2048);
  return line;
}
function publish(category) {
  let report;
  try {
    report = formatReport(category);
  } catch {
    process.exitCode = 1;
    report = "inconsistent-receipt";
  }
  appendFileSync(process.env.GITHUB_OUTPUT, "receipt=" + report + "\n");
}

async function selfTest() {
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
  stage = "sandboxed-launch";
  runtimeName = "chromium";
  const leak = "https://private.invalid/path?secret=123\n::error::raw";
  const safe = formatReport(classify(new Error(leak)));
  assert.ok(
    !safe.includes("private") &&
      !safe.includes("secret") &&
      !safe.includes("::"),
  );
  reject(() => formatReport(leak));
  reject(() => formatReport("pass"));
  stage = leak;
  reject(() => formatReport("assertion"));
  stage = "chromium-admission";
  runtimeName = leak;
  reject(() => formatReport("assertion"));
  runtimeName = "chromium";
  const mockReport = measurements.chromium;
  mockReport.intervals = 31;
  reject(() => formatReport("assertion"));
  mockReport.intervals = 1;
  mockReport.attempts = 2;
  reject(() => formatReport("assertion"));
  mockReport.attempts = 0;
  mockReport.outcome = leak;
  reject(() => formatReport("assertion"));
  mockReport.outcome = "none";
  mockReport.slice = delta(a, b);
  assert.ok(
    formatReport("pressure").includes("chromiumIntervals=1 chromiumAttempts=0"),
  );
  assert.equal(metric(leak), "na");
  assert.equal(metric(Infinity), "na");
  for (const [change, why] of [
    [{ pressure: 1001 }, "pressure"],
    [{ idle: 37 }, "busy"],
    [{ steal: 1 }, "steal"],
    [{ throttled: 1 }, "throttling"],
    [{ ticks: 0, idle: 0 }, "invalid-counter"],
    [{ cpus: 3 }, "capacity"],
  ]) {
    reject(() => gate(a, { ...b, ...change }, true));
    assert.equal(classify(new Error(leak)), why);
  }
  stage = "complete";
  runtimeName = "node";
  reject(() => formatReport("pass"));
  expected = sha("synthetic");
  // All times and counters here are synthetic. Preparation is intentionally
  // busy (80% CPU, 300000 us PSI). Each measured interval is exactly at the limit.
  function trial({
    sleepMs = 3000,
    span = 3000,
    change = () => {},
    runtime = "chromium",
    signalAt = -1,
    signal = "page-error",
  } = {}) {
    const samples = rows.map((r) => ({
      ...r,
      elapsed: r.elapsed + span,
      ticks: r.ticks + 1200,
      idle: r.idle + 240,
      pressure: r.pressure + 300000,
    }));
    change(samples);
    const end = {
      ...samples[30],
      elapsed: span + 3100,
      ticks: 2440,
      idle: 1382,
      pressure: 335000,
    };
    const feed = [a, ...samples, end];
    const m = stats(),
      calls = [],
      times = [0, sleepMs];
    let workers = 0,
      blocked = null;
    const clock = {
      snapshot: () => feed.shift(),
      now: () => times.shift(),
      delay: async (ms) => {
        calls.push(ms);
        if (calls.length === signalAt) blocked ??= signal;
      },
    };
    const run = async () => {
      workers++;
      return {
        outcome: "ok",
        marks: 1,
        drawing: expected,
        readyMs: 10,
        hostRoundTripMs: 20,
        hostTotalMs: 30,
      };
    };
    return {
      m,
      calls,
      workers: () => workers,
      start: () => once(runtime, run, () => checkPageSignal(blocked), clock, m),
    };
  }
  let waitRejected = 0;
  for (const opts of [
    { sleepMs: 2999.9999999 },
    { sleepMs: 4000.0000001, span: 4001 },
    { span: 2999.9999999 },
    { span: 4000.0000001 },
    { sleepMs: 3001, span: 3000 },
    { sleepMs: NaN },
    { signalAt: 1 },
    { signalAt: 1, signal: "page-crash" },
    { signalAt: 1, signal: "policy-violation" },
    { signalAt: 1, signal: "off-origin" },
    { signalAt: 31 },
    { change: (r) => r[0].steal++ },
    { change: (r) => r[0].throttled++ },
    { change: (r) => (r[0].ticks = 0) },
    { change: (r) => (r[0].pressure = -1) },
    { change: (r) => (r[0].affinity = "0-2") },
    { change: (r) => (r[0].quotas = ["max 100000"]) },
    { change: (r) => (r[0].freeMiB = 4095) },
    { change: (r) => delete r[0].diskMiB },
    { change: (r) => r[14].pressure++ },
    { change: (r) => delete r[15].idle },
    { change: (r) => r[30].pressure++ },
    { change: (r) => (r[1].elapsed -= 0.1) },
  ]) {
    const t = trial(opts);
    await assert.rejects(t.start);
    if (opts.signalAt) assert.equal(failedGate, "page-signal");
    assert.equal(t.workers(), 0);
    assert.equal(t.m.attempts, 0);
    assert.equal(t.calls.filter((ms) => ms === 3000).length, 1);
    waitRejected++;
  }
  const sm04 = trial({
    change: (r) =>
      Object.assign(r[1], {
        elapsed: 3102.367383,
        ticks: 1241,
        idle: 278,
        pressure: 301338,
      }),
  });
  await assert.rejects(sm04.start);
  assert.equal(failedGate, "pressure");
  assert.deepEqual(sm04.calls, [3000, 100]);
  assert.equal(sm04.m.slice.pressureUs, 1338);
  assert.equal(metric(sm04.m.slice.ms), "102.367383");
  assert.equal(metric(sm04.m.slice.busy), "0.073171");
  assert.equal(sm04.workers(), 0);
  waitRejected++;
  for (const fault of ["browser", "server", null]) {
    const events = [];
    const closure = closeHosts(
      {
        async close() {
          events.push("browser");
          if (fault === "browser") throw Error();
        },
        isConnected: () => false,
      },
      {
        close(cb) {
          queueMicrotask(() => {
            events.push("closed");
            cb(fault === "server" ? Error() : null);
          });
        },
        closeAllConnections() {
          events.push("drain");
        },
        listening: false,
      },
    ).then(() => events.push("node"));
    if (fault) {
      await assert.rejects(closure);
      waitRejected++;
    } else await closure;
    assert.deepEqual(events, [
      "browser",
      "drain",
      "closed",
      ...(fault ? [] : ["node"]),
    ]);
  }
  for (const [name, span] of [
    ["chromium", 3000],
    ["node", 4000],
  ]) {
    const t = trial({ runtime: name, span, sleepMs: span });
    await t.start();
    assert.equal(t.workers(), 1);
    assert.equal(t.m.wait.busy, 0.8);
    assert.equal(t.m.wait.pressureUs, 300000);
    assert.equal(t.m.waitEnd, t.m.samples[0]);
    assert.deepEqual(t.calls, [3000, ...Array(30).fill(100)]);
    await assert.rejects(t.start);
    assert.equal(failedGate, "duplicate-wait");
    assert.equal(t.workers(), 1);
    assert.equal(t.calls.length, 31);
    waitRejected++;
    measurements[name] = t.m;
  }
  runtimeName = "node";
  entering("complete");
  for (const name of ["node", "chromium"]) {
    const original = measurements[name];
    for (const mutate of [
      (m) => (m.samples[0] = { ...m.waitEnd }),
      (m) => (m.waitCount = 2),
      (m) => (m.waitCount = 0),
      (m) => delete m.sleepEnd,
      (m) => (m.sleepMs = 2999),
      (m) => (m.wait.ms = 4001),
      (m) => delete m.wait.pressureUs,
      (m) => (m.wait.busy = 2),
      (m) => m.wait.throttleEvents++,
      (m) => m.wait.stealTicks++,
      (m) => (m.waitStart.ticks = m.waitEnd.ticks),
      (m) => (m.waitStart.pressure = m.waitEnd.pressure + 1),
      (m) => m.total.pressureUs++,
    ]) {
      measurements[name] = structuredClone(original);
      mutate(measurements[name]);
      assert.throws(() => formatReport("pass"));
      waitRejected++;
    }
    measurements[name] = original;
  }
  const valid = formatReport("pass");
  assert.ok(
    valid.startsWith("stage=complete class=pass runtime=node signal=none "),
  );
  signalName = "page-error";
  reject(() => formatReport("pass"));
  signalName = "none";
  for (const runtime of ["node", "chromium"]) {
    const original = measurements[runtime];
    for (const mutate of [
      (m) => delete m.active,
      (m) => (m.resources.cpus = 2),
      (m) => {
        m.active.pressureUs++;
        m.resources.pressure++;
      },
      (m) => m.samples[9].pressure++,
      (m) => (m.resources.freeMiB = 4095),
      (m) => (m.resources.diskMiB = 4095),
      (m) => (m.resources.quotas = ["399999 100000"]),
      (m) => (m.resources.affinity = "0-1"),
      (m) => (m.slice.busy = 0.051),
      (m) => (m.total.throttleEvents = 1),
      (m) => (m.active.stealTicks = 1),
      (m) => (m.active.ms = NaN),
      (m) => (m.timing.readyMs = null),
      (m) => (m.timing.hostTotalMs = 1),
      (m) => (m.timing.marks = 0),
      (m) => (m.attempts = 0),
      (m) => (m.intervals = 29),
      (m) => (m.outcome = "none"),
    ]) {
      measurements[runtime] = structuredClone(original);
      mutate(measurements[runtime]);
      reject(() => formatReport("pass"));
    }
    measurements[runtime] = original;
  }
  assert.equal(formatReport("pass"), valid);
  signalName = leak;
  reject(() => formatReport("pass"));
  const prefix = (ms, pressureUs) => ({ ms, pressureUs });
  const limit = prefix(3000, 30000);
  verifyReportedPrefix(limit, prefix(100, 1000));
  verifyReportedPrefix(prefix(3000.123456, 30000), prefix(100.123456, 1000));
  verifyReportedPrefix(prefix(3000.223456, 30000), prefix(100.123456, 999));
  for (const [total, last] of [
    [limit, prefix(200, 1000)],
    [limit, prefix(100, 0)],
    [prefix(3000.123455, 30000), prefix(100.123456, 1000)],
    [prefix(3000.223455, 30000), prefix(100.123456, 999)],
  ])
    assert.throws(() => verifyReportedPrefix(total, last));
  assert.equal(rejected, 117);
  console.log(
    JSON.stringify({
      offline: "pass",
      rejected,
      waitRejected,
      prefixRejected: 4,
    }),
  );
}
if (process.argv.length === 3 && process.argv[2] === "--self-test")
  await selfTest();
else if (process.argv.length === 3 && process.argv[2] === "--hosted")
  await hosted();
else process.exitCode = 2;
