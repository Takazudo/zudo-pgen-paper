export {
  type Vector,
  type Size,
  type Rectangle,
  type Bounds,
  type Contour,
  finite,
  point,
  mix,
  mixPoint,
  add,
  subtract,
  distance,
  normalize,
  polar,
} from "./geometry/core.js";
export * from "./geometry/transform.js";
export { type Cubic, cubicAt, cubicControls } from "./geometry/curves.js";
export {
  expandBounds,
  boundsOverlap,
  pathBounds,
  controlBounds,
  commandBounds,
} from "./geometry/bounds.js";
export {
  type PathSample,
  type PathMeasure,
  type NearestPoint,
  flattenPath,
  measurePath,
  nearestPoint,
  pathLength,
  resamplePath,
} from "./geometry/measure.js";
export { segmentInterval, clipPath, offsetPath } from "./geometry/clip.js";
export {
  type FillRule,
  segmentIntersections,
  pathIntersections,
  containsPoint,
  pathsCollide,
} from "./geometry/spatial.js";
