// Run the review cases in both installed-package consumers.
import {
  PaperError,
  boundsOverlap,
  clipPath,
  measurePath,
  pathBounds,
  pathIntersections,
  pathsCollide,
  point,
  segmentInterval,
  type Contour,
  type PathPoint,
} from "@takazudo/zudo-pgen-paper";

const open = (...points: PathPoint[]): Contour => ({ points, closed: false });
const decimal = open(point(0.2, 0), point(0.9, 0), point(0.9, 2));
const box = pathBounds(decimal);
if (
  clipPath(decimal, box)[0]?.points.length !== 3 ||
  !boundsOverlap(box, { x: 0.9, y: 1, width: 0, height: 0 })
) {
  throw new Error("A path must fit its own bounds");
}

const turn = open({ x: 0, y: 0, outDx: -0.004 }, { x: 100, y: 0, inDx: -100 });
const sample = measurePath(turn).at(0.1);
if (
  Math.abs(sample.point.x - 0.1) > 1e-12 ||
  sample.tangent.x !== 1 ||
  sample.normal.y !== 1
) {
  throw new Error("Path sample and tangent disagree");
}

const loop = open({ x: 0, y: 0, outDx: 0.004 }, { x: 0, y: 0, inDx: 0.004 });
const duplicate = open(point(0.002, 0), point(0.002, 0));
for (const [a, b] of [
  [loop, duplicate],
  [duplicate, loop],
] as const) {
  const hits = pathIntersections(a, b);
  if (hits.length !== 1 || hits[0]?.x !== 0.002 || !pathsCollide([a], [b])) {
    throw new Error("Lost a contact on a sub-tolerance loop");
  }
}

const tall = open({ x: 0, y: 1, outDy: 1e15 }, point(0, 2000000000000001));
const baseline = open(point(-1, 0), point(1, 0));
if (
  pathIntersections(tall, baseline, 1e-10).length ||
  pathsCollide([tall], [baseline], 0, 1e-10)
) {
  throw new Error("A distant control created a false intersection");
}

for (const s of [1e6, 1e15, 1e18]) {
  const m = measurePath(open({ x: 0, y: 0, outDx: s }, point(2 * s, 0)));
  for (const d of [0.1, 1, 10, 100]) {
    if (m.at(d).point.x !== d)
      throw new Error("Lost a short distance on a long cubic");
  }
  for (const curve of [
    open({ x: 0, y: -s, outDy: s }, point(0, s)),
    open(point(0, s), { x: 0, y: -s, inDy: s }),
  ]) {
    const hits = pathIntersections(curve, baseline, 1e-10);
    if (
      hits.length !== 1 ||
      hits[0]?.x !== 0 ||
      hits[0]?.y !== 0 ||
      !pathsCollide([baseline], [curve], 0, 1e-10)
    )
      throw new Error("Lost an axis crossing after reversing a cubic");
  }
}

const large = { x: -1e16, y: 0, width: 1e16, height: 4 };
const a = point(1, 1),
  b = point(1, 3);
if (
  boundsOverlap(large, pathBounds(open(a, b))) ||
  segmentInterval(a, b, large) !== null ||
  clipPath(open(a, b), large).length
)
  throw new Error("Exact cancellation moved a rectangle edge");

const left = point(-1e16, 1),
  narrow = { x: 0, y: 0, width: 1, height: 4 };
for (const reversed of [false, true]) {
  const line = reversed ? open(a, left) : open(left, a);
  const whole = clipPath(line, narrow);
  const wide = clipPath(line, large);
  const split = clipPath(line, narrow, [{ ...narrow, x: 0.25, width: 0.5 }]);
  const matches = (pieces: readonly Contour[], xs: number[]) => {
    if (reversed) xs.reverse();
    return (
      pieces.length * 2 === xs.length &&
      pieces.every(
        (piece, i) =>
          !piece.closed &&
          piece.points.length === 2 &&
          piece.points.every((p, j) => p.x === xs[2 * i + j] && p.y === 1),
      )
    );
  };
  if (
    !matches(whole, [0, 1]) ||
    !matches(wide, [-1e16, 0]) ||
    !matches(split, [0, 0.25, 0.75, 1])
  )
    throw new Error("Clipping lost a boundary at the end of a long segment");
}

const zigzag = Array.from({ length: 2002 }, (_, i) => point(i % 2, 0));
const frame = { x: 0, y: 0, width: 1, height: 1 };
const exclusions = Array(1000).fill({ ...frame, x: 2 });
if (clipPath(open(...zigzag.slice(1)), frame, exclusions).length !== 1) {
  throw new Error("Clipping failed at the comparison limit");
}
try {
  clipPath(open(...zigzag), frame, exclusions);
  throw new Error("Clipping exceeded the comparison limit");
} catch (error) {
  if (!(error instanceof PaperError && error.code === "LIMIT_EXCEEDED"))
    throw error;
}
