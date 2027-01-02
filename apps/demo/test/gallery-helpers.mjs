import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import {
  createDrawingBuilder,
  createGuestRunner,
  GUEST_LIMITS,
  parseDrawing,
} from "@takazudo/zudo-pgen-paper";
import { formatSource, loadWorks, thumbnail } from "../gallery.mjs";
import { example, parameters } from "../src/templates.ts";

let serial = 0;
const sources = new WeakMap();
export async function runWork(
  work,
  gesture = example[work.kind],
  overrides = {},
) {
  try {
    if (!sources.has(work.draw)) sources.set(work.draw, formatSource(work));
    const source = await sources.get(work.draw);
    const input = parameters(work, gesture);
    const runner = createGuestRunner(createDrawingBuilder, () => {
      const worker = new Worker(new URL("./worker.mjs", import.meta.url));
      return {
        postMessage: (data) => worker.postMessage(data),
        addEventListener: (type, fn) => worker.on(type, (data) => fn({ data })),
        terminate: () => worker.terminate(),
      };
    });
    const result = await runner.run({
      id: String(++serial),
      source,
      input: { ...input, ...overrides },
      limits: GUEST_LIMITS,
    });
    if (!result.ok)
      throw Object.assign(new Error(result.error.message), {
        code: result.error.code,
      });
    const drawing = parseDrawing(
      JSON.parse(JSON.stringify(result.drawing)),
      GUEST_LIMITS,
    );
    assert.deepEqual(drawing, result.drawing);
    assert.ok(drawing.commands.length, "No marks");
    return drawing;
  } catch (cause) {
    const code = cause.code ?? "INVALID_INPUT";
    throw Object.assign(
      new Error(`${work.id} ${code}: ${cause.message}`, { cause }),
      { code },
    );
  }
}

// Only V8 vs QuickJS arithmetic may differ. Guest vs guest must be exact.
function compare(a, b, path) {
  if (typeof a === "number") {
    assert.ok(typeof b === "number" && Math.abs(a - b) <= 1e-6, path);
  } else if (a && typeof a === "object") {
    assert.deepEqual(Object.keys(a), Object.keys(b), path);
    for (const key of Object.keys(a)) compare(a[key], b[key], path + "." + key);
  } else assert.equal(a, b, path);
}

function variants(kind) {
  const [a, b] = example.pair.targets;
  const { points } = example.pen;
  return {
    box: [
      { box: { x: 30, y: 80, width: 3, height: 3 } },
      { box: { x: 100, y: 100, width: 90, height: 600 } },
    ],
    pen: [
      {
        points: [
          { x: 40, y: 50 },
          { x: 900, y: 50 },
        ],
        closed: false,
      },
      { points, closed: true },
      { points: [points[0], ...points], closed: false },
      {
        points: [{ ...points[0], outDy: 40 }, ...points.slice(1)],
        closed: false,
      },
    ],
    pair: [
      { targets: [b, a] },
      { targets: [a, { ...a, x: a.x + 50 }] },
      { targets: [a, a] },
    ],
  }[kind];
}

// Extra serial sweep, separate from the per-category structural tests.
if (import.meta.main) {
  for await (const { works } of loadWorks()) {
    for (const work of works) {
      const start = performance.now();
      const gesture = example[work.kind];
      const drawing = await runWork(work, gesture);
      assert.deepEqual(await runWork(work, gesture), drawing, work.id);
      compare(thumbnail(work), drawing, work.id);
      for (const count of [2, 64]) await runWork(work, gesture, { count });
      await runWork(work, gesture, {
        palette: ["#00ff00", "#ffffff", "#333333", "#ff00ff"],
      });
      const results = [];
      for (const variant of variants(work.kind))
        results.push(await runWork(work, variant));
      assert.ok(
        results.some((d) => JSON.stringify(d) !== JSON.stringify(drawing)),
        work.id + " ignores gestures",
      );
      console.log(
        JSON.stringify({
          id: work.id,
          commands: drawing.commands.length,
          vertices: drawing.commands.reduce(
            (n, c) => n + (c.points?.length ?? 0),
            0,
          ),
          sourceBytes: Buffer.byteLength(await sources.get(work.draw)),
          drawingBytes: Buffer.byteLength(JSON.stringify(drawing)),
          inputBytes: Buffer.byteLength(
            JSON.stringify(parameters(work, gesture)),
          ),
          elapsedMs: Math.round(performance.now() - start),
        }),
      );
    }
  }
}
