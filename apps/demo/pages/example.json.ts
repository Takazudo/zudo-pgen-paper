import { createDrawing } from "@takazudo/zudo-pgen-paper";

export default function data() {
  return Response.json(
    createDrawing([
      {
        type: "ellipse",
        box: { x: 8, y: 8, width: 32, height: 24 },
        ink: "#173248",
        stroke: 2,
        fill: "#ffa970",
      },
    ]),
  );
}
