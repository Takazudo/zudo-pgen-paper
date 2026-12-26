import {
  runTrusted,
  createDrawingBuilder,
  type Draw,
  type DrawingInput,
  type Point,
} from "@takazudo/zudo-pgen-paper";
type Drag = DrawingInput & { start: Point; end: Point };
const draw: Draw<Drag> = (p, g) => {
  p.line(g.start, g.end);
};
const result = runTrusted(
  draw,
  {
    width: 100,
    height: 60,
    seed: 4,
    palette: ["#336699", "#FFBC48"],
    start: { x: 2, y: 6 },
    end: { x: 80, y: 40 },
  },
  createDrawingBuilder,
);
const line = result.commands[0];
if (line?.type !== "path" || line.points[1]?.x !== 80)
  throw Error("Missing endpoint");
