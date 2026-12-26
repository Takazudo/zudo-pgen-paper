// browser
import {
  buildDrawing,
  renderCanvas,
  toSvg,
  toPgen,
  point,
} from "@takazudo/zudo-pgen-paper";
const drawing = buildDrawing(
  (p) => {
    p.rect(
      { x: 0, y: 0, width: 60, height: 50 },
      { fill: "#ffbc48", stroke: 0 },
    );
    p.bezier(point(10, 40), point(10, 8), point(50, 8), point(50, 40), {
      stroke: 4,
    });
  },
  { width: 60, height: 50, seed: 31, palette: ["#143452", "#ffbc48"] },
);
const canvas = document.createElement("canvas");
canvas.width = 60;
canvas.height = 50;
const ctx = canvas.getContext("2d");
if (!ctx) throw Error("Canvas unavailable");
renderCanvas(ctx, drawing);
document.body.append(canvas);
if (
  ctx.getImageData(30, 16, 1, 1).data[0] !== 20 ||
  ctx.getImageData(1, 1, 1, 1).data[0] !== 255
)
  throw Error("Paint order");
const svg = toSvg(drawing, { width: 60, height: 50 });
if (
  !svg.includes("<rect ") ||
  svg.indexOf("<path ") < svg.indexOf("<rect ") ||
  !svg.includes("C10 8 50 8 50 40")
)
  throw Error("SVG");
const op = toPgen(drawing, { id: "badge-1", name: "Arch" });
if (!op || !("children" in op)) throw Error("Expected group");
const path = op.children[1];
if (
  path?.type !== "path" ||
  path.transform.x !== 10 ||
  path.points[0]?.x !== 0 ||
  path.points[0]?.outDy !== -32
)
  throw Error("Local path");
