import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/craft.ts";
import { runWork } from "./gallery-helpers.mjs";

const draw = async (index, gesture, overrides) =>
  (await runWork(works[index], gesture, overrides)).commands;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const center = ({ box: b }) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});
const vertical = (c) =>
  c.points?.length === 2 && c.points[0].x === c.points[1].x;
const pen = (...points) => ({ points, closed: false });
const box = { x: 100, y: 100, width: 540, height: 360 };
const pair = { targets: [box, { ...box, x: 680, width: 380 }] };

test("carton has one cut perimeter and one crease along each shared panel edge", async () => {
  const [cut, ...lines] = await draw(0);
  assert.ok(cut.closed);
  const q = cut.points;
  const [l, r, top, bottom] = [q[1].x, q[12].x, q[1].y, q[24].y];
  assert.ok(q[6].x > q[5].x && q[6].y < q[5].y && q[7].x < q[8].x);
  assert.ok(q[14].x > q[13].x && q[14].y > top && q[15].y < bottom);
  const folds = lines.filter(
    (c) => vertical(c) || c.points[0].y === c.points[1].y,
  );
  assert.equal(folds.length, 7);
  assert.ok(folds.every((c) => c.stroke < cut.stroke));
  const spans = folds.filter(vertical);
  assert.deepEqual(
    spans.slice(0, 2).map((c) => c.points[0].x),
    [l, r],
  );
  assert.equal(new Set(spans.map((c) => c.points[0].x)).size, 4);
  for (const v of [top, bottom])
    assert.equal(
      folds.filter(
        ({ points: [a, b] }) =>
          a.x === l && b.x === r && a.y === v && b.y === v,
      ).length,
      1,
    );
  const wide = await draw(0, { box: { ...box, width: 960 } });
  assert.ok(wide[0].points[12].x - wide[0].points[1].x > r - l);
});

test("wallet count moves only two opposing tips over overlapping side flaps", async () => {
  const a = await draw(1),
    b = await draw(1, undefined, { count: 64 });
  const flaps = a.filter((c) => c.closed);
  assert.equal(flaps.length, 4);
  assert.ok(flaps[0].points[1].x > flaps[1].points[1].x);
  assert.ok(flaps[2].points[1].y < flaps[3].points[1].y);
  assert.ok(
    a.slice(4, -2).every(({ points: [u, v] }) => u.x !== v.x && u.y !== v.y),
  );
  assert.equal(a.at(-1).points[1].y, a.at(-1).points[2].y);
  for (const i of [3, a.length - 2]) {
    const tip = a[i].points[1],
      next = b[i].points[1];
    assert.equal(tip.x, next.x);
    assert.ok(i === 3 ? next.y < tip.y : next.y > tip.y);
    next.y = tip.y;
  }
  assert.deepEqual(a, b);
});

test("map chevrons alternate in phase with the inset below the strip", async () => {
  const [strip, ...marks] = await draw(2);
  const inset = marks.pop().points;
  const folds = marks.filter((c) => c.points.length === 3);
  assert.ok(folds.length >= 3);
  assert.equal(folds.length + 2, inset.length);
  assert.ok(
    inset.every(
      (a) => a.y > strip.box.y + strip.box.height && a.x > center(strip).x,
    ),
  );
  for (const [
    i,
    {
      points: [a, b],
    },
  ] of folds.entries()) {
    const sign = i % 2 ? 1 : -1;
    assert.equal(Math.sign(b.y - a.y), sign);
    assert.equal(Math.sign(inset[i + 1].y - inset[i].y), sign);
    assert.equal(
      marks.filter((c) => vertical(c) && c.points[0].x === b.x).length,
      i % 2 ? 8 : 4,
    );
  }
});

test("lantern leaves two uninterrupted rim bands and a detached handle", async () => {
  const [paper, top, bottom, fold, ...rest] = await draw(3);
  const cuts = rest.filter(vertical);
  assert.equal(cuts.length, works[3].count);
  const pitch = paper.box.width / (cuts.length + 1);
  for (const [
    i,
    {
      points: [a, b],
    },
  ] of cuts.entries()) {
    near(a.x, paper.box.x + (i + 1) * pitch);
    assert.ok(
      top.points[0].y < a.y &&
        a.y < fold.points[0].y &&
        fold.points[0].y < b.y &&
        b.y < bottom.points[0].y,
    );
  }
  assert.ok(
    rest.find((c) => c.type === "rect").box.y > paper.box.y + paper.box.height,
  );
  assert.equal(rest.filter((c) => c.type === "ellipse").length, 2);
});

test("pinwheel stops short of its pin with one hole on the same winding side of each cut", async () => {
  const [sheet, ...marks] = await draw(4);
  const o = center(sheet);
  const pin = marks.at(-2);
  assert.deepEqual(center(pin), o);
  const corners = new Set();
  for (let i = 0; i < 8; i += 2) {
    const [a, b] = marks[i].points,
      h = center(marks[i + 1]);
    corners.add([a.x, a.y].join());
    near(Math.abs(a.x - o.x), sheet.box.width / 2);
    near(Math.abs(a.y - o.y), sheet.box.height / 2);
    near((b.x - o.x) / (a.x - o.x), (b.y - o.y) / (a.y - o.y));
    assert.ok(length(b, o) > pin.box.width / 2 && length(b, o) < length(a, o));
    assert.ok((a.x - o.x) * (h.y - o.y) - (a.y - o.y) * (h.x - o.x) > 0);
  }
  assert.equal(corners.size, 4);
});

test("pop-up slit pairs straddle the spine with disjoint, progressively taller steps", async () => {
  const [card, ...marks] = await draw(5);
  const spine = center(card).y;
  const cuts = marks.filter(vertical);
  assert.ok(cuts.length >= 4 && cuts.length % 2 === 0);
  let right = card.box.x,
    height = 0;
  for (let i = 0; i < cuts.length; i += 2) {
    const [a, b] = cuts[i].points,
      [c, d] = cuts[i + 1].points;
    assert.ok(a.x > right && a.x < c.x && a.y < spine && b.y > spine);
    assert.equal(a.y, c.y);
    assert.equal(b.y, d.y);
    assert.ok(b.y - a.y > height);
    const folds = marks.filter(
      ({ points: [u, v] }) =>
        u.x >= a.x && v.x <= c.x && u.y === v.y && u.y > a.y && u.y < b.y,
    );
    assert.equal(folds.length, 4);
    for (const f of folds) near(f.points[0].y, a.y + b.y - spine);
    right = c.x;
    height = b.y - a.y;
  }
});

test("seam notches follow arc fractions despite uneven spacing and duplicate anchors", async () => {
  const a = { x: 100, y: 300 },
    b = { x: 170, y: 300 },
    c = { x: 900, y: 300 };
  const [line, shaft, left, right] = await draw(6, pen(a, b, b, c));
  const tips = line.points.filter((q) => q.y > 301);
  assert.equal(tips.length, 4);
  near(tips[0].x, 300);
  near((tips[1].x + tips[2].x) / 2, 500);
  near(tips[3].x, 700);
  for (const tip of tips) {
    const i = line.points.indexOf(tip);
    near(line.points[i - 1].y, 300);
    near(line.points[i + 1].y, 300);
  }
  assert.deepEqual([left.points[1], right.points[1]], shaft.points);
  const bent = await draw(6, pen({ ...a, outDy: -240 }, c));
  assert.ok(bent[0].points.some((q) => q.y < 220));
  assert.ok((await draw(6, { points: [a, b, c], closed: true }))[0].closed);
});

test("reliefs point inside both turns, have rounded ends and grow with angle", async () => {
  const a = { x: 100, y: 200 },
    b = { x: 350, y: 200 },
    c = { x: 550, y: 300 },
    d = { x: 650, y: 100 };
  const [guide, ...slots] = await draw(7, pen(a, b, c, d));
  assert.equal(slots.length, 2);
  let previous = 0;
  for (const [i, slot] of slots.entries()) {
    const [mouth, tip, end, other] = slot.points;
    const [u, v, w] = guide.points.slice(i, i + 3);
    near((mouth.x + other.x) / 2, v.x);
    near((mouth.y + other.y) / 2, v.y);
    const cross = (x, y) => (v.x - u.x) * y - (v.y - u.y) * x;
    assert.ok(
      cross(w.x - v.x, w.y - v.y) * cross(tip.x - mouth.x, tip.y - mouth.y) > 0,
    );
    assert.ok(tip.outDx ** 2 + tip.outDy ** 2 > 0);
    near(tip.outDx, end.inDx);
    near(tip.outDy, end.inDy);
    assert.ok(length(mouth, tip) > previous);
    previous = length(mouth, tip);
  }
  assert.equal((await draw(7, pen(a, b))).length, 1);
  assert.ok((await draw(7, pen({ ...a, outDy: 200 }, b))).length > 1);
});

test("hinge knuckles alternate sides without sharing an interval on the pin", async () => {
  const marks = await draw(8, pair);
  const pin = marks.at(-2).points;
  assert.equal(pin[0].x, pin[1].x);
  const knuckles = marks.filter((c) => !c.closed && c.points?.length === 4);
  assert.ok(knuckles.length >= 3);
  let last = pin[0].y;
  for (const [
    i,
    {
      points: [a, b, c, d],
    },
  ] of knuckles.entries()) {
    assert.ok(a.y > last && a.y < d.y && d.y < pin[1].y);
    assert.equal(Math.sign(a.x - pin[0].x), i % 2 ? 1 : -1);
    assert.ok((b.x - pin[0].x) * (a.x - pin[0].x) < 0);
    assert.equal(b.y, a.y);
    assert.equal(c.y, d.y);
    last = d.y;
  }
});

test("dovetail flares match the reversed sockets by translation", async () => {
  const [a, b] = await draw(9, pair);
  const tails = a.points.slice(2, -2),
    sockets = b.points.slice(2, -2).reverse();
  assert.ok(a.closed && b.closed && tails.length >= 8);
  assert.equal(tails.length % 4, 0);
  assert.equal(tails.length, sockets.length);
  const shift = sockets[0].x - tails[0].x;
  for (let i = 0; i < tails.length; i += 4) {
    const [u, v, w, z] = tails.slice(i, i + 4);
    assert.ok(u.x < v.x && v.x < u.x + shift && v.y < u.y && w.y > z.y);
  }
  for (const [i, t] of tails.entries()) {
    near(t.x + shift, sockets[i].x);
    near(t.y, sockets[i].y);
  }
});

test("each work changes geometry for a new gesture and keeps a coincident fallback", async () => {
  const a = { x: 340, y: 370 };
  for (const [i, work] of works.entries()) {
    const gesture = {
      box: { box },
      pen: pen(a, a),
      pair: { targets: [box, box] },
    }[work.kind];
    const normal = await draw(i),
      changed = await draw(i, gesture);
    const shape = (commands) => commands.map((c) => c.points ?? c.box);
    assert.notDeepEqual(shape(normal), shape(changed), work.id);
    assert.ok(
      changed.some(
        (c) => c.box || c.points.some((q) => length(q, c.points[0]) > 0),
      ),
      work.id,
    );
  }
});

test("the full dovetail pair fits the canvas even for coincident or edge frames", async () => {
  const a = { x: 69, y: 74, width: 421, height: 370 },
    b = { x: 706, y: 386, width: 425, height: 340 };
  const corner = [
    { x: 900, y: 540, width: 300, height: 260 },
    { x: 1030, y: 619, width: 170, height: 180 },
  ];
  const large = [
    { x: 0, y: 0, width: 1100, height: 780 },
    { x: 30, y: 20, width: 1170, height: 780 },
  ];
  for (const targets of [
    [a, b],
    [a, a],
    [a, { ...a, x: 119 }],
    [b, a],
    corner,
    large,
  ]) {
    for (const count of [2, 16, 64]) {
      const profiles = await draw(9, { targets }, { count });
      assert.equal(profiles.length, 2);
      for (const { points, closed, stroke } of profiles) {
        assert.ok(closed && stroke > 0);
        assert.equal((points.length - 4) / 4, 2 + Math.floor(count / 7));
        for (const { x, y } of points) {
          assert.ok(
            x >= stroke / 2 &&
              x <= 1200 - stroke / 2 &&
              y >= stroke / 2 &&
              y <= 800 - stroke / 2,
            JSON.stringify({ targets, count, x, y }),
          );
        }
      }
      const tails = profiles[0].points.slice(1, -1);
      const sockets = profiles[1].points.slice(1, -1).reverse();
      const dx = sockets[0].x - tails[0].x,
        dy = sockets[0].y - tails[0].y;
      assert.ok(Math.hypot(dx, dy) > 0);
      for (const [i, t] of tails.entries()) {
        near(sockets[i].x - t.x, dx);
        near(sockets[i].y - t.y, dy);
      }
    }
  }
});
