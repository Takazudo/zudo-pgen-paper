import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  buildDrawing,
  createDrawingBuilder,
  parseDrawing,
  PaperError,
  toPgen,
} from "@takazudo/zudo-pgen-paper";

const input = {
  width: 90,
  height: 60,
  seed: 0,
  palette: ["#000000", "#FFFFFF", "#ff0000"],
  box: { x: 2, y: 3, width: 8, height: 6 },
};
const a = { x: 1, y: 4 },
  b = { x: 5, y: 2 };
const options = { id: "draw-7", name: "Sample" };
const style = { ink: "#000000", stroke: 5, fill: null };
const code = (expected) => (e) =>
  e instanceof PaperError && e.code === expected;

test("plain functions resolve independent marks and fresh deterministic streams", () => {
  function draw(p, g) {
    p.rect(g.box);
    p.ellipse(g.box, { ink: p.color(0.25) });
    p.circle(a, 2, { ink: p.color(p.random()) });
    p.line({ ...a, outDx: 2 }, b);
    p.polyline([a, { ...b, inDx: 1 }], { closed: true });
    p.bezier(a, { x: 6, y: -4 }, { x: 2, y: 2 }, b);
  }
  const drawing = buildDrawing(draw, input);
  const [rect, ellipse, circle, line, polyline, curve] = drawing.commands;
  assert.deepEqual(rect, { type: "rect", box: input.box, radius: 0, ...style });
  assert.deepEqual(ellipse, {
    type: "ellipse",
    box: input.box,
    ...style,
    ink: "#808080",
  });
  assert.deepEqual(circle, {
    type: "ellipse",
    box: { x: -1, y: 2, width: 4, height: 4 },
    ...style,
    ink: "#7f7f7f",
  });
  assert.equal(line.closed, false);
  assert.deepEqual(
    line.points.map((p) => [p.inDx, p.inDy, p.outDx, p.outDy]),
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  );
  assert.deepEqual(polyline, { ...line, closed: true });
  assert.deepEqual(curve.points, [
    { ...a, inDx: 0, inDy: 0, outDx: 5, outDy: -8 },
    { ...b, inDx: -3, inDy: 0, outDx: 0, outDy: 0 },
  ]);
  assert.deepEqual(drawing, parseDrawing(JSON.parse(JSON.stringify(drawing))));
  assert.deepEqual(buildDrawing(draw, input), drawing);
  assert.notDeepEqual(buildDrawing(draw, { ...input, seed: 73 }), drawing);
});

test("palette, mix, random and emitted data are isolated from caller mutation", () => {
  const source = structuredClone(input);
  const { api: p, finish } = createDrawingBuilder(source);
  source.palette[0] = "#112233";
  assert.ok(Object.isFrozen(p.palette));
  assert.equal(p.random() * 2 ** 32, 1065504498);
  assert.equal(p.mix(2, 8, 1.5), 11);
  assert.deepEqual([-1, 0.5, 0.75, 2].map(p.color), [
    "#000000",
    "#ffffff",
    "#ff8080",
    "#ff0000",
  ]);
  const points = [{ ...a, outDy: 1 }, b];
  p.path(points);
  p.rect(source.box);
  source.box.x = 10;
  points[0].outDy = 7;
  const first = finish();
  assert.equal(first.commands[0].points[0].outDy, 1);
  assert.deepEqual(first.commands[1].box, input.box);
  first.commands[0].points[0].outDy = 20;
  assert.equal(finish().commands[0].points[0].outDy, 1);
});

test("groups scope transforms, styles and stack, and roll back failed operations", () => {
  const drawing = buildDrawing(
    (p) => {
      p.save();
      p.style({
        ink: "#AbCDEF",
        stroke: 2,
        opacity: 0.5,
        lineJoin: "bevel",
        lineCap: "butt",
      });
      p.transform([1, 0, 0, 1, 20, 10]);
      assert.throws(
        () =>
          p.group((q) => {
            q.line(a, b);
            q.restore();
          }),
        code("INVALID_INPUT"),
      );
      p.group((q) => {
        q.save();
        q.transform([0, 2, -2, 0, 0, 0]);
        q.style({ fill: "#333333" });
        q.path(
          [
            { ...a, outDy: 4 },
            { ...b, inDx: -2 },
          ],
          { closed: true },
        );
        q.rect(input.box, { radius: 2, opacity: 0 });
      });
      p.ellipse(input.box);
      p.restore();
      p.rect(input.box);
    },
    input,
    { maxCommands: 4, maxVertices: 2 },
  );
  const [path, rect, ellipse, last] = drawing.commands;
  assert.deepEqual(path.points, [
    { x: 12, y: 12, outDx: -8, outDy: 0, inDx: 0, inDy: 0 },
    { x: 16, y: 20, outDx: 0, outDy: 0, inDx: 0, inDy: -4 },
  ]);
  assert.equal(path.closed, true);
  assert.deepEqual(rect.box, { x: 2, y: 14, width: 12, height: 16 });
  assert.equal(rect.radius, 4);
  assert.equal(rect.opacity, 0);
  assert.equal(rect.fill, "#333333");
  assert.deepEqual(ellipse, {
    type: "ellipse",
    box: { ...input.box, x: 22, y: 13 },
    ...style,
    ink: "#AbCDEF",
    stroke: 2,
    opacity: 0.5,
    lineJoin: "bevel",
    lineCap: "butt",
  });
  assert.deepEqual(last, { type: "rect", box: input.box, radius: 0, ...style });
  assert.deepEqual(parseDrawing(JSON.parse(JSON.stringify(drawing))), drawing);
});

test("an async group cannot mutate its parent after suspension", async () => {
  const { api, finish } = createDrawingBuilder(input);
  api.rect(input.box);
  assert.throws(
    () =>
      api.group(async (scope) => {
        scope.line(a, b);
        await Promise.resolve();
        scope.style({ stroke: 17 });
        scope.ellipse(input.box);
      }),
    code("EXECUTION_FAILED"),
  );
  await new Promise((resolve) => setImmediate(resolve));
  api.rect(input.box);
  assert.deepEqual(
    finish().commands.map((m) => [m.type, m.stroke]),
    [
      ["rect", 5],
      ["rect", 5],
    ],
  );
});

test("a failed group restores its random stream and expires before result inspection", () => {
  const { api } = createDrawingBuilder(input);
  const expected = createDrawingBuilder(input).api;
  let getterError;
  assert.throws(
    () =>
      api.group((q) => {
        q.random();
        return {
          get then() {
            try {
              q.style({ stroke: 17 });
            } catch (error) {
              getterError = error;
            }
            return undefined;
          },
        };
      }),
    code("EXECUTION_FAILED"),
  );
  assert.ok(code("EXECUTION_FAILED")(getterError));
  assert.equal(api.random(), expected.random());
  api.group((q) => {
    assert.equal(q.random(), expected.random());
    assert.throws(
      () =>
        q.group((inner) => {
          inner.random();
          throw Error("cancel");
        }),
      /cancel/,
    );
    assert.equal(q.random(), expected.random());
  });
  assert.equal(api.random(), expected.random());
});

test("group methods expire on return, even when detached, nested or retained after failure", () => {
  const { api, finish } = createDrawingBuilder(input, {
    maxCommands: 3,
    maxVertices: 2,
  });
  let outer, inner, failed, failedLine;
  const expired = code("EXECUTION_FAILED");
  api.group((q) => {
    outer = q;
    q.style({ stroke: 4 });
    q.group((nested) => {
      inner = nested;
      nested.style({ stroke: 2 });
      nested.rect(input.box);
    });
    assert.throws(() => inner.ellipse(input.box), expired);
    q.ellipse(input.box);
  });
  assert.throws(
    () =>
      api.group((q) => {
        failed = q;
        failedLine = q.line;
        q.save();
        q.transform([1, 0, 0, 1, 4, 5]);
        q.line(a, b);
        throw Error("cancel");
      }),
    /cancel/,
  );
  for (const scope of [outer, inner, failed]) {
    const { group, style, save, restore, transform, random, rect } = scope;
    for (const call of [
      () => scope.palette,
      () => group((q) => q.line(a, b)),
      () => style({ stroke: 17 }),
      save,
      restore,
      () => transform([1, 0, 0, 1, 10, 11]),
      random,
      () => rect(input.box),
    ])
      assert.throws(call, expired);
  }
  assert.throws(() => failedLine(a, b), expired);
  assert.equal(api.random(), createDrawingBuilder(input).api.random());
  api.line(a, b);
  const commands = finish().commands;
  assert.deepEqual(
    commands.map((m) => [m.type, m.stroke]),
    [
      ["rect", 2],
      ["ellipse", 4],
      ["path", 5],
    ],
  );
  assert.equal(commands[2].points[0].x, a.x);
});

test("affine lowering keeps representable boxes and preserves curved outlines", () => {
  const drawing = buildDrawing((p, g) => {
    p.group((q) => {
      q.transform([-2, 0, 0, 3, 4, 0]);
      q.ellipse(g.box);
      q.rect(g.box, { radius: 1 });
    });
    p.group((q) => {
      q.transform([0.6, 0.8, -0.8, 0.6, 0, 0]);
      q.circle({ x: 0, y: 0 }, 3);
      q.ellipse(g.box);
      q.rect(g.box);
    });
  }, input);
  const [ellipse, rounded, circle, tilted, polygon] = drawing.commands;
  assert.deepEqual(ellipse.box, { x: -16, y: 9, width: 16, height: 18 });
  assert.equal(circle.type, "ellipse");
  assert.deepEqual(circle.box, { x: -3, y: -3, width: 6, height: 6 });
  for (const [command, count] of [
    [rounded, 8],
    [tilted, 4],
    [polygon, 4],
  ]) {
    assert.equal(command.type, "path");
    assert.equal(command.closed, true);
    assert.equal(command.points.length, count);
  }
  assert.ok(rounded.points[0].inDx > 0);
  assert.ok(tilted.points[0].outDy > 0);
  assert.equal(polygon.lineJoin, "miter");
});

test("budgets apply at emission including generated anchors, without hidden caps", () => {
  const { api: p, finish } = createDrawingBuilder(input, {
    maxVertices: 3,
    maxCommands: 2,
  });
  p.line(a, b);
  assert.throws(() => p.line(a, b), code("LIMIT_EXCEEDED"));
  p.transform([1, 0, 1, 1, 0, 0]);
  assert.throws(() => p.ellipse(input.box), code("LIMIT_EXCEEDED"));
  assert.equal(finish().commands.length, 1);
  assert.throws(
    () =>
      buildDrawing((q) => q.rect(input.box), input, {
        maxVertices: 4,
        maxCommands: 0,
      }),
    code("LIMIT_EXCEEDED"),
  );
  const large = buildDrawing((q) => {
    for (let i = 0; i < 2100; i++) q.line(a, b);
  }, input);
  assert.equal(large.commands.length, 2100);
});

test("budgets are copied and checked before mapping transformed or straight points", () => {
  const limits = { maxVertices: 2, maxCommands: 2 };
  const { api: p, finish } = createDrawingBuilder(input, limits);
  limits.maxVertices = 30;
  p.transform([1, 0, 0, 1, 4, 5]);
  for (const draw of [p.polyline, p.path]) {
    assert.throws(() => draw([null, a, b]), code("LIMIT_EXCEEDED"));
    assert.throws(() => draw([null, b]), code("INVALID_COMMAND"));
  }
  p.path([a, b]);
  assert.equal(finish().commands.length, 1);
});

test("malformed input, paint and callback results fail closed", () => {
  for (const invalid of [
    { width: 0 },
    { seed: -1 },
    { palette: ["#000000"] },
    { palette: new Array(3) },
    { palette: ["#bad", "#123456"] },
  ])
    assert.throws(
      () => createDrawingBuilder({ ...input, ...invalid }),
      code("INVALID_INPUT"),
    );
  const { api: p } = createDrawingBuilder(input);
  for (const invalid of [
    { opacity: NaN },
    { opacity: -1 },
    { opacity: 1.1 },
    { opacity: null },
    { lineJoin: "invalid" },
    { lineCap: "invalid" },
    { fill: "url(#x)" },
    { stroke: 0 },
  ])
    assert.throws(() => p.rect(input.box, invalid), code("INVALID_COMMAND"));
  for (const draw of [
    (q) => q.rect(input.box, { radius: null }),
    (q) => q.circle(a, -1),
    (q) => q.line(a, { x: NaN, y: 4 }),
    (q) => q.path([a, b], { closed: null }),
    (q) => q.path([a]),
    (q) => q.rect({ ...input.box, width: 0 }),
  ])
    assert.throws(() => buildDrawing(draw, input), code("INVALID_COMMAND"));
  for (const draw of [
    (q) => q.restore(),
    (q) => q.color(Infinity),
    (q) => q.transform([1, 0]),
    (q) => q.transform([1, 0, 0, 1, 0, NaN]),
  ])
    assert.throws(() => buildDrawing(draw, input), code("INVALID_INPUT"));
  assert.throws(
    () =>
      buildDrawing(async () => {
        throw new Error("Unexpected async rejection");
      }, input),
    code("EXECUTION_FAILED"),
  );
  assert.throws(() => p.group(async () => {}), code("EXECUTION_FAILED"));
});

for (const boundary of ["buildDrawing", "group"]) {
  test(`${boundary} rejects asynchronous results without leaking rejections`, () => {
    const child = spawnSync(
      process.execPath,
      ["--unhandled-rejections=strict", "--input-type=module", "-", boundary],
      {
        cwd: new URL(".", import.meta.url),
        encoding: "utf8",
        timeout: 10_000,
        input: `
        import assert from "node:assert/strict";
        import { buildDrawing, createDrawingBuilder, PaperError } from "@takazudo/zudo-pgen-paper";
        const input = ${JSON.stringify(input)};
        const builder = createDrawingBuilder(input);
        const invoke = process.argv[2] === "group"
          ? draw => builder.api.group(draw)
          : draw => buildDrawing(draw, input);

        for (const result of [
          async () => { throw Error("immediate"); },
          async () => { await Promise.resolve(); throw Error("deferred"); },
          ...["method", "getter"].map(kind => () => {
            const p = Promise.reject(Error("native rejection with shadowed then"));
            const fail = () => { throw Error("unexpected then access"); };
            Object.defineProperty(p, "then", kind === "getter" ? { get: fail } : { value: fail });
            return p;
          }),
          () => {
            const rejected = Promise.reject(Error("wrapped"));
            return { then: rejected.then.bind(rejected) };
          },
          () => {
            const rejected = Promise.reject(Error("shadowed catch"));
            rejected.catch = () => { throw Error("unexpected catch call"); };
            return rejected;
          },
          () => ({ get then() { throw Error("getter"); } }),
          () => ({ then() { throw Error("then"); } }),
        ]) {
          assert.throws(() => invoke(p => {
            p.rect(input.box);
            return result();
          }), e => e instanceof PaperError && e.code === "EXECUTION_FAILED");
          await new Promise(resolve => setImmediate(resolve));
        }
        assert.deepEqual(builder.finish().commands, []);
        if (process.argv[2] === "group") {
          invoke(p => p.rect(input.box));
          assert.throws(() => invoke(async q => {
            await Promise.resolve();
            q.style({ stroke: 17 });
            q.ellipse(input.box);
          }), { code: "EXECUTION_FAILED" });
          await new Promise(resolve => setImmediate(resolve));
        }
        invoke(p => p.rect(input.box));
        if (process.argv[2] === "group") {
          assert.deepEqual(builder.finish().commands.map(m => [m.type,m.stroke]),
            [["rect",5],["rect",5]]);
        }
        console.log("recovered");
      `,
      },
    );
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), "recovered");
  });
}

test("interchange turns one ordered operation into local editable layers", () => {
  const drawing = buildDrawing((p, g) => {
    p.rect(g.box, { radius: 2, fill: "#aaaAAA", stroke: 0 });
    p.ellipse(g.box);
    p.path(
      [
        { ...a, inDx: -7, outDy: -8 },
        { ...b, outDx: 4 },
      ],
      { opacity: 0.3, lineCap: "square", lineJoin: "bevel" },
    );
    p.line(a, { x: 2, y: 4 });
  }, input);
  const result = toPgen(drawing, options);
  assert.equal(result.kind, "group");
  assert.deepEqual(result, toPgen(drawing, options));
  assert.equal(result.id, options.id);
  const [rect, ellipse, path, line] = result.children;
  assert.equal(rect.type, "shape");
  assert.equal(rect.shape, "rect");
  assert.equal(rect.cornerRadius, 2);
  assert.equal(rect.stroke.enabled, false);
  assert.equal(rect.fill.paint.color.value, "#aaaAAA");
  assert.equal(ellipse.shape, "ellipse");
  assert.equal(path.closed, false);
  assert.deepEqual(path.transform, { x: -6, y: -4, width: 15, height: 8 });
  assert.deepEqual(
    path.points.map(({ id, ...p }) => p),
    [
      { x: 7, y: 8, inDx: -7, inDy: 0, outDx: 0, outDy: -8 },
      { x: 11, y: 6, inDx: 0, inDy: 0, outDx: 4, outDy: 0 },
    ],
  );
  assert.equal(path.opacity, 0.3);
  assert.equal(path.stroke.lineCap, "square");
  assert.equal(path.stroke.lineJoin, "bevel");
  assert.equal(line.transform.height, 1);
  const ids = [
    result.id,
    ...result.children.flatMap((c) => [
      c.id,
      ...(c.points ?? []).map((p) => p.id),
    ]),
  ];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(
    toPgen(
      buildDrawing(() => {}, input),
      options,
    ),
    null,
  );
  const single = toPgen(
    buildDrawing((q) => q.path([a, b], { closed: true }), input),
    options,
  );
  assert.equal(single.id, options.id);
  assert.equal(single.type, "path");
  assert.equal(single.closed, true);
  assert.throws(
    () => toPgen(drawing, { ...options, id: "" }),
    code("INVALID_INPUT"),
  );
});
