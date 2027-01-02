import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/nature.ts";
import { runWork } from "./gallery-helpers.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
const center = ({ box: b }) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});
const span = ({ points }, key = "x") => {
  const v = points.map((a) => a[key]);
  return Math.max(...v) - Math.min(...v);
};
const direction = ({ points: [a, b] }) => Math.sign(b.y - a.y);
const customBox = { box: { x: 370, y: 90, width: 445, height: 620 } };
const pen = {
  points: [
    { x: 170, y: 415, outDx: 320, outDy: 400 },
    { x: 960, y: 384, inDx: -280, inDy: -410 },
  ],
  closed: false,
};
const pair = {
  targets: [
    { x: 790, y: 320, width: 180, height: 160 },
    { x: 170, y: 320, width: 180, height: 160 },
  ],
};

function study(suffix, inspect) {
  const id = "pg-nature-" + suffix;
  test(id, async () => {
    const work = works.find((w) => w.id === id);
    assert.ok(work);
    const gesture = { box: customBox, pen, pair }[work.kind];
    const { commands } = await runWork(work);
    const changed = await runWork(work, gesture);
    assert.notDeepEqual(changed.commands, commands);
    inspect(commands, changed.commands);
  });
}

study("moon-phases", (marks, changed) => {
  const discs = marks.filter((c) => c.type === "ellipse"),
    lit = marks.filter((c) => c.closed);
  assert.equal(discs.length, 9);
  assert.equal(lit.length, 7);
  for (const [i, c] of lit.entries()) {
    const { x } = center(discs[i + 1]),
      r = discs[i + 1].box.width / 2;
    const [top, limb, bottom, edge] = c.points;
    near(top.x, x);
    near(bottom.x, x);
    near(limb.x - x, i < 4 ? r : -r);
    near(edge.x - x, (i < 4 ? r : -r) * Math.cos(((i + 1) * Math.PI) / 4));
    assert.ok(c.fill && limb.inDy < 0 && edge.inDy > 0);
  }
  assert.ok(changed[0].box.width < discs[0].box.width);
});

study("seed-section", ([coat, inner, left, right, root], changed) => {
  for (const part of [coat, inner, left, right, root])
    assert.ok(part.closed && part.points.some((a) => a.outDx));
  assert.ok(span(coat) > span(inner) && span(coat, "y") > span(inner, "y"));
  assert.ok(
    Math.max(...left.points.map((a) => a.x)) <
      Math.min(...right.points.map((a) => a.x)),
  );
  assert.ok(root.points[2].x > Math.max(...coat.points.map((a) => a.x)));
  assert.ok(span(changed[4], "y") > span(root, "y"));
});

study("wing-veins", (marks, changed) => {
  const wings = marks.filter((c) => c.points?.length === 18);
  assert.equal(wings.length, 4);
  const thorax = center(marks.at(-2));
  for (const [front, back] of [
    [wings[0], wings[1]],
    [wings[2], wings[3]],
  ]) {
    assert.ok(span(front) > span(back));
    assert.ok(front.points[0].y < thorax.y && back.points[0].y > thorax.y);
  }
  near(wings[0].points[0].x + wings[2].points[0].x, 2 * thorax.x);
  const cells = marks.filter((c) => c.closed && c.points.length === 4);
  assert.equal(cells.length, 16);
  for (let i = 0; i < 16; i++)
    if (i % 4) {
      assert.deepEqual(cells[i].points[0], cells[i - 1].points[3]);
      assert.deepEqual(cells[i].points[1], cells[i - 1].points[2]);
    }
  assert.ok(span(changed[0]) < span(wings[0]));
});

study("tree-cores", (marks, changed) => {
  const rings = marks.filter((c) => c.closed);
  const mid = (c) => (c.points[0].x + c.points[24].x) / 2;
  assert.ok(mid(rings.at(-1)) > mid(rings[0]));
  assert.ok(Math.abs(span(rings.at(-1)) - span(rings.at(-1), "y")) > 5);
  const [top, bottom, strip, ...ticks] = marks.slice(1 + rings.length);
  const [a, b] = top.points;
  assert.ok(
    strip.box.x > b.x &&
      a.y < center(marks[0]).y &&
      bottom.points[0].y > center(marks[0]).y,
  );
  const sample = rings
    .map((r) => r.points[0].x)
    .filter((x) => a.x < x && x < b.x);
  assert.equal(ticks.length, sample.length);
  for (const [i, x] of sample.entries())
    near(
      (x - a.x) / (b.x - a.x),
      (ticks[i].points[0].x - strip.box.x) / strip.box.width,
    );
  const gaps = sample.slice(1).map((x, i) => x - sample[i]);
  assert.ok(gaps.slice(1, 5).every((g) => g < gaps[0] / 2));
  assert.ok(changed.find((c) => c.type === "rect").box.width < strip.box.width);
});

study("cloud-cycle", (marks, changed) => {
  const [cloud, mountain, , , lake] = marks;
  assert.ok(cloud.closed && cloud.points.some((p) => p.outDy));
  assert.ok(mountain.closed && mountain.points.every((p) => !p.outDy));
  assert.ok(!lake.closed && lake.points[0].outDy * lake.points[1].outDy < 0);
  assert.ok(
    cloud.points[0].y < mountain.points[1].y &&
      mountain.points[1].y < lake.points[0].y,
  );
  assert.deepEqual(marks.slice(7, 11).map(direction), [-1, -1, 1, 1]);
  assert.ok(span(changed[7], "y") > span(marks[7], "y"));
});

study("rock-cutaway", (marks, changed) => {
  const beds = marks.filter((c) => c.closed);
  const [a, b] = marks.at(-1).points;
  assert.ok(a.x > b.x && a.y < b.y);
  const faultX = (y) => a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
  const shift = beds[4].points[0].y - beds[0].points[0].y;
  assert.ok(shift > 0);
  for (let i = 0; i < 4; i++) {
    const left = beds[i].points,
      right = beds[i + 4].points;
    for (const [j, p] of left.entries()) {
      near(right[j].y - p.y, shift);
      assert.ok(p.x < faultX(p.y) && right[j].x > faultX(right[j].y));
    }
  }
  assert.deepEqual(
    marks.filter((c) => c.points?.length === 3).map(direction),
    [-1, 1],
  );
  assert.ok(changed[13].points[0].y - changed[0].points[0].y > shift);
});

study("leaf-miner", (marks, changed) => {
  assert.ok(marks[0].closed);
  const trail = marks.filter((c) => c.lineCap === "round");
  assert.ok(trail.length > 2 && trail.at(-1).stroke > trail[0].stroke * 5);
  for (const [i, c] of trail.slice(1).entries()) {
    assert.deepEqual(c.points[0], trail[i].points[1]);
    assert.ok(c.stroke > trail[i].stroke);
  }
  const [pouch, hole] = marks.slice(-2);
  assert.deepEqual(center(pouch), center(hole));
  assert.equal(hole.fill, "#0c0c15");
  assert.ok(pouch.box.width > hole.box.width);
  assert.deepEqual(center(changed.at(-1)), { x: 960, y: 384 });
});

study("river-bends", (marks, changed) => {
  assert.deepEqual(marks[0].points, marks[1].points);
  assert.ok(marks[0].stroke > marks[1].stroke);
  for (const [drawing, sign] of [
    [marks, 1],
    [changed, -1],
  ]) {
    const bars = drawing.filter((c) => c.closed);
    assert.equal(bars.length, 2);
    for (const bar of bars) {
      const ticks = drawing.slice(
        drawing.indexOf(bar) + 1,
        drawing.indexOf(bar) + 6,
      );
      const inside = bar.points[1];
      const d = inside.x < 600 ? sign : -sign;
      assert.ok(bar.fill && span(bar) > span(bar, "y") * 2);
      assert.ok(
        ticks.every(
          (c) => direction(c) === -d && (inside.y - c.points[0].y) * d > 0,
        ),
      );
    }
  }
});

study("pollination", (marks, changed) => {
  const [, lobeA, lobeB, stigma] = marks;
  assert.ok(lobeA.closed && lobeB.closed && stigma.closed);
  assert.ok(stigma.points.length > lobeA.points.length);
  const [wing1, wing2, body] = marks.slice(-8, -5);
  assert.ok(
    wing1.closed && wing2.closed && body.closed && span(body) > span(wing1),
  );
  const grains = changed.slice(4, -8).map((c) => center(c).x);
  const groups = [];
  for (const [i, x] of grains.entries()) {
    if (i === 0 || grains[i - 1] - x > 40) groups.push(1);
    else groups[groups.length - 1]++;
  }
  assert.deepEqual(groups, [6, 5, 4, 3, 2]);
  assert.ok(
    changed[0].points[1].x > grains[0] &&
      changed[3].points[3].x < grains.at(-1),
  );
});

study("shadow-eclipse", (marks, changed) => {
  assert.ok(center(marks.at(-2)).x < marks.at(-1).points[0].x);
  const [core, sun, , disk] = changed.slice(-4);
  const [a, b] = disk.points;
  assert.ok(core.closed && core.fill && a.x < center(sun).x);
  assert.ok(span(core, "y") > Math.abs(core.points[1].y - core.points[2].y));
  for (const [i, edge] of [
    [0, a],
    [8, b],
  ]) {
    const [inner, outer] = changed.slice(i, i + 2);
    for (const ray of [inner, outer]) {
      const [start, end] = ray.points;
      near(Math.abs(start.y - center(sun).y), sun.box.width / 2);
      near(
        start.y + ((end.y - start.y) * (edge.x - start.x)) / (end.x - start.x),
        edge.y,
      );
    }
    near(inner.points[1].y, core.points[i ? 2 : 1].y);
    assert.ok(
      Math.abs(outer.points[1].y - center(sun).y) >
        Math.abs(edge.y - center(sun).y),
    );
    assert.ok(
      changed.slice(i + 2, i + 8).every((c) => span(c) > 0 && span(c, "y") > 0),
    );
  }
});

test("pen handles, closure and zero-length input", async () => {
  for (const work of works.filter((w) => w.kind === "pen")) {
    const open = await runWork(work, pen);
    const flat = await runWork(work, {
      points: pen.points.map(({ x, y }) => ({ x, y })),
      closed: false,
    });
    const closed = await runWork(work, { ...pen, closed: true });
    assert.notDeepEqual(open, flat);
    assert.notDeepEqual(open, closed);
    const a = { x: 400, y: 300 };
    const same = await runWork(work, { points: [a, a], closed: false });
    assert.ok(
      same.commands.some(
        (c) => c.type === "ellipse" && c.fill && c.box.width > 0,
      ),
    );
  }
});

// A convex leaf contains a round-ended stroke if both end disks fit.
// Check the inward distance to every chord using an independent fine mesh.
function checkLeaf(drawing, gesture, project) {
  const [leaf] = drawing.commands;
  assert.ok(leaf.closed);
  const lines = drawing.commands.filter((c) => c.lineCap === "round");
  assert.equal(lines.length, 80);
  const start = project ? project(gesture.points[0]) : gesture.points[0];
  near(lines[0].points[0].x, start.x);
  near(lines[0].points[0].y, start.y);
  checkLeafBounds(drawing);
  const disks = lines.flatMap((c) =>
    c.points.map(({ x, y }) => ({ x, y, r: c.stroke / 2 })),
  );
  const [pouch, hole] = drawing.commands.slice(-2);
  const last = gesture.closed ? gesture.points[0] : gesture.points.at(-1);
  for (const circle of [pouch, hole]) {
    if (project) {
      near(center(circle).x, project(last).x);
      near(center(circle).y, project(last).y);
    } else {
      assert.deepEqual(center(circle), { x: last.x, y: last.y });
    }
    assert.equal(circle.box.width, circle.box.height);
    disks.push({ ...center(circle), r: circle.box.width / 2 });
  }
  assert.ok(pouch.box.width > hole.box.width && hole.box.width > 0);
  let margin = Infinity;
  for (const [i, a] of leaf.points.entries()) {
    const b = leaf.points[(i + 1) % leaf.points.length];
    let prev = a;
    for (let j = 1; j <= 500; j++) {
      const t = j / 500,
        u = 1 - t;
      const coord = (x, dx, y, dy) =>
        u ** 3 * x +
        3 * u * u * t * (x + dx) +
        3 * u * t * t * (y + dy) +
        t ** 3 * y;
      const end = {
        x: coord(a.x, a.outDx, b.x, b.inDx),
        y: coord(a.y, a.outDy, b.y, b.inDy),
      };
      const dx = end.x - prev.x,
        dy = end.y - prev.y;
      const length = Math.hypot(dx, dy);
      for (const disk of disks) {
        const distance =
          (dx * (disk.y - prev.y) - dy * (disk.x - prev.x)) / length;
        margin = Math.min(margin, distance - disk.r - leaf.stroke / 2);
      }
      prev = end;
    }
  }
  assert.ok(
    margin > 0,
    `Leaf clearance ${margin} for ${JSON.stringify(gesture)}`,
  );
}

test("leaf encloses the whole mine and exit for either diagonal, handles and closure", async () => {
  const work = works.find((w) => w.id === "pg-nature-leaf-miner");
  checkLeaf(await runWork(work), {
    points: [
      { x: 105, y: 512 },
      { x: 1100, y: 310 },
    ],
    closed: false,
  });
  const a = { x: 200, y: 180 },
    b = { x: 950, y: 600 },
    c = { x: 200, y: 600 },
    d = { x: 950, y: 180 };
  for (const points of [
    [a, b],
    [b, a],
    [c, d],
    [d, c],
    [a, a],
    [a, d],
    [a, c],
    [
      { ...a, outDx: 520, outDy: -250 },
      { ...b, inDx: -440, inDy: 390 },
    ],
  ]) {
    const gesture = { points, closed: false };
    checkLeaf(await runWork(work, gesture), gesture);
  }
  for (const points of [
    [a, d, b, c],
    [{ ...a, inDy: 220, outDx: 340 }, d, { ...b, inDx: -150, outDy: 100 }],
  ]) {
    const gesture = { points, closed: true };
    checkLeaf(await runWork(work, gesture), gesture);
  }
});

test("leaf fits intermediate bends across groups of mine samples", async () => {
  const work = works.find((w) => w.id === "pg-nature-leaf-miner");
  // With ten segments, samples at indices 8 and 9 straddle the first
  // group boundary. The extreme points here are not the exit or the start.
  const points = [
    { x: 600, y: 390 },
    { x: 250, y: 190 },
    { x: 640, y: 350 },
    { x: 890, y: 200 },
    { x: 650, y: 425 },
    { x: 860, y: 600 },
    { x: 590, y: 450 },
    { x: 360, y: 575 },
    { x: 450, y: 365 },
    { x: 220, y: 280 },
    { x: 530, y: 360 },
  ];
  const gesture = { points, closed: false };
  const drawing = await runWork(work, gesture);
  checkLeaf(drawing, gesture);
  const lines = drawing.commands.filter((c) => c.lineCap === "round");
  for (const [i, a] of points.slice(1).entries()) {
    const end = lines[8 * (i + 1) - 1].points[1];
    near(end.x, a.x);
    near(end.y, a.y);
  }
});

// The control hull bounds every cubic, including the veins between anchors.
function checkLeafBounds({ commands }) {
  for (const { points, box, stroke } of commands) {
    for (const [axis, limit] of [
      ["x", 1200],
      ["y", 800],
    ]) {
      const values = box
        ? [box[axis], box[axis] + (axis === "x" ? box.width : box.height)]
        : points.flatMap((p) => [
            p[axis],
            p[axis] + p["inD" + axis],
            p[axis] + p["outD" + axis],
          ]);
      const lo = Math.min(...values) - stroke / 2,
        hi = Math.max(...values) + stroke / 2;
      assert.ok(
        lo > 0 && hi < limit,
        `${axis} bounds including stroke: ${lo} to ${hi}`,
      );
    }
  }
}

test("oversized leaves keep the entire drawing in view at one scale", async () => {
  const work = works.find((w) => w.id === "pg-nature-leaf-miner");
  const a = { x: 150, y: 150 },
    b = { x: 1030, y: 650 };
  for (const points of [
    [a, b],
    [b, a],
    [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }],
    [
      { ...a, outDx: 540, outDy: -250 },
      { ...b, inDx: -300, inDy: 225 },
    ],
    [
      { x: 30, y: 350 },
      { x: 600, y: 300 },
    ],
  ]) {
    const closed = points.length === 4;
    const drawing = await runWork(work, { points, closed });
    // Give the original geometry room on all sides for a reference drawing.
    const shifted = {
      points: points.map((p) => ({ ...p, x: p.x + 300, y: p.y + 200 })),
      closed,
    };
    const reference = await runWork(work, shifted, {
      width: 1800,
      height: 1200,
    });
    assert.equal(reference.commands[0].stroke, 6);
    const [leaf] = drawing.commands;
    const scale = leaf.stroke / 6;
    assert.ok(scale > 0 && scale <= 1);
    const project = ({ x, y }) => ({
      x: leaf.points[0].x + (x - reference.commands[0].points[0].x) * scale,
      y: leaf.points[0].y + (y - reference.commands[0].points[0].y) * scale,
    });
    assert.equal(drawing.commands.length, reference.commands.length);
    for (const [i, original] of reference.commands.entries()) {
      const mark = drawing.commands[i];
      near(mark.stroke, original.stroke * scale);
      if (original.box) {
        near(mark.box.width, original.box.width * scale);
        near(mark.box.height, original.box.height * scale);
        const exit = project(center(original));
        near(center(mark).x, exit.x);
        near(center(mark).y, exit.y);
      } else {
        for (const [j, p] of original.points.entries()) {
          const actual = mark.points[j];
          near(actual.x, project(p).x);
          near(actual.y, project(p).y);
          for (const key of ["inDx", "inDy", "outDx", "outDy"])
            near(actual[key], p[key] * scale);
        }
      }
    }
    checkLeaf(drawing, shifted, project);
  }
});
