import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/time.ts";
import { runWork } from "./gallery-helpers.mjs";

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} != ${y}`);
const center = ({ box: b }) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const radius = (q) => distance(q, { x: 584, y: 380 });
const angle = ({ x, y }) =>
  (Math.atan2(x - 584, 380 - y) + Math.PI * 2) % (Math.PI * 2);
const rings = (commands) => commands.filter((c) => c.type === "ellipse");
const frames = (commands) => commands.filter((c) => c.type === "rect");
const straight = {
  points: [
    { x: 50, y: 190 },
    { x: 850, y: 190 },
  ],
  closed: false,
};

test("Each production link bends from the preceding end to the next start and finishes with a diamond", async () => {
  const { commands } = await runWork(works[0]);
  const bars = frames(commands);
  const links = commands.filter((c) => !c.closed && c.points?.length === 4);
  assert.equal(bars.length, 5);
  assert.equal(links.length, bars.length - 1);
  for (const [
    i,
    {
      points: [a, b, c, d],
    },
  ] of links.entries()) {
    const prev = bars[i],
      next = bars[i + 1];
    close(a.x, prev.box.x + prev.box.width);
    close(a.y, center(prev).y);
    close(d.x, next.box.x);
    close(d.y, center(next).y);
    assert.ok(a.x < b.x && b.x < d.x && a.y < d.y);
    close(a.y, b.y);
    close(b.x, c.x);
    close(c.y, d.y);
  }
  const diamond = commands.find((c) => c.closed);
  const [l, t, r, b] = diamond.points;
  close(l.y, r.y);
  close(t.x, b.x);
  assert.ok(l.x < t.x && t.x < r.x && t.y < l.y && b.y > l.y);
  close(l.x, commands.at(-2).points[1].x);
});

test("Focus arcs leave short breaks, with two distinct radial ticks inside the final break", async () => {
  const { commands } = await runWork(works[1]);
  const arcs = commands.slice(0, -2);
  assert.equal(arcs.length, 5);
  let end = 0;
  for (const arc of arcs) {
    const start = angle(arc.points[0]),
      finish = angle(arc.points.at(-1));
    assert.ok(!arc.closed && arc.points[0].outDx);
    assert.ok(start > end && finish - start > start - end);
    close(radius(arc.points[0]), radius(arc.points.at(-1)));
    end = finish;
  }
  const [left, right] = commands.slice(-2).map(({ points: [a, b] }) => {
    assert.ok(
      radius(a) < radius(arcs[0].points[0]) &&
        radius(b) > radius(arcs[0].points[0]),
    );
    close(angle(a), angle(b));
    return angle(a);
  });
  assert.ok(
    left > end &&
      left < 2 * Math.PI &&
      right > 0 &&
      right < angle(arcs[0].points[0]),
  );
});

test("Each season encloses three month marks and the outer bracket spans the requested months", async () => {
  const { commands } = await runWork(works[2]);
  const seasons = commands.filter((c) => c.closed);
  assert.equal(seasons.length, 4);
  const months = rings(commands).map(center);
  assert.equal(months.length, 12);
  for (const { points } of seasons) {
    const angles = points.map(angle);
    const inside = months.filter(
      (m) => angle(m) > Math.min(...angles) && angle(m) < Math.max(...angles),
    );
    assert.equal(inside.length, 3);
    assert.ok(inside.every((m) => radius(m) < Math.min(...points.map(radius))));
  }
  const bracket = commands.at(-1).points;
  assert.ok(
    Math.min(...bracket.map(radius)) >
      Math.max(...seasons.flatMap((c) => c.points.map(radius))),
  );
  assert.ok(
    radius(bracket[0]) < radius(bracket[1]) &&
      radius(bracket.at(-1)) < radius(bracket.at(-2)),
  );
  close(
    (angle(bracket.at(-1)) - angle(bracket[0]) + 2 * Math.PI) % (2 * Math.PI),
    (4 * Math.PI) / 6,
  );
});

test("Night shift wraps at the day boundary and both sides hatch only the handovers", async () => {
  const { commands } = await runWork(works[3]);
  const bars = frames(commands)
    .filter((c) => !c.fill)
    .map((c) => c.box);
  assert.equal(new Set(bars.map((b) => b.y)).size, 3);
  const night = bars.filter((b) => b.y === Math.max(...bars.map((v) => v.y)));
  assert.equal(night.length, 2);
  assert.ok(
    night.some((b) => b.x === 236) && night.some((b) => b.x + b.width === 932),
  );
  const hatch = commands.filter(
    (c) => c.points && c.points[0].x !== c.points[1].x,
  );
  assert.equal(hatch.length, 24);
  for (const {
    points: [a, b],
  } of hatch) {
    const shared = bars.filter((v) => a.x >= v.x && b.x <= v.x + v.width);
    assert.equal(shared.length, 2);
    assert.ok(
      a.x < b.x &&
        a.y > b.y &&
        shared.some((v) => v.y === b.y && v.y + v.height === a.y),
    );
  }
});

test("Only one tilted card floats above the middle work limit", async () => {
  const { commands } = await runWork(works[4]);
  const columns = [[], [], []];
  for (const card of frames(commands).filter((c) => !c.fill)) {
    columns[Math.floor((center(card).x - 236) / 232)].push(card.box);
  }
  assert.deepEqual(
    columns.map((c) => c.length),
    [2, 3, 2],
  );
  const extras = commands.filter((c) => c.closed);
  assert.equal(extras.length, 1);
  const divider = commands.find(
    (c) => c.points?.length === 2 && c.points[0].y === c.points[1].y,
  );
  const line = divider.points[0].y;
  assert.ok(
    extras[0].points.every((q) => q.x > 468 && q.x < 700 && q.y < line),
  );
  assert.notEqual(extras[0].points[0].y, extras[0].points[1].y);
  assert.ok(columns[1].every((b) => b.y > line));
});

test("Each key leads down a drawing column to a perpendicular stop on the timing sheet", async () => {
  const { commands } = await runWork(works[5]);
  const axis = commands[0].points;
  assert.ok(axis[0].x === axis[1].x && axis[1].y > axis[0].y);
  const keys = rings(commands);
  assert.equal(new Set(keys.map((c) => center(c).x)).size, 4);
  for (const key of keys) {
    const { x, y } = center(key);
    const i = commands.indexOf(key);
    const [a, b] = commands[i + 1].points,
      [l, r] = commands[i + 2].points;
    assert.ok(x > axis[0].x && b.y > a.y && a.y > y && l.x < x && r.x > x);
    close(a.y, y + key.box.height / 2);
    close(a.x, x);
    close(b.x, x);
    close(b.y, l.y);
    close(l.y, r.y);
  }
});

function checkClearance(open, filled, label) {
  // Include the ring's outer stroke and the dot's entire disk.
  for (const [i, dot] of filled.entries()) {
    if (i === 0 || i === filled.length - 1) continue;
    for (const ring of open) {
      const clearance = (ring.box.width + ring.stroke + dot.box.width) / 2;
      assert.ok(
        distance(center(ring), center(dot)) > clearance,
        label + " dot " + i,
      );
    }
  }
}

test("Accelerating dots share both ends and clear every ring on straight and handled paths", async () => {
  assert.equal(works[6].count, 8);
  for (const count of [2, 8, 13, 64]) {
    for (const gesture of [straight, undefined]) {
      const overrides = count === works[6].count ? {} : { count };
      const { commands } = await runWork(works[6], gesture, overrides);
      const label = (gesture ? "line" : "curve") + " count " + count;
      const open = rings(commands).filter((c) => !c.fill);
      const filled = rings(commands).filter((c) => c.fill);
      const n = Math.min(count, 24);
      assert.equal(open.length, n + 1, label);
      assert.equal(filled.length, n + 1, label);
      const dots = filled.map(center);
      const path = commands[0].points;
      for (const index of [0, -1]) {
        close(distance(center(open.at(index)), path.at(index)), 0);
        close(distance(dots.at(index), path.at(index)), 0);
      }
      // Both test paths advance monotonically in x.
      for (let i = 1; i < n; i++) {
        assert.ok(
          center(open[i - 1]).x < dots[i].x && dots[i].x < center(open[i]).x,
          label,
        );
      }
      checkClearance(open, filled, label);
      // Chords may shorten on bends. Compare the launch and arrival, then
      // verify every acceleration step along the straight control path.
      assert.ok(
        distance(dots[0], dots[1]) < distance(dots[n - 1], dots[n]),
        label,
      );
      if (gesture === straight) {
        open.forEach((c, i) => close(center(c).x, 50 + (800 * i) / n));
        dots.forEach((q) => close(q.y, 190));
        for (let i = 2; i <= n; i++) {
          assert.ok(
            dots[i].x - dots[i - 1].x > dots[i - 1].x - dots[i - 2].x,
            label,
          );
        }
      }
    }
  }
});

test("Sharp turns keep every dot clear without shifting the timing along the polyline", async () => {
  const hairpin = [
    [200, 500],
    [1000, 200],
    [200, 200],
  ];
  for (const [coords, closed, count] of [
    [
      [
        [100, 500],
        [600, 300],
        [1000, 500],
      ],
      true,
      8,
    ],
    [hairpin, false, 13],
    [hairpin, false, 12],
    [
      [
        [120, 520],
        [620, 340],
        [980, 520],
      ],
      true,
      8,
    ],
    [hairpin.toReversed(), true, 24],
  ]) {
    const points = coords.map(([x, y]) => ({ x, y }));
    const { commands } = await runWork(works[6], { points, closed }, { count });
    const open = rings(commands).filter((c) => !c.fill);
    const filled = rings(commands).filter((c) => c.fill);
    assert.equal(open.length, count + 1);
    assert.equal(filled.length, count + 1);
    checkClearance(open, filled, "turn count " + count);
    // With zero handles, arc length is exactly the sum of the straight legs.
    const path = closed ? [...points, points[0]] : points;
    const lengths = path.slice(1).map((q, i) => distance(path[i], q));
    const step = lengths.reduce((a, b) => a + b) / count;
    function along(d) {
      for (const [i, length] of lengths.entries()) {
        if (d <= length || i === lengths.length - 1) {
          const a = path[i],
            b = path[i + 1];
          return {
            x: a.x + ((b.x - a.x) * d) / length,
            y: a.y + ((b.y - a.y) * d) / length,
          };
        }
        d -= length;
      }
    }
    for (let i = 0; i <= count; i++) {
      close(distance(center(open[i]), along(i * step)), 0);
      const t = i / count;
      const lag = i === 0 || i === count ? 0 : 0.35 + 1.2 * t * (1 - t);
      close(distance(center(filled[i]), along((i - lag) * step)), 0);
    }
  }
});

test("Walking bands stay between concentric rest pairs and a closed walk adds the return trip", async () => {
  const { commands } = await runWork(works[7]);
  const stops = rings(commands);
  assert.equal(stops.length, 6);
  for (const [i, point] of [
    { x: 105, y: 512 },
    { x: 608, y: 411 },
    { x: 1100, y: 310 },
  ].entries()) {
    const [big, small] = stops.slice(i * 2);
    assert.ok(big.box.width > small.box.width && !big.fill && !small.fill);
    close(distance(center(big), point), 0);
    close(distance(center(small), point), 0);
  }
  const bands = (c) => c.filter((b) => b.type === "path");
  const forward = bands((await runWork(works[7], straight)).commands);
  assert.ok(forward.length > 1);
  let end = 50;
  for (const b of forward) {
    assert.ok(b.stroke > 1 && b.points[0].x > end);
    end = b.points.at(-1).x;
  }
  assert.ok(end < 850);
  const closed = await runWork(works[7], { ...straight, closed: true });
  assert.equal(bands(closed.commands).length, forward.length * 2);
});

function checkWalkingClearance(commands) {
  const stops = rings(commands).map((ring) => ({
    ...center(ring),
    radius: (ring.box.width + ring.stroke) / 2,
  }));
  for (const band of commands.filter((c) => c.type === "path")) {
    assert.equal(band.points.length, 2);
    const [a, b] = band.points;
    const p = { x: a.x + a.outDx, y: a.y + a.outDy };
    const q = { x: b.x + b.inDx, y: b.y + b.inDy };
    // Evaluate the emitted cubic independently of the input parameterization.
    for (let k = 0; k <= 128; k++) {
      const t = k / 128,
        u = 1 - t;
      const at = (axis) =>
        u ** 3 * a[axis] +
        3 * u * t * (u * p[axis] + t * q[axis]) +
        t ** 3 * b[axis];
      const point = { x: at("x"), y: at("y") };
      for (const stop of stops) {
        const gap = distance(point, stop) - stop.radius - band.stroke / 2;
        assert.ok(gap > 0, `Band enters a stop at t=${t}, clearance ${gap}`);
      }
    }
  }
}

test("Walking bands cannot loop back through a rest between clear endpoints", async () => {
  // On the first leg t=0.4 is (219.2,300), inside the starting ring.
  const forward = [
    { x: 200, y: 300, outDx: 0, outDy: 300 },
    { x: 500, y: 300, inDx: -300, inDy: -450 },
  ];
  const reverse = [
    { x: 500, y: 300, outDx: -300, outDy: -450 },
    { x: 200, y: 300, inDx: 0, inDy: 300 },
  ];
  for (const points of [forward, reverse]) {
    for (const closed of [false, true]) {
      const { commands } = await runWork(
        works[7],
        { points, closed },
        { count: 2 },
      );
      const stops = rings(commands);
      assert.equal(stops.length, 4);
      close(stops[0].box.width / 2, 36);
      assert.ok(commands.length >= stops.length + (closed ? 4 : 2));
      checkWalkingClearance(commands);
      for (const band of commands.filter((c) => c.type === "path")) {
        const [from, to] = band.points;
        assert.ok(distance(from, to) > band.stroke && band.stroke > 1);
      }
    }
  }
  // A third stop lies on the first leg, away from either endpoint.
  const points = [
    { x: 100, y: 300 },
    { x: 900, y: 300 },
    { x: 340, y: 300 },
  ];
  const { commands } = await runWork(
    works[7],
    { points, closed: false },
    { count: 2 },
  );
  assert.equal(rings(commands).length, 6);
  assert.ok(commands.length >= 10);
  checkWalkingClearance(commands);
});

test("Dense walks keep the closing leg, paired stops and curved two-anchor bands", async () => {
  const points = Array.from({ length: 16 }, (_, i) => ({
    x: Math.round(600 + 360 * Math.cos((i * Math.PI) / 8)),
    y: Math.round(400 + 285 * Math.sin((i * Math.PI) / 8)),
    inDx: -55,
    inDy: -50,
    outDx: 55,
    outDy: 50,
  }));
  const walk = { points, closed: true };
  let previous = 0;
  for (const [count, total] of [
    [2, 32],
    [7, 37],
    [9, 39],
    [64, 42],
  ]) {
    const { commands } = await runWork(works[7], walk, { count });
    checkWalkingClearance(commands);
    const stops = rings(commands);
    const bands = commands.filter((c) => c.type === "path");
    assert.equal(stops.length, points.length * 2);
    assert.ok(bands.length > previous);
    previous = bands.length;
    assert.equal(bands.length, total);
    for (const [i, a] of points.entries()) {
      const b = points[(i + 1) % points.length];
      const [outer, inner] = stops.slice(2 * i);
      close(distance(center(outer), a), 0);
      close(distance(center(inner), a), 0);
      assert.ok(outer.box.width > inner.box.width);
      const leg = bands.slice(
        Math.floor((i * total) / points.length),
        Math.floor(((i + 1) * total) / points.length),
      );
      assert.ok(leg.length >= 2 && leg.length <= 3);
      const start = leg[0].points[0];
      const end = leg.at(-1).points[1];
      assert.ok(distance(start, a) < distance(start, b));
      assert.ok(distance(end, b) < distance(end, a));
      for (const band of leg) {
        assert.equal(band.points.length, 2);
        const [from, to] = band.points;
        assert.ok(Math.hypot(from.outDx, from.outDy) > 0);
        assert.ok(Math.hypot(to.inDx, to.inDy) > 0);
        for (const q of [from, to]) {
          const clearance = (outer.box.width + outer.stroke + band.stroke) / 2;
          assert.ok(Math.min(distance(q, a), distance(q, b)) > clearance);
        }
      }
    }
  }
});

test("Both day rulers bracket exactly the same shared hours, split across midnight", async () => {
  const brackets = (commands) => commands.filter((c) => c.points?.length === 4);
  const { commands } = await runWork(works[8]);
  const shared = brackets(commands);
  assert.equal(shared.length, 4);
  for (const [i, { x, width }] of [
    { x: 69, width: 421 },
    { x: 706, width: 425 },
  ].entries()) {
    const hour = (q) => (24 * (q.x - x)) / width;
    const [early, late] = shared.slice(2 * i);
    close(hour(early.points[0]), 0);
    close(hour(early.points.at(-1)), 2);
    close(hour(late.points[0]), 21);
    close(hour(late.points.at(-1)), 24);
    for (const {
      points: [a, b, c, d],
    } of [early, late]) {
      close(a.x, b.x);
      close(c.x, d.x);
      close(b.y, c.y);
      close(a.y, d.y);
      assert.ok(i ? b.y < a.y : b.y > a.y);
    }
  }
  const separate = await runWork(works[8], undefined, { count: 2 });
  assert.equal(brackets(separate.commands).length, 0);
  assert.ok(frames(separate.commands).length >= 2);
});

test("Flags bound the waiting glass, replaced by parallel work marks on overlap", async () => {
  const { commands } = await runWork(works[9]);
  const flags = commands.filter((c) => c.closed && c.fill);
  assert.deepEqual(
    flags.map((c) => c.points[0].x),
    [490, 706],
  );
  const glass = commands.filter((c) => c.closed && !c.fill);
  assert.equal(glass.length, 2);
  assert.ok(
    glass.every(
      (c) =>
        c.points.length === 3 && c.points.every((q) => q.x > 490 && q.x < 706),
    ),
  );
  assert.deepEqual(glass[0].points[2], glass[1].points[2]);
  assert.ok(
    glass[0].points[0].y < glass[0].points[2].y &&
      glass[1].points[0].y > glass[1].points[2].y,
  );
  const a = { x: 40, y: 10, width: 300, height: 200 };
  const shared = await runWork(works[9], { targets: [a, { ...a, x: 200 }] });
  assert.equal(shared.commands.filter((c) => c.closed && !c.fill).length, 0);
  const [l, r] = shared.commands.slice(-2).map((c) => c.points);
  assert.ok(l[0].x >= 200 && l[0].x < r[0].x && r[0].x <= 340);
  close(l[0].x, l[1].x);
  close(r[0].x, r[1].x);
  close(l[0].y, r[0].y);
});

test("Every work responds to its gesture, including pen handles, closure and coincident points", async () => {
  for (const work of works) {
    const original = await runWork(work);
    const box = { x: 90, y: 90, width: 90, height: 600 };
    const variant = {
      box: { box },
      pen: straight,
      pair: { targets: [box, box] },
    }[work.kind];
    const changed = await runWork(work, variant);
    assert.notDeepEqual(changed, original, work.id);
    if (work.kind === "pen") {
      const curve = {
        points: [{ ...straight.points[0], outDy: 350 }, straight.points[1]],
        closed: false,
      };
      const bent = await runWork(work, curve);
      const type = work === works[6] ? "ellipse" : "path";
      const marks = (drawing) =>
        drawing.commands.filter((c) => c.type === type);
      assert.notDeepEqual(marks(bent), marks(changed));
      assert.notDeepEqual(
        await runWork(work, { ...curve, closed: true }),
        bent,
      );
      const same = { x: 90, y: 90 };
      await runWork(work, { points: [same, same], closed: false });
    }
  }
});
