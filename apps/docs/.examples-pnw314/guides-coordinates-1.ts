import {
  point,
  scale,
  translate,
  multiply,
  localToCanvas,
  canvasToLocal,
} from "@takazudo/zudo-pgen-paper";

const matrix = multiply(translate(10, 20), scale(2));
const screen = localToCanvas(point(4.5, -2), matrix);
const local = canvasToLocal(screen, matrix);
if (screen.x !== 19 || screen.y !== 16 || local.x !== 4.5 || local.y !== -2)
  throw Error("Transform order");
