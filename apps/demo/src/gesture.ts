import {
  createDrawing,
  renderCanvas,
  type PathPoint,
  type Point,
  type Box,
} from "@takazudo/zudo-pgen-paper";
import { dragBox } from "./scene.js";
import { canvasSize, example, type Gesture, type Kind } from "./templates.js";

const { width, height } = canvasSize;
export function capture(
  canvas: HTMLCanvasElement,
  kind: () => Kind,
  change: () => void,
  redraw: () => void,
) {
  let start: (Point & { id: number }) | undefined;
  let points: PathPoint[] = [];
  let box: Box | undefined;
  let pen: Gesture["pen"] | undefined;
  let samplePair = false;
  const xy = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(width, Math.round(((e.clientX - r.left) * width) / r.width)),
      ),
      y: Math.max(
        0,
        Math.min(height, Math.round(((e.clientY - r.top) * height) / r.height)),
      ),
    };
  };
  function reset() {
    start = undefined;
    points = [];
  }
  function clear() {
    reset();
    if (kind() === "box") box = undefined;
    if (kind() === "pen") pen = undefined;
    samplePair = false;
  }
  function finish(closed = false) {
    if (start || points.length < 2) return;
    pen = { points, closed };
    points = [];
    change();
  }
  function move(e: PointerEvent) {
    if (!start || start.id !== e.pointerId) return;
    const b = xy(e);
    if (kind() === "box") box = dragBox(start, b, e);
    else {
      const dx = b.x - start.x,
        dy = b.y - start.y;
      points[points.length - 1] = {
        x: start.x,
        y: start.y,
        inDx: -dx,
        inDy: -dy,
        outDx: dx,
        outDy: dy,
      };
    }
  }
  canvas.onpointerdown = (e) => {
    if (start || e.button !== 0 || kind() === "pair") return;
    const a = xy(e);
    canvas.focus({ preventScroll: true });
    if (kind() === "pen") {
      const first = points[0];
      if (
        first &&
        points.length >= 3 &&
        Math.hypot(first.x - a.x, first.y - a.y) <
          (14 * width) / canvas.clientWidth
      ) {
        finish(true);
        return;
      }
      if (points.length >= 4000) return;
      pen = undefined;
      points.push(a);
    } else box = undefined;
    start = { ...a, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    change();
  };
  canvas.onpointermove = (e) => {
    if (start?.id !== e.pointerId) return;
    move(e);
    redraw();
  };
  canvas.onpointerup = (e) => {
    if (start?.id !== e.pointerId) return;
    move(e);
    start = undefined;
    change();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (start?.id === e.pointerId) {
      clear();
      change();
    }
  };
  function read(targets: Box[]): Gesture[Kind] | undefined {
    if (start) return;
    if (kind() === "box") return box ? { box } : undefined;
    if (kind() === "pen") return pen;
    if (samplePair) return example.pair;
    if (targets.length === 2) return { targets: [targets[0]!, targets[1]!] };
  }
  function guide(ctx: CanvasRenderingContext2D, targets: Box[]) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = "#cafaff";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.font = "bold 24px sans-serif";
    if (kind() === "pair") {
      const frames = samplePair ? example.pair.targets : targets;
      frames.forEach((b, i) => {
        ctx.strokeRect(b.x, b.y, b.width, b.height);
        ctx.fillText(i ? "B" : "A", b.x + 8, b.y + 28);
      });
    } else if (kind() === "box" && box)
      ctx.strokeRect(box.x, box.y, box.width, box.height);
    else if (kind() === "pen") {
      const path = points.length ? points : (pen?.points ?? []);
      if (path.length >= 2)
        renderCanvas(
          ctx,
          createDrawing([
            {
              type: "path",
              points: path,
              closed: pen?.closed ?? false,
              stroke: 2,
              fill: null,
              ink: "#cafaff",
            },
          ]),
        );
      for (const p of path) {
        ctx.beginPath();
        ctx.moveTo(p.x + (p.inDx ?? 0), p.y + (p.inDy ?? 0));
        ctx.lineTo(p.x + (p.outDx ?? 0), p.y + (p.outDy ?? 0));
        ctx.stroke();
        ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
      }
    }
    ctx.restore();
  }
  return {
    read,
    guide,
    clear,
    reset,
    finish,
    get anchors() {
      return points.length;
    },
    get dragging() {
      return !!start;
    },
    useExample() {
      clear();
      if (kind() === "pen") pen = example.pen;
      else if (kind() === "box") box = example.box.box;
      else samplePair = true;
      change();
    },
    selectPair() {
      samplePair = false;
    },
  };
}
