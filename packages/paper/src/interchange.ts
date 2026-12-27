import { PaperError } from "./errors.js";
import { controlBounds, finite } from "./geometry.js";
import { checkedCommands, paintStyle } from "./paint.js";
import type { Color, Drawing, DrawingCommand } from "./types.js";

export interface PgenOptions {
  /** Stable host-provided ID for this operation, also used to namespace children. */
  readonly id: string;
  readonly name: string;
}

function literal(value: Color) {
  return { kind: "literal", value } as const;
}

function layer(command: DrawingCommand, id: string, name: string) {
  const { ink, fill, stroke, opacity, lineCap, lineJoin } = paintStyle(command);
  const base = {
    id,
    name,
    opacity,
    fill: {
      enabled: fill !== null,
      paint: { type: "solid", color: literal(fill ?? ink) },
    },
    stroke: {
      enabled: stroke > 0,
      color: literal(ink),
      width: stroke || 1,
      lineCap,
      lineJoin,
      miterLimit: 4,
    },
  } as const;
  if (command.type !== "path") {
    return {
      ...base,
      type: "shape",
      shape: command.type,
      transform: command.box,
      ...(command.type === "rect" ? { cornerRadius: command.radius ?? 0 } : {}),
    } as const;
  }

  // The native frame includes every handle. A horizontal or vertical path
  // still needs a nonempty layer extent.
  const { x, y, width, height } = controlBounds(command.points);
  return {
    ...base,
    type: "path",
    transform: { x, y, width: Math.max(1, width), height: Math.max(1, height) },
    points: command.points.map((p, i) => ({
      ...p,
      id: `${id}-pt-${i}`,
      x: finite(p.x - x),
      y: finite(p.y - y),
    })),
    closed: command.closed,
    fill: { ...base.fill, opacity: 1 },
    stroke: { ...base.stroke, opacity: 1 },
  } as const;
}

export type PgenLayer = ReturnType<typeof layer>;
export interface PgenGroup extends PgenOptions {
  readonly kind: "group";
  readonly opacity: 1;
  readonly hidden: false;
  readonly positionOffset: { readonly x: 0; readonly y: 0 };
  readonly children: readonly PgenLayer[];
}

/** Produce a single insertable operation. The host owns layer storage and history. */
export function toPgen(
  drawing: Drawing,
  options: PgenOptions,
): PgenLayer | PgenGroup | null {
  if (
    !options ||
    typeof options.id !== "string" ||
    !options.id.trim() ||
    typeof options.name !== "string"
  ) {
    throw new PaperError("INVALID_INPUT", "Expected an operation ID and name");
  }
  const { id, name } = options;
  const commands = checkedCommands(drawing);
  if (!commands.length) return null;
  if (commands.length === 1) return layer(commands[0]!, id, name);
  return {
    kind: "group",
    id,
    name,
    opacity: 1,
    hidden: false,
    positionOffset: { x: 0, y: 0 },
    children: commands.map((command, i) =>
      layer(command, `${id}-${i}`, `${name} ${i + 1}`),
    ),
  };
}
