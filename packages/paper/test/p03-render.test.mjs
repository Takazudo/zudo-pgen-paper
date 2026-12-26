import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDrawing,
  createDrawing,
  parseDrawing,
  renderCanvas,
  toSvg,
  toPgen,
  PaperError,
} from "@takazudo/zudo-pgen-paper";

const input = {
  width: 40,
  height: 30,
  seed: 12,
  palette: ["#113355", "#FFCCBB"],
};
const drawing = buildDrawing((p) => {
  const box = { x: 1, y: 2, width: 12, height: 8 };
  p.rect(box, { radius: 40, stroke: 0, fill: p.palette[1] });
  p.ellipse(box);
  p.path(
    [
      { x: 3, y: 4, inDx: -2 },
      { x: 5, y: 8, outDx: 3 },
      { x: 9, y: 3, inDy: -2, outDy: 7 },
    ],
    {
      closed: true,
      stroke: 2,
      fill: "#aabbcc",
      opacity: 0.5,
      lineCap: "butt",
      lineJoin: "bevel",
    },
  );
  p.path(
    [
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 1 },
    ],
    { fill: "#abcdef" },
  );
}, input);

function recording() {
  const calls = [];
  const context = {
    globalAlpha: 0.8,
    fill() {
      calls.push(["fill", this.fillStyle, this.globalAlpha]);
    },
    stroke() {
      calls.push([
        "stroke",
        this.strokeStyle,
        this.globalAlpha,
        this.lineWidth,
        this.lineCap,
        this.lineJoin,
        this.miterLimit,
      ]);
    },
  };
  for (const name of [
    "save",
    "restore",
    "setLineDash",
    "beginPath",
    "roundRect",
    "ellipse",
    "moveTo",
    "lineTo",
    "bezierCurveTo",
    "closePath",
  ])
    context[name] = (...args) => calls.push([name, ...args]);
  return { context, calls };
}

test("Canvas and SVG agree on radii, controls, closure, style and paint order", () => {
  const { context, calls } = recording();
  renderCanvas(context, drawing);
  assert.deepEqual(calls, [
    ["save"],
    ["setLineDash", []],
    ["beginPath"],
    ["roundRect", 1, 2, 12, 8, 4],
    ["fill", "#FFCCBB", 0.8],
    ["beginPath"],
    ["ellipse", 7, 6, 6, 4, 0, 0, Math.PI * 2],
    ["stroke", "#113355", 0.8, 5, "round", "miter", 4],
    ["beginPath"],
    ["moveTo", 3, 4],
    ["lineTo", 5, 8],
    ["bezierCurveTo", 8, 8, 9, 1, 9, 3],
    ["bezierCurveTo", 9, 10, 1, 4, 3, 4],
    ["closePath"],
    ["fill", "#aabbcc", 0.4],
    ["stroke", "#113355", 0.4, 2, "butt", "bevel", 4],
    ["beginPath"],
    ["moveTo", 0, 0],
    ["lineTo", 1, 2],
    ["lineTo", 2, 1],
    ["fill", "#abcdef", 0.8],
    ["stroke", "#113355", 0.8, 5, "round", "round", 4],
    ["restore"],
  ]);
  const svg = toSvg(drawing, input);
  assert.equal(
    toSvg(parseDrawing(JSON.parse(JSON.stringify(drawing))), input),
    svg,
  );
  assert.deepEqual(svg.match(/<(rect|ellipse|path)\b/g), [
    "<rect",
    "<ellipse",
    "<path",
    "<path",
  ]);
  assert.match(
    svg,
    /<rect x="1" y="2" width="12" height="8" rx="4" fill="#FFCCBB" [^>]*stroke="none"/,
  );
  assert.match(svg, /<ellipse cx="7" cy="6" rx="6" ry="4" fill="none"/);
  assert.match(
    svg,
    /<path d="M3 4 L5 8 C8 8 9 1 9 3 C9 10 1 4 3 4 Z" fill="#aabbcc" fill-opacity="0.5" stroke="#113355" stroke-opacity="0.5" stroke-width="2" stroke-linejoin="bevel" stroke-linecap="butt"/,
  );
  assert.match(svg, /<path d="M0 0 L1 2 L2 1" fill="#abcdef"/);
});

test("stationary paths paint no caps and retain their serialized anchors", () => {
  const a = { x: 90, y: 90 };
  const marks = buildDrawing((p) => {
    p.line(a, a);
    for (const lineCap of ["round", "square", "butt"])
      p.line(a, a, { stroke: 20, lineCap });
    p.polyline([a, a, a], { closed: true });
    p.path([
      { ...a, inDx: 2 },
      { ...a, outDy: 5 },
    ]);
  }, input);
  const { context, calls } = recording();
  renderCanvas(context, marks);
  assert.ok(!calls.some(([name]) => name === "stroke" || name === "fill"));
  assert.doesNotMatch(toSvg(marks, input), /<path\b/);
  assert.equal(marks.commands.length, 6);
  assert.equal(marks.commands[0].points.length, 2);
  assert.deepEqual(parseDrawing(JSON.parse(JSON.stringify(marks))), marks);
  assert.equal(toPgen(marks, { id: "test", name: "Scene" }).children.length, 6);
});

test("loops, closing handles, repeated vertices and short segments remain drawable", () => {
  const a = { x: 9, y: 9 };
  const marks = buildDrawing((p) => {
    p.bezier(a, { x: 4, y: 2 }, { x: 15, y: 3 }, a);
    p.path(
      [
        { ...a, inDx: -3 },
        { ...a, outDy: 7 },
      ],
      { closed: true },
    );
    p.polyline([a, a, { x: 12, y: 9 }]);
    p.line(a, { x: 9.00001, y: 9 });
    p.polyline([a, { x: 12, y: 9 }, a]);
  }, input);
  const { context, calls } = recording();
  renderCanvas(context, marks);
  assert.equal(calls.filter(([name]) => name === "stroke").length, 5);
  assert.deepEqual(
    calls.filter(([name]) => name === "bezierCurveTo"),
    [
      ["bezierCurveTo", 4, 2, 15, 3, 9, 9],
      ["bezierCurveTo", 9, 16, 6, 9, 9, 9],
    ],
  );
  const svg = toSvg(marks, input);
  assert.equal(svg.match(/<path\b/g).length, 5);
  assert.match(svg, /M9 9 C4 2 15 3 9 9/);
  assert.match(svg, /C9 16 6 9 9 9 Z/);
  assert.match(svg, /M9 9 L9.00001 9/);
});

test("SVG escapes title text, drops extension keys and rejects unsafe attribute data", () => {
  const title = "日本語 🌿<script> \" & '\u0000\ud800";
  const svg = toSvg({ ...drawing, onclick: "bad" }, { ...input, title });
  assert.ok(
    svg.includes(
      "<title>日本語 🌿&lt;script&gt; &quot; &amp; &apos;��</title>",
    ),
  );
  assert.doesNotMatch(svg, /<script|onclick/);
  for (const options of [
    { width: 0 },
    { height: Infinity },
    { title: 1 },
    { width: '4" onload="bad' },
  ])
    assert.throws(() => toSvg(drawing, { ...input, ...options }), PaperError);
  for (const field of [
    "lineCap",
    "lineJoin",
    "opacity",
    "stroke",
    "ink",
    "fill",
  ]) {
    const forged = {
      version: 1,
      commands: [{ ...drawing.commands[0], [field]: '" onload="bad' }],
    };
    assert.throws(() => toSvg(forged, input), PaperError);
    assert.throws(() => toPgen(forged, { id: "a", name: "x" }), PaperError);
  }
});

test("invalid geometry cannot paint a partial scene, and context state survives adapter errors", () => {
  const { context, calls } = recording();
  const n = Number.MAX_VALUE;
  for (const command of [
    { ...drawing.commands[1], box: { x: n, y: 0, width: n, height: 1 } },
    {
      ...drawing.commands[2],
      points: [
        { x: n, y: 0, outDx: n },
        { x: 0, y: 0 },
      ],
    },
    {
      ...drawing.commands[1],
      box: { x: 0, y: 0, width: Number.MIN_VALUE, height: 1 },
    },
  ]) {
    const invalid = createDrawing([drawing.commands[0], command]);
    assert.throws(() => renderCanvas(context, invalid), PaperError);
    assert.throws(() => toSvg(invalid, input), PaperError);
    assert.throws(() => toPgen(invalid, { id: "a", name: "x" }), PaperError);
  }
  assert.deepEqual(calls, []);
  context.fill = () => {
    throw new Error("paint failed");
  };
  assert.throws(() => renderCanvas(context, drawing), /paint failed/);
  assert.deepEqual(calls.at(-1), ["restore"]);
});
