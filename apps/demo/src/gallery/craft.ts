import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-craft-carton-net",
    name: "Tuck-top carton net",
    ja: "差し込み式の小箱",
    kind: "box",
    palette: "Citrus",
    count: 8,
    useEn:
      "Sketch a gift box. Drag wider to stretch the panels between the glue tabs. Fold on thin lines and tuck in the tongue.",
    useJa:
      "贈り物の箱を考える展開図。横に広く引くと糊代の間の面が広がります。細線で折り、舌を差し込みます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const d = Math.min(w / 5.6, h / 3.6);
      const face = (w - 2.3 * d) / 2;
      const l = x + d,
        r = l + face,
        back = r + d,
        end = back + face;
      const top = y + 1.3 * d,
        bottom = y + h - d;
      const stroke = Math.min(7, d * 0.06);
      const cut = { stroke, ink: p.color(0) };
      const crease = { stroke: stroke * 0.48, ink: p.color(0.65) };
      const pt = (x = 0, y = 0) => ({ x, y });
      // Follow the cut edge once, leaving every shared edge open.
      p.path(
        [
          pt(x, top),
          pt(l, top),
          pt(l - 0.25 * d, top - 0.18 * d),
          pt(l - 0.25 * d, y + 0.48 * d),
          pt(l, y + 0.3 * d),
          pt(l + 0.09 * face, y + 0.3 * d),
          pt(l + 0.15 * face, y),
          pt(r - 0.15 * face, y),
          pt(r - 0.09 * face, y + 0.3 * d),
          pt(r, y + 0.3 * d),
          pt(r + 0.25 * d, y + 0.48 * d),
          pt(r + 0.25 * d, top - 0.18 * d),
          pt(r, top),
          pt(end, top),
          pt(x + w, top + 0.18 * d),
          pt(x + w, bottom - 0.18 * d),
          pt(end, bottom),
          pt(r, bottom),
          pt(r + 0.25 * d, bottom + 0.18 * d),
          pt(r + 0.25 * d, y + h - 0.18 * d),
          pt(r, y + h),
          pt(l, y + h),
          pt(l - 0.25 * d, y + h - 0.18 * d),
          pt(l - 0.25 * d, bottom + 0.18 * d),
          pt(l, bottom),
          pt(x, bottom),
        ],
        { ...cut, closed: true },
      );
      for (const u of [l, r]) p.line(pt(u, y + 0.3 * d), pt(u, y + h), crease);
      for (const u of [back, end]) p.line(pt(u, top), pt(u, bottom), crease);
      for (const v of [top, bottom]) p.line(pt(l, v), pt(r, v), crease);
      p.line(
        pt(l + 0.09 * face, y + 0.3 * d),
        pt(r - 0.09 * face, y + 0.3 * d),
        crease,
      );
      for (const v of [top - 0.5 * d, bottom + 0.5 * d]) {
        for (const u of [l - 0.125 * d, r + 0.125 * d])
          p.line(
            pt(u - 0.06 * d, v + 0.13 * d),
            pt(u + 0.06 * d, v - 0.13 * d),
            crease,
          );
      }
      for (let i = 1; i <= 5; i++) {
        const v = top + ((bottom - top) * i) / 6;
        p.line(
          pt(end + 0.05 * d, v + 0.06 * d),
          pt(end + 0.22 * d, v - 0.06 * d),
          crease,
        );
      }
    },
  },
  {
    id: "pg-craft-wallet-fold",
    name: "Envelope folding order",
    ja: "封筒の折り重ね順",
    kind: "box",
    palette: "Lagoon",
    count: 22,
    useEn:
      "Plan a paper wallet. Drag the envelope, then raise Count to extend just the top and bottom tips. Glue the striped sides first.",
    useJa:
      "紙の封筒の折順図。枠を引き、本数を増やすと上下の先端だけが伸びます。斜線の左右を先に貼ります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const at = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      const s = Math.min(7, w * 0.01, h * 0.016);
      const edge = Object.freeze({ stroke: s, closed: true, fill: "#0c0c15" });
      const tip = 0.57 + g.count * 0.002;
      p.rect(g.box, { stroke: s * 0.55, ink: p.color(0.9) });
      for (const side of [0, 1]) {
        const flap = (u = 0, v = 0) => at(side ? 1 - u : u, v);
        p.path([flap(0, 0), flap(0.58, 0.46), flap(0.58, 0.54), flap(0, 1)], {
          ...edge,
          ink: p.color(0.4),
        });
      }
      p.path([at(0, 1), at(0.5, 1 - tip), at(1, 1)], {
        ...edge,
        ink: p.color(0.22),
      });
      for (const side of [0, 1]) {
        for (let i = 0; i < 7; i++) {
          const u = 0.085 + i * 0.03;
          const v = 1 - 1.13 * u;
          const dir = side ? -1 : 1;
          p.line(
            at(side + dir * u, v + 0.025),
            at(side + dir * (u + 0.038), v + 0.074),
            { stroke: s * 0.54, ink: p.color(0.55) },
          );
        }
      }
      p.path([at(0, 0), at(0.5, tip), at(1, 0)], edge);
      p.path([at(0.36, 0.71), at(0.36, 0.74), at(0.64, 0.74), at(0.64, 0.71)], {
        stroke: s * 1.3,
        ink: p.color(0.5),
      });
    },
  },
  {
    id: "pg-craft-accordion-map",
    name: "Concertina pocket map",
    ja: "蛇腹地図の山と谷",
    kind: "box",
    palette: "Iris",
    count: 12,
    useEn:
      "Lay out a pocket map. Drag a strip and increase Count for narrower panels. Match the alternating folds to the end view below.",
    useJa:
      "携帯地図の折り図。帯を引き、本数を増やすと面が細くなります。交互の山谷を右下の端面図と照合できます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = 3 + Math.floor(g.count / 3);
      const s = Math.min(6, (w / n) * 0.13, h * 0.016);
      const pt = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      p.rect({ x, y, width: w, height: h * 0.65 }, { stroke: s });
      const profile = [];
      for (let i = 0; i <= n; i++) {
        const peak = i % 2;
        profile.push(pt(0.63 + (i * 0.37) / n, peak ? 0.8 : 1));
        if (!i || i === n) continue;
        const ink = p.color(peak ? 0.3 : 0.78);
        const u = i / n;
        const parts = peak ? 4 : 8;
        for (let j = 0; j < parts; j++)
          p.line(
            pt(u, (0.65 * (j + 0.16)) / parts),
            pt(u, (0.65 * (j + 0.84)) / parts),
            { stroke: s * 0.72, ink },
          );
        const v = peak ? -0.065 : 0.065;
        p.path(
          [
            pt(u - 0.25 / n, 0.325 - v),
            pt(u, 0.325 + v),
            pt(u + 0.25 / n, 0.325 - v),
          ],
          { stroke: s, ink },
        );
      }
      p.path(profile, { stroke: s, ink: p.color(0.98) });
    },
  },
  {
    id: "pg-craft-paper-lantern",
    name: "Lantern slit guide",
    ja: "提灯の切り込みと持ち手",
    kind: "box",
    palette: "Citrus",
    count: 14,
    useEn:
      "Sketch a paper lantern. Drag the sheet and increase Count for closer cuts across the fold. Keep both rim bands intact and the handle separate.",
    useJa:
      "紙提灯の切り図。枠を引き、本数を増やすと折山をまたぐ切り込みが密になります。両端に口輪を残し、持ち手は別に配置します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = g.count;
      const s = Math.min(6, (w / (n + 1)) * 0.38, h * 0.016);
      const pt = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      p.rect({ x, y, width: w, height: h * 0.76 }, { stroke: s });
      for (const v of [0.09, 0.67])
        p.line(pt(0, v), pt(1, v), { stroke: s * 0.65, ink: p.color(0.36) });
      for (let i = 0; i <= n; i++) {
        p.line(pt((i + 0.17) / (n + 1), 0.38), pt((i + 0.83) / (n + 1), 0.38), {
          stroke: s * 0.8,
          ink: p.color(0.94),
        });
        if (i)
          p.line(pt(i / (n + 1), 0.125), pt(i / (n + 1), 0.635), {
            stroke: s,
            ink: p.color(0.58),
          });
      }
      p.rect(
        { x: x + 0.1 * w, y: y + 0.87 * h, width: 0.8 * w, height: 0.13 * h },
        { stroke: s, radius: h * 0.06 },
      );
      for (const u of [0.16, 0.84])
        p.circle(pt(u, 0.935), Math.min(w * 0.024, h * 0.026), {
          stroke: s * 0.72,
          ink: p.color(0.4),
        });
    },
  },
  {
    id: "pg-craft-pinwheel-cut",
    name: "Four-blade pinwheel",
    ja: "四枚羽根の風車",
    kind: "box",
    palette: "Iris",
    count: 18,
    useEn:
      "Plan a pinwheel. Drag the frame and raise Count to leave a larger uncut hub. Bring the four marked corners to the central pin.",
    useJa:
      "風車の切り図。枠を引き、本数を上げると中心の切り残しが広がります。穴のある四隅を中央の留め具に集めます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h);
      const origin = { x: x + w / 2, y: y + h / 2 };
      const gap = 0.15 + g.count * 0.005;
      p.rect(g.box, { stroke: s * 0.012 });
      for (let i = 0; i < 4; i++) {
        const a = i === 0 || i === 3 ? -1 : 1;
        const b = i < 2 ? -1 : 1;
        const corner = (u = 0, v = 0) => ({
          x: origin.x + (a * u * w) / 2,
          y: origin.y + (b * v * h) / 2,
        });
        p.line(corner(1, 1), corner(gap, gap), {
          stroke: s * 0.017,
          ink: p.color(0.59),
        });
        const hole = a === b ? corner(0.69, 0.87) : corner(0.87, 0.69);
        p.circle(hole, s * 0.026, { stroke: s * 0.012, ink: p.color(1) });
      }
      p.circle(origin, s * 0.065, { stroke: s * 0.014 });
      p.circle(origin, s * 0.028, { stroke: 0, fill: p.color(0.7) });
    },
  },
  {
    id: "pg-craft-pop-up-steps",
    name: "Pop-up stair card",
    ja: "飛び出す階段カード",
    kind: "box",
    palette: "Lagoon",
    count: 14,
    useEn:
      "Design a pop-up card. Drag a spread and raise Count to add steps. Cut each pair of solid slits and reverse the fold between them.",
    useJa:
      "立体カードの折り図。見開きを引き、本数を増やすと段が増えます。実線の切り込みを対で入れ、間の折りを反転します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = 2 + Math.floor(g.count / 6);
      const s = Math.min(7, (w / n) * 0.11, h * 0.016);
      const pt = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      p.rect(g.box, { stroke: s * 0.74 });
      let last = 0;
      for (let i = 0; i < n; i++) {
        const l = (i + 0.16) / n,
          r = (i + 0.84) / n;
        const rise = 0.17 + (0.22 * i) / (n - 1);
        const low = 0.5 + rise * 0.58,
          high = 0.5 - rise;
        p.line(pt(last, 0.5), pt(l, 0.5), {
          stroke: s * 0.8,
          ink: p.color(0.45),
        });
        last = r;
        for (const u of [l, r]) p.line(pt(u, high), pt(u, low), { stroke: s });
        for (const v of [high, low, low + high - 0.5]) {
          for (let j = 0; j < 4; j++) {
            const u = l + ((r - l) * j) / 4;
            p.line(pt(u, v), pt(u + (r - l) * 0.165, v), {
              stroke: s * 0.65,
              ink: p.color(v === low || v === high ? 0.8 : 0.32),
            });
          }
        }
      }
      p.line(pt(last, 0.5), pt(1, 0.5), {
        stroke: s * 0.8,
        ink: p.color(0.45),
      });
    },
  },
  {
    id: "pg-craft-seam-notches",
    name: "Seam matching notches",
    ja: "型紙の合印と布目",
    kind: "pen",
    palette: "Citrus",
    count: 9,
    useEn:
      "Mark a sewing pattern. Bend or close the seam to redistribute single and double V cuts by distance. The double arrow shows grain.",
    useJa:
      "型紙の合印図。縫い線を曲げたり閉じたりすると、弧長に合わせて一重と二重のV字が移ります。両矢印は布目です。",
    draw: function draw(p, g) {
      // Flatten the seam to measure distance, skipping zero-length chords.
      const start = g.points.at(0) ?? { x: 0, y: 0 };
      const samples = [{ x: start.x, y: start.y, d: 0 }];
      let last = samples[0] ?? { x: 0, y: 0, d: 0 };
      // Keep a bounded set of anchors on very long inputs.
      const points =
        g.points.length <= 192
          ? g.points
          : Array.from(
              { length: 192 },
              (_, i) =>
                g.points[Math.round((i * (g.points.length - 1)) / 191)] ??
                g.points.at(0) ?? { x: 0, y: 0 },
            );
      const pieces = points.length - (g.closed ? 0 : 1);
      const steps = Math.max(1, Math.min(48, Math.floor(384 / pieces)));
      for (const [i, a] of points.entries()) {
        if (i >= pieces) break;
        const b = points[i + 1] ?? start;
        for (let j = 1; j <= steps; j++) {
          const t = j / steps,
            u = 1 - t;
          const cubic = (x = 0, dx = 0, y = 0, dy = 0) =>
            u ** 3 * x + 3 * u * t * (u * (x + dx) + t * (y + dy)) + t ** 3 * y;
          const x = cubic(a.x, a.outDx, b.x, b.inDx);
          const y = cubic(a.y, a.outDy, b.y, b.inDy);
          const dist = Math.hypot(x - last.x, y - last.y);
          if (dist < 0.001) continue;
          last = { x, y, d: last.d + dist };
          samples.push(last);
        }
      }
      if (last.d < 0.01) {
        last = { x: start.x + 80, y: start.y, d: 80 };
        samples.push(last);
      }
      const length = last.d;
      const n = Math.min(9, 2 + Math.floor(g.count / 5));
      const size = Math.min(20, length / (n + 1) / 8);
      const path = [];
      let i = 0;
      const at = (d = 0, depth = 0) => {
        while (i + 1 < samples.length && (samples[i + 1]?.d ?? length) < d) i++;
        const a = samples[i] ?? last,
          b = samples[i + 1] ?? last;
        const span = b.d - a.d || 1;
        const dx = (b.x - a.x) / span,
          dy = (b.y - a.y) / span;
        return {
          x: a.x + dx * (d - a.d) - dy * depth,
          y: a.y + dy * (d - a.d) + dx * depth,
        };
      };
      let cursor = 0;
      for (let k = 1; k <= n; k++) {
        for (const offset of k % 2 ? [0] : [-1.45, 1.45]) {
          const d = (length * k) / (n + 1) + size * offset;
          while (
            cursor < samples.length &&
            (samples[cursor]?.d ?? length) < d - size
          ) {
            const a = samples[cursor++];
            if (a) path.push({ x: a.x, y: a.y });
          }
          path.push(at(d - size), at(d, 1.7 * size), at(d + size));
          while (
            cursor < samples.length &&
            (samples[cursor]?.d ?? length) <= d + size
          )
            cursor++;
        }
      }
      for (const a of samples.slice(cursor)) path.push({ x: a.x, y: a.y });
      if (g.closed && path.length > 2) path.pop();
      p.path(path, { closed: g.closed, stroke: Math.min(7, size * 0.46) });
      const left = Math.min(...path.map((a) => a.x));
      const right = Math.max(...path.map((a) => a.x));
      let x = (left + right) / 2;
      const y = Math.max(
        1.5 * size,
        (Math.min(...path.map((a) => a.y)) +
          Math.max(...path.map((a) => a.y))) /
          2 -
          5 * size,
      );
      // Center the grain line in the widest gap across this row.
      const cuts = [left, right];
      let prev = path.at(-1) ?? start;
      for (const [j, a] of path.entries()) {
        if ((j || g.closed) && prev.y > y !== a.y > y)
          cuts.push(prev.x + ((a.x - prev.x) * (y - prev.y)) / (a.y - prev.y));
        prev = a;
      }
      cuts.sort((a, b) => a - b);
      let gap = 0;
      for (const [j, u] of cuts.entries()) {
        const v = cuts[j + 1] ?? u;
        if (v - u > gap) {
          gap = v - u;
          x = (u + v) / 2;
        }
      }
      const arrow = { stroke: size * 0.27, ink: p.color(0.57) };
      p.line({ x: x - 6 * size, y }, { x: x + 6 * size, y }, arrow);
      for (const sign of [-1, 1]) {
        const u = x + sign * 4.6 * size;
        p.path(
          [
            { x: u, y: y - size },
            { x: x + sign * 6 * size, y },
            { x: u, y: y + size },
          ],
          arrow,
        );
      }
    },
  },
  {
    id: "pg-craft-bend-relief",
    name: "Round-ended bend reliefs",
    ja: "曲げ逃げの先丸溝",
    kind: "pen",
    palette: "Lagoon",
    count: 18,
    useEn:
      "Sketch relief slots along a bend. Drag the handles or close the path. Tighter turns deepen the round-ended slots on the inside.",
    useJa:
      "曲げ加工の模式図。ハンドルを引くか線を閉じると、曲がりの内側に先丸の逃げ溝が並び、急な部分ほど深くなります。",
    draw: function draw(p, g) {
      const first = g.points.at(0) ?? { x: 0, y: 0 };
      const guide = [{ x: first.x, y: first.y }];
      // Keep a bounded set of anchors on very long inputs.
      const points =
        g.points.length <= 192
          ? g.points
          : Array.from(
              { length: 192 },
              (_, i) =>
                g.points[Math.round((i * (g.points.length - 1)) / 191)] ??
                g.points.at(0) ?? { x: 0, y: 0 },
            );
      const pieces = points.length - (g.closed ? 0 : 1);
      const steps = Math.max(1, Math.min(24, Math.floor(240 / pieces)));
      let prev = first;
      for (const [i, a] of points.entries()) {
        if (i >= pieces) break;
        const b = points[i + 1] ?? first;
        if (!a.outDx && !a.outDy && !b.inDx && !b.inDy) {
          if (Math.hypot(b.x - prev.x, b.y - prev.y) >= 0.01) {
            guide.push({ x: b.x, y: b.y });
            prev = b;
          }
          continue;
        }
        for (let j = 1; j <= steps; j++) {
          const t = j / steps,
            u = 1 - t;
          const point = (v = 0, dv = 0, w = 0, dw = 0) =>
            u * u * (u * v + 3 * t * (v + dv)) +
            t * t * (t * w + 3 * u * (w + dw));
          const x = point(a.x, a.outDx, b.x, b.inDx);
          const y = point(a.y, a.outDy, b.y, b.inDy);
          if (Math.hypot(x - prev.x, y - prev.y) < 0.01) continue;
          prev = { x, y };
          guide.push(prev);
        }
      }
      if (guide.length === 1) guide.push({ x: first.x + 60, y: first.y });
      else if (g.closed && guide.length > 2) guide.pop();
      p.path(guide, { closed: g.closed, stroke: 5 });
      const stride = Math.max(1, Math.ceil(guide.length / (8 + g.count)));
      let previous = -stride,
        slots = 0;
      for (const [i, b] of guide.entries()) {
        if (!g.closed && (!i || i === guide.length - 1)) continue;
        const a = guide.at(i - 1) ?? first,
          c = guide[i + 1] ?? first;
        const u = b.x - a.x,
          v = b.y - a.y,
          w = c.x - b.x,
          z = c.y - b.y;
        const turn = Math.atan2(u * z - v * w, u * w + v * z);
        const before = Math.hypot(u, v),
          after = Math.hypot(w, z);
        if (!before || !after) continue;
        const across = u / before + w / after,
          along = v / before + z / after;
        const length = Math.hypot(across, along);
        if (length < 0.01 || Math.abs(turn) < 0.014) continue;
        if (i - previous < stride && Math.abs(turn) < 0.42) continue;
        previous = i;
        const tx = across / length,
          ty = along / length;
        const nx = -ty * Math.sign(turn),
          ny = tx * Math.sign(turn);
        const radius = Math.min(7, Math.min(before, after) * 0.28);
        const depth = 10 + (55 * Math.abs(turn)) / (0.45 + Math.abs(turn));
        const at = (side = 0, d = 0) => ({
          x: b.x + tx * side + nx * d,
          y: b.y + ty * side + ny * d,
        });
        const k = (4 * radius) / 3;
        p.path(
          [
            at(-radius, 0),
            { ...at(-radius, depth), outDx: nx * k, outDy: ny * k },
            { ...at(radius, depth), inDx: nx * k, inDy: ny * k },
            at(radius, 0),
          ],
          {
            stroke: radius * 0.7,
            ink: p.color(0.4 + Math.min(0.55, Math.abs(turn))),
          },
        );
        if (++slots === 72) break;
      }
    },
  },
  {
    id: "pg-craft-hinge-tabs",
    name: "Alternating hinge leaves",
    ja: "蝶番の筒節と通し軸",
    kind: "pair",
    palette: "Lagoon",
    count: 14,
    useEn:
      "Lay out a hinge. Pick leaves A then B to turn the pin across their centers. Raise Count to interleave more knuckles.",
    useJa:
      "蝶番の組立図。羽根をA、Bの順に選ぶと、中心を結ぶ線に直交する軸が立ちます。本数を上げると交互の筒節が増えます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const ax = a.x + a.width / 2,
        ay = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - ax,
        dy = b.y + b.height / 2 - ay;
      const dist = Math.hypot(dx, dy);
      const ux = dist < 0.001 ? 1 : dx / dist,
        uy = dist < 0.001 ? 0 : dy / dist;
      const at = (u = 0, v = 0) => ({
        x: ax + dx / 2 + u * ux - v * uy,
        y: ay + dy / 2 + u * uy + v * ux,
      });
      const span = Math.min(a.height, b.height) * 0.96;
      const n = 3 + 2 * Math.floor(g.count / 6),
        pitch = span / n;
      const r = Math.min(span * 0.09, pitch * 0.42);
      const s = Math.min(6, pitch * 0.19);
      for (const side of [-1, 1]) {
        const frame = side < 0 ? a : b;
        const outer =
          side *
          (2 * r +
            Math.min(frame.width * 0.7, dist * 0.36 + frame.width * 0.14));
        const inner = side * 1.7 * r;
        const ink = p.color(side < 0 ? 0 : 0.6);
        p.path(
          [
            at(inner, -span / 2),
            at(outer, -span / 2),
            at(outer, span / 2),
            at(inner, span / 2),
          ],
          { closed: true, ink, stroke: s },
        );
        for (const v of [-0.31, 0, 0.31])
          p.circle(
            at((outer + inner) / 2, v * span),
            Math.min(Math.abs(outer - inner) * 0.18, span * 0.062),
            { stroke: s, ink },
          );
      }
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const lo = (i + 0.06) * pitch - span / 2,
          hi = lo + 0.88 * pitch;
        const ink = p.color(side < 0 ? 0 : 0.6);
        const neck = side * 1.7 * r;
        p.path(
          [at(neck, lo), at(-side * r, lo), at(-side * r, hi), at(neck, hi)],
          { stroke: s, ink },
        );
        p.line(at(side * r, lo), at(side * r, hi), { stroke: s * 0.65, ink });
      }
      p.line(at(0, -0.62 * span), at(0, 0.62 * span), {
        stroke: s * 1.4,
        ink: p.color(0.27),
      });
      p.line(at(-1.25 * r, -0.62 * span), at(1.25 * r, -0.62 * span), {
        stroke: s * 2.1,
        ink: p.color(0.27),
      });
    },
  },
  {
    id: "pg-craft-dovetail",
    name: "Dovetail fitting pair",
    ja: "蟻継ぎの組み合わせ",
    kind: "pair",
    palette: "Citrus",
    count: 16,
    useEn:
      "Compare a joinery pair. Pick A for tails and B for sockets. Their centers set the fitting direction. Count changes both profiles together.",
    useJa:
      "組継ぎの模式図。Aを突起、Bを欠き込みとして選ぶと、両中心を結ぶ向きに並びます。本数で両側の蟻形が一緒に増減します。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const ax = a.x + a.width / 2,
        ay = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - ax,
        dy = b.y + b.height / 2 - ay;
      const distance = Math.hypot(dx, dy);
      const ux = distance < 0.001 ? 1 : dx / distance,
        uy = distance < 0.001 ? 0 : dy / distance;
      const span = Math.min(a.height, b.height);
      const n = 2 + Math.floor(g.count / 7);
      const pitch = span / n;
      const depth = Math.min(pitch * 0.8, a.width * 0.22, b.width * 0.22);
      const stroke = Math.min(7, pitch * 0.14);
      const gap =
        depth + Math.max(distance * 0.14, distance * 0.07 + 3 * stroke);
      const profiles = [];
      for (const side of [-1, 1]) {
        const frame = side < 0 ? a : b;
        const at = (u = 0, v = 0) => {
          const x = u + (side * gap - depth) / 2;
          return {
            x: ax + dx / 2 + x * ux - v * uy,
            y: ay + dy / 2 + x * uy + v * ux,
          };
        };
        const outer = side * frame.width * 0.67;
        const profile = [at(outer, -span / 2), at(0, -span / 2)];
        for (let i = 0; i < n; i++) {
          const v = pitch * (i + 0.5) - span / 2;
          profile.push(
            at(0, v - 0.19 * pitch),
            at(depth, v - 0.35 * pitch),
            at(depth, v + 0.35 * pitch),
            at(0, v + 0.19 * pitch),
          );
        }
        profile.push(at(0, span / 2), at(outer, span / 2));
        if (side > 0) profile.reverse();
        profiles.push(profile);
      }
      // Fit both pieces as one unit.
      const points = profiles.flat();
      const xs = points.map((q) => q.x),
        ys = points.map((q) => q.y);
      const left = Math.min(...xs),
        right = Math.max(...xs);
      const top = Math.min(...ys),
        bottom = Math.max(...ys);
      const width = right - left,
        height = bottom - top;
      const pad = Math.min(2 * stroke, g.width / 8, g.height / 8);
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / width,
        (g.height - 2 * pad) / height,
      );
      const shift = (lo = 0, hi = 0, limit = 0) =>
        Math.max(pad - lo * scale, Math.min(0, limit - pad - hi * scale));
      const moveX = shift(left, right, g.width);
      const moveY = shift(top, bottom, g.height);
      for (const [i, profile] of profiles.entries()) {
        p.path(
          profile.map((q) => ({
            x: q.x * scale + moveX,
            y: q.y * scale + moveY,
          })),
          {
            closed: true,
            stroke: stroke * scale,
            ink: p.color(i ? 0.56 : 0),
          },
        );
      }
    },
  },
] satisfies readonly Work[];
