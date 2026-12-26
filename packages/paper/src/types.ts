/** Units in the drawing plane. Positive x points right and positive y down. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** Cubic control vectors relative to this anchor. Omitted components are zero. */
export interface PathPoint extends Point {
  readonly inDx?: number;
  readonly inDy?: number;
  readonly outDx?: number;
  readonly outDy?: number;
}

/** Six hexadecimal digits after the leading #, checked at runtime. */
export type Color = `#${string}`;

export interface Style {
  readonly ink: Color;
  readonly stroke: number;
  readonly fill: Color | null;
}

export interface RectCommand extends Style {
  readonly type: "rect";
  readonly box: Box;
  readonly radius?: number;
}

export interface EllipseCommand extends Style {
  readonly type: "ellipse";
  readonly box: Box;
}

export interface PathCommand extends Style {
  readonly type: "path";
  readonly points: readonly PathPoint[];
  readonly closed: boolean;
}

export type DrawingCommand = RectCommand | EllipseCommand | PathCommand;

export const DRAWING_VERSION = 1 as const;

export interface Drawing {
  readonly version: typeof DRAWING_VERSION;
  readonly commands: readonly DrawingCommand[];
}

export interface DrawingLimits {
  readonly maxCommands: number;
  readonly maxVertices: number;
}

/** Capabilities implemented by trusted drawing tools and inside an isolated guest. */
export interface DrawingApi {
  rect(box: Box, options?: Partial<Style> & { readonly radius?: number }): void;
  ellipse(box: Box, options?: Partial<Style>): void;
  line(from: Point, to: Point, options?: Partial<Style>): void;
  path(
    points: readonly PathPoint[],
    options?: Partial<Style> & { readonly closed?: boolean },
  ): void;
  mix(from: number, to: number, t: number): number;
  color(t: number): Color;
  random(): number;
}

export interface DrawingInput {
  readonly width: number;
  readonly height: number;
  readonly seed: number;
  readonly palette: readonly [Color, Color, ...Color[]];
}

export type Draw<Input extends DrawingInput = DrawingInput> = (
  paper: DrawingApi,
  input: Input,
) => void;
