import "./geometry-regressions.js";
import {
  createPaperRandom,
  createRandom,
  measurePath,
  type Contour,
  type PathSample,
} from "@takazudo/zudo-pgen-paper";

const path: Contour = {
  points: [
    { x: 0, y: 0 },
    { x: 3, y: 4 },
  ],
  closed: false,
};
const table = measurePath(path);
const midpoint: PathSample = table.at(table.length / 2);
if (table.length !== 5 || midpoint.point.x !== 1.5 || midpoint.point.y !== 2) {
  throw new Error("Unexpected packed path measurement");
}
if (
  createRandom(0)() * 2 ** 32 !== 1013904223 ||
  createPaperRandom(0)() * 2 ** 32 !== 1065504498
) {
  throw new Error("Unexpected packed zero-seed streams");
}

if (false) {
  // @ts-expect-error Distance is a number in drawing units.
  table.at("2.5");
  // @ts-expect-error Seeds must be numeric.
  createRandom("0");
}
