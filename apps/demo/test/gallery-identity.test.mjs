import assert from "node:assert/strict";
import test from "node:test";
import { works } from "../src/gallery/identity.ts";
import { runWork } from "./gallery-helpers.mjs";

const portrait = { box: { x: 420, y: 80, width: 330, height: 600 } };
const steep = {
  points: [
    { x: 370, y: 630 },
    { x: 515, y: 90 },
  ],
  closed: false,
};
const pair = {
  targets: [
    { x: 70, y: 100, width: 320, height: 240 },
    { x: 70, y: 450, width: 320, height: 240 },
  ],
};

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
function bounds(mark) {
  if (mark.box) return mark.box;
  const xs = mark.points.map((p) => p.x),
    ys = mark.points.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
const right = (b) => b.x + b.width;
const bottom = (b) => b.y + b.height;
const separate = (a, b) =>
  right(a) < b.x || right(b) < a.x || bottom(a) < b.y || bottom(b) < a.y;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

function check(suffix, verify) {
  const work = works.find((w) => w.id === "pg-identity-" + suffix);
  test(work.id, async () => {
    const original = (await runWork(work)).commands;
    const changed = (
      await runWork(work, { box: portrait, pen: steep, pair }[work.kind])
    ).commands;
    assert.notDeepEqual(changed, original);
    verify(original, changed);
  });
}

check("name-pass", (badge, tall) => {
  for (const marks of [badge, tall]) {
    const [card, hole, band] = marks;
    assert.ok(
      card.points[1].x < card.points[2].x &&
        card.points[1].y < card.points[2].y,
    );
    assert.ok(hole.radius > 0 && bottom(hole.box) < band.box.y);
    const photo = marks[6].box,
      name = marks.at(-1).box;
    assert.ok(bottom(band.box) < photo.y);
    assert.ok(marks.slice(1, -1).every((m) => separate(bounds(m), name)));
    if (marks === badge) assert.ok(right(photo) < name.x);
    else assert.ok(bottom(photo) < name.y);
  }
});

check("stamp-rally", (card, tall) => {
  for (const marks of [card, tall]) {
    const stamps = Array.from({ length: 8 }, (_, i) => marks[3 + 3 * i]);
    const blanks = stamps.map(bounds);
    const prize = marks.at(-3).box;
    assert.equal(new Set(stamps.map((m) => m.points?.length ?? 0)).size, 4);
    assert.ok(
      blanks.every((b) => b.width < prize.width && b.height < prize.height),
    );
    const turns = [];
    for (let i = 0; i < 8; i++) {
      const [line, head] = marks.slice(1 + 3 * i, 3 + 3 * i);
      const [start, end] = line.points;
      turns.push([Math.sign(end.x - start.x), Math.sign(end.y - start.y)]);
      assert.deepEqual(head.points[1], end);
      for (const b of [...blanks, prize])
        for (const mark of [line, head]) assert.ok(separate(b, bounds(mark)));
    }
    assert.deepEqual(turns, [
      [1, 0],
      [1, 0],
      [0, 1],
      [-1, 0],
      [-1, 0],
      [0, 1],
      [1, 0],
      [1, 0],
    ]);
    assert.ok(separate(bounds(marks.at(-1)), marks.at(-2).box));
  }
});

check("wristband", (marks, tall) => {
  const [strap, ...holes] = marks;
  const band = bounds(strap);
  assert.ok(band.width > 5 * band.height);
  const [top, tip, lower] = strap.points.slice(5, 8);
  assert.ok(
    top.x < tip.x && tip.x > lower.x && top.y < tip.y && tip.y < lower.y,
  );
  const badge = bounds(marks.at(-2)),
    bolt = marks.at(-1);
  assert.ok(
    holes
      .slice(0, 5)
      .every((m) => m.type === "ellipse" && right(m.box) < badge.x),
  );
  assert.ok(right(badge) < tip.x && bolt.closed);
  assert.ok(
    bolt.points.every(
      (p) =>
        p.x > badge.x &&
        p.x < right(badge) &&
        p.y > badge.y &&
        p.y < bottom(badge),
    ),
  );
  assert.notEqual(bolt.points[0].x + bolt.points[1].x, 2 * center(badge).x);
  assert.ok(bounds(tall[0]).height > 5 * bounds(tall[0]).width);
});

check("podium-award", (marks, tall) => {
  for (const ribbon of [marks[0], marks[2]]) {
    const [a, notch, b] = ribbon.points.slice(-3);
    assert.ok(notch.y < Math.min(a.y, b.y));
  }
  const rim = marks.at(-2),
    medal = marks.at(-1);
  assert.equal(medal.type, "ellipse");
  assert.ok(medal.fill && rim.box.width > medal.box.width);
  const c = center(medal.box);
  const distance = (p) => Math.hypot(p.x - c.x, p.y - c.y);
  const folds = marks.slice(4, -2);
  assert.ok(folds.length >= 16);
  for (let i = 0; i < folds.length; i += 2) {
    const fold = folds[i].points,
      facet = folds[i + 1].points;
    assert.deepEqual(fold[2], facet[1]);
    assert.ok(
      distance(fold[0]) < medal.box.width / 2 &&
        distance(fold[2]) > rim.box.width / 2,
    );
  }
  assert.ok(bounds(tall[0]).height > bounds(marks[0]).height);
});

check("photo-booth", (marks, tall) => {
  for (const scene of [marks, tall]) {
    const frame = scene[0].box;
    const opening = {
      x: frame.x + 0.25 * frame.width,
      y: frame.y + 0.28 * frame.height,
      width: 0.5 * frame.width,
      height: 0.55 * frame.height,
    };
    assert.ok(scene.slice(1).every((m) => separate(opening, bounds(m))));
    assert.notEqual(scene[2].points[2].y, scene[6].points[2].y);
    assert.ok(scene.at(-3).box.width > opening.width);
    const ornaments = scene.filter((m) => m.points?.length === 8);
    assert.ok(ornaments.length >= 2);
    for (const star of ornaments) {
      const cord = scene[scene.indexOf(star) - 1];
      near(cord.points[1].x, center(bounds(star)).x);
      near(cord.points[1].y, center(bounds(star)).y);
    }
  }
});

check("record-sleeve", (marks, tall) => {
  function extension(stack) {
    const disc = stack[0],
      liner = stack[9],
      jacket = stack[11],
      spine = stack[12];
    const bag = bounds(jacket);
    near(bag.width, bag.height);
    assert.ok(jacket.points[1].outDy > 0 && jacket.points[2].inDy > 0);
    assert.ok(
      liner.points[1].y < liner.points[0].y && liner.points[0].y < bag.y,
    );
    assert.ok(
      spine.box.height > 5 * spine.box.width &&
        right(spine.box) < center(bag).x,
    );
    assert.ok(
      disc.box.x < right(bag) && right(disc.box) > right(bounds(liner)),
    );
    return (right(disc.box) - right(bag)) / bag.width;
  }
  assert.ok(extension(marks) > extension(tall));
});
check("festival-lights", (lights, slope) => {
  for (const row of [lights, slope]) {
    const lengths = [];
    for (let i = 1; i < row.length; i += 4) {
      const [cord, hook, bulb, shade] = row.slice(i, i + 4);
      const [a, b] = cord.points;
      near(a.x, b.x);
      near(center(hook.box).x, a.x);
      near(center(bulb.box).x, a.x);
      near(center(bounds(shade)).x, a.x);
      near(bounds(shade).y, b.y);
      assert.ok(b.y > a.y && bottom(bulb.box) > bottom(bounds(shade)));
      lengths.push(b.y - a.y);
    }
    assert.ok(Math.max(...lengths) > 1.5 * Math.min(...lengths));
  }
  assert.ok(lights[0].points[0].outDy < 0);
});

check("finish-arch", (gate, slope) => {
  for (const marks of [gate, slope]) {
    const cloth = marks.slice(8);
    if (marks === gate)
      for (const piece of cloth) {
        const b = bounds(piece);
        assert.ok(b.y > piece.stroke / 2 && bottom(b) + piece.stroke / 2 < 800);
      }
    const feet = [marks[3].box, marks[7].box];
    assert.ok(separate(...feet));
    for (const i of [0, 1]) {
      const [top, base] = marks[4 * i].points;
      near(base.y, feet[i].y);
      near(base.x, center(feet[i]).x);
      assert.ok(top.y < base.y);
      assert.deepEqual(top, i ? cloth.at(-1).points[2] : cloth[0].points[0]);
    }
    for (let i = 0; i < cloth.length; i += 2) {
      const [a, b] = cloth.slice(i, i + 2);
      assert.ok(a.closed && b.closed);
      assert.deepEqual(a.points.slice(0, 3), b.points.slice(0, 3));
      assert.notEqual(a.fill, b.fill);
      near(a.points[4].x + b.points[4].x, 2 * a.points[1].x);
      near(a.points[4].y + b.points[4].y, 2 * a.points[1].y);
      if (i) {
        assert.equal(a.fill, cloth[i - 1].fill);
        assert.deepEqual(a.points[0], cloth[i - 2].points[2]);
      }
    }
  }
});

check("linked-seals", (side, stacked) => {
  for (const marks of [side, stacked]) {
    const wing = marks[3],
      head = marks[8];
    const axis = marks === side ? "x" : "y",
      cross = axis === "x" ? "y" : "x";
    assert.ok(
      !wing.closed && !head.closed && wing.points.length !== head.points.length,
    );
    const from = wing.points[0],
      to = head.points.at(-1);
    near(
      from[axis],
      bounds(marks[0])[axis] +
        bounds(marks[0])[axis === "x" ? "width" : "height"],
    );
    near(to[axis], bounds(marks[5])[axis]);
    assert.ok(wing.points.every((p) => p[axis] <= from[axis]));
    assert.ok(head.points.every((p) => p[axis] >= to[axis]));
    for (const key of [axis, cross])
      near(wing.points.at(-1)[key] + to[key] - from[key], head.points[0][key]);
  }
});

check("exhibit-key", (side, stacked) => {
  for (const marks of [side, stacked]) {
    const icons = [marks[1], marks[5], marks[12]];
    assert.deepEqual(
      icons.map((m) => m.type),
      ["ellipse", "path", "rect"],
    );
    assert.deepEqual(
      [marks[2], marks[6], marks[13]].map((m) => m.points.length),
      [6, 3, 15],
    );
    const key = marks.slice(-6);
    for (const [i, icon] of icons.entries()) {
      const symbol = key[i * 2],
        blank = key[i * 2 + 1];
      assert.equal(symbol.type, icon.type);
      near(bounds(symbol).width, bounds(icon).width);
      near(bounds(symbol).height, bounds(icon).height);
      assert.equal(blank.fill, null);
      assert.ok(right(bounds(symbol)) < blank.box.x);
      if (i) {
        assert.ok(bounds(icon).y > bounds(icons[i - 1]).y);
        assert.ok(bounds(symbol).y > bounds(key[2 * i - 2]).y);
        assert.ok(blank.box.width < key[2 * i - 1].box.width);
      }
    }
  }
});

test("Both installations bend with handles, follow closure and survive a collapsed span", async () => {
  const a = { x: 170, y: 280 },
    b = { x: 800, y: 280 };
  for (const work of works.filter((w) => w.kind === "pen")) {
    const open = await runWork(work, { points: [a, b], closed: false });
    const curved = { points: [{ ...a, outDy: -220 }, b], closed: false };
    const bend = await runWork(work, curved);
    assert.notDeepEqual(open.commands.slice(1), bend.commands.slice(1));
    const loop = await runWork(work, { ...curved, closed: true });
    assert.notDeepEqual(bend.commands.slice(1), loop.commands.slice(1));
    if (work.id === "pg-identity-festival-lights") {
      assert.ok(loop.commands[0].closed);
      const hooks = loop.commands
        .filter((_, i) => i % 4 === 1)
        .map((c) => c.points[0]);
      const back = hooks.filter((p) => Math.abs(p.y - a.y) < 1e-6);
      assert.ok(hooks.some((p) => p.y < a.y - 80));
      assert.ok(back.length >= 2);
      for (let i = 1; i < back.length; i++)
        assert.ok(back[i].x < back[i - 1].x);
    }
    const fallback = await runWork(work, { points: [a, a], closed: false });
    assert.ok(fallback.commands.some((c) => bounds(c).width > 0));
  }
});

test("Adjacent checks share both outside edges and reverse their fills at every seam", async () => {
  const arch = works.find((w) => w.id === "pg-identity-finish-arch");
  for (const count of [2, arch.count, 64]) {
    const cloth = (await runWork(arch, undefined, { count })).commands.slice(8);
    assert.ok(cloth.length >= 4 && cloth.length % 2 === 0);
    for (let i = 2; i < cloth.length; i++) {
      const previous = cloth[i - 2],
        current = cloth[i];
      assert.deepEqual(previous.points[2], current.points[0]);
      assert.deepEqual(previous.points[3], current.points[5]);
      assert.equal(previous.ink, current.ink);
      assert.equal(current.stroke, 1.6);
      assert.notEqual(previous.fill, current.fill);
    }
  }
});

test("A short straight finish uses evenly spaced checks without crowding", async () => {
  const arch = works.find((w) => w.id === "pg-identity-finish-arch");
  const points = [
    { x: 170, y: 280 },
    { x: 800, y: 280 },
  ];
  const marks = (await runWork(arch, { points, closed: false })).commands.slice(
    8,
  );
  const step = (points[1].x - points[0].x) / (marks.length / 2);
  assert.ok(step >= 48 && marks.length >= 8);
  for (let i = 0; i < marks.length; i += 2) {
    const [start, middle, end] = marks[i].points;
    near(start.x, points[0].x + (step * i) / 2);
    near(middle.x, start.x + step / 2);
    near(end.x, start.x + step);
    near(middle.y, points[0].y);
  }
});

test("Dense wire follows its anchors and keeps repeating shade colours", async () => {
  const lights = works.find((w) => w.id === "pg-identity-festival-lights");
  const points = Array.from({ length: 385 }, (_, i) => ({
    x: 100 + 2 * i,
    y: 140 + Math.min(i, 384 - i),
  }));
  const { commands } = await runWork(
    lights,
    { points, closed: false },
    {
      count: 9,
      palette: ["#003366", "#ff9900"],
    },
  );
  const wire = commands[0];
  assert.equal(wire.closed, false);
  assert.deepEqual(
    wire.points.map(({ x, y }) => ({ x, y })),
    points,
  );
  const shades = commands.filter((_, i) => i > 0 && i % 4 === 0);
  assert.equal(shades.length, 9);
  assert.equal(new Set(shades.map((shade) => shade.fill)).size, 3);
  for (const [i, shade] of shades.entries())
    assert.equal(shade.fill, shades[i % 3].fill);
});

test("Maximum pleating alternates faces around a common crease colour", async () => {
  const award = works.find((w) => w.id === "pg-identity-podium-award");
  const { commands } = await runWork(award, portrait, {
    count: 64,
    palette: ["#003366", "#ff9900"],
  });
  const folds = commands.slice(4, -2);
  assert.equal(folds.length, 72);
  assert.notEqual(folds[0].fill, folds[2].fill);
  for (let i = 0; i < folds.length; i += 2) {
    assert.equal(folds[i].fill, folds[i % 4].fill);
    assert.equal(folds[i + 1].fill, folds[1].fill);
    assert.deepEqual(folds[i].points[2], folds[i + 1].points[1]);
  }
});

const rectangle = { x: 69, y: 74, width: 421, height: 370 };
const bezier = { x: 55, y: -85, width: 1090, height: 970 };
const offset = { ...rectangle, x: rectangle.x + 50 };
const nested = { x: 190, y: 165, width: 158, height: 180 };
const ordinary = { x: 706, y: 386, width: 425, height: 340 };
const pairCases = [
  [rectangle, ordinary],
  [ordinary, rectangle],
  [rectangle, nested],
  [nested, rectangle],
  [rectangle, bezier],
  [bezier, rectangle],
  [rectangle, rectangle],
  [rectangle, offset],
  [offset, rectangle],
  [rectangle, { ...rectangle, y: rectangle.y + 50 }],
];

// A cubic is contained in the hull of its anchors and control points.
function painted(mark) {
  const b =
    mark.box ??
    bounds({
      points: mark.points.flatMap((p) => [
        p,
        { x: p.x + (p.inDx ?? 0), y: p.y + (p.inDy ?? 0) },
        { x: p.x + (p.outDx ?? 0), y: p.y + (p.outDy ?? 0) },
      ]),
    });
  return {
    x: b.x - mark.stroke / 2,
    y: b.y - mark.stroke / 2,
    width: b.width + mark.stroke,
    height: b.height + mark.stroke,
  };
}

for (const suffix of ["linked-seals", "exhibit-key"]) {
  test(
    suffix + " separates overlapping layers and fits both selection orders",
    async () => {
      const work = works.find((w) => w.id === "pg-identity-" + suffix);
      for (const targets of pairCases) {
        const { commands } = await runWork(work, { targets });
        const boxes = commands.map(painted);
        for (const b of boxes)
          assert.ok(
            b.x > 0 && b.y > 0 && right(b) < 1200 && bottom(b) < 800,
            JSON.stringify({ targets, b }),
          );
        const seals = suffix === "linked-seals";
        const first = boxes[0],
          second = boxes[seals ? 5 : 19];
        assert.ok(separate(first, second));
        const frames = [bounds(commands[0]), bounds(commands[seals ? 5 : 19])];
        const scale = frames[0].width / targets[0].width;
        assert.ok(scale > 0 && scale <= 1 + 1e-6);
        for (const [i, frame] of frames.entries()) {
          near(frame.width, scale * targets[i].width);
          near(frame.height, scale * targets[i].height);
          if (targets.includes(ordinary)) {
            near(frame.x, targets[i].x);
            near(frame.y, targets[i].y);
            near(scale, 1);
          }
        }
        const stacked = bottom(first) < second.y || bottom(second) < first.y;
        const axis = stacked ? "y" : "x";
        const forward = center(targets[0])[axis] <= center(targets[1])[axis];
        assert.equal(center(first)[axis] < center(second)[axis], forward);
        if (seals) {
          const wing = commands[3].points,
            head = commands[8].points;
          assert.ok(
            wing.every((p) =>
              forward ? p[axis] <= wing[0][axis] : p[axis] >= wing[0][axis],
            ),
          );
          assert.ok(
            head.every((p) =>
              forward ? p[axis] >= head[0][axis] : p[axis] <= head[0][axis],
            ),
          );
          for (const k of ["x", "y"])
            near(wing.at(-1)[k] - wing[0][k], head[0][k] - head.at(-1)[k]);
        } else {
          for (const i of [21, 23, 25]) {
            const blank = boxes[i];
            assert.equal(commands[i].fill, null);
            assert.ok(
              blank.width > 0.38 * frames[1].width &&
                blank.height > 0.16 * frames[1].height,
            );
            const symbol = commands[i - 1],
              specimen = commands[[1, 5, 12][(i - 21) / 2]];
            assert.equal(symbol.type, specimen.type);
            near(bounds(symbol).width, bounds(specimen).width);
            assert.ok(right(boxes[i - 1]) < blank.x);
            assert.ok(
              blank.x > second.x + commands[19].stroke &&
                blank.y > second.y + commands[19].stroke &&
                right(blank) < right(second) - commands[19].stroke &&
                bottom(blank) < bottom(second) - commands[19].stroke,
            );
            for (const [j, b] of boxes.entries()) {
              if (j !== 19 && j !== i)
                assert.ok(
                  separate(blank, b),
                  "Blank " + i + " intersects mark " + j,
                );
            }
          }
        }
      }
    },
  );
}
