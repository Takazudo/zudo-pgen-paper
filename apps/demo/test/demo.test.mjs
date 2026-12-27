import assert from "node:assert/strict";
import test from "node:test";
import { Worker } from "node:worker_threads";
import {
  createDrawingBuilder,
  createGuestRunner,
  GUEST_LIMITS,
  parseDrawing,
} from "@takazudo/zudo-pgen-paper";
import { examples, example, parameters } from "../src/templates.ts";
import { dragBox, History, frame, flatten, marks } from "../src/scene.ts";

const { tools, scene } = examples();
const runner = createGuestRunner(createDrawingBuilder, () => {
  const worker = new Worker(new URL("./worker.mjs", import.meta.url));
  return {
    postMessage: (data) => worker.postMessage(data),
    addEventListener: (type, fn) => worker.on(type, (data) => fn({ data })),
    terminate: () => worker.terminate(),
  };
});
let serial = 0;
function run(tool, gesture = example[tool.kind]) {
  return runner.run({
    id: String(++serial),
    input: parameters(tool, gesture),
    source: tool.source,
    limits: GUEST_LIMITS,
  });
}

test("all seven tools use the public guest runner with their own gesture and defaults", async () => {
  assert.deepEqual(
    tools.map((t) => t.id),
    ["rect", "ellipse", "pen", "tunnel", "orbit", "echo", "bridge"],
  );
  assert.deepEqual(
    tools.map((t) => t.count),
    [16, 28, 15, 28, 37, 23, 42],
  );
  const drawings = [];
  for (const tool of tools) {
    const result = await run(tool);
    assert.equal(result.ok, true, JSON.stringify(result.error));
    drawings.push(result.drawing.commands);
  }
  assert.deepEqual(
    drawings.map((d) => d.length),
    [1, 1, 1, 28, 37, 23, 42],
  );
  const [[rect], [ellipse], [pen], tunnel, orbit, echo, bridge] = drawings;
  assert.equal(rect.type, "rect");
  assert.deepEqual(rect.box, example.box.box);
  assert.equal(ellipse.type, "ellipse");
  assert.deepEqual(ellipse.box, rect.box);
  assert.equal(pen.points[0].outDy, -700);
  assert.equal(tunnel[14].box.x, 236 + 696 * 0.5 * 0.67);
  assert.equal(tunnel[14].radius, 240 * 0.14);
  assert.equal(orbit[18].box.width, 696 * (0.42 + 0.3 * 0.5));
  assert.equal(orbit[18].stroke, 2.7);
  assert.equal(echo[0].points[0].y, 512 - 57);
  assert.equal(echo[22].points[1].y, 411 - 45);
  assert.equal(echo[11].points[1].inDy, -427);
  assert.equal(bridge[0].points[0].outDx, 0.95 * (706 - 490));
  assert.equal(bridge[41].points[1].inDx, -0.95 * (706 - 490));
  assert.deepEqual(bridge, scene[2].drawing.commands);
  assert.deepEqual(
    scene.map((l) => l.drawing.commands.length),
    [28, 37, 42, 23],
  );
  assert.deepEqual(
    scene.slice(0, 2).map((l) => frame(l.drawing)),
    example.pair.targets,
  );
});

test("one gesture survives guest failure, timeout and recovery", async () => {
  const gesture = { box: { x: 45, y: 8, width: 40, height: 25 } };
  for (const [body, code] of [
    ["p.rect(g.box);while(true){}", "TIMEOUT"],
    ["p.rect(g.box,{ink:'red'})", "INVALID_COMMAND"],
    ["for(let i=0;i<193;i++)p.rect(g.box)", "LIMIT_EXCEEDED"],
    ["p.path(Array(4001).fill({x:1,y:2}))", ["LIMIT_EXCEEDED", "TIMEOUT"]],
    ["p.rect(g.box);document.body", "EXECUTION_FAILED"],
  ]) {
    const result = await run(
      { ...tools[0], source: "function draw(p,g){" + body + "}" },
      gesture,
    );
    assert.equal(result.ok, false);
    assert.ok(
      [code].flat().includes(result.error.code),
      JSON.stringify(result.error),
    );
    assert.ok(!("drawing" in result));
  }
  const result = await run(
    {
      ...tools[0],
      source: "function draw(p,g){p.rect(g.box);p.ellipse(g.box)}",
    },
    gesture,
  );
  assert.deepEqual(
    result.drawing.commands.map((m) => m.box),
    [gesture.box, gesture.box],
  );
});

test("bounded history commits the whole preview, invalidates redo and excludes code from the saved drawing", () => {
  const history = new History(scene);
  assert.equal(marks(history.current), 130);
  const layer = {
    ...scene[0],
    name: "function draw(){}",
    source: "never saved",
  };
  assert.ok(history.append(layer));
  assert.equal(marks(history.current), 158);
  const saved = flatten(history.current);
  assert.deepEqual(parseDrawing(saved), saved);
  assert.doesNotMatch(JSON.stringify(saved), /draw\(|never saved/);
  history.move(false);
  assert.equal(history.current, scene);
  history.move(true);
  assert.equal(marks(history.current), 158);
  history.move(false);
  history.replace([]);
  assert.equal(history.canRedo, false);
  for (let i = 0; i < 60; i++) assert.ok(history.append(layer));
  assert.equal(history.append(layer), false);
  for (let i = 0; i < 28; i++) history.move(false);
  assert.equal(history.canUndo, false);
  assert.equal(history.current.length, 32);
  const full = new History(Array(42).fill(scene[2]));
  assert.equal(full.append(scene[2]), false);
  assert.equal(full.canUndo, false);
});

test("dragging normalizes reverse, center and square boxes and ignores small inputs", () => {
  const a = { x: 100, y: 80 },
    b = { x: 50, y: 100 };
  assert.deepEqual(dragBox(a, b, {}), { x: 50, y: 80, width: 50, height: 20 });
  assert.deepEqual(dragBox(a, b, { shiftKey: true, altKey: true }), {
    x: 50,
    y: 30,
    width: 100,
    height: 100,
  });
  assert.equal(dragBox(a, a, {}), undefined);
});
