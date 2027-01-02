import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/play.ts";
import { runWork } from "./gallery-helpers.mjs";

const center = ({ box: b }) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
});
function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);
}
function same(a, b) {
  near(a.x, b.x);
  near(a.y, b.y);
}
const tall = { box: { x: 80, y: 60, width: 210, height: 520 } };
const bend = {
  points: [
    { x: 130, y: 200, outDx: 70, outDy: -120 },
    { x: 470, y: 390, inDx: 0, inDy: -60 },
    { x: 900, y: 200 },
  ],
  closed: false,
};
const swapped = {
  targets: [
    { x: 706, y: 386, width: 425, height: 340 },
    { x: 69, y: 74, width: 421, height: 370 },
  ],
};

function puzzle(suffix, check) {
  const work = works.find((w) => w.id === "pg-play-" + suffix);
  test(work.id, async () => {
    const normal = await runWork(work);
    const variant = await runWork(
      work,
      { box: tall, pen: bend, pair: swapped }[work.kind],
    );
    assert.notDeepEqual(variant, normal);
    check(normal.commands);
    check(variant.commands);
  });
}

puzzle("ladder-lottery", (commands) => {
  const lines = commands
    .filter((c) => c.points?.length === 2)
    .map((c) => c.points);
  const lanes = lines.filter(([a, b]) => a.x === b.x).map(([a]) => a.x);
  const bars = lines.filter(([a, b]) => a.y === b.y);
  assert.equal(lanes.length, 6);
  assert.equal(new Set(bars.map(([a]) => a.y)).size, bars.length);
  let pos = center(commands.at(-2));
  const trace = [pos];
  for (const [a, b] of bars) {
    assert.ok(lanes.includes(a.x) && lanes.includes(b.x));
    assert.equal(lanes.indexOf(b.x) - lanes.indexOf(a.x), 1);
    if (pos.x === a.x || pos.x === b.x) {
      trace.push({ x: pos.x, y: a.y });
      pos = pos.x === a.x ? b : a;
      trace.push(pos);
    }
  }
  trace.push({ ...center(commands.at(-1)), x: pos.x });
  const route = commands.at(-3).points;
  assert.ok(trace.length > 2);
  assert.equal(route.length, trace.length);
  trace.forEach((pt, i) => same(pt, route[i]));
  same(trace.at(-1), center(commands.at(-1)));
});

puzzle("balance-puzzle", (commands) => {
  const pivot = commands[0].points[0].x;
  const [left, right] = commands[1].points.map((p) => p.x);
  const blank = commands.at(-1);
  assert.equal(blank.type, "rect");
  assert.equal(blank.fill, null);
  assert.ok(center(blank).x > pivot);
  const discs = commands.filter(
    (c) => c.type === "ellipse" && center(c).y > commands[1].points[0].y + 1,
  );
  assert.equal(new Set(discs.map((d) => d.box.width)).size, 1);
  const n = discs.filter((c) => center(c).x < pivot).length;
  assert.notEqual(pivot - left, right - pivot);
  assert.ok(n > 0);
  near(n * (pivot - left), (discs.length - n + 1) * (right - pivot));
});

puzzle("tile-slide", ([frame, ...marks]) => {
  const { x, y, width, height } = frame.box;
  const cell = (pt) =>
    Math.floor((3 * (pt.x - x)) / width) +
    3 * Math.floor((3 * (pt.y - y)) / height);
  const board = Array(9).fill(0);
  for (const dot of marks.filter((c) => c.type === "ellipse"))
    board[cell(center(dot))]++;
  assert.equal(marks.filter((c) => c.type === "rect").length, 8);
  assert.equal(board[4], 0);
  const arrows = marks.filter((c) => c.type === "path");
  assert.equal(arrows.length, 4);
  const mid = center(frame),
    directions = new Set();
  for (const {
    points: [a, tip, b],
  } of arrows) {
    const dx = (a.x + b.x) / 2 - mid.x,
      dy = (a.y + b.y) / 2 - mid.y;
    assert.equal(cell(tip), 4);
    assert.ok(Math.hypot(tip.x - mid.x, tip.y - mid.y) < Math.hypot(dx, dy));
    near(dx * (tip.y - mid.y), dy * (tip.x - mid.x));
    directions.add(Math.round((Math.atan2(dy, dx) * 2) / Math.PI) % 4);
  }
  assert.equal(directions.size, 4);
  // A legal solution witnessed independently from the visible pips.
  let gap = 4;
  for (const next of [3, 6, 7, 4, 5, 2, 1, 0, 3, 4, 7, 8]) {
    assert.equal(
      Math.abs((gap % 3) - (next % 3)) +
        Math.abs(Math.floor(gap / 3) - Math.floor(next / 3)),
      1,
    );
    [board[gap], board[next]] = [board[next], board[gap]];
    gap = next;
  }
  assert.deepEqual(board, [1, 2, 3, 4, 5, 6, 7, 8, 0]);
});

puzzle("fold-mirror", (commands) => {
  const axis = commands[0].points[0].x;
  const outlines = commands.filter((c) => c.points?.length > 2);
  assert.equal(outlines.length, 1);
  const dots = commands
    .filter(
      (c) => c.type === "ellipse" && !c.stroke && c.box.width === c.box.height,
    )
    .map(center);
  const wing = outlines[0].points;
  assert.equal(dots.length, wing.length);
  wing.forEach(({ x, y }, i) => {
    assert.ok(x <= axis);
    same(dots[i], { x: 2 * axis - x, y });
  });
});

puzzle("shape-sequence", (commands) => {
  const cards = commands.filter((c) => c.type === "rect");
  assert.equal(cards.length, 8);
  assert.equal(commands.length, 22);
  assert.equal(commands.at(-1), cards.at(-1));
  assert.equal(cards.at(-1).fill, null);
  for (let i = 0; i < 7; i++) {
    const [frame, shape, dot] = commands.slice(i * 3);
    assert.equal(shape.points.length, 3 + (i % 3));
    assert.ok(shape.closed);
    same(shape.points[0], center(dot));
    const a = center(frame),
      b = center(dot);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    near(Math.cos(angle + Math.PI / 2 - (i * Math.PI) / 4), 1);
  }
});

puzzle("mini-golf", ([wall, one, two, path, ball, mark, cup]) => {
  const [a, b, c] = path.points;
  same(a, center(ball));
  same(b, center(mark));
  same(c, center(cup));
  near(b.y, wall.box.y);
  assert.ok(a.x < b.x && b.x < c.x && a.y > b.y && c.y > b.y);
  near((a.y - b.y) / (b.x - a.x), (c.y - b.y) / (c.x - b.x));
  // Even the swept radius must clear each block. All corners stay on one side.
  for (const { box: r } of [one, two]) {
    for (const [u, v] of [
      [a, b],
      [b, c],
    ]) {
      const dx = v.x - u.x,
        dy = v.y - u.y;
      const distances = [r.x, r.x + r.width].flatMap((x) =>
        [r.y, r.y + r.height].map(
          (y) => (dx * (y - u.y) - dy * (x - u.x)) / Math.hypot(dx, dy),
        ),
      );
      assert.ok(
        Math.min(...distances) > ball.box.width / 2 ||
          Math.max(...distances) < -ball.box.width / 2,
      );
    }
  }
});

puzzle("dot-join", ([line, inner, outer, ...dots]) => {
  assert.equal(line.points.length, 2);
  assert.equal(inner.fill, null);
  assert.equal(outer.fill, null);
  assert.ok(inner.box.width < outer.box.width);
  same(center(inner), center(outer));
  same(line.points[0], center(inner));
  same(line.points[1], center(dots[0]));
  assert.ok(dots.every((c) => c.type === "ellipse" && c.fill));
  const corner = line.points[0].x === 130 ? bend.points[1] : { x: 608, y: 411 };
  assert.ok(
    dots
      .map(center)
      .some((pt) => Math.hypot(pt.x - corner.x, pt.y - corner.y) < 1e-6),
  );
});

puzzle("marble-track", ([track, ...marks]) => {
  const gates = marks.filter((c) => c.points?.length === 2);
  assert.ok(gates.length >= 2);
  const widths = new Set();
  for (const [
    i,
    {
      points: [p, q],
    },
  ] of gates.entries()) {
    const time = ((i + 0.5) * (track.points.length - 1)) / gates.length;
    const [a, b] = track.points.slice(Math.floor(time));
    const t = time % 1,
      u = 1 - t;
    const dx = q.x - p.x,
      dy = q.y - p.y;
    const tangent = (x = 0, out = 0, y = 0, into = 0) =>
      u * u * out + 2 * u * t * (y + into - x - out) - t * t * into;
    const x = tangent(a.x, a.outDx, b.x, b.inDx);
    const y = tangent(a.y, a.outDy, b.y, b.inDy);
    assert.ok(Math.hypot(x, y) > 0 && Math.hypot(dx, dy) > 0);
    near(dx * x + dy * y, 0);
    const along = (v = 0, out = 0, w = 0, into = 0) =>
      u * u * u * v +
      3 * t * u * u * (v + out) +
      3 * t * t * u * (w + into) +
      t * t * t * w;
    near((p.x + q.x) / 2, along(a.x, a.outDx, b.x, b.inDx));
    near((p.y + q.y) / 2, along(a.y, a.outDy, b.y, b.inDy));
    widths.add(Math.round(Math.hypot(dx, dy)));
  }
  assert.ok(widths.size > 1);
  const [fork, arrow] = marks.filter((c) => c.points?.length === 3);
  assert.equal(arrow.closed, true);
  const [, turn, tail] = fork.points;
  const tip = arrow.points[1];
  assert.ok(
    (tip.x - tail.x) * (tail.x - turn.x) +
      (tip.y - tail.y) * (tail.y - turn.y) >
      0,
  );
  assert.ok(
    gates.some(
      ({ points: [a, b] }) =>
        Math.hypot(
          (a.x + b.x) / 2 - fork.points[0].x,
          (a.y + b.y) / 2 - fork.points[0].y,
        ) < 1e-6,
    ),
  );
  assert.equal(marks.at(-2).points.length, 5);
  same(center(marks.at(-1)), track.points.at(-1));
});

test("marble gates use the line direction even at stationary Bézier knots", async () => {
  const work = works.find((w) => w.id === "pg-play-marble-track");
  const five = [150, 275, 400, 525, 650].map((y) => ({ x: 520, y }));
  const three = five.filter((_, i) => i % 2 === 0);
  for (const [points, count, closed] of [
    [five, 6, false],
    [three, 3, false],
    [five.toReversed(), 6, false],
    [[...three, { x: 220, y: 400 }], 6, true],
  ]) {
    const {
      commands: [track, ...marks],
    } = await runWork(work, { points, closed }, { count });
    assert.equal(track.closed, closed);
    const gates = marks.filter((m) => m.points?.length === 2);
    assert.equal(gates.length, count);
    // A straight segment's chord is independent of its cubic parameterization.
    const edges = closed ? [...points, points[0]] : points;
    function direction(k) {
      const a = edges[k],
        b = edges[k + 1];
      const x = b.x - a.x,
        y = b.y - a.y;
      const length = Math.hypot(x, y);
      assert.ok(length > 0);
      return { x: x / length, y: y / length };
    }
    for (const [i, gate] of gates.entries()) {
      const time = ((i + 0.5) * (edges.length - 1)) / count;
      const k = Math.floor(time);
      const { x, y } = direction(k);
      const [p, q] = gate.points;
      assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > 0);
      near((q.x - p.x) * x + (q.y - p.y) * y, 0);
      if (Number.isInteger(time))
        same({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, edges[k]);
    }
    const [fork, arrow] = marks.filter((m) => m.points?.length === 3);
    const [start, turn] = fork.points;
    const mid = Math.floor(count / 2);
    const d = direction(Math.floor(((mid + 0.5) * (edges.length - 1)) / count));
    assert.ok((turn.x - start.x) * d.x + (turn.y - start.y) * d.y > 0);
    assert.ok(arrow.closed);
    const end = edges.at(-1);
    const last = direction(edges.length - 2);
    const bowl = marks.at(-2).points;
    same(center(marks.at(-1)), end);
    const dx = bowl[2].x - end.x,
      dy = bowl[2].y - end.y;
    near(dx * last.y - dy * last.x, 0);
    assert.ok(dx * last.x + dy * last.y > 0);
  }
});

function checkShadows(commands, checkExtension = false) {
  const pieces = commands.filter((c) => c.closed);
  const signature = ({ points }) => {
    const scale =
      Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x));
    return JSON.stringify(
      points.map((p) =>
        [p.x - points[0].x, p.y - points[0].y].map((d) =>
          Math.round((d / scale) * 1e6),
        ),
      ),
    );
  };
  const a = pieces.filter((p) => !p.fill).map(signature),
    b = pieces.filter((p) => p.fill).map(signature);
  assert.equal(new Set(a).size, 3);
  assert.deepEqual(b, [a[2], a[0], a[1]]);
  const links = commands.filter((c) => c.points && !c.closed);
  assert.equal(links.length, 1);
  const [start, end] = links[0].points;
  // No unrelated silhouette can touch the answer stroke in either direction.
  for (const piece of [pieces[0], pieces[1], pieces[4], pieces[5]]) {
    const dx = end.x - start.x,
      dy = end.y - start.y;
    const distances = piece.points.map(
      (p) => ((p.x - start.x) * dy - (p.y - start.y) * dx) / Math.hypot(dx, dy),
    );
    const clearance = (piece.stroke + links[0].stroke) / 2;
    // The default samples also clear the infinite line. In wide layouts
    // the extension can cross a piece well beyond the end of the link.
    if (!checkExtension) {
      const length = Math.hypot(dx, dy);
      const along = piece.points.map(
        (p) => ((p.x - start.x) * dx + (p.y - start.y) * dy) / length,
      );
      if (
        Math.min(...along) > length + clearance ||
        Math.max(...along) < -clearance
      )
        continue;
    }
    assert.ok(
      Math.min(...distances) > clearance || Math.max(...distances) < -clearance,
    );
  }
  for (const [pt, shape] of [
    [start, pieces[2]],
    [end, pieces[3]],
  ]) {
    assert.ok(
      shape.points.some((v, i) => {
        const w = shape.points[(i + 1) % shape.points.length];
        const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
        return Math.abs(dist(pt, v) + dist(pt, w) - dist(v, w)) < 1e-6;
      }),
    );
  }
}

function checkDesks(commands) {
  const count = (commands.length - 1) / 2;
  const normalize = (marks) => {
    const b = marks[0].box;
    const round = (value) => Number(value.toFixed(6));
    const point = ({ x, y }) => [
      round((x - b.x) / b.width),
      round((y - b.y) / b.height),
    ];
    return marks.map((c) => [
      c.type,
      c.closed,
      c.fill,
      c.ink,
      c.points
        ? c.points.map((p) => [
            ...point(p),
            round(p.inDx / b.width),
            round(p.inDy / b.height),
            round(p.outDx / b.width),
            round(p.outDy / b.height),
          ])
        : [
            ...point(c.box),
            round(c.box.width / b.width),
            round(c.box.height / b.height),
          ],
    ]);
  };
  const a = commands.slice(0, count),
    handle = commands[count],
    b = commands.slice(count + 1);
  assert.deepEqual(normalize(a), normalize(b));
  const mug = a.at(-2).box;
  const [top, bottom] = handle.points;
  near(top.x, mug.x + mug.width);
  near(bottom.x, top.x);
  assert.ok(
    top.outDx > 0 &&
      bottom.inDx > 0 &&
      mug.y < top.y &&
      top.y < bottom.y &&
      bottom.y < mug.y + mug.height,
  );
}

function checkPaint(commands) {
  for (const mark of commands) {
    const r = mark.stroke / 2;
    const inside = (x, y) => {
      assert.ok(
        x >= r && x <= 1200 - r && y >= r && y <= 800 - r,
        `Clipped at (${x}, ${y}) with stroke ${mark.stroke}`,
      );
    };
    if (mark.box) {
      const { x, y, width, height } = mark.box;
      inside(x, y);
      inside(x + width, y + height);
    } else {
      for (const p of mark.points) {
        inside(p.x, p.y);
        inside(p.x + p.inDx, p.y + p.inDy);
        inside(p.x + p.outDx, p.y + p.outDy);
      }
    }
  }
}

// Editable bounds of the starter rectangle stack and the Bézier layer.
const first = swapped.targets[1];
const echo = { x: 55, y: -85, width: 1090, height: 970 };
for (const [suffix, check, second] of [
  ["match-silhouette", checkShadows, 4],
  ["spot-change", checkDesks, 19],
]) {
  const work = works.find((w) => w.id === "pg-play-" + suffix);
  puzzle(suffix, (marks) => {
    checkPaint(marks);
    check(marks, true);
  });
  for (const [name, targets, split = true] of [
    ["nested", [first, echo]],
    ["nested reverse", [echo, first]],
    ["identical", [echo, echo]],
    [
      "translated",
      [
        { ...first, y: -50 },
        { ...first, x: 590, y: -50 },
      ],
      false,
    ],
    ["overlap", [first, { ...first, x: 120, y: 90 }]],
    [
      "wide",
      [
        { ...first, x: -200 },
        { ...first, x: 1050 },
      ],
      false,
    ],
  ]) {
    test(work.id + " " + name, async () => {
      const { commands } = await runWork(work, { targets });
      checkPaint(commands);
      check(commands);
      const a = commands[0].box,
        b = commands[second].box;
      assert.ok(a.x + a.width < b.x);
      const [u, v] = targets;
      const inset = check === checkDesks ? 0.96 : 1;
      const scale = a.height / (inset * u.height);
      const span = Math.max(u.x + u.width, v.x + v.width) - Math.min(u.x, v.x);
      const height =
        Math.max(u.y + u.height, v.y + v.height) - Math.min(u.y, v.y);
      const fit = Math.min(1, 1200 / span, 800 / height);
      assert.ok(scale >= 0.95 * fit && scale <= fit + 1e-6);
      near(b.height, v.height * scale * inset);
      near(
        center(commands[second]).y - center(commands[0]).y,
        (v.y - u.y + (v.height - u.height) / 2) * scale,
      );
      near(
        b.x + b.width - a.x,
        span * scale - (((1 - inset) / inset) * (a.width + b.width)) / 2,
      );
      for (const [box, target] of [
        [a, u],
        [b, v],
      ]) {
        const width = !split
          ? target.width
          : 0.48 * (check === checkDesks ? target.width : span);
        near(box.width, width * inset * scale);
      }
    });
  }
}
