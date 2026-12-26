import type { Point } from "@takazudo/zudo-pgen-paper";

const local = (screen: Point): Point => ({
  x: (screen.x - 10) / 2,
  y: (screen.y - 20) / 2,
});
const p = local({ x: 19, y: 16 });
if (p.x !== 4.5 || p.y !== -2) throw Error("Unexpected position");
