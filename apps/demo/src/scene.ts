import {
  controlBounds,
  createDrawing,
  type Box,
  type Drawing,
  type Point,
} from "@takazudo/zudo-pgen-paper";
import type { Layer } from "./templates.js";

export function dragBox(
  a: Point,
  b: Point,
  { shiftKey, altKey }: Pick<MouseEvent, "shiftKey" | "altKey">,
): Box | undefined {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  const x = shiftKey ? a.x + (dx < 0 ? -side : side) : b.x;
  const y = shiftKey ? a.y + (dy < 0 ? -side : side) : b.y;
  const u = altKey ? 2 * a.x - x : a.x,
    v = altKey ? 2 * a.y - y : a.y;
  const width = Math.abs(x - u),
    height = Math.abs(y - v);
  if (width >= 3 && height >= 3)
    return { x: Math.min(x, u), y: Math.min(y, v), width, height };
}

// Match the editable frame, including relative path handles but no stroke.
export function frame(drawing: Drawing): Box {
  const boxes = drawing.commands.map((c) =>
    c.type === "path" ? controlBounds(c.points) : c.box,
  );
  const bounds = controlBounds(
    boxes.flatMap((b) => [
      { x: b.x, y: b.y },
      { x: b.x + b.width, y: b.y + b.height },
    ]),
  );
  return {
    ...bounds,
    width: Math.max(1, bounds.width),
    height: Math.max(1, bounds.height),
  };
}

type Scene = readonly Layer[];
export const marks = (scene: Scene) =>
  scene.reduce((n, l) => n + l.drawing.commands.length, 0);
export const flatten = (scene: Scene) =>
  createDrawing(scene.flatMap((l) => l.drawing.commands));
export class History {
  private past: Scene[] = [];
  private future: Scene[] = [];
  current: Scene;
  constructor(initial: Scene) {
    this.current = initial;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  replace(next: Scene) {
    this.past.push(this.current);
    if (this.past.length > 28) this.past.shift();
    this.current = next;
    this.future = [];
  }
  append(layer: Layer) {
    if (
      !layer.drawing.commands.length ||
      this.current.length >= 60 ||
      marks(this.current) + layer.drawing.commands.length > 1800
    )
      return false;
    this.replace([...this.current, layer]);
    return true;
  }
  move(forward: boolean) {
    const next = (forward ? this.future : this.past).pop();
    if (!next) return;
    (forward ? this.past : this.future).push(this.current);
    this.current = next;
  }
}
