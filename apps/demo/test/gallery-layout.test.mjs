import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/layout.ts";
import { runWork } from "./gallery-helpers.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const right = (b) => b.x + b.width;
const bottom = (b) => b.y + b.height;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const inside = (q, b) =>
  q.x > b.x && q.x < right(b) && q.y > b.y && q.y < bottom(b);
const boxes = (commands) =>
  commands.filter((c) => c.type === "rect").map((c) => c.box);
const commands = async (index, gesture, overrides) =>
  (await runWork(works[index], gesture, overrides)).commands;

test("A01 mirrors heads, folios and text frames around an empty gutter", async () => {
  const drawing = await commands(0);
  const [page, head, folio, body, , opposite, ...other] = boxes(drawing);
  const middle = (page.x + right(opposite)) / 2;
  for (const [i, box] of [head, folio, body].entries()) {
    near(middle - box.x, right(other[i]) - middle);
    near(box.y, other[i].y);
    near(box.width, other[i].width);
  }
  assert.ok(bottom(head) < body.y && bottom(body) < folio.y);
  assert.ok(right(page) - right(body) > body.x - page.x);
  for (const c of drawing) {
    const xs = c.box ? [c.box.x, right(c.box)] : c.points.map((q) => q.x);
    assert.ok(Math.max(...xs) < middle || Math.min(...xs) > middle);
  }
  const wide = boxes(await commands(0, undefined, { count: 64 }));
  near(wide[3].x, body.x);
  assert.ok(wide[3].width < body.width);
});

test("A02 three equal cuts fit between a wide introduction and a larger finale", async () => {
  const frames = boxes(await commands(1));
  assert.equal(frames.length, 10);
  const [first, , a, , b, , c, , last] = frames;
  near(first.width, last.width);
  assert.ok(first.width > 3 * a.width && first.height < last.height);
  assert.ok(
    right(a) < b.x &&
      right(b) < c.x &&
      bottom(first) < a.y &&
      bottom(a) < last.y,
  );
  for (const cut of [b, c]) {
    near(cut.y, a.y);
    near(cut.width, a.width);
    near(cut.height, a.height);
  }
  for (let i = 0; i < 10; i += 2) {
    const panel = frames[i],
      note = frames[i + 1];
    assert.ok(
      note.y > bottom(panel) &&
        note.width < panel.width &&
        note.height < panel.height,
    );
    near(panel.x, note.x);
  }
});

test("A03 the only tilted ring and all four crop corners select one negative", async () => {
  for (const count of [2, 5]) {
    const drawing = await commands(2, undefined, { count });
    const [ring, ...more] = drawing.filter((c) => c.closed);
    assert.equal(more.length, 0);
    assert.ok(ring.points.every((q) => q.inDx && q.outDy));
    assert.notEqual(ring.points[0].y, ring.points[2].y);
    const corners = drawing.filter((c) => c.points?.length === 3);
    assert.equal(corners.length, 4);
    const film = boxes(drawing),
      frames = film.slice(-6);
    const holes = film.filter((b) => b.height < frames[0].height / 2);
    for (const [i, frame] of frames.entries()) {
      const row = holes.filter(
        (b) =>
          b.x >= frame.x &&
          right(b) <= right(frame) &&
          Math.abs(b.y - frame.y) < frame.height * 1.4,
      );
      assert.ok(
        row.some((b) => bottom(b) < frame.y) &&
          row.some((b) => b.y > bottom(frame)),
      );
      assert.equal(
        corners.every((c) => c.points.every((q) => inside(q, frame))),
        i === count - 1,
      );
    }
    near(
      (ring.points[0].x + ring.points[2].x) / 2,
      center(frames[count - 1]).x,
    );
  }
});

test("A04 both notches point inward and matching stamps straddle a short tear line", async () => {
  const [outline, ...marks] = await commands(3);
  assert.ok(
    outline.closed &&
      outline.points[2].outDx < 0 &&
      outline.points[6].outDx > 0,
  );
  const stamps = marks.filter((c) => c.closed);
  assert.equal(stamps.length, 2);
  const [a, b] = stamps.map((c) => c.points[0]);
  near(a.y, b.y);
  const mid = (a.x + b.x) / 2;
  const dashes = marks.filter((c) =>
    c.points?.every((q) => Math.abs(q.x - mid) < 1e-6),
  );
  assert.equal(dashes.length, works[3].count);
  let end = outline.points[0].y;
  for (const {
    points: [start, stop],
  } of dashes) {
    assert.ok(
      start.y > end && stop.y > start.y && stop.y < outline.points[4].y,
    );
    end = stop.y;
  }
});

test("A05 a separate pivot and pointer select exactly one spaced trapezoid", async () => {
  const cross = (a, b, c) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (const count of [2, 5, 64]) {
    const drawing = await commands(4, undefined, { count });
    const cells = drawing.filter((c) => c.closed && c.points.length === 4);
    const pointer = drawing.find((c) => c.closed && c.points.length === 3);
    const hub = center(drawing.find((c) => c.type === "ellipse").box);
    const tip = pointer.points[1];
    assert.ok(hub.y > tip.y);
    assert.equal(cells.length, 7);
    for (const [i, { points }] of cells.entries()) {
      const [a, b, c, d] = points;
      near(cross(a, d, { x: a.x + c.x - b.x, y: a.y + c.y - b.y }), 0);
      if (i) assert.ok(cross(hub, cells[i - 1].points[2], b) > 0);
      const signs = points.map((q, j) =>
        Math.sign(cross(q, points[(j + 1) % 4], tip)),
      );
      assert.equal(
        signs.every((s) => s === signs[0] && s !== 0),
        i === (count - 1) % 7,
      );
    }
  }
});

test("A06 hanging holes clear the fold and every tag clears its neighbors", async () => {
  const drawing = await commands(5);
  const tags = [];
  for (let i = 0; i < drawing.length; i += 5) {
    const [{ points }, fold, hole] = drawing.slice(i);
    assert.equal(points.length, 6);
    const left = points[4].x,
      top = points[0].y,
      end = points[3];
    assert.ok(top < hole.box.y && bottom(hole.box) < fold.points[0].y);
    near(fold.points[0].x, left);
    near(fold.points[1].x, end.x);
    for (const t of tags) assert.ok(t.end.y < top || t.end.x < left);
    tags.push({ left, top, end });
  }
  assert.equal(new Set(tags.map((t) => t.top)).size, 3);
  assert.ok(tags[0].end.x - tags[0].left > tags[1].end.x - tags[1].left);
});

const straight = {
  points: [
    { x: 140, y: 400, outDx: 300 },
    { x: 1040, y: 400, inDx: -300 },
  ],
  closed: false,
};
const square = [
  { x: 200, y: 200 },
  { x: 900, y: 200 },
  { x: 900, y: 600 },
  { x: 200, y: 600 },
];

test("A07 five-sided index tabs thin on bends and stay outside either winding", async () => {
  const tabs = (d) => d.slice(1).filter((c) => c.closed);
  const line = tabs(await commands(6, straight));
  assert.ok(line.length > 4);
  for (const { points } of line) {
    assert.equal(points.length, 5);
    near(points[0].y, 400);
    near(points[4].y, 400);
    assert.ok(points[2].y < points[1].y);
  }
  const curved = {
    ...straight,
    points: [
      { ...straight.points[0], outDy: -470 },
      { ...straight.points[1], inDy: 470 },
    ],
  };
  const bent = tabs(await commands(6, curved));
  assert.ok(bent.length > 1 && bent.length < line.length);
  for (const points of [square, square.toReversed()]) {
    const drawing = await commands(6, { points, closed: true });
    assert.ok(drawing[0].closed && tabs(drawing).length >= 4);
    for (const {
      points: [, , tip],
    } of tabs(drawing))
      assert.ok(tip.x < 200 || tip.x > 900 || tip.y < 200 || tip.y > 600);
  }
});

test("A08 fine leaders join alternating horizontal panels to points on the manuscript", async () => {
  const [main, ...notes] = await commands(7, straight);
  assert.ok(notes.length >= 16);
  for (let i = 0; i < notes.length; i += 4) {
    const [leader, dot, panel, rule] = notes.slice(i);
    const [anchor, end] = leader.points;
    assert.ok(leader.stroke < main.stroke);
    near(anchor.y, 400);
    near(anchor.x, center(dot.box).x);
    assert.ok(panel.box.width > panel.box.height);
    near(rule.points[0].y, rule.points[1].y);
    const above = i % 8 === 0;
    assert.equal(center(panel.box).y < 400, above);
    near(end.y, above ? bottom(panel.box) : panel.box.y);
  }
  const curved = await commands(7, {
    ...straight,
    points: [{ ...straight.points[0], outDy: -180 }, straight.points[1]],
  });
  assert.ok(curved[1].points[0].y < 400);
});

test("A09 all crop marks stay outside the union, even for intersecting pages", async () => {
  const a = { x: 140, y: 170, width: 300, height: 450 };
  for (const b of [{ x: 290, y: 90, width: 500, height: 240 }, a]) {
    const drawing = await commands(8, { targets: [a, b] });
    const marks = drawing.filter((c) => c.type === "path");
    assert.equal(marks.length, 16);
    for (const { points } of marks) {
      assert.ok(
        points.every((q) => q.x < Math.min(a.x, b.x)) ||
          points.every((q) => q.x > Math.max(right(a), right(b))) ||
          points.every((q) => q.y < Math.min(a.y, b.y)) ||
          points.every((q) => q.y > Math.max(bottom(a), bottom(b))),
      );
    }
    const trims = drawing
      .filter((c) => c.type === "rect" && !c.fill)
      .map((c) => c.box);
    assert.equal(trims.length, 4);
    for (const [page, trim] of [
      [a, trims[1]],
      [b, trims[3]],
    ]) {
      assert.ok(
        inside(trim, page) && inside({ x: right(trim), y: bottom(trim) }, page),
      );
    }
  }
});

test("A10 two common tangents connect similar three-level details, even in one frame", async () => {
  const box = { x: 50, y: 100, width: 500, height: 300 };
  for (const gesture of [undefined, { targets: [box, box] }]) {
    const drawing = await commands(9, gesture);
    const [a, b] = drawing
      .filter((c) => c.type === "ellipse")
      .map((c) => c.box);
    const scale = b.width / a.width;
    assert.ok(scale > 1);
    const lines = drawing.filter((c) => c.points?.length === 2);
    assert.equal(lines.length, 2);
    assert.notDeepEqual(lines[0].points, lines[1].points);
    for (const {
      points: [u, v],
    } of lines) {
      for (const [circle, point] of [
        [a, u],
        [b, v],
      ]) {
        const dx = point.x - center(circle).x,
          dy = point.y - center(circle).y;
        near(Math.hypot(dx, dy), circle.width / 2);
        near(dx * (v.x - u.x) + dy * (v.y - u.y), 0);
      }
    }
    const levels = drawing.filter((c) => c.points?.length > 2);
    assert.equal(levels.length, 6);
    for (let i = 0; i < 3; i++) {
      for (const [j, q] of levels[i].points.entries()) {
        const enlarged = levels[i + 3].points[j];
        near((q.x - center(a).x) * scale, enlarged.x - center(b).x);
        near((q.y - center(a).y) * scale, enlarged.y - center(b).y);
      }
    }
  }
});
