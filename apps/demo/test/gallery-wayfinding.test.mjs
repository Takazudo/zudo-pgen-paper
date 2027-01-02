import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/wayfinding.ts";
import { runWork } from "./gallery-helpers.mjs";

const center = ({ x, y, width, height }) => ({
  x: x + width / 2,
  y: y + height / 2,
});
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const vector = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const lines = (c) => c.filter((m) => m.points?.length === 2);
const rings = (c) => c.filter((m) => m.type === "ellipse");
const box = { x: 100, y: 100, width: 500, height: 500 };
const straight = {
  points: [
    { x: 100, y: 300 },
    { x: 1000, y: 300 },
  ],
  closed: false,
};
const a = { x: 80, y: 90, width: 250, height: 300 };
const b = { x: 780, y: 460, width: 300, height: 300 };

function check(slug, verify) {
  const work = works.find((w) => w.id === "pg-wayfinding-" + slug);
  test(work.id, async () => {
    const draw = async (gesture, overrides) =>
      (await runWork(work, gesture, overrides)).commands;
    const usual = await draw();
    const changed = await draw(
      { box: { box }, pen: straight, pair: { targets: [b, a] } }[work.kind],
    );
    const geometry = (commands) => commands.map((m) => m.box ?? m.points);
    assert.notDeepEqual(geometry(usual), geometry(changed));
    await verify({ usual, changed, draw });
  });
}

check("interchange", ({ usual }) => {
  const rails = usual.filter((c) => c.points?.length > 2);
  assert.equal(rails.length, 2);
  const shared = rails[0].points.filter((point) =>
    rails[1].points.some((q) => distance(point, q) < 1e-6),
  );
  assert.equal(shared.length, 1);
  const stops = rings(usual);
  const transfer = stops.filter(
    (c) => distance(center(c.box), shared[0]) < 1e-6,
  );
  assert.equal(transfer.length, 2);
  assert.notEqual(transfer[0].box.width, transfer[1].box.width);
  assert.equal(
    new Set(stops.map((c) => JSON.stringify(center(c.box)))).size,
    stops.length - 1,
  );
  for (const { points } of rails) {
    for (const [end, next] of [
      [points[0], points[1]],
      [points.at(-1), points.at(-2)],
    ]) {
      const cap = lines(usual).find(
        (c) => distance(mid(...c.points), end) < 1e-6,
      );
      close(dot(vector(...cap.points), vector(end, next)), 0);
      assert.ok(distance(...cap.points) < distance(end, next));
    }
  }
});

check("venue-seats", ({ changed: [stage, lip, ...seats] }) => {
  assert.ok(
    stage.closed &&
      distance(...stage.points.slice(0, 2)) <
        distance(...stage.points.slice(2)),
  );
  const rows = new Map();
  for (const { points } of seats) {
    const [a, b] = points;
    const radius = (q) => Math.hypot((q.x - 350) / 245, (q.y - 145) / 435);
    close(radius(a), radius(b));
    const r = radius(a).toFixed(4);
    const banks = rows.get(r) ?? [0, 0];
    assert.ok(points.every((q) => q.x < 330) || points.every((q) => q.x > 370));
    if (a.y <= lip.points[0].y) assert.ok(Math.abs(a.x - 350) > 100);
    banks[Number(a.x > 350)]++;
    rows.set(r, banks);
  }
  assert.deepEqual(
    [...rows.values()],
    [
      [5, 5],
      [6, 6],
      [7, 7],
      [5, 5],
      [9, 9],
      [10, 10],
    ],
  );
});

check("terminal-bays", ({ usual: [lane, ...marks] }) => {
  const [left, turn, back, right] = lane.points;
  assert.ok(turn.outDy < 0 && back.inDy < 0 && left.y === right.y);
  const edges = new Set();
  for (const bay of marks.filter((c) => !c.closed)) {
    const [a, b, c, d] = bay.points;
    close(a.x, d.x);
    assert.ok(b.y < a.y && c.y < d.y);
    assert.ok(a.x < left.x ? b.x < a.x : b.x > a.x && a.x > right.x);
    edges.add(a.x);
  }
  assert.equal(edges.size, 2);
  const arrows = marks.filter((c) => c.closed);
  assert.equal(arrows.length, 4);
  for (const {
    points: [a, tip],
  } of arrows)
    assert.equal(tip.y < a.y, tip.x === left.x);
});

check("floor-stack", ({ usual }) => {
  const floors = usual.filter((m) => m.closed && m.points.length >= 10);
  assert.deepEqual(
    floors.map((c) => c.points.length),
    [10, 14, 10],
  );
  const area = (loop) =>
    loop.slice(1).reduce((sum, q, i) => sum + cross(loop[i], q), 0);
  for (const { points } of floors) {
    const outer = points.slice(0, -5),
      inner = points.slice(-5);
    close(distance(outer[0], outer.at(-1)), 0);
    close(distance(inner[0], inner.at(-1)), 0);
    assert.ok(area(outer) * area(inner) < 0, "open atrium");
    assert.ok(outer[0].y !== outer[1].y);
  }
  const [bottom, here] = floors;
  assert.ok(area(here.points.slice(0, -5)) > area(bottom.points.slice(0, -5)));
  assert.equal(
    lines(usual).filter(({ points: [a, b] }) => a.x === b.x && b.y - a.y > 300)
      .length,
    2,
  );
});

check("roundabout", ({ usual }) => {
  const [road, island, core] = rings(usual);
  const hub = center(road.box);
  assert.ok(
    road.box.width > island.box.width && island.box.width > core.box.width,
  );
  close(distance(hub, center(core.box)), 0);
  const roads = lines(usual);
  const entries = roads.filter(
    ({ points: [a] }) => Math.abs(distance(hub, a) - road.box.width / 2) < 1e-6,
  );
  assert.equal(entries.length, 5);
  for (const {
    points: [a, b],
  } of entries)
    close(cross(vector(hub, a), vector(a, b)), 0);
  const forks = entries.map(
    ({ points: [, b] }) =>
      roads.filter((c) => distance(c.points[0], b) < 1e-6).length,
  );
  assert.deepEqual(forks.sort(), [0, 0, 0, 0, 2]);
  const arrows = usual.filter((c) => c.closed);
  assert.equal(arrows.length, entries.length);
  for (const {
    points: [a, b, tip],
  } of arrows)
    assert.ok(cross(vector(hub, mid(a, b)), vector(mid(a, b), tip)) > 0);
});

check("parking-aisle", ({ changed }) => {
  const fan = changed.find((c) => c.closed);
  assert.ok(fan.points.length > 10 && fan.points.every((q) => q.x < 200));
  for (const sign of [-1, 1]) {
    const bank = lines(changed).filter((m) => (m.points[0].y - 350) * sign > 0);
    const dividers = bank.filter(({ points: [a, b] }) => a.x === b.x);
    const stops = bank.filter(
      ({ points: [a, b] }) => a.y === b.y && distance(a, b) < 100,
    );
    assert.equal(stops.length, 7);
    const widths = dividers
      .slice(1)
      .map((c, i) => c.points[0].x - dividers[i].points[0].x);
    assert.ok(widths.at(-1) > 1.5 * widths[0]);
    for (const [i, c] of stops.entries()) {
      const q = c.points[0];
      assert.ok((q.y - dividers[i].points[1].y) * sign > c.stroke / 2);
      if (i) assert.notEqual(q.y, stops[i - 1].points[0].y);
      if (i >= 2) close(q.y, stops[i - 2].points[0].y);
    }
  }
});

check("hike-grade", async ({ usual, changed, draw }) => {
  const signs = (c) =>
    c.filter((m) => m.closed && m.points.length === 3 && m.stroke > 0);
  assert.equal(signs(usual).length, 2);
  for (const sign of signs(usual))
    for (const { x, y } of sign.points) {
      const margin = sign.stroke / 2;
      assert.ok(x > margin && x < 1200 - margin);
      assert.ok(y > margin && y < 800 - margin);
    }
  assert.equal(signs(changed).length, 0);
  const benches = rings(changed).filter((c) => c.box.width > 50);
  assert.ok(benches.length);
  for (const bench of benches) {
    const q = center(bench.box);
    close(q.y, 300);
    const legs = lines(changed).filter(
      ({ points: [a, b] }) => a.x === b.x && distance(a, q) < 25,
    );
    assert.equal(legs.length, 2);
  }
  const flags = usual.filter((m) => m.closed && !m.stroke);
  assert.deepEqual(
    flags.map((c) => c.points.length),
    [3, 5],
  );
  const corner = { x: 700, y: 200 };
  const bend = await draw({
    points: [{ x: 100, y: 200 }, corner, { x: 700, y: 700 }],
    closed: false,
  });
  assert.equal(signs(bend).length, 1);
  assert.ok(distance(mid(...signs(bend)[0].points.slice(1)), corner) < 55);
});

test("trail benches break near ties in traversal order on both engines", async () => {
  const work = works.find((w) => w.id === "pg-wayfinding-hike-grade");
  const start = { x: 120, y: 520 },
    bend = { x: 620, y: 340 },
    end = { x: 980, y: 590 };
  const repeated = [start, bend, bend, end];
  const almostStraight = [start, { x: 420, y: 412.00000001 }, bend, end];
  for (const overrides of [
    { closed: true },
    { points: repeated, closed: false },
    { points: repeated, closed: true },
    { points: almostStraight, closed: false },
  ]) {
    const guest = await runWork(work, undefined, overrides);
    assert.deepEqual(await runWork(work, undefined, overrides), guest);
    const route = guest.commands[0];
    // Observe the bundled function's circle positions before serialization.
    const host = [];
    work.draw(
      {
        color: (t) => t,
        line() {},
        path() {},
        circle(at, radius) {
          if (radius === 44) host.push(at);
        },
      },
      {
        width: 1200,
        height: 800,
        points: route.points,
        closed: overrides.closed,
      },
    );
    const benches = rings(guest.commands)
      .filter((c) => c.box.width === 88)
      .map((c) => center(c.box));
    assert.equal(benches.length, 2);
    assert.equal(host.length, 2);
    benches.forEach((q, i) => close(distance(q, host[i]), 0));
    // The closing leg runs right to left. The open approach runs left to right.
    const reverse = !overrides.points;
    const from = reverse ? route.points.at(-1) : start;
    assert.equal(benches[0].x > benches[1].x, reverse);
    const firstGap = distance(from, benches[0]);
    assert.ok(firstGap >= 180 && firstGap < 220);
  }
});

check("bus-stops", async ({ draw }) => {
  // An unequal pair of legs distinguishes arc length from per-segment spacing.
  const start = { x: 100, y: 150 },
    end = { x: 700, y: 550 };
  const c = await draw(
    { points: [start, { x: 700, y: 150 }, end], closed: false },
    { count: 4 },
  );
  assert.equal(c.at(-1).type, "rect");
  close(distance(center(c.at(-1).box), start), 0);
  const stops = rings(c);
  const turn = stops.pop();
  close(distance(center(turn.box), end), turn.box.width / 2);
  assert.equal(stops.length, 4);
  for (const [i, stop] of stops.entries()) {
    const q = center(stop.box);
    assert.equal(stop.fill, "#0c0c15");
    assert.ok(stop.stroke > 0);
    close(q.x - start.x + q.y - start.y, 200 * (i + 1));
  }
});

check("transfer-walk", async ({ draw }) => {
  const c = await draw({ targets: [a, b] });
  const walls = c.filter((m) => !m.closed && m.points.length === 4);
  const doors = c.filter((m) => m.points.length === 6);
  assert.equal(walls.length, 2);
  assert.equal(doors.length, 2);
  for (const [i, { points }] of walls.entries()) {
    close(points[0].x, a.x + a.width);
    close(points[3].x, b.x);
    for (const j of [0, 1])
      close(distance(points[3 * j], doors[j].points[i * 5]), 0);
    for (const j of [1, 2])
      close(
        dot(vector(points[j - 1], points[j]), vector(points[j], points[j + 1])),
        0,
      );
  }
  const arrows = c.filter((m) => m.closed);
  assert.equal(arrows.length, 2);
  for (const [i, arrow] of arrows.entries()) {
    const pivot = mid(walls[0].points[i + 1], walls[1].points[i + 1]);
    const direction = vector(arrow.points[3], arrow.points[1]);
    assert.ok(dot(direction, vector(pivot, arrow.points[1])) > 0);
    assert.ok(
      dot(direction, vector(walls[0].points[i + 1], walls[0].points[i + 2])) >
        0,
    );
  }
});

check("ferry-crossing", async ({ draw }) => {
  for (const targets of [
    [a, b],
    [b, a],
  ]) {
    const c = await draw({ targets });
    const along = vector(...targets.map(center));
    const hull = c.find((m) => m.points.length === 5).points;
    const stern = mid(hull[0], hull.at(-1));
    const bow = vector(stern, hull[2]);
    assert.ok(dot(bow, along) > 0);
    close(cross(bow, along), 0);
    const wakes = c.filter((m) => m.points.length === 3);
    assert.equal(wakes.length, 2);
    for (const {
      points: [l, v, r],
    } of wakes) {
      assert.ok(dot(vector(mid(l, r), v), along) > 0);
      assert.ok(dot(vector(v, hull[2]), along) > 0);
    }
    const piers = c.filter(
      (c) => c.closed && c.points.length === 4 && c.stroke > 0,
    );
    assert.equal(piers.length, 2);
    assert.ok(dot(vector(...piers[0].points), along) > 0);
    assert.ok(dot(vector(...piers[1].points), along) < 0);
  }
});
