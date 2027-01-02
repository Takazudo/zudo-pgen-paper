import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/signals.ts";
import { runWork } from "./gallery-helpers.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const delta = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function same(a, b) {
  near(a.x, b.x);
  near(a.y, b.y);
}
const center = ({ box: b }) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});
const sample = { box: { x: 100, y: 90, width: 600, height: 300 } };

test("sample holds start at sine samples and change only at the clock edges", async () => {
  const [axis, wave, stairs, ...dots] = (
    await runWork(works[0], sample, { count: 8 })
  ).commands;
  assert.ok(wave.points.some((a) => a.outDy !== 0));
  near(axis.points[0].y, 240);
  assert.equal(dots.length, 8);
  for (const [i, d] of dots.entries()) {
    const [a, b] = stairs.points.slice(i * 2);
    same(a, center(d));
    same(a, wave.points[i * 3]);
    near(a.y, 240 - 117 * Math.sin((3 * Math.PI * i) / 8));
    near(b.x, 100 + 75 * (i + 1));
    near(a.y, b.y);
    if (i) near(stairs.points[i * 2 - 1].x, a.x);
  }
});

test("both pulse trains encode 10110010 on the same clock", async () => {
  const c = (await runWork(works[1], sample)).commands;
  const [upper, lower] = c.slice(-2);
  const ticks = c.filter((m) => m.points?.length === 2);
  assert.equal(ticks.length, 9);
  for (const [i, bit] of [..."10110010"].entries()) {
    const [a, b] = upper.points.slice(2 * i);
    const [start, left, right, end] = lower.points.slice(4 * i);
    near(a.x, ticks[i].points[0].x);
    near(b.x, ticks[i + 1].points[0].x);
    near(start.x, a.x);
    near(end.x, b.x);
    near(left.x, mid(a, b).x);
    near(right.x, left.x);
    near(a.y, b.y);
    near(start.y, left.y);
    near(end.y, right.y);
    assert.equal(a.y < 165, bit === "1");
    assert.equal(left.y > right.y, bit === "1");
  }
});

test("logarithmic decades, bracket and vertical guide share one low-pass corner", async () => {
  const c = (await runWork(works[2], sample)).commands;
  const ticks = c.slice(1, -4);
  for (const [i, tick] of ticks.entries()) {
    const frequency = ((i % 9) + 1) * 10 ** Math.floor(i / 9);
    near(tick.points[0].x, 100 + 200 * Math.log10(frequency));
  }
  const [bracket, guide, curve, dot] = c.slice(-4);
  const [start, knee, end] = curve.points;
  near(start.y, knee.y);
  assert.ok(end.y > knee.y);
  near(bracket.points[0].x, start.x);
  near(bracket.points.at(-1).x, knee.x);
  for (const point of guide.points) near(point.x, knee.x);
  same(knee, center(dot));
});

test("the resultant is the diagonal and its projections meet at right angles", async () => {
  const [legs, , far, A, headA, B, headB, sum, head] = (
    await runWork(works[3], sample)
  ).commands;
  const [o, a] = A.points,
    [, b] = B.points,
    [, tip] = sum.points;
  same(o, B.points[0]);
  same(o, sum.points[0]);
  same(a, headA.points[0]);
  same(b, headB.points[0]);
  same(tip, head.points[0]);
  same(delta(o, a), delta(b, tip));
  same(delta(o, b), delta(a, tip));
  assert.deepEqual(far.points, [a, tip, b]);
  const [base, foot, top] = legs.points;
  same(base, o);
  same(top, tip);
  near(dot(delta(o, foot), delta(foot, tip)), 0);
});

test("switching arrows traverse a closed loop with distinct trip and reset points", async () => {
  const [loop, ...arrows] = (await runWork(works[4], sample)).commands.slice(4);
  assert.ok(loop.closed);
  const [a, b, c, d] = loop.points;
  near(a.x, d.x);
  near(b.x, c.x);
  assert.ok(a.x < b.x && b.y > c.y);
  near(arrows[1].points[1].x, b.x);
  near(arrows[3].points[1].x, a.x);
  for (const [
    i,
    {
      points: [left, tip, right],
    },
  ] of arrows.entries()) {
    const edge = delta(loop.points[i], loop.points[(i + 1) % 4]);
    assert.ok(dot(edge, delta(mid(left, right), tip)) > 0);
  }
});

test("ten vernier divisions span nine main divisions with a unique match and separate zero", async () => {
  for (const count of [2, 6, 9]) {
    const c = (await runWork(works[5], sample, { count })).commands;
    const ticks = (rows) => rows.map((m) => m.points[0].x);
    const main = ticks(c.slice(1, 15)),
      sub = ticks(c.slice(16, 27));
    near(sub[10] - sub[0], main[9] - main[0]);
    near(sub[0] - main[1], (count * (main[1] - main[0])) / 10);
    assert.deepEqual(
      sub.filter((x) => main.some((u) => Math.abs(x - u) < 1e-6)),
      [sub[count]],
    );
    near(center(c.at(-2)).x, sub[count]);
    near(c.at(-1).points[0].x, sub[0]);
  }
});

test("opposite crossings inside one cubic are interpolated, a touch alone is ignored", async () => {
  // x = 100 + 300t and y = 490 - 480t(1-t), crossing 400 at 1/4 and 3/4.
  const trace = (bend) =>
    runWork(works[6], {
      closed: false,
      points: [
        { x: 100, y: 490, outDx: 100, outDy: bend },
        { x: 400, y: 490, inDx: -100, inDy: bend },
      ],
    });
  const [line, path, up, down] = (await trace(-160)).commands;
  near(line.points[0].y, 400);
  near(path.points[0].outDy, -160);
  near(up.points[0].x, 175);
  near(down.points[0].x, 325);
  assert.ok(up.closed && down.closed);
  assert.ok(up.points[0].y < 400 && down.points[0].y > 400);
  assert.equal((await trace(-120)).commands.length, 2);
  const closed = await runWork(works[6], {
    closed: true,
    points: [
      { x: 0, y: 500 },
      { x: 200, y: 400 },
      { x: 300, y: 100 },
    ],
  });
  assert.equal(closed.commands.length, 4);
  near(closed.commands[2].points[0].x, 200);
  near(closed.commands[3].points[0].x, 75);
});

test("tangents use the cubic derivative and normals and square corners are perpendicular", async () => {
  for (const bend of [-120, 60]) {
    const { commands } = await runWork(
      works[7],
      {
        closed: false,
        points: [
          { x: 100, y: 400, outDx: 100, outDy: bend },
          { x: 400, y: 400, inDx: -100 },
        ],
      },
      { count: 2 },
    );
    for (const [i, t] of [0.25, 0.75].entries()) {
      const [line, normal, square, mark] = commands.slice(1 + i * 4);
      const d = delta(...line.points);
      const [a, b, c] = square.points;
      const contact = center(mark);
      same(contact, { x: 100 + 300 * t, y: 400 + 3 * t * (1 - t) ** 2 * bend });
      same(contact, mid(...line.points));
      near(d.y / d.x, (3 * bend * (1 - t) * (1 - 3 * t)) / 300);
      near(dot(d, delta(...normal.points)), 0);
      near(dot(delta(a, b), delta(b, c)), 0);
      same(delta(a, b), delta(contact, c));
    }
  }
});

const pair = [
  { x: 80, y: 160, width: 140, height: 180 },
  { x: 680, y: 370, width: 180, height: 140 },
];
test("three rays meet at the inverted image for either object order", async () => {
  for (const targets of [pair, [...pair].reverse()]) {
    const [axis, lens, ...rest] = (await runWork(works[8], { targets }))
      .commands;
    const [a, b] = targets.map((box) => center({ box }));
    const [object, image] = [rest[3], rest[7]];
    same(object.points[0], a);
    same(image.points[0], b);
    const origin = mid(a, b);
    same(mid(...lens.points), origin);
    same(mid(...axis.points), origin);
    const tip = object.points[1],
      inverted = image.points[1];
    same(mid(tip, inverted), origin);
    near(dot(delta(a, tip), delta(a, b)), 0);
    assert.ok(dot(delta(a, tip), delta(b, inverted)) < 0);
    for (const ray of rest.slice(0, 3)) {
      same(ray.points[0], tip);
      same(ray.points[2], inverted);
      near(dot(delta(origin, ray.points[1]), delta(a, b)), 0);
    }
    same(rest[1].points[1], origin);
    const heads = rest.slice(11);
    assert.equal(heads.length, 2);
    for (const {
      points: [point, l, r],
    } of heads) {
      const direction = delta(mid(l, r), point);
      assert.ok(dot(direction, delta(a, b)) > 0);
      near(dot(direction, delta(a, tip)), 0);
    }
  }
});

test("feedback returns outside the direct route and enters the negative port", async () => {
  const [
    input,
    node,
    forward,
    back,
    ,
    ,
    inHead,
    outHead,
    backHead,
    returnHead,
    plus,
    bar,
    minus,
  ] = (await runWork(works[9], { targets: pair })).commands;
  const [a, b] = pair.map((box) => center({ box }));
  same(input.points[0], a);
  same(forward.points[1], b);
  same(inHead.points[0], input.points[1]);
  same(back.points[0], b);
  const [start, corner, turn, port] = back.points;
  const direct = delta(a, b);
  near(dot(direct, delta(start, corner)), 0);
  assert.ok(dot(direct, delta(corner, turn)) < 0);
  const headDirection = (m) =>
    delta(mid(m.points[1], m.points[2]), m.points[0]);
  assert.ok(dot(direct, headDirection(outHead)) > 0);
  assert.ok(dot(direct, headDirection(backHead)) < 0);
  same(returnHead.points[0], port);
  assert.ok(dot(delta(port, center(node)), headDirection(returnHead)) > 0);
  near(
    Math.hypot(port.x - center(node).x, port.y - center(node).y),
    node.box.width / 2,
  );
  same(center(node), mid(...plus.points));
  near(dot(delta(...plus.points), delta(...bar.points)), 0);
  near(dot(delta(...minus.points), delta(turn, port)), 0);
});

test("a non-dyadic touch is not two crossings, but a shallow cut is", async () => {
  // x = 100 + 330t, y - 400 = 3(11t - 3)^2 - depth.
  const trace = (depth) =>
    runWork(works[6], {
      closed: false,
      points: [
        { x: 100, y: 427 - depth, outDx: 110, outDy: -66 },
        { x: 430, y: 592 - depth, inDx: -110, inDy: -176 },
      ],
    });
  assert.equal((await trace(0)).commands.length, 2);
  const { commands } = await trace(0.0003);
  assert.equal(commands.length, 4);
  const [up, down] = commands.slice(2).map((c) => c.points[0]);
  near(up.x, 189.7);
  near(down.x, 190.3);
  assert.ok(up.y < 400 && down.y > 400);
});

test("crossings require opposite sides, including at the closing seam", async () => {
  const points = [
    { x: 100, y: 400 },
    { x: 200, y: 300 },
    { x: 400, y: 500 },
    { x: 500, y: 400 },
  ];
  const open = await runWork(works[6], { points, closed: false });
  assert.equal(open.commands.length, 3);
  near(open.commands[2].points[0].x, 300);
  const closed = await runWork(works[6], {
    points: points.slice(0, -1),
    closed: true,
  });
  assert.equal(closed.commands.length, 4);
  near(closed.commands[2].points[0].x, 100);
  near(closed.commands[3].points[0].x, 300);
});

test("dense traces keep both endpoints and reserve space for the guide and triangles", async () => {
  const points = Array.from({ length: 4000 }, (_, i) => ({
    x: 110 + (i % 1000),
    y: 200 + (i % 300),
  }));
  // Check reduction in the guest. Check the three largest input sizes directly
  // as well, keeping large VM parsing jobs out of the parallel test pool.
  const sample = points.slice(0, 600);
  const { commands } = await runWork(works[6], {
    points: sample,
    closed: false,
  });
  const path = commands[1].points;
  assert.equal(path.length, 256);
  same(path[0], sample[0]);
  same(path.at(-1), sample.at(-1));
  assert.ok(commands.length > 2);
  for (const length of [3998, 3999, 4000]) {
    const lines = [];
    works[6].draw(
      {
        color: (t) => t,
        mix: (a, b, t) => a + (b - a) * t,
        line: (a, b) => lines.push([a, b]),
        path: (pts) => lines.push(pts),
      },
      {
        points: points.slice(0, length),
        closed: false,
        width: 1200,
        height: 800,
      },
    );
    assert.deepEqual(lines[0], [
      { x: 0, y: 400 },
      { x: 1200, y: 400 },
    ]);
    assert.equal(lines[1].length, 256);
    same(lines[1][0], points[0]);
    same(lines[1].at(-1), points[length - 1]);
    assert.equal(lines.length, 26);
    assert.ok(lines.flat().length <= 4000);
    // Each ramp crosses at index 200. The reset crosses between 299 and 300.
    for (let i = 0; i < 12; i++) {
      const offset = i * 300;
      same(lines[2 + 2 * i][0], { x: points[offset + 200].x, y: 419 });
      const a = points[offset + 299],
        b = points[offset + 300];
      same(lines[3 + 2 * i][0], { x: a.x + ((b.x - a.x) * 99) / 299, y: 381 });
    }
  }
});

test("zero-speed knots follow the vertical or oblique trace in traversal order", async () => {
  const vertical = Array.from({ length: 9 }, (_, i) => ({
    x: 520,
    y: 100 + i * 75,
  }));
  const small = [150, 400, 650].map((y) => ({ x: 520, y }));
  const diagonal = small.map(({ y }) => ({ x: y + 100, y }));
  for (const points of [
    vertical,
    small,
    diagonal,
    diagonal.toReversed(),
    [small[0], small[1], small[1], small[2]],
  ]) {
    const count = points.length === 9 ? 4 : 3;
    const { commands } = await runWork(
      works[7],
      { points, closed: false },
      { count },
    );
    const direction = delta(points[0], points.at(-1));
    for (let i = 0; i < count; i++) {
      const [tangent, normal] = commands.slice(1 + 4 * i);
      assert.ok(dot(delta(...tangent.points), direction) > 0);
      near(dot(delta(...normal.points), direction), 0);
      near(dot(delta(...normal.points), delta(...tangent.points)), 0);
      if (points === vertical) same(mid(...tangent.points), points[2 * i + 1]);
    }
  }
  const still = { x: 520, y: 400 };
  const { commands } = await runWork(works[7], {
    points: [still, still],
    closed: false,
  });
  same(delta(...commands[1].points), { x: 224, y: 0 });
  same(delta(...commands[2].points), { x: 0, y: 62 });
});

test("appending a flat tail cannot erase a one-anchor peak", async () => {
  for (const length of [256, 257]) {
    const points = Array.from({ length }, (_, i) => ({
      x:
        i === 0
          ? 50
          : i < 128
            ? 120 + 2 * i
            : i === 128
              ? 550
              : 750 + 2 * (i - 129),
      y: i === 128 ? 240 : 560,
    }));
    const { commands } = await runWork(works[6], { points, closed: false });
    assert.equal(commands.length, 4);
    const path = commands[1].points;
    const peak = path.findIndex((p) => p.y === 240);
    assert.ok(peak > 0);
    for (let i = -1; i <= 1; i++) same(path[peak + i], points[128 + i]);
    same(commands[2].points[0], { x: 462, y: 381 });
    same(commands[3].points[0], { x: 650, y: 419 });
  }
});

test("a short burst retains its first 24 crossings in pen order", async () => {
  const points = Array.from({ length: 600 }, (_, i) => ({
    x: 2 * i,
    y: i >= 301 && i < 333 && i % 2 ? 240 : 560,
  }));
  const { commands } = await runWork(works[6], { points, closed: false });
  const path = commands[1].points;
  assert.equal(commands.length, 26);
  const start = path.findIndex((p) => p.x === 600);
  assert.ok(start >= 0);
  for (let i = 0; i < 24; i++) {
    same(path[start + i], points[300 + i]);
    same(commands[2 + i].points[0], { x: 601 + 2 * i, y: i % 2 ? 419 : 381 });
  }
  same(path[start + 24], points[324]);
});

test("dense trace keeps a touching cubic and a tiny two-crossing cut", async () => {
  for (const depth of [0, 0.0003]) {
    const points = Array.from({ length: 513 }, (_, i) => ({
      x: i < 256 ? 40 : 940,
      y: 560,
    }));
    points[256] = { x: 100, y: 427 - depth, outDx: 110, outDy: -66 };
    points[257] = { x: 430, y: 592 - depth, inDx: -110, inDy: -176 };
    const { commands } = await runWork(works[6], { points, closed: false });
    const path = commands[1].points;
    const i = path.findIndex((p) => p.x === 100);
    assert.ok(i >= 0);
    assert.equal(path[i].outDy, -66);
    assert.equal(path[i + 1].inDy, -176);
    assert.equal(commands.length, depth ? 4 : 2);
    if (depth) {
      near(commands[2].points[0].x, 189.7);
      near(commands[3].points[0].x, 190.3);
    }
  }
});

test("a dense closed trace keeps both sides of a crossing at its seam", async () => {
  const points = Array.from({ length: 513 }, (_, i) => ({
    x: 50 + i * 2,
    y: i === 0 ? 400 : i === 1 ? 240 : 560,
  }));
  const { commands } = await runWork(works[6], { points, closed: true });
  assert.equal(commands.length, 4);
  assert.ok(commands[1].closed);
  same(commands[1].points[1], points[1]);
  same(commands[1].points.at(-1), points.at(-1));
  same(commands[2].points[0], { x: 50, y: 381 });
  same(commands[3].points[0], { x: 53, y: 419 });
});

test("horizontal handles move the crossing along a dense trace in either direction", async () => {
  const points = Array.from({ length: 257 }, (_, i) => ({
    x: i < 128 ? 120 + 2 * i : 550 + 2 * (i - 128),
    y: i < 128 ? 560 : 240,
  }));
  // At t=1/2 the handles shift the straight midpoint by 3(80-16)/8.
  points[127].outDx = 80;
  points[128].inDx = -16;
  const reverse = points.toReversed().map(({ x, y }) => ({ x, y }));
  reverse[128].outDx = -16;
  reverse[129].inDx = 80;
  for (const [trace, tip] of [
    [points, 381],
    [reverse, 419],
  ]) {
    const { commands } = await runWork(works[6], {
      points: trace,
      closed: false,
    });
    assert.equal(commands.length, 3);
    same(commands[2].points[0], { x: 486, y: tip });
    const path = commands[1].points;
    const k = path.findIndex((p) => p.outDx);
    assert.ok(k >= 0);
    assert.equal(path[k].outDx + path[k + 1].inDx, 64);
  }
});

function checkTangentBounds({ commands }, count) {
  const { points, closed } = commands[0];
  const n = Math.min(count, 8);
  assert.equal(commands.length, 1 + 4 * n);
  for (let i = 0; i < n; i++) {
    const [line, normal, square, mark] = commands.slice(1 + 4 * i);
    const pos = ((points.length - (closed ? 0 : 1)) * (i + 0.5)) / n;
    const j = Math.floor(pos),
      t = pos - j,
      u = 1 - t;
    const a = points[j],
      b = points[(j + 1) % points.length];
    const c = { x: a.x + a.outDx, y: a.y + a.outDy },
      d = { x: b.x + b.inDx, y: b.y + b.inDy };
    const contact = center(mark),
      tangent = delta(...line.points);
    const derivative = {};
    for (const axis of ["x", "y"]) {
      near(
        contact[axis],
        u ** 3 * a[axis] +
          3 * u * u * t * c[axis] +
          3 * u * t * t * d[axis] +
          t ** 3 * b[axis],
      );
      derivative[axis] =
        u * u * (c[axis] - a[axis]) +
        2 * u * t * (d[axis] - c[axis]) +
        t * t * (b[axis] - d[axis]);
    }
    same(mid(...line.points), contact);
    same(normal.points[0], contact);
    assert.ok(dot(tangent, derivative) > 0);
    near(tangent.x * derivative.y - tangent.y * derivative.x, 0);
    near(dot(tangent, delta(...normal.points)), 0);
    const [p, q, r] = square.points;
    near(dot(delta(p, q), delta(q, r)), 0);
    same(delta(p, q), delta(contact, r));
    for (const path of [line, normal, square]) {
      const radius = path.stroke / 2;
      assert.ok(radius > 0);
      for (const { x, y } of path.points)
        assert.ok(Math.min(x, 1200 - x, y, 800 - y) >= radius + 1);
    }
    const box = mark.box;
    assert.ok(
      box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= 1200 &&
        box.y + box.height <= 800,
    );
  }
}

test("example tangents keep their Bézier contacts and painted ends in frame", async () => {
  const work = works[7];
  const points = (await runWork(work)).commands[0].points;
  for (const count of [2, 4, 8, 64]) {
    const open = await runWork(work, undefined, { count });
    checkTangentBounds(open, count);
    const closed = await runWork(work, { points, closed: true }, { count });
    checkTangentBounds(closed, count);
    for (const [i, path] of open.commands.entries()) {
      if (i % 4 !== 1) continue;
      const v = delta(...path.points);
      const length = Math.hypot(v.x, v.y);
      assert.ok(length > 100 && length <= 224 + 1e-6);
      if (count <= 4) near(length, 224);
    }
  }
});

test("horizontal, vertical and bent pen traces fit annotations near each edge", async () => {
  for (const points of [
    [
      { x: 8, y: 790 },
      { x: 1192, y: 790 },
    ],
    [
      { x: 10, y: 8 },
      { x: 10, y: 792 },
    ],
    [
      { x: 1190, y: 792 },
      { x: 1190, y: 8 },
    ],
    [
      { x: 8, y: 10 },
      { x: 1192, y: 10, outDy: 35 },
    ].reverse(),
    [
      { x: 24, y: 30, outDx: 260, outDy: 100 },
      { x: 1176, y: 30, inDx: -150, inDy: -20 },
    ],
  ]) {
    checkTangentBounds(
      await runWork(works[7], { points, closed: false }, { count: 8 }),
      8,
    );
  }
});
