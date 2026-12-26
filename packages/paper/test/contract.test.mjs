import test from "node:test";
import assert from "node:assert/strict";
import {
  DRAWING_VERSION,
  createDrawing,
  parseDrawing,
  PaperError,
} from "@takazudo/zudo-pgen-paper";

const box = { x: -10, y: 3.5, width: 20, height: 8 };
const style = { ink: "#Abe123", stroke: 2, fill: null };
const rect = { type: "rect", box, ...style };
const ellipse = { type: "ellipse", box, ...style, stroke: 0, fill: "#002233" };
const path = {
  type: "path",
  closed: true,
  ...style,
  points: [
    { x: -0, y: 0, outDx: 5 },
    { x: 2, y: -3, inDy: -4 },
  ],
};

function rejects(fn, code = "INVALID_COMMAND") {
  assert.throws(fn, (err) => err instanceof PaperError && err.code === code);
}

test("version 1 preserves paint order, closed paths and relative control vectors", () => {
  const drawing = createDrawing([rect, ellipse, path]);
  assert.equal(DRAWING_VERSION, 1);
  assert.deepEqual(drawing, {
    version: 1,
    commands: [
      { ...rect, radius: 0 },
      ellipse,
      {
        ...path,
        points: [
          { x: 0, y: 0, inDx: 0, inDy: 0, outDx: 5, outDy: 0 },
          { x: 2, y: -3, inDx: 0, inDy: -4, outDx: 0, outDy: 0 },
        ],
      },
    ],
  });
  assert.deepEqual(parseDrawing(JSON.parse(JSON.stringify(drawing))), drawing);
  assert.deepEqual(parseDrawing(structuredClone(drawing)), drawing);
  assert.deepEqual(createDrawing([]), { version: 1, commands: [] });
});

test("rebuilds plain data without retaining input references, IDs or executable fields", () => {
  const source = structuredClone([rect, path]);
  source[0].id = "layer";
  source[1].points[0].source = "ignored";
  const result = createDrawing(source);
  source[0].box.width = 0;
  source[1].points[0].x = 1000;
  assert.deepEqual(result, createDrawing([rect, path]));
});

test("rejects incompatible envelopes and returns portable failures", () => {
  for (const value of [
    null,
    false,
    [],
    {},
    { commands: [] },
    { version: 1 },
    { version: 1, commands: {} },
  ]) {
    rejects(() => parseDrawing(value), "INVALID_INPUT");
  }
  assert.deepEqual(
    JSON.parse(JSON.stringify(new PaperError("TIMEOUT", "Deadline"))),
    {
      code: "TIMEOUT",
      message: "Deadline",
    },
  );
});

test("distinguishes malformed version fields from unsupported versions", () => {
  for (const version of [
    null,
    undefined,
    true,
    "1",
    [],
    {},
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    rejects(() => parseDrawing({ version, commands: [] }), "INVALID_INPUT");
  }
  for (const version of [2, Number.MAX_SAFE_INTEGER]) {
    rejects(
      () => parseDrawing({ version, commands: [] }),
      "UNSUPPORTED_VERSION",
    );
  }
});

test("rejects invalid commands, invisible marks, sparse arrays and nonfinite data", () => {
  for (const command of [
    null,
    {},
    { ...rect, type: "script" },
    { ...rect, ink: "#fff" },
    { ...rect, fill: "url()" },
    { ...rect, stroke: 0 },
    { ...rect, stroke: -1 },
    { ...rect, stroke: "1" },
    { ...rect, radius: -1 },
    { ...rect, box: null },
    { ...ellipse, box: { ...box, width: 0 } },
    { ...rect, box: { ...box, x: Infinity } },
    { ...path, closed: 1 },
    { ...path, points: [box] },
    { ...path, points: new Array(2) },
    { ...path, points: [box, { ...box, inDy: NaN }] },
    { ...path, points: [box, { ...box, outDx: null }] },
  ])
    rejects(() => createDrawing([command]));
  rejects(() => createDrawing(new Array(1)));
});

test("checks independent host budgets and aggregate vertex count without a hidden cap", () => {
  const limits = { maxCommands: 2, maxVertices: 4 };
  assert.equal(createDrawing([path, path], limits).commands.length, 2);
  rejects(() => createDrawing([rect, rect, rect], limits), "LIMIT_EXCEEDED");
  rejects(
    () => createDrawing([path, path], { ...limits, maxVertices: 3 }),
    "LIMIT_EXCEEDED",
  );
  for (const maxVertices of [NaN, Infinity, -1, 1.5]) {
    rejects(
      () => createDrawing([], { ...limits, maxVertices }),
      "INVALID_INPUT",
    );
  }
  for (const invalid of [
    null,
    {},
    { maxCommands: -1, maxVertices: 1 },
    { maxCommands: 0 },
  ]) {
    rejects(() => createDrawing([rect], invalid), "INVALID_INPUT");
  }
  const large = Array(2048).fill(path);
  assert.equal(createDrawing(large).commands.length, large.length);
});
