import {
  point,
  clipPath,
  segmentIntersections,
  pathLength,
} from "@takazudo/zudo-pgen-paper";
const a = point(-2, 2.5),
  b = point(12, 2.5);
const pieces = clipPath(
  { points: [a, b], closed: false },
  { x: 0, y: 0, width: 10, height: 5 },
);
const segment = pieces[0];
if (
  pieces.length !== 1 ||
  !segment ||
  segment.points[0]?.x !== 0 ||
  pathLength(segment) !== 10
)
  throw Error("Clip");
const hits = segmentIntersections(a, b, point(5, 0), point(5, 5));
if (hits.length !== 1 || hits[0]?.y !== 2.5) throw Error("Crossing");
if (segmentIntersections(a, b, point(0, 1), point(5, 1)).length)
  throw Error("Parallel");
