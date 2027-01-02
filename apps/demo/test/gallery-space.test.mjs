import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/space.ts";
import { runWork } from "./gallery-helpers.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
function same(a, b) {
  near(a.x, b.x);
  near(a.y, b.y);
}
const center = ({ x, y, width, height }) => ({
  x: x + width / 2,
  y: y + height / 2,
});
const collinear = (a, b, c) =>
  near((b.x - a.x) * (c.y - a.y), (b.y - a.y) * (c.x - a.x));
const tall = { box: { x: 200, y: 40, width: 240, height: 600 } };
const path = {
  points: [
    { x: 80, y: 440, outDy: -250 },
    { x: 440, y: 360, inDx: -80 },
    { x: 820, y: 530 },
  ],
  closed: false,
};
const targets = [
  { x: 40, y: 250, width: 220, height: 120 },
  { x: 810, y: 330, width: 260, height: 210 },
];

test("room openings match the window and quarter-circle leaf, with no furniture in its sweep", async () => {
  for (const input of [undefined, tall]) {
    const [left, right, glass, pane, leaf, arc, ...rest] = (
      await runWork(works[0], input)
    ).commands;
    const [hinge, tip] = leaf.points;
    same(hinge, left.points[0]);
    same(tip, arc.points[0]);
    const jamb = arc.points[1];
    same(jamb, right.points.at(-1));
    const radius = hinge.y - tip.y;
    assert.ok(radius > 0);
    near(jamb.x - hinge.x, radius);
    near(jamb.y, hinge.y);
    near(tip.x, hinge.x);
    near(arc.points[0].outDx, 0.552285 * radius);
    near(jamb.inDy, -0.552285 * radius);
    for (const c of [glass, pane]) {
      near(c.points[0].x, left.points.at(-1).x);
      near(c.points[1].x, right.points[0].x);
    }
    const furniture = rest.filter((c) => c.box);
    assert.ok(furniture.length >= 3);
    for (const { box: b } of furniture)
      assert.ok(
        Math.hypot(Math.max(0, b.x - hinge.x), hinge.y - b.y - b.height) >
          radius,
      );
  }
});

test("one long landing interrupts equal runs and rises under the supported rail", async () => {
  for (const input of [undefined, tall]) {
    const [steps, ...posts] = (await runWork(works[1], input)).commands;
    const rail = posts.pop().points;
    const [a, b, c] = steps.points;
    const rise = a.y - b.y,
      run = c.x - b.x;
    assert.ok(rise > 0 && run > 0);
    let landings = 0;
    for (let i = 1; i < steps.points.length; i += 2) {
      const prev = steps.points[i - 1],
        top = steps.points[i],
        end = steps.points[i + 1];
      near(top.x, prev.x);
      near(prev.y - top.y, rise);
      near(top.y, end.y);
      const span = end.x - top.x;
      if (span > run * 1.5) {
        near(span, 3 * run);
        landings++;
      } else near(span, run);
    }
    assert.equal(landings, 1);
    assert.ok(rail[0].y > rail.at(-1).y);
    for (const [i, post] of posts.entries()) {
      const [bottom, top] = post.points;
      near(bottom.x, top.x);
      same(top, rail[i]);
      assert.ok(bottom.y > top.y);
    }
  }
});

test("alternating truss diagonals meet pinned chord nodes under a centered ridge", async () => {
  for (const input of [undefined, tall]) {
    const [outline, ...rest] = (await runWork(works[2], input)).commands;
    assert.ok(outline.closed);
    const [l, ridge, r] = outline.points;
    near(l.y, r.y);
    near(ridge.x, (l.x + r.x) / 2);
    assert.ok(ridge.y < l.y);
    const web = rest.find((c) => c.points?.length > 3).points;
    const pins = rest.filter((c) => c.type === "ellipse");
    assert.equal(web.length, pins.length);
    for (const [i, node] of web.entries()) {
      same(node, center(pins[i].box));
      if (i % 2) collinear(node.x < ridge.x ? l : r, ridge, node);
      else near(node.y, l.y);
    }
    same(web[(web.length - 1) / 2], ridge);
  }
});

test("three shadow cuts span opposite edges of the open court", async () => {
  for (const input of [undefined, tall]) {
    const [outer, inner, ...rest] = (await runWork(works[3], input)).commands;
    assert.equal(inner.fill, null);
    const { x, y, width, height } = inner.box;
    assert.ok(
      x > outer.box.x &&
        y > outer.box.y &&
        width < outer.box.width &&
        height < outer.box.height,
    );
    const cuts = rest.filter((c) => c.closed).map((c) => c.points.slice(2));
    assert.equal(cuts.length, 3);
    assert.equal(
      new Set(cuts.map(([a, b]) => (a.y - b.y) / (a.x - b.x))).size,
      3,
    );
    for (const [a, b] of cuts) {
      assert.ok(
        Math.abs(a.x - b.x) === width || Math.abs(a.y - b.y) === height,
      );
      for (const v of [a, b])
        assert.ok(
          v.x >= x && v.y >= y && v.x <= x + width && v.y <= y + height,
        );
      assert.ok(
        rest.some(
          (c) =>
            c.points.length === 2 &&
            c.points[0].x === b.x &&
            c.points[1].y === a.y,
        ),
      );
    }
  }
});

test("oblique tabletop and rail ends line up with four separated legs along dashed guides", async () => {
  for (const input of [undefined, tall]) {
    const [top, ...rest] = (await runWork(works[4], input)).commands;
    const [a, b, c, d] = top.points;
    near(a.y, b.y);
    near(c.y, d.y);
    assert.ok(d.x > a.x && d.y < a.y);
    const parts = rest.filter((c) => c.fill);
    assert.equal(parts.length, 6);
    for (const i of [0, 3]) {
      const rail = parts[i + 2].points;
      for (const j of [0, 1]) {
        const [l, r] = parts[i + j].points;
        const x = (l.x + r.x) / 2;
        near(x, rail[j].x);
        assert.ok(l.y > rail[2].y);
        const guides = rest.filter(
          (c) => c.points.length === 2 && Math.abs(c.points[0].x - x) < 1e-6,
        );
        assert.ok(guides.length >= 3);
        let prev = 0;
        for (const {
          points: [u, v],
        } of guides) {
          near(v.x, x);
          assert.ok(u.y > prev && v.y > u.y && v.y < l.y);
          prev = v.y;
        }
      }
    }
  }
});

test("double vaults spring from shared capitals and carry tapered keystones", async () => {
  for (const input of [undefined, tall]) {
    const { commands } = await runWork(works[5], input);
    const capitals = commands.filter((c) => c.type === "rect" && c.fill);
    const arches = commands.filter((c) => c.points?.length === 3);
    const keys = commands.filter((c) => c.closed);
    assert.equal(capitals.length, keys.length + 1);
    assert.equal(arches.length, keys.length * 2);
    for (const [i, key] of keys.entries()) {
      const [l, peak, r] = arches[2 * i].points;
      const [u, inner, v] = arches[2 * i + 1].points;
      near(l.x, center(capitals[i].box).x);
      near(r.x, center(capitals[i + 1].box).x);
      near(l.y, capitals[i].box.y);
      near(u.y, l.y);
      near(v.y, r.y);
      assert.ok(
        l.outDy < 0 && r.inDy < 0 && peak.y < inner.y && u.x > l.x && v.x < r.x,
      );
      const [a, b, c, d] = key.points;
      near((a.x + b.x) / 2, peak.x);
      assert.ok(b.x - a.x > c.x - d.x && a.y < peak.y && d.y > inner.y);
    }
  }
});

test("stepped plinths meet the sampled ground and carry level sills", async () => {
  const [ground, ...bays] = (await runWork(works[6])).commands;
  const levels = new Set();
  for (let i = 0; i < bays.length; i += 4) {
    const [base, wall, window, sill] = bays.slice(i, i + 4);
    const [a, b] = sill.points;
    near(a.y, b.y);
    near(a.y, window.box.y + window.box.height);
    const [r, l] = base.points.slice(-2);
    near(l.x, wall.box.x);
    near(r.x, l.x + wall.box.width);
    near(l.y, r.y);
    near(l.y, wall.box.y + wall.box.height);
    levels.add(l.y);
    for (const point of base.points.slice(0, -2)) {
      assert.ok(point.y > l.y);
      assert.ok(
        ground.points.some((v, j) => {
          const w = ground.points[j + 1];
          return (
            w &&
            point.x >= v.x &&
            point.x <= w.x &&
            Math.abs(
              (point.x - v.x) * (w.y - v.y) - (point.y - v.y) * (w.x - v.x),
            ) < 1e-6
          );
        }),
      );
    }
  }
  assert.ok(levels.size > 1);
});

test("every plinth stays on the grade at both ends, in either pen direction", async () => {
  for (const right of [899, 900, 901]) {
    for (const [low, high] of [
      [150, 650],
      [650, 150],
    ]) {
      const line = [
        { x: 100, y: low },
        { x: right, y: high },
      ];
      for (const points of [line, line.toReversed()]) {
        const { commands } = await runWork(
          works[6],
          { points, closed: false },
          { count: 7 },
        );
        const bases = commands.filter((c) => c.closed);
        assert.equal(bases.length, 7);
        const grade = (x) =>
          220 + 0.65 * (low + ((high - low) * (x - 100)) / (right - 100));
        assert.equal(bases[0].points[0].x, 100);
        assert.equal(bases.at(-1).points.at(-3).x, right);
        for (const [i, base] of bases.entries()) {
          const a = base.points[0],
            b = base.points.at(-3);
          if (i) same(a, bases[i - 1].points.at(-3));
          near(a.y, grade(a.x));
          near(b.y, grade(b.x));
          near(base.points.at(-1).y, Math.min(grade(a.x), grade(b.x)) - 18);
        }
      }
    }
  }
});

test("plinths share boundaries and follow the upper street through a fold", async () => {
  for (const input of [
    path,
    { ...path, closed: true },
    {
      points: [
        { x: 170, y: 280, outDy: -220 },
        { x: 800, y: 280 },
      ],
      closed: true,
    },
    {
      points: [
        { x: 105, y: 512, outDx: 276, outDy: -700 },
        { x: 608, y: 411, inDx: -192, inDy: -427, outDx: 180, outDy: 410 },
        { x: 1100, y: 310, inDx: -157, inDy: 565 },
      ],
      closed: true,
    },
  ]) {
    const [ground, ...bays] = (await runWork(works[6], input)).commands;
    const xs = ground.points.map((p) => p.x);
    const left = Math.min(...xs),
      right = Math.max(...xs);
    const bases = bays.filter((c) => c.closed);
    assert.equal(bases.length, 7);
    for (const [i, base] of bases.entries()) {
      if (i) same(base.points[0], bases[i - 1].points.at(-3));
      const start = left + ((right - left) * i) / 7;
      const end = i === 6 ? right : left + ((right - left) * (i + 1)) / 7;
      const outline = base.points.slice(0, -2);
      assert.deepEqual(
        outline.map((p) => p.x),
        [
          start,
          ...xs.filter((x) => x > start && x < end).sort((a, b) => a - b),
          end,
        ],
      );
      const floor = Math.min(...outline.map((p) => p.y)) - 18;
      same(base.points.at(-2), { x: end, y: floor });
      same(base.points.at(-1), { x: start, y: floor });
      for (const { x, y } of outline) {
        const heights = [];
        for (const [j, a] of ground.points.entries()) {
          const b = ground.points[j + 1];
          if (!b || (x - a.x) * (x - b.x) > 0) continue;
          if (a.x === b.x) heights.push(a.y, b.y);
          else {
            const t = (x - a.x) / (b.x - a.x);
            heights.push((1 - t) * a.y + t * b.y);
          }
        }
        near(y, Math.min(...heights));
      }
    }
  }
});

test("canopy preserves 36 closed joints and both ends of a dense section at maximum Count", async () => {
  for (const size of [36, 4000]) {
    const points = Array.from({ length: size }, (_, j) => ({
      x: 110 + Math.floor(j / 4),
      y: 100 + (j % 600),
    }));
    const closed = size === 36;
    const { commands } = await runWork(
      works[7],
      { points, closed },
      { count: 64 },
    );
    if (!closed) {
      // The same eight joints at different input densities must project identically.
      const compact = points.slice(0, 257);
      for (let j = 0; j < 8; j++) {
        compact[Math.round((j * 256) / 7)] =
          points[Math.round((j * (size - 1)) / 7)];
      }
      const other = await runWork(
        works[7],
        { points: compact, closed },
        { count: 64 },
      );
      assert.deepEqual(other.commands, commands);
    }
    const sections = commands.filter((c) => c.points?.length > 4);
    assert.ok(sections.length >= 3);
    assert.ok(sections.every((c) => c.closed === closed));
    const front = sections.at(-1).points;
    if (closed) assert.equal(front.length, size);
    else assert.ok(front.length >= 3 && front.length <= 8);
    const ribs = commands.filter((c) => c.points?.length === 2);
    for (const [i, a] of front.entries()) {
      const src = points[Math.round((i * (size - 1)) / (front.length - 1))];
      near(a.x, 50 + 0.8 * src.x);
      near(a.y, 155 + 0.76 * src.y);
      const rib = ribs.find(
        (c) => c.points[0].x === a.x && c.points[0].y === a.y,
      );
      same(rib.points[1], sections[0].points[i]);
    }
  }
});

test("curved canopy transfers every anchor and its handles to the far edge", async () => {
  const { commands } = await runWork(works[7]);
  const sections = commands.filter((c) => c.points?.length === 3);
  const rear = sections[0].points,
    front = sections.at(-1).points;
  assert.ok(front[0].outDy < 0);
  const ribs = commands.filter((c) => c.points?.length === 2);
  for (const [i, node] of front.entries()) {
    const far = rear[i];
    near(far.x - node.x, rear[0].x - front[0].x);
    near(far.y - node.y, rear[0].y - front[0].y);
    assert.ok(far.x > node.x && far.y < node.y);
    near(far.inDx, node.inDx);
    near(far.outDy, node.outDy);
    const beam = ribs.find(
      (c) => c.points[0].x === node.x && c.points[0].y === node.y,
    );
    same(beam.points[1], far);
  }
  assert.equal(commands.filter((c) => c.closed).length, front.length - 1);
});

test("canopy panels reverse each curved edge and keep transverse beams straight", async () => {
  const points = [
    { x: 80, y: 160, outDx: 30 },
    { x: 430, y: 480, inDy: -50, outDx: 70, outDy: 45 },
    { x: 910, y: 260, inDx: -80, inDy: 90 },
  ];
  const { commands } = await runWork(works[7], { points, closed: true });
  const panels = commands.filter((c) => c.points?.length === 4);
  assert.equal(panels.length, 3);
  const incoming = (a) => [a.inDx, a.inDy],
    outgoing = (a) => [a.outDx, a.outDy];
  for (const [
    i,
    {
      points: [a, b, c, d],
    },
  ] of panels.entries()) {
    const first = points[i],
      last = points[(i + 1) % points.length];
    assert.deepEqual(outgoing(a), [
      0.8 * (first.outDx ?? 0),
      0.76 * (first.outDy ?? 0),
    ]);
    assert.deepEqual(incoming(b), [
      0.8 * (last.inDx ?? 0),
      0.76 * (last.inDy ?? 0),
    ]);
    assert.deepEqual(outgoing(c), incoming(b));
    assert.deepEqual(incoming(d), outgoing(a));
    for (const h of [incoming(a), outgoing(b), incoming(c), outgoing(d)])
      assert.deepEqual(h, [0, 0]);
  }
});

test("sight fan starts at A and divides the distance to both ends of B in equal steps", async () => {
  for (const pair of [undefined, targets, targets.toReversed()]) {
    const [fan, , end, ...lines] = (
      await runWork(works[8], pair ? { targets: pair } : undefined)
    ).commands;
    const [eye, l, r] = fan.points;
    if (pair) {
      same(eye, center(pair[0]));
      near(l.y, pair[1].y);
      near(r.y, l.y + pair[1].height);
      near(l.x, pair[1].x + (center(pair[1]).x > eye.x ? pair[1].width : 0));
    }
    same(l, end.points[0]);
    same(r, end.points[1]);
    same(center(lines.pop().box), eye);
    const [origin, mid] = lines.pop().points;
    same(origin, eye);
    near(mid.x, (l.x + r.x) / 2);
    near(mid.y, (l.y + r.y) / 2);
    for (const [i, c] of lines.entries()) {
      for (const [j, v] of c.points.entries()) {
        const b = [l, r][j],
          t = (i + 1) / (lines.length + 1);
        near(v.x, eye.x + (b.x - eye.x) * t);
        near(v.y, eye.y + (b.y - eye.y) * t);
      }
    }
  }
});

test("sight lines fit both editable frames together, including off-canvas Bézier handles", async () => {
  const tunnel = { x: 69, y: 74, width: 421, height: 370 };
  const echo = { x: 55, y: -85, width: 1090, height: 970 };
  const overlap = { ...tunnel, x: 170, y: 135 };
  const wide = { x: -160, y: 500, width: 1520, height: 330 };
  for (const [a, b] of [
    [tunnel, echo],
    [echo, tunnel],
    [echo, echo],
    [tunnel, overlap],
    [overlap, tunnel],
    [tunnel, wide],
    [wide, tunnel],
  ]) {
    const { commands } = await runWork(works[8], { targets: [a, b] });
    for (const c of commands) {
      const points = c.points ?? [
        c.box,
        { x: c.box.x + c.box.width, y: c.box.y + c.box.height },
      ];
      const margin = c.stroke / 2;
      for (const { x, y } of points) {
        assert.ok(
          x > margin && x < 1200 - margin && y > margin && y < 800 - margin,
        );
      }
    }
    const [eye, l, r] = commands[0].points;
    const scale =
      a === echo || b === echo
        ? 752 / 970
        : a === wide || b === wide
          ? 1152 / 1520
          : 1;
    const A = center(a),
      B = center(b);
    const vertical = Math.abs(B.x - A.x) < Math.abs(B.y - A.y);
    for (const [i, p] of [l, r].entries()) {
      const x = vertical ? b.x + i * b.width : b.x + (B.x < A.x ? 0 : b.width);
      const y = vertical
        ? b.y + (B.y < A.y ? 0 : b.height)
        : b.y + i * b.height;
      near(p.x - eye.x, (x - A.x) * scale);
      near(p.y - eye.y, (y - A.y) * scale);
    }
    if (b === echo) {
      near(l.y, 24);
      near(r.y, 776);
    }
    same(center(commands.at(-1).box), eye);
    const [origin, mid] = commands.at(-2).points;
    same(origin, eye);
    same(mid, { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 });
    for (const [i, line] of commands.slice(3, -2).entries()) {
      for (const [j, end] of [l, r].entries()) {
        same(line.points[j], {
          x: eye.x + ((end.x - eye.x) * (i + 1)) / 5,
          y: eye.y + ((end.y - eye.y) * (i + 1)) / 5,
        });
      }
    }
  }
});

test("both walls and every window recede to the selected vanishing points", async () => {
  for (const pair of [undefined, targets, targets.toReversed()]) {
    const { commands } = await runWork(
      works[9],
      pair ? { targets: pair } : undefined,
    );
    const [top, bottom] = commands.at(-1).points;
    near(top.x, bottom.x);
    const centers = commands
      .filter((c) => c.type === "ellipse")
      .map((c) => center(c.box));
    assert.equal(centers.length, 2);
    assert.ok(
      top.x > Math.min(...centers.map((c) => c.x)) &&
        top.x < Math.max(...centers.map((c) => c.x)),
    );
    for (const [i, point] of centers.entries()) {
      if (pair) same(point, center(pair[i]));
      const faces = commands.filter(
        (c) =>
          c.closed &&
          Math.sign(c.points[1].x - c.points[0].x) ===
            Math.sign(point.x - top.x),
      );
      assert.ok(faces.length >= 5);
      same(faces[0].points[0], top);
      same(faces[0].points[3], bottom);
      for (const {
        points: [a, b, c, d],
      } of faces) {
        collinear(a, b, point);
        collinear(d, c, point);
        near(a.x, d.x);
        near(b.x, c.x);
        assert.ok(c.y - b.y < d.y - a.y);
      }
    }
  }
});

test("gestures reshape every diagram, including handle edits and closure", async () => {
  for (const work of works) {
    if (work.kind === "pen") {
      const open = await runWork(work, path);
      const points = path.points.map((a) => ({ ...a, outDy: 0 }));
      assert.notDeepEqual(
        await runWork(work, { ...path, points }),
        open,
        work.id,
      );
      assert.notDeepEqual(
        await runWork(work, { ...path, closed: true }),
        open,
        work.id,
      );
      const point = { x: 260, y: 190 };
      await runWork(work, { points: [point, point], closed: false });
    } else {
      const a = work.kind === "box" ? undefined : { targets };
      const b = work.kind === "box" ? tall : { targets: targets.toReversed() };
      assert.notDeepEqual(
        await runWork(work, a),
        await runWork(work, b),
        work.id,
      );
    }
  }
});
