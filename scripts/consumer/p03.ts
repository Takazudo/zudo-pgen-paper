import {
  buildDrawing,
  createDrawingBuilder,
  renderCanvas,
  toPgen,
  toSvg,
  type CanvasContext,
  type Draw,
  type DrawingInput,
  type Box,
} from "@takazudo/zudo-pgen-paper";

type Input = DrawingInput & { readonly box: Box };
const input: Input = {
  width: 200,
  height: 100,
  seed: 0,
  palette: ["#112233", "#ABCDEF"],
  box: { x: 0, y: 0, width: 60, height: 30 },
};
const draw: Draw<Input> = (p, g) => {
  p.rect(g.box);
  p.group((q) => {
    q.style({
      fill: p.palette[1],
      opacity: 0.5,
      lineJoin: "round",
      lineCap: "square",
    });
    q.transform([1, 0, 0, 1, 10, 20]);
    q.circle(g.box, 5);
    q.polyline([g.box, { x: 3, y: 5 }]);
    q.bezier(g.box, { x: 1, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 4 });
  });
};
const drawing = buildDrawing(draw, input);
const builder = createDrawingBuilder(input);
draw(builder.api, input);
if (toSvg(builder.finish(), input) !== toSvg(drawing, input))
  throw new Error("SVG mismatch");
const result = toPgen(drawing, { id: "op", name: "Drawing" });
if (!result || !("children" in result) || result.children.length !== 4)
  throw new Error("Expected a group");

export function paint(context: CanvasContext) {
  renderCanvas(context, drawing);
}

if (false) {
  // @ts-expect-error An affine transform needs six coefficients.
  builder.api.transform([1, 2, 3]);
  // @ts-expect-error Style enums reject CSS text.
  builder.api.style({ lineJoin: "inherit" });
}
