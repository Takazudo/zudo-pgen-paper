import {
  buildDrawing,
  GUEST_LIMITS,
  type Box,
  type Draw,
  type Drawing,
  type DrawingInput,
  type PathPoint,
} from "@takazudo/zudo-pgen-paper";

export const canvasSize = { width: 1200, height: 800 };
export const palettes = {
  Citrus: ["#ffefa0", "#ffaa39", "#ff4c59", "#ae49ff"],
  Lagoon: ["#d6ff80", "#5cf6c8", "#39a4ff", "#684bff"],
  Iris: ["#57e7fb", "#8270ff", "#f36acb", "#ffb284"],
  Milk: ["#fff9f0", "#d6daed", "#e0eaff", "#ffffff"],
} as const;
export type Palette = keyof typeof palettes;
export type Gesture = {
  box: { box: Box };
  pen: { points: readonly PathPoint[]; closed: boolean };
  pair: { targets: readonly [Box, Box] };
};
export type Kind = keyof Gesture;
export interface Tool {
  id: string;
  name: string;
  ja: string;
  kind: Kind;
  palette: Palette;
  count: number;
  source: string;
}
export interface Layer {
  name: string;
  ja: string;
  drawing: Drawing;
}
export interface Examples {
  tools: Tool[];
  scene: Layer[];
}

const left = { x: 69, y: 74, width: 421, height: 370 };
const right = { x: 706, y: 386, width: 425, height: 340 };
export const example: Gesture = {
  box: { box: { x: 236, y: 140, width: 696, height: 480 } },
  pen: {
    points: [
      { x: 105, y: 512, outDx: 276, outDy: -700 },
      { x: 608, y: 411, inDx: -192, inDy: -427, outDx: 180, outDy: 410 },
      { x: 1100, y: 310, inDx: -157, inDy: 565 },
    ],
    closed: false,
  },
  pair: { targets: [left, right] },
};

export function parameters(tool: Tool, gesture: Gesture[Kind]) {
  return {
    ...canvasSize,
    seed: 43,
    count: tool.count,
    palette: palettes[tool.palette],
    ...gesture,
  };
}

// Only these statically imported examples run at build time. The browser
// receives their readable JavaScript and the finished starter drawings.
export function examples(): Examples {
  const tools: Tool[] = [];
  const scene: Layer[] = [];
  function add<K extends Kind>(
    id: string,
    name: string,
    ja: string,
    kind: K,
    palette: Palette,
    count: number,
    draw: Draw<DrawingInput & { count: number } & Gesture[K]>,
    sample?: Gesture[K],
  ) {
    const tool = {
      id,
      name,
      ja,
      kind,
      palette,
      count,
      source: draw.toString(),
    };
    tools.push(tool);
    if (sample) {
      const input = {
        ...canvasSize,
        seed: 43,
        palette: palettes[palette],
        count,
        ...sample,
      };
      scene.push({
        name,
        ja,
        drawing: buildDrawing(draw, input, GUEST_LIMITS),
      });
    }
  }
  add("rect", "Rectangle", "矩形", "box", "Citrus", 16, function draw(p, g) {
    p.rect(g.box);
  });
  add("ellipse", "Ellipse", "楕円", "box", "Lagoon", 28, function draw(p, g) {
    p.ellipse(g.box);
  });
  add(
    "pen",
    "Bézier pen",
    "ベジェペン",
    "pen",
    "Milk",
    15,
    function draw(p, g) {
      p.path(g.points, { closed: g.closed });
    },
  );
  add(
    "tunnel",
    "Rectangle tunnel",
    "奥に続く矩形",
    "box",
    "Citrus",
    28,
    function draw(p, g) {
      const b = g.box;
      for (let i = 0; i < g.count; i++) {
        const t = i / g.count;
        const w = b.width * (1 - t);
        const h = b.height * (1 - t);
        p.rect(
          {
            x: b.x + b.width * t * 0.67,
            y: b.y + b.height * t * 0.35,
            width: w,
            height: h,
          },
          { radius: h * 0.14, ink: p.color(t), stroke: 3 },
        );
      }
    },
    { box: left },
  );
  add(
    "orbit",
    "Ellipse orbit",
    "軌道の束",
    "box",
    "Lagoon",
    37,
    function draw(p, g) {
      const b = g.box;
      for (let i = 0; i < g.count; i++) {
        const t = i / (g.count - 1);
        const w = b.width * (0.42 + 0.3 * t);
        const h = b.height * (1 - 0.55 * t);
        p.ellipse(
          {
            x: b.x + (b.width - w) * t,
            y: b.y + (b.height - h) * 0.9,
            width: w,
            height: h,
          },
          { ink: p.color(t), stroke: 2.7 },
        );
      }
    },
    { box: right },
  );
  add(
    "echo",
    "Bézier echo",
    "波打つベジェ",
    "pen",
    "Iris",
    23,
    function draw(p, g) {
      for (let i = 0; i < g.count; i++) {
        const t = i / (g.count - 1);
        const pts = g.points.map((a, j) => ({
          ...a,
          y: a.y + (t - 0.5) * (j % 2 ? -90 : 114),
        }));
        p.path(pts, { ink: p.color(t), stroke: 2, closed: g.closed });
      }
    },
    {
      points: [
        { x: 55, y: 600, outDx: 355, outDy: 228 },
        { x: 605, y: 408, inDx: -80, inDy: 386, outDx: 80, outDy: -385 },
        { x: 1145, y: 200, inDx: -355, inDy: -228 },
      ],
      closed: false,
    },
  );
  add(
    "bridge",
    "Bridge",
    "2つの枠を結ぶ",
    "pair",
    "Iris",
    42,
    function draw(p, g) {
      const [a, b] = g.targets;
      for (let i = 0; i < g.count; i++) {
        const t = i / (g.count - 1);
        const x = a.x + a.width;
        const y = a.y + a.height * (0.16 + 0.68 * t);
        const u = b.x;
        const v = b.y + b.height * (0.16 + 0.68 * t);
        const k = 0.95 * (u - x);
        p.path(
          [
            { x, y, outDx: k },
            { x: u, y: v, inDx: -k },
          ],
          { ink: p.color(t), stroke: 2.6 },
        );
      }
    },
    example.pair,
  );
  // The echo is painted above the bridge.
  return { tools, scene: [scene[0]!, scene[1]!, scene[3]!, scene[2]!] };
}
