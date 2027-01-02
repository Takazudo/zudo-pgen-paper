import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { Worker } from "node:worker_threads";
import * as paper from "@takazudo/zudo-pgen-paper";
import {
  GUEST_LIMITS,
  TRUSTED_LIMITS,
  createGuestRunner,
  runTrusted,
  createDrawing,
  parseDrawing,
} from "@takazudo/zudo-pgen-paper";

const box = { x: 3, y: 5, width: 10, height: 20 };
const points = [
  { x: 1, y: 2, outDx: 3 },
  { x: 2, y: 7, inDy: -1 },
];
const input = {
  width: 400,
  height: 300,
  palette: ["#000000", "#FFFFFF"],
  seed: 0,
  box,
  points,
  closed: true,
};
const request = (body, limits = {}) => ({
  id: "test",
  input,
  source: `function draw(p, g) { ${body} }`,
  limits: { ...GUEST_LIMITS, ...limits },
});
const valid = request("p.rect(g.box)");
const expectFailure = (response, code) => {
  assert.equal(response.ok, false);
  assert.equal(response.error.code, code, response.error.message);
  assert.equal("drawing" in response, false);
};

// A minimal recording builder makes the execution boundary independently testable.
function recorder(g, limits) {
  const commands = [];
  let paint = { ink: g.palette[0], fill: null, stroke: 5 };
  const stack = [];
  const api = {
    save() {
      stack.push(paint);
    },
    restore() {
      paint = stack.pop();
    },
    style(options) {
      paint = { ...paint, ...options };
    },
    rect(box, options) {
      commands.push({ type: "rect", box, ...paint, ...options });
    },
    ellipse(box, options) {
      commands.push({ type: "ellipse", box, ...paint, ...options });
    },
    path(points, options) {
      commands.push({
        type: "path",
        points,
        closed: false,
        ...paint,
        ...options,
      });
    },
    line(a, b, options) {
      api.path([a, b], options);
    },
  };
  return { api, finish: () => createDrawing(commands, limits) };
}

function worker() {
  const thread = new Worker(new URL("./guest-worker.mjs", import.meta.url));
  return {
    addEventListener(type, listener) {
      thread.on(type, (data) => listener({ data }));
    },
    postMessage: (data) => thread.postMessage(data),
    terminate: () => thread.terminate(),
  };
}

function controlled() {
  const handlers = {};
  return {
    terminated: 0,
    addEventListener(type, fn) {
      handlers[type] = fn;
    },
    send(data) {
      handlers.message({ data });
    },
    fail(type) {
      handlers[type]();
    },
    postMessage(data) {
      this.request = data;
    },
    terminate() {
      this.terminated++;
    },
  };
}

test("trusted functions have separate ceilings and documents stay inert", () => {
  const draw = (api, g) => {
    for (let i = 0; i < 1050; i++) api.line(...g.points);
  };
  assert.deepEqual(TRUSTED_LIMITS, { maxCommands: 1800, maxVertices: 90000 });
  assert.ok(Object.isFrozen(TRUSTED_LIMITS) && Object.isFrozen(GUEST_LIMITS));
  assert.equal(runTrusted(draw, input, recorder).commands.length, 1050);
  assert.throws(() => runTrusted(valid.source, input, recorder), {
    code: "INVALID_INPUT",
  });
  assert.throws(() => runTrusted(() => Promise.resolve(), input, recorder), {
    code: "EXECUTION_FAILED",
  });
  const path = {
    type: "path",
    ink: "#000000",
    stroke: 2,
    fill: null,
    closed: false,
    points: Array(90000).fill(points[0]),
  };
  const supply = (commands) => () => ({
    api: {},
    finish: () => ({ version: 1, commands }),
  });
  assert.equal(
    runTrusted(() => {}, input, supply([path])).commands[0].points.length,
    90000,
  );
  assert.throws(() => runTrusted(() => {}, input, supply([path, path])), {
    code: "LIMIT_EXCEEDED",
  });
  assert.throws(
    () => runTrusted(() => {}, input, supply(Array(1801).fill(path))),
    { code: "LIMIT_EXCEEDED" },
  );
  assert.deepEqual(
    parseDrawing({ version: 1, commands: [], source: "throw 1" }),
    { version: 1, commands: [] },
  );
});

test("trusted draws returning promises or thenables fail without unhandled rejections", () => {
  const child = spawnSync(
    process.execPath,
    ["--unhandled-rejections=strict", "--input-type=module"],
    {
      cwd: new URL(".", import.meta.url),
      encoding: "utf8",
      input: `
        import assert from "node:assert/strict";
        import * as paper from "@takazudo/zudo-pgen-paper";
        const builder = paper.createDrawingBuilder ?? (() => ({ api: {} }));
        const input = {width: 2, height: 2, seed: 0, palette: ["#000000", "#ffffff"]};
        const immediate = async () => { throw Error("immediate"); };
        const deferred = async () => {
          await new Promise(resolve => setImmediate(resolve));
          throw Error("deferred");
        };
        let accessed = false;
        function hostile() {
          accessed = true;
          throw Error("unexpected own method or getter");
        }
        function check(draw) {
          assert.throws(
            () => paper.runTrusted(draw, input, builder),
            (e) => e instanceof paper.PaperError && e.code === "EXECUTION_FAILED",
          );
        }
        for (const reject of [immediate, deferred]) {
          check(reject);
          check(() => {
            const p = reject();
            return { then: p.then.bind(p) };
          });
          check(() => Object.defineProperty(reject(), "catch", { value: hostile }));
          check(() => Object.defineProperty(reject(), "then", { value: hostile }));
          check(() => Object.defineProperty(reject(), "then", { get: hostile }));
        }
        check(() => ({ get then() { throw Error("throwing getter"); } }));
        check(() => ({ then() { throw Error("throwing then"); } }));
        setImmediate(() => {
          assert.equal(accessed, false);
          console.log("alive");
        });
      `,
    },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout.trim(), "alive");
});

test("plain input allowlist, independent snapshots, byte bounds and no policy escalation", async () => {
  const w = controlled();
  let created = 0;
  const runner = createGuestRunner(recorder, () => {
    created++;
    return w;
  });
  for (const bad of [
    { width: Infinity },
    { height: 0 },
    { seed: -1 },
    { seed: 2 ** 32 },
    { seed: 1.5 },
    { palette: ["#123123"] },
    { palette: ["#000000", "red"] },
    { count: 0 },
    { closed: "yes" },
    { box: { ...box, x: NaN } },
    { targets: [{}] },
    { points: new Array(2) },
    { points: [points[0], { x: 1, y: 2, inDx: Infinity }] },
    {
      get width() {
        throw Error("getter must stay inert");
      },
    },
  ]) {
    const candidate = Object.defineProperties(
      { ...input },
      Object.getOwnPropertyDescriptors(bad),
    );
    expectFailure(
      await runner.run({ ...valid, input: candidate }),
      "INVALID_INPUT",
    );
  }
  for (const key of Object.keys(GUEST_LIMITS)) {
    expectFailure(
      await runner.run(request("", { [key]: GUEST_LIMITS[key] + 1 })),
      "INVALID_INPUT",
    );
    expectFailure(
      await runner.run(request("", { [key]: NaN })),
      "INVALID_INPUT",
    );
  }
  expectFailure(
    await runner.run(request("/*" + "🖋".repeat(3100) + "*/")),
    "LIMIT_EXCEEDED",
  );
  expectFailure(
    await runner.run(request("", { maxInputBytes: 60 })),
    "LIMIT_EXCEEDED",
  );
  expectFailure(await runner.run({ ...valid, source: 123 }), "INVALID_INPUT");
  assert.equal(created, 0);
  const original = structuredClone(valid);
  const pending = runner.run({
    ...original,
    trusted: true,
    input: {
      ...original.input,
      secret: 1,
      toJSON() {
        throw Error();
      },
    },
  });
  original.input.box.x = 100;
  original.limits.timeoutMs = Infinity;
  w.send({ status: "ready" });
  assert.deepEqual(w.request, valid);
  w.send({ id: "test", status: "result", output: "[]" });
  assert.deepEqual(await pending, {
    id: "test",
    ok: true,
    drawing: { version: 1, commands: [] },
  });
});

test("QuickJS gets only validated data and snapshots mutable commands", async () => {
  const runner = createGuestRunner(
    paper.createDrawingBuilder ?? recorder,
    worker,
  );
  const script = request(`
    for(const key of ["window","document","localStorage","sessionStorage","indexedDB","caches",
      "crypto","fetch","XMLHttpRequest","WebSocket","navigator","process","require","postMessage",
      "Worker","importScripts","WebAssembly"]) if (key in globalThis) throw Error(key);
    if (g.secret || g.limits || g.trusted || p.palette[1]!=="#FFFFFF") throw Error();
    if(p.mix(-1e308,1e308,.5)!==0 || p.mix(1e19,1,1)!==1) throw Error();
    try{p.group(q=>{q.ellipse(g.box);throw Error()})}catch{}
    p.rect(g.box,{ink:p.color(.5),radius:p.mix(1,3,1.5)});
    g.box.x = 30;
    p.group(q=>{ q.style({fill:q.color(2)}); q.ellipse(g.box); });
    p.path(g.points,{closed:g.closed,stroke:p.random()});
    p.polyline(g.points);
    p.circle({x:10,y:12},5);
    p.bezier({x:1,y:0},{x:5,y:3},{x:8,y:4},{x:10,y:7});
    p.line(g.points[0],g.points[1]);
  `);
  const out = await runner.run({
    ...script,
    input: { ...input, secret: 1, limits: TRUSTED_LIMITS, trusted: true },
  });
  assert.equal(out.ok, true, JSON.stringify(out));
  const [rect, ellipse, path, polyline, circle, curve, line] =
    out.drawing.commands;
  assert.deepEqual(rect.box, box);
  assert.equal(rect.radius, 4);
  assert.equal(rect.ink, "#808080");
  assert.equal(ellipse.box.x, 30);
  assert.equal(ellipse.fill, "#ffffff");
  assert.equal(path.fill, null);
  assert.equal(path.stroke, 1065504498 / 2 ** 32);
  assert.equal(path.closed, true);
  assert.equal(path.points[0].outDx, 3);
  assert.equal(polyline.points[0].outDx, 0);
  assert.equal(line.points[1].inDy, 0);
  assert.deepEqual(circle.box, { x: 5, y: 7, width: 10, height: 10 });
  assert.equal(curve.points[0].outDx, 4);
  assert.equal(curve.points[1].inDy, -3);
});

// Use the same local functions with the real trusted builder when available.
// Only QuickJS parses the source passed to the worker.
async function groupCommands(draw) {
  const runner = createGuestRunner(
    paper.createDrawingBuilder ?? recorder,
    worker,
  );
  const g = { ...input, seed: 42 };
  const out = await runner.run({ ...valid, input: g, source: draw.toString() });
  assert.equal(out.ok, true, JSON.stringify(out));
  if (paper.createDrawingBuilder)
    assert.deepEqual(
      out.drawing,
      runTrusted(draw, g, paper.createDrawingBuilder),
    );
  return out.drawing.commands;
}

test("QuickJS expires detached group methods on return", async () => {
  const commands = await groupCommands(function draw(p, g) {
    let f;
    p.group((q) => {
      f = q.ellipse;
    });
    try {
      f(g.box);
    } catch {}
    p.rect(g.box);
  });
  assert.deepEqual(
    commands.map((m) => m.type),
    ["rect"],
  );
});

test("QuickJS restores the random stream on group failure", async () => {
  const [rect] = await groupCommands(function draw(p, g) {
    try {
      p.group((q) => {
        q.random();
        throw Error("cancel");
      });
    } catch {}
    p.rect(g.box, { stroke: p.random() });
  });
  assert.equal(rect.stroke, 0.2523451747838408);
});

test("QuickJS nested groups expire independently and roll back only failed work", async () => {
  const commands = await groupCommands(function draw(p, g) {
    function expired(call) {
      try {
        call();
      } catch (error) {
        if (error.code === "EXECUTION_FAILED") return;
        throw error;
      }
      throw Error("group still active");
    }
    let outer, inner, failed;
    p.group((q) => {
      outer = q;
      q.group((r) => {
        inner = r;
        r.rect(g.box, { stroke: r.random() });
      });
      expired(inner.random);
      try {
        q.group((r) => {
          failed = r;
          r.save();
          r.ellipse(g.box, { stroke: r.random() });
          throw Error("cancel");
        });
      } catch {}
      expired(failed.save);
      q.ellipse(g.box, { stroke: q.random() });
    });
    for (const scope of [outer, inner, failed]) {
      expired(() => scope.palette);
      for (const key of Object.keys(scope))
        if (key !== "palette") expired(scope[key]);
    }
    try {
      p.group((q) => {
        q.group((r) => {
          r.rect(g.box, { stroke: r.random() });
        });
        throw Error("cancel outer");
      });
    } catch {}
    p.rect(g.box, { stroke: p.random() });
  });
  assert.deepEqual(
    commands.map((m) => [m.type, m.stroke]),
    [
      ["rect", 0.2523451747838408],
      ["ellipse", 0.08812504541128874],
      ["rect", 0.5772811982315034],
    ],
  );
});

test("QuickJS groups reject non-void callbacks and discard their work", async () => {
  const commands = await groupCommands(function draw(p, g) {
    for (const result of [1, null, Promise.resolve()]) {
      try {
        p.group((q) => {
          q.ellipse(g.box, { stroke: q.random() });
          return result;
        });
      } catch (error) {
        if (error.code === "EXECUTION_FAILED") continue;
        throw error;
      }
      throw Error("accepted a non-void callback");
    }
    p.rect(g.box, { stroke: p.random() });
  });
  assert.deepEqual(
    commands.map((m) => [m.type, m.stroke]),
    [["rect", 0.2523451747838408]],
  );
});

test("guest deadline is finite and can only be tightened", async () => {
  assert.equal(GUEST_LIMITS.timeoutMs, 200);
  const runner = createGuestRunner(paper.createDrawingBuilder, worker);
  for (const timeoutMs of [201, 950, Infinity, 0, -1, 1.5])
    expectFailure(
      await runner.run(request("", { timeoutMs })),
      "INVALID_INPUT",
    );
  for (const timeoutMs of [80, 200]) {
    const result = await runner.run(request("while (true) {}", { timeoutMs }));
    expectFailure(result, "TIMEOUT");
    assert.match(result.error.message, /Guest execution timed out/);
  }
  assert.equal((await runner.run(valid)).ok, true);
});

test("cancel a dispatched infinite job and reuse the runner", async () => {
  const dispatched = Promise.withResolvers();
  const runner = createGuestRunner(paper.createDrawingBuilder, () => {
    const w = worker();
    return {
      ...w,
      postMessage(data) {
        w.postMessage(data);
        dispatched.resolve();
      },
    };
  });
  const pending = runner.run(request("while (true) {}"));
  await Promise.race([dispatched.promise, pending]);
  assert.equal(runner.cancel("test"), true);
  expectFailure(await pending, "CANCELLED");
  assert.equal((await runner.run(valid)).ok, true);
});

test("QuickJS bounds execution and recovers after failure without partial results", async () => {
  const runner = createGuestRunner(
    paper.createDrawingBuilder ?? recorder,
    worker,
  );
  for (const [value, code] of [
    [request("p.rect(g.box); while (true) {}"), "TIMEOUT"],
    [request("new Uint8Array(17000000)"), "EXECUTION_FAILED"],
    [request("invalid syntax"), "EXECUTION_FAILED"],
    [
      request("function recurse(){return 1+recurse()} recurse()"),
      "EXECUTION_FAILED",
    ],
    [request("throw {toString(){while(true){}}}"), "EXECUTION_FAILED"],
    [request("return Promise.resolve()"), "EXECUTION_FAILED"],
    [request("p.rect(g.box,{ink:'red'})"), "INVALID_COMMAND"],
    [request("p.rect(g.box,{fill:NaN})"), "INVALID_COMMAND"],
    [request("p.ellipse({})"), "INVALID_COMMAND"],
    [request("for(let i=0;i<193;i++)p.rect(g.box)"), "LIMIT_EXCEEDED"],
    [
      request("p.path(g.points);p.line(...g.points)", { maxVertices: 3 }),
      "LIMIT_EXCEEDED",
    ],
    [request("p.rect(g.box)", { maxOutputBytes: 10 }), "LIMIT_EXCEEDED"],
  ])
    expectFailure(await runner.run(value), code);
  assert.equal((await runner.run(valid)).ok, true);
});

test("rejects forged wire data and rebuilds only allowed values", async () => {
  async function check(output, options = {}) {
    const w = controlled();
    const job = createGuestRunner(recorder, () => w).run(request("", options));
    w.send({ status: "ready" });
    w.send({ id: "test", status: "result", output });
    const result = await job;
    assert.equal(w.terminated, 1);
    return result;
  }
  for (const output of [
    {},
    "not JSON",
    "null",
    '[["constructor"]]',
    '[["restore"]]',
    '[["save"]]',
    '[["style",{"opacity":2}]]',
    '[["line",{"x":0,"y":0},{"x":1e309,"y":1},{}]]',
    JSON.stringify([["path", points, { closed: 1 }]]),
    JSON.stringify([["rect", box, { stroke: 0 }]]),
    JSON.stringify([["rect", box, { lineCap: "evil" }]]),
    JSON.stringify([["ellipse", { ...box, x: -6001 }, {}]]),
    JSON.stringify([
      [
        "path",
        [
          { x: 0, y: 0 },
          { x: 0, y: 0, inDy: 9000 },
        ],
        {},
      ],
    ]),
  ])
    expectFailure(await check(output), "INVALID_COMMAND");
  expectFailure(
    await check(JSON.stringify(Array(193).fill(["rect", box, {}]))),
    "LIMIT_EXCEEDED",
  );
  expectFailure(
    await check(JSON.stringify([["path", Array(4001).fill(points[0]), {}]])),
    "LIMIT_EXCEEDED",
  );
  expectFailure(
    await check(JSON.stringify(Array(33).fill(["save"]))),
    "LIMIT_EXCEEDED",
  );
  expectFailure(await check('"🖋🖋🖋"', { maxOutputBytes: 12 }), "LIMIT_EXCEEDED");
  expectFailure(
    await check(JSON.stringify(Array(1025).fill(["style", {}]))),
    "LIMIT_EXCEEDED",
  );
  const one = JSON.stringify([["rect", box, {}]]);
  expectFailure(
    await check(one, { maxOutputBytes: one.length }),
    "LIMIT_EXCEEDED",
  );
  const out = await check(
    JSON.stringify([
      ["rect", { ...box, id: "x" }, { source: "discard", trusted: true }],
    ]),
  );
  assert.deepEqual(
    out.drawing,
    runTrusted((api, g) => api.rect(g.box), input, recorder),
  );
});

test("rechecks final geometry even when a builder lowers valid inputs to invalid commands", async () => {
  for (const [command, code] of [
    [{ type: "rect", box: { ...box, x: 6001 } }, "INVALID_COMMAND"],
    [
      { type: "path", closed: false, points: Array(4001).fill(points[0]) },
      "LIMIT_EXCEEDED",
    ],
  ]) {
    const w = controlled();
    const factory = () => ({
      api: { ellipse() {} },
      finish: () => ({
        version: 1,
        commands: [{ ink: "#112233", fill: null, stroke: 1, ...command }],
      }),
    });
    const pending = createGuestRunner(factory, () => w).run(valid);
    w.send({ status: "ready" });
    w.send({
      status: "result",
      id: "test",
      output: JSON.stringify([["ellipse", box, {}]]),
    });
    expectFailure(await pending, code);
  }
});

test("cancel by ID, reject overlapping calls, ignore stale results and recover from worker errors", async () => {
  let w;
  const runner = createGuestRunner(recorder, () => (w = controlled()));
  const first = runner.run(valid);
  const old = w;
  assert.equal(runner.cancel("unknown"), false);
  expectFailure(await runner.run({ ...valid, id: "other" }), "INVALID_INPUT");
  assert.equal(runner.cancel("test"), true);
  expectFailure(await first, "CANCELLED");
  assert.equal(old.terminated, 1);
  const next = runner.run(valid);
  old.send({ status: "ready" });
  old.fail("error");
  w.send({ status: "ready" });
  w.send({ id: "old", status: "result", output: "[]" });
  assert.equal(runner.cancel("test"), true);
  expectFailure(await next, "CANCELLED");
  for (const type of ["error", "messageerror"]) {
    const job = runner.run(valid);
    w.fail(type);
    expectFailure(await job, "EXECUTION_FAILED");
    assert.equal(w.terminated, 1);
  }
  const job = runner.run(valid);
  w.send({ status: "ready" });
  w.send({ id: "test", status: "result", output: "[]" });
  assert.equal((await job).ok, true);
});

test("a nonresponsive worker is terminated at either watchdog deadline", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let w;
  const runner = createGuestRunner(recorder, () => (w = controlled()));
  for (const ready of [false, true]) {
    const pending = runner.run(valid);
    if (ready) w.send({ status: "ready" });
    t.mock.timers.tick(ready ? 950 : 5500);
    expectFailure(await pending, "TIMEOUT");
    assert.equal(w.terminated, 1);
  }
});
