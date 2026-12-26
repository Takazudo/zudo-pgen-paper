import { parseDrawing } from "./drawing.js";
import { PaperError } from "./errors.js";
import { cubicControls, finite } from "./geometry.js";
import type { Drawing, DrawingCommand, Style } from "./types.js";

export function paintStyle(mark: DrawingCommand): Required<Style> {
  return {
    ink: mark.ink,
    stroke: mark.stroke,
    fill: mark.fill,
    opacity: mark.opacity ?? 1,
    lineJoin: mark.lineJoin ?? (mark.type === "path" ? "round" : "miter"),
    lineCap: mark.lineCap ?? "round",
  };
}

/** Check derived coordinates for the entire operation before touching a canvas. */
export function checkedCommands(drawing: Drawing): readonly DrawingCommand[] {
  const { commands } = parseDrawing(drawing);
  for (const command of commands) {
    if (command.type === "path") {
      // Include unused end handles, retained by interchange.
      for (const p of command.points) cubicControls(p, p);
    } else {
      const { x, y, width, height } = command.box;
      finite(x + width);
      finite(y + height);
      if (command.type === "ellipse" && (width / 2 === 0 || height / 2 === 0)) {
        throw new PaperError("INVALID_COMMAND", "Ellipse radius underflow");
      }
    }
  }
  return commands;
}
