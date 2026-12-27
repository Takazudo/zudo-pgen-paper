import "./p03.js";
import {
  DRAWING_VERSION,
  PaperError,
  createDrawing,
  createDrawingBuilder,
  parseDrawing,
  runTrusted,
  type Box,
  type Draw,
  type DrawingInput,
  type Drawing,
  type DrawingCommand,
  type GuestRequest,
  type GuestResponse,
} from "@takazudo/zudo-pgen-paper";
import "./geometry.js";
import "./p04.js";

const box: Box = { x: 1, y: 2, width: 3, height: 4 };
const command: DrawingCommand = {
  type: "rect",
  box,
  ink: "#002233",
  fill: null,
  stroke: 1,
};
const drawing: Drawing = createDrawing([command]);
const version: 1 = DRAWING_VERSION;
const decoded = parseDrawing(JSON.parse(JSON.stringify(drawing)));
if (decoded.version !== version || decoded.commands[0]?.type !== "rect") {
  throw new Error("Invalid packed result");
}

type Input = DrawingInput & { readonly box: Box };
const draw: Draw<Input> = (p, g) => {
  p.rect(g.box, { ink: p.color(p.random()) });
  p.ellipse(g.box);
  p.path([g.box, { x: 2, y: 1, inDx: 1 }], { closed: false });
  p.line(g.box, { x: p.mix(0, g.width, 0.5), y: 0 });
};

const input: Input = {
  box,
  width: 100,
  height: 100,
  palette: ["#002233", "#ffffff"],
  seed: 42,
};
const trusted = runTrusted(draw, input, createDrawingBuilder);
if (
  trusted.commands.map((mark) => mark.type).join(",") !==
  "rect,ellipse,path,path"
)
  throw new Error("Unexpected trusted drawing");

function cancelled(request: GuestRequest<Input>): GuestResponse {
  return {
    id: request.id,
    ok: false,
    error: new PaperError("CANCELLED", "Stopped").toJSON(),
  };
}

// These failures also detect accidentally publishing untyped JavaScript.
if (false) {
  // @ts-expect-error A rectangle requires a box.
  createDrawing([{ type: "rect", ink: "#002233", fill: null, stroke: 1 }]);
  // @ts-expect-error Consumers cannot mutate the command list.
  drawing.commands.push(command);
}
