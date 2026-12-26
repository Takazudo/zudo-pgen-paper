import { PaperError } from "./errors.js";
import { cubicControls } from "./geometry.js";
import { checkedCommands, paintStyle } from "./paint.js";
import type { Drawing, DrawingCommand, PathCommand, Style } from "./types.js";

interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x: number,
    y: number,
  ): void;
  closePath(): void;
}

/** A structural subset accepted by both browser and offscreen 2D contexts. */
export interface CanvasContext extends PathSink {
  globalAlpha: number;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineJoin: Required<Style>["lineJoin"];
  lineCap: Required<Style>["lineCap"];
  miterLimit: number;
  save(): void;
  restore(): void;
  setLineDash(segments: number[]): void;
  beginPath(): void;
  roundRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ): void;
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    start: number,
    end: number,
  ): void;
  fill(): void;
  stroke(): void;
}

// SVG paints round and square caps even on a stationary path. Match Canvas
// while retaining the original command for serialization and layer editing.
function stationary(mark: DrawingCommand): boolean {
  if (mark.type !== "path") return false;
  const { points, closed } = mark;
  const first = points[0]!;
  return points.every(
    (p, i) =>
      p.x === first.x &&
      p.y === first.y &&
      ((!closed && i === 0) || (!p.inDx && !p.inDy)) &&
      ((!closed && i === points.length - 1) || (!p.outDx && !p.outDy)),
  );
}

function trace(sink: PathSink, { points, closed }: PathCommand) {
  const first = points[0]!;
  sink.moveTo(first.x, first.y);
  const count = points.length;
  for (let i = 1; i < count + Number(closed); i++) {
    const a = points[i - 1]!;
    const b = points[i % count]!;
    if (a.outDx || a.outDy || b.inDx || b.inDy) {
      const [c1, c2] = cubicControls(a, b);
      sink.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.x, b.y);
    } else if (i < count) {
      sink.lineTo(b.x, b.y);
    }
  }
  if (closed) sink.closePath();
}

function geometry(mark: Exclude<DrawingCommand, PathCommand>) {
  const { x, y, width, height } = mark.box;
  const rx = width / 2,
    ry = height / 2;
  return mark.type === "rect"
    ? {
        type: "rect" as const,
        x,
        y,
        width,
        height,
        radius: Math.min(mark.radius ?? 0, rx, ry),
      }
    : { type: "ellipse" as const, cx: x + rx, cy: y + ry, rx, ry };
}

/** Paint in the current coordinate system. Replaces the current path, preserves drawing state. */
export function renderCanvas(context: CanvasContext, drawing: Drawing): void {
  const commands = checkedCommands(drawing);
  const alpha = context.globalAlpha;
  context.save();
  try {
    context.setLineDash([]);
    context.miterLimit = 4;
    for (const mark of commands) {
      context.beginPath();
      if (stationary(mark)) continue;
      if (mark.type === "path") trace(context, mark);
      else {
        const g = geometry(mark);
        if (g.type === "rect")
          context.roundRect(g.x, g.y, g.width, g.height, g.radius);
        else context.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, 2 * Math.PI);
      }
      const style = paintStyle(mark);
      context.globalAlpha = alpha * style.opacity;
      if (style.fill !== null) {
        context.fillStyle = style.fill;
        context.fill();
      }
      if (style.stroke > 0) {
        context.strokeStyle = style.ink;
        context.lineWidth = style.stroke;
        context.lineCap = style.lineCap;
        context.lineJoin = style.lineJoin;
        context.stroke();
      }
    }
  } finally {
    context.restore();
  }
}

export interface SvgOptions {
  readonly width: number;
  readonly height: number;
  readonly title?: string;
}

function xml(text: string): string {
  return text
    .replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,
      "\ufffd",
    )
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function svgGeometry(mark: DrawingCommand): string {
  if (mark.type === "path") {
    const d: string[] = [];
    trace(
      {
        moveTo: (x, y) => d.push(`M${x} ${y}`),
        lineTo: (x, y) => d.push(`L${x} ${y}`),
        bezierCurveTo: (a, b, c, d2, x, y) =>
          d.push(`C${a} ${b} ${c} ${d2} ${x} ${y}`),
        closePath: () => d.push("Z"),
      },
      mark,
    );
    return `path d="${d.join(" ")}"`;
  }
  const g = geometry(mark);
  return g.type === "rect"
    ? `rect x="${g.x}" y="${g.y}" width="${g.width}" height="${g.height}" rx="${g.radius}"`
    : `ellipse cx="${g.cx}" cy="${g.cy}" rx="${g.rx}" ry="${g.ry}"`;
}

export function toSvg(drawing: Drawing, options: SvgOptions): string {
  if (
    !options ||
    !Number.isFinite(options.width) ||
    options.width <= 0 ||
    !Number.isFinite(options.height) ||
    options.height <= 0 ||
    (options.title !== undefined && typeof options.title !== "string")
  ) {
    throw new PaperError(
      "INVALID_INPUT",
      "Expected a positive SVG size and optional title",
    );
  }
  const { width, height, title } = options;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  ];
  if (title !== undefined) parts.push(`<title>${xml(title)}</title>`);
  for (const mark of checkedCommands(drawing)) {
    if (stationary(mark)) continue;
    const { fill, ink, stroke, lineJoin, lineCap, opacity } = paintStyle(mark);
    const paint = `fill="${fill ?? "none"}" fill-opacity="${opacity}" stroke="${stroke > 0 ? ink : "none"}" stroke-opacity="${opacity}"`;
    const line = `stroke-width="${stroke}" stroke-linejoin="${lineJoin}" stroke-linecap="${lineCap}" stroke-miterlimit="4"`;
    parts.push(`<${svgGeometry(mark)} ${paint} ${line}/>`);
  }
  parts.push("</svg>");
  return parts.join("");
}
