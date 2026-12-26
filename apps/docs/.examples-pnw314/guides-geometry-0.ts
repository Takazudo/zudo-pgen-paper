import type { Box, Point } from "@takazudo/zudo-pgen-paper";

function center(b: Box): Point {
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw Error("Overflow");
  return { x, y };
}
if (center({ x: -2, y: 0, width: 5, height: 6 }).x !== 0.5)
  throw Error("Rounding");
