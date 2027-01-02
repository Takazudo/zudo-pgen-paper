import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-layout-book-gutter",
    name: "Facing pages with a binding margin",
    ja: "綴じ代を取った見開き",
    kind: "box",
    palette: "Lagoon",
    count: 10,
    useEn:
      "Book designers can drag a spread to mirror the running heads and folios. Change Count to widen the gutter.",
    useJa:
      "書籍の組版で見開きをドラッグすると、柱とノンブルが左右対称に並びます。本数を増やすと綴じ代が広がります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const stroke = Math.min(w, h) * 0.009;
      const inner = 0.08 + g.count * 0.0015;
      for (const side of [0, 1]) {
        const start = side ? 0.5 + inner : 0.045;
        const span = 0.455 - inner;
        const block = (left = 0, top = 0, width = 1, height = 1) => ({
          x: x + w * (side ? 1 - left - width : left),
          y: y + h * top,
          width: w * width,
          height: h * height,
        });
        p.rect(block(0, 0, 0.49, 1), { stroke, ink: p.color(0.65) });
        p.rect(block(0.045, 0.06, 0.16, 0.048), {
          stroke,
          fill: p.color(0.55),
        });
        p.rect(block(0.045, 0.9, 0.044, 0.05), { stroke });
        p.rect(block(0.045, 0.16, span, 0.68), { stroke, ink: p.color(0.25) });
        const left = x + w * start;
        if (!side) {
          p.rect(
            {
              x: left + 0.025 * w,
              y: y + 0.21 * h,
              width: (span - 0.05) * w,
              height: 0.25 * h,
            },
            { fill: p.color(0.7), stroke: 0 },
          );
        }
        for (let i = side ? 0 : 5; i < 10; i++) {
          const row = y + h * (0.22 + 0.062 * i);
          p.line(
            { x: left + 0.025 * w, y: row },
            { x: left + w * (span - 0.025) * (i % 5 === 4 ? 0.64 : 1), y: row },
            { stroke: stroke * 1.35, ink: p.color(0.1) },
          );
        }
      }
    },
  },
  {
    id: "pg-layout-story-beats",
    name: "Five-shot storyboard",
    ja: "緩急をつける5カットの絵コンテ",
    kind: "box",
    palette: "Iris",
    count: 5,
    useEn:
      "Directors can drag the board to resize a wide opening, three quick cuts and a longer finale, each with a note strip.",
    useJa:
      "演出用に枠をドラッグすると、導入、短い3カット、大きな結末が注記欄とともに伸縮します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const stroke = Math.min(w, h) * 0.009;
      for (let i = 0; i < 5; i++) {
        const cut = i > 0 && i < 4;
        const left = cut ? (i - 1) * 0.345 : 0;
        const top = i === 0 ? 0 : cut ? 0.315 : 0.59;
        const width = cut ? 0.31 : 1;
        const height = i === 0 ? 0.205 : cut ? 0.165 : 0.33;
        const at = (u = 0, v = 0) => ({
          x: x + w * (left + width * u),
          y: y + h * (top + height * v),
        });
        const ink = p.color(i / 4);
        p.rect(
          { ...at(), width: w * width, height: h * height },
          { stroke, ink },
        );
        p.rect(
          {
            ...at(0, 1 + 0.025 / height),
            width: w * width * 0.52,
            height: 0.05 * h,
          },
          { stroke: stroke * 0.8, ink },
        );
        const r = Math.min(w * width, h * height);
        p.circle(
          at(
            cut ? 0.12 + 0.19 * i : i === 0 ? 0.18 : 0.84,
            cut ? (i === 2 ? 0.28 : 0.64) : 0.42,
          ),
          Math.min(w * width * 0.13, r * (i === 4 ? 0.3 : 0.16)),
          { stroke: 0, fill: ink },
        );
        if (!cut)
          p.path(
            [
              at(0.03, 0.8),
              at(0.33, 0.47),
              at(0.49, 0.71),
              at(0.62, 0.49),
              at(0.76, 0.8),
            ],
            { stroke, ink },
          );
      }
    },
  },
  {
    id: "pg-layout-photo-contact",
    name: "Contact sheet with a crop pick",
    ja: "一コマを選ぶコンタクトシート",
    kind: "box",
    palette: "Citrus",
    count: 5,
    useEn:
      "Photo editors can drag out two film strips. Change Count to move the ring and crop corners to another frame.",
    useJa:
      "写真選びの台紙をドラッグしてフィルムを2段に並べます。本数を変えると選択環と切り出し角が別のコマへ移ります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const stroke = Math.min(w, h) * 0.009;
      const pick = (g.count - 1) % 6;
      for (const row of [0, 0.54]) {
        p.rect(
          { x, y: y + h * row, width: w, height: h * 0.46 },
          { stroke, ink: p.color(0.4) },
        );
        for (let j = 0; j < 15; j++) {
          for (const v of [0.035, 0.39]) {
            p.rect(
              {
                x: x + w * (0.026 + j * 0.065),
                y: y + (row + v) * h,
                width: w * 0.038,
                height: h * 0.035,
              },
              { stroke: 0, fill: p.color(0.26), radius: stroke * 0.7 },
            );
          }
        }
      }
      for (let i = 0; i < 6; i++) {
        const cx = x + w * (0.18 + (i % 3) * 0.32);
        const cy = y + h * (0.23 + Math.floor(i / 3) * 0.54);
        const at = (a = 0, b = 0) => ({ x: cx + a * w, y: cy + b * h });
        p.rect(
          { ...at(-0.145, -0.128), width: 0.29 * w, height: 0.256 * h },
          { stroke, ink: p.color(0.8) },
        );
        if (i !== pick) continue;
        for (const a of [-1, 1]) {
          for (const b of [-1, 1]) {
            p.path(
              [
                at(0.044 * a, 0.072 * b),
                at(0.086 * a, 0.072 * b),
                at(0.086 * a, 0.028 * b),
              ],
              { stroke, ink: p.color(0.1) },
            );
          }
        }
        // A tilted ellipse, with handles relative to the four compass points.
        const u = 0.15 * w,
          v = -0.058 * h,
          s = 0.033 * w,
          t = 0.134 * h;
        p.path(
          [
            {
              x: cx + u,
              y: cy + v,
              outDx: s * 0.552,
              outDy: t * 0.552,
              inDx: -s * 0.552,
              inDy: -t * 0.552,
            },
            {
              x: cx + s,
              y: cy + t,
              outDx: -u * 0.552,
              outDy: -v * 0.552,
              inDx: u * 0.552,
              inDy: v * 0.552,
            },
            {
              x: cx - u,
              y: cy - v,
              outDx: -s * 0.552,
              outDy: -t * 0.552,
              inDx: s * 0.552,
              inDy: t * 0.552,
            },
            {
              x: cx - s,
              y: cy - t,
              outDx: u * 0.552,
              outDy: v * 0.552,
              inDx: -u * 0.552,
              inDy: -v * 0.552,
            },
          ],
          { closed: true, stroke: stroke * 2, ink: p.color(0.65) },
        );
      }
    },
  },
  {
    id: "pg-layout-ticket-tear",
    name: "Admission ticket and matching stub",
    ja: "照合印のある半券つき入場券",
    kind: "box",
    palette: "Citrus",
    count: 12,
    useEn:
      "Box office staff can drag a ticket to fit its stub. Change Count to space the perforations between the margins.",
    useJa:
      "受付用の入場券をドラッグすると半券も伸縮します。本数で上下の余白を残したままミシン目の間隔を調整できます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const stroke = Math.min(w, h) * 0.011;
      const at = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      p.path(
        [
          at(0, 0.11),
          at(1, 0.11),
          { ...at(1, 0.39), outDx: -0.11 * w },
          { ...at(1, 0.61), inDx: -0.11 * w },
          at(1, 0.89),
          at(0, 0.89),
          { ...at(0, 0.61), outDx: 0.11 * w },
          { ...at(0, 0.39), inDx: 0.11 * w },
        ],
        { closed: true, stroke, ink: p.color(0.2) },
      );
      const n = Math.min(g.count, 24);
      for (let i = 0; i < n; i++) {
        p.line(
          at(0.69, 0.17 + (0.66 * i) / n),
          at(0.69, 0.17 + (0.66 * (i + 0.55)) / n),
          { stroke: stroke * 0.8 },
        );
      }
      for (const u of [0.6, 0.78]) {
        p.path(
          [at(u, 0.415), at(u + 0.05, 0.5), at(u, 0.585), at(u - 0.05, 0.5)],
          { closed: true, stroke, ink: p.color(0.6) },
        );
        p.circle(at(u, 0.5), Math.min(w, h) * 0.019, {
          fill: p.color(0.22),
          stroke: 0,
        });
      }
      p.rect(
        { ...at(0.13, 0.23), width: 0.34 * w, height: 0.12 * h },
        { stroke: 0, fill: p.color(0.6) },
      );
      for (let i = 0; i < 3; i++)
        p.line(
          at(0.13, 0.45 + 0.08 * i),
          at(i === 2 ? 0.3 : 0.47, 0.45 + 0.08 * i),
          { stroke, ink: p.color(0.15) },
        );
      for (let i = 0; i < 20; i++)
        p.line(at(0.13 + 0.018 * i, 0.71), at(0.13 + 0.018 * i, 0.8), {
          stroke: stroke * (i % 3 === 0 ? 1.5 : 0.6),
          ink: p.color(0.38),
        });
      for (const v of [0.23, 0.69])
        p.rect(
          { ...at(0.74, v), width: 0.18 * w, height: 0.08 * h },
          { stroke: stroke * 0.85, ink: p.color(0.25) },
        );
    },
  },
  {
    id: "pg-layout-radial-menu",
    name: "Half-dial selector",
    ja: "指針で選ぶ半円メニュー",
    kind: "box",
    palette: "Lagoon",
    count: 5,
    useEn:
      "Interface designers can drag to size a seven-way menu. Change Count to point to the next sector.",
    useJa:
      "操作画面の試作で枠をドラッグすると7区画の扇が伸縮します。本数を変えると指針が隣の区画へ進みます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const r = Math.min(w * 0.49, h * 0.83);
      const center = { x: x + w / 2, y: y + h / 2 + r * 0.42 };
      const step = Math.PI / 7;
      const polar = (slot = 0, length = 1) => ({
        x: center.x - r * length * Math.cos(slot * step),
        y: center.y - r * length * Math.sin(slot * step),
      });
      const selected = (g.count - 1) % 7;
      for (let i = 0; i < 7; i++) {
        const a = i + 0.055,
          b = i + 0.945;
        const ink = p.color(i / 7);
        p.path([polar(a, 0.49), polar(a), polar(b), polar(b, 0.49)], {
          stroke: r * 0.017,
          closed: true,
          ink,
        });
        p.line(polar(i + 0.5, 0.88), polar(i + 0.5, 0.94), {
          stroke: r * 0.025,
          ink,
        });
      }
      const aim = selected + 0.5;
      p.path(
        [polar(aim - 0.9, 0.14), polar(aim, 0.8), polar(aim + 0.9, 0.14)],
        { closed: true, fill: p.color(0.08), stroke: 0 },
      );
      p.circle(center, r * 0.107, { stroke: r * 0.027, ink: p.color(0.25) });
      p.circle(center, r * 0.044, { fill: p.color(0.35), stroke: 0 });
    },
  },
  {
    id: "pg-layout-shelf-tags",
    name: "Mixed shelf tag sheet",
    ja: "大小の折り返し棚札",
    kind: "box",
    palette: "Iris",
    count: 3,
    useEn:
      "Shop staff can drag a sheet to fit mixed tag sizes. Change Count to pack more rows with separate folds and hanging holes.",
    useJa:
      "売り場用の台紙をドラッグして大小の棚札を割り付けます。本数で段を増やすと、折線と吊り穴も段の高さに合わせて縮みます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const rows = Math.min(g.count, 6);
      const pitch = h / rows;
      const unit = Math.min(pitch, w * 0.23);
      for (let i = 0; i < rows; i++) {
        let start = 0;
        for (const span of i % 2 ? [0.28, 0.44, 0.28] : [0.62, 0.38]) {
          const left = x + (start + 0.014) * w;
          const top = y + (i + 0.06) * pitch;
          const width = w * (span - 0.028),
            height = pitch * 0.88;
          const at = (u = 0, v = 0) => ({
            x: left + u * width,
            y: top + v * height,
          });
          const ink = p.color(span > 0.4 ? 0.04 : 0.74);
          p.path(
            [at(0.09), at(0.91), at(1, 0.18), at(1, 1), at(0, 1), at(0, 0.18)],
            { closed: true, stroke: unit * 0.032, ink },
          );
          p.line(at(0, 0.38), at(1, 0.38), { ink, stroke: unit * 0.021 });
          p.circle(at(0.5, 0.19), unit * 0.078, { ink, stroke: unit * 0.026 });
          p.rect(
            { ...at(0.09, 0.56), width: width * 0.13, height: height * 0.25 },
            { stroke: 0, fill: ink },
          );
          p.line(at(0.31, 0.69), at(0.87, 0.69), { stroke: unit * 0.039, ink });
          start += span;
        }
      }
    },
  },
  {
    id: "pg-layout-margin-index",
    name: "Chapter tabs on a curved edge",
    ja: "原稿の縁に沿う章索引",
    kind: "pen",
    palette: "Lagoon",
    count: 14,
    useEn:
      "Editors can trace a page edge to place index tabs. Bend the handles to thin the tabs at tight turns, or close the outline to put tabs outside.",
    useJa:
      "編集用に原稿の縁をなぞると章のタブが並びます。ハンドルで急な曲がりを作ると間引かれ、閉じると外側に付きます。",
    draw: function draw(p, g) {
      // Keep room for the tabs even on dense manuscripts.
      const stride = Math.ceil(g.points.length / 128);
      const edge = g.points.filter(
        (_, i) => i % stride === 0 || i === g.points.length - 1,
      );
      p.path(edge, { closed: g.closed, stroke: 6 });
      const n = edge.length - (g.closed ? 0 : 1);
      const steps = Math.max(1, Math.ceil(Math.min(36, g.count) / n));
      const slots = [];
      let area = 0;
      for (const [i, a] of edge.entries()) {
        if (i === n) break;
        const b = edge[(i + 1) % edge.length] ?? a;
        const sample = (t = 0) => {
          const s = 1 - t;
          const u = s * s * (1 + 2 * t),
            v = t * t * (1 + 2 * s);
          return {
            x:
              u * a.x +
              v * b.x +
              3 * t * s * (s * (a.outDx ?? 0) + t * (b.inDx ?? 0)),
            y:
              u * a.y +
              v * b.y +
              3 * t * s * (s * (a.outDy ?? 0) + t * (b.inDy ?? 0)),
          };
        };
        for (let j = 0; j < steps; j++) {
          const left = sample(j / steps),
            right = sample((j + 1) / steps);
          const mid = sample((j + 0.5) / steps);
          area +=
            left.x * mid.y - mid.x * left.y + mid.x * right.y - right.x * mid.y;
          slots.push({ left, mid, right });
        }
      }
      const side = g.closed && area < 0 ? -1 : 1;
      const used = [];
      slot: for (const { left, mid, right } of slots) {
        if (used.length >= 36) break;
        const dx = right.x - left.x,
          dy = right.y - left.y;
        const length = Math.hypot(dx, dy);
        if (length < 18) continue;
        const tx = dx / length,
          ty = dy / length;
        const bend = Math.abs((mid.x - left.x) * ty - (mid.y - left.y) * tx);
        if (bend > length * 0.045) continue;
        const scale = Math.min(34, length * 0.31);
        const at = (u = 0, v = 0) => ({
          x: mid.x + scale * (tx * u + side * ty * v),
          y: mid.y + scale * (ty * u - side * tx * v),
        });
        const tip = at(0, 2);
        if (
          tip.x < 12 ||
          tip.x > g.width - 12 ||
          tip.y < 12 ||
          tip.y > g.height - 12
        )
          continue;
        for (const q of used)
          if (Math.hypot(q.x - mid.x, q.y - mid.y) < 2.25 * scale)
            continue slot;
        const ink = p.color(0.25 + (0.7 * used.length) / slots.length);
        p.path([at(-1), at(-1, 1.35), tip, at(1, 1.35), at(1)], {
          closed: true,
          stroke: scale * 0.16,
          ink,
        });
        p.line(at(-0.52, 0.73), at(0.52, 0.73), { stroke: scale * 0.19, ink });
        used.push(mid);
      }
      if (!used.length) {
        const { x, y } = edge[0] ?? { x: 0, y: 0 };
        p.path(
          [
            { x: x - 8, y },
            { x: x - 8, y: y - 12 },
            { x, y: y - 18 },
            { x: x + 8, y: y - 12 },
            { x: x + 8, y },
          ],
          { closed: true, stroke: 3 },
        );
      }
    },
  },
  {
    id: "pg-layout-caption-river",
    name: "Alternating margin notes",
    ja: "曲線の両側に置く割注",
    kind: "pen",
    palette: "Iris",
    count: 10,
    useEn:
      "Annotators can draw a route and drag its handles. Leaders follow the curve while the note panels stay level on alternating sides.",
    useJa:
      "校正用に曲線を引き、ハンドルを動かすと引出線の起点が移ります。左右交互の注釈台は水平を保ちます。",
    draw: function draw(p, g) {
      const stride = Math.ceil(g.points.length / 128);
      const route = g.points.filter(
        (_, i) => i % stride === 0 || i === g.points.length - 1,
      );
      p.path(route, { closed: g.closed, stroke: 7, ink: p.color(0.15) });
      const n = route.length - (g.closed ? 0 : 1);
      const notes = Math.min(24, g.count);
      const panels = [];
      let side = -1;
      note: for (let i = 0; i < notes; i++) {
        const step = ((i + 0.5) * n) / notes;
        const j = Math.floor(step),
          t = step - j,
          s = 1 - t;
        const a = route[j],
          b = route[(j + 1) % route.length];
        if (!a || !b) continue;
        const cubic = (start = 0, end = 0, out = 0, into = 0) => {
          const c = start + out,
            d = end + into;
          const u = s * s * start + 2 * s * t * c + t * t * d;
          const v = s * s * c + 2 * s * t * d + t * t * end;
          return { value: s * u + t * v, slope: v - u };
        };
        const X = cubic(a.x, b.x, a.outDx, b.inDx),
          Y = cubic(a.y, b.y, a.outDy, b.inDy);
        const anchor = { x: X.value, y: Y.value };
        const length = Math.hypot(X.slope, Y.slope);
        const tx = length < 0.001 ? 1 : X.slope / length,
          ty = length < 0.001 ? 0 : Y.slope / length;
        if (
          !panels.length &&
          (anchor.x + ty * 105 < 70 ||
            anchor.x + ty * 105 > g.width - 70 ||
            anchor.y - tx * 78 < 32 ||
            anchor.y - tx * 78 > g.height - 32)
        )
          side = 1;
        const nx = -ty * side,
          ny = tx * side;
        const cx = anchor.x + nx * 105,
          cy = anchor.y + ny * 78;
        if (
          panels.length &&
          (cx < 70 || cx > g.width - 70 || cy < 32 || cy > g.height - 32)
        )
          continue;
        for (const q of panels)
          if (Math.abs(q.x - cx) < 146 && Math.abs(q.y - cy) < 64)
            continue note;
        const ink = p.color(side > 0 ? 0.68 : 0.98);
        const span = Math.max(Math.abs(nx * 105) / 60, Math.abs(ny * 78) / 24);
        p.line(
          anchor,
          { x: cx - (nx * 105) / span, y: cy - (ny * 78) / span },
          { stroke: 3, ink },
        );
        p.circle(anchor, 8, { stroke: 0, fill: ink });
        p.rect(
          { x: cx - 60, y: cy - 24, width: 120, height: 48 },
          { stroke: 4, ink },
        );
        p.line(
          { x: cx - 43, y: cy },
          { x: cx + 18, y: cy },
          { stroke: 6, ink },
        );
        panels.push({ x: cx, y: cy });
        side = -side;
      }
    },
  },
  {
    id: "pg-layout-spread-bleed",
    name: "Trim lines and outer crop marks",
    ja: "外トンボと見開きの仕上がり線",
    kind: "pair",
    palette: "Lagoon",
    count: 8,
    useEn:
      "Print designers can select two page layers. Each keeps its own trim line while crop marks move outside the combined bounds.",
    useJa:
      "印刷レイアウトの検討用に2ページのレイヤーを選ぶと、仕上がり線は各枠の内側に、トンボは両方を囲む位置に移ります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const left = Math.min(a.x, b.x),
        top = Math.min(a.y, b.y);
      const right = Math.max(a.x + a.width, b.x + b.width),
        bottom = Math.max(a.y + a.height, b.y + b.height);
      const size = Math.min(40, (right - left) * 0.08, (bottom - top) * 0.08);
      const stroke = size * 0.12;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const x = sx < 0 ? left : right,
            y = sy < 0 ? top : bottom;
          for (const offset of [0, 0.31]) {
            const at = (u = 0, v = 0) => ({
              x: x + sx * u * size,
              y: y + sy * v * size,
            });
            p.line(at(0.48, offset), at(1.32, offset), { stroke });
            p.line(at(offset, 0.48), at(offset, 1.32), { stroke });
          }
        }
      }
      for (const [i, box] of g.targets.entries()) {
        const ink = p.color(i ? 0.76 : 0.3);
        const gap = Math.min(box.width, box.height) * (0.04 + 0.003 * g.count);
        const trim = {
          x: box.x + gap,
          y: box.y + gap,
          width: box.width - 2 * gap,
          height: box.height - 2 * gap,
        };
        p.rect(box, { stroke: stroke * 0.68, ink });
        p.rect(trim, { stroke: stroke * 1.45, ink });
        const x = i ? trim.x + trim.width - gap : trim.x;
        p.rect(
          {
            x,
            y: trim.y + trim.height * 0.12,
            width: gap,
            height: trim.height * 0.24,
          },
          { stroke: 0, fill: ink },
        );
      }
    },
  },
  {
    id: "pg-layout-detail-loupe",
    name: "Detail callout with tangent guides",
    ja: "接線で結ぶ部分拡大図",
    kind: "pair",
    palette: "Iris",
    count: 3,
    useEn:
      "Illustrators can select a source layer, then a detail layer. The three contours enlarge in the second frame and two tangents follow the circles.",
    useJa:
      "図版の原図と拡大先を順に選ぶと、丸で囲んだ三段の輪郭が2枠目に拡大され、2本の接線が向きを変えます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const source = { x: a.x + a.width * 0.32, y: a.y + a.height * 0.5 };
      const detail = { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
      const unit = Math.min(a.width, a.height, b.width, b.height);
      // Move the sample inside A when the circles would otherwise coincide.
      if (Math.hypot(detail.x - source.x, detail.y - source.y) < unit * 0.2)
        source.x = a.x + a.width * 0.74;
      const dx = detail.x - source.x,
        dy = detail.y - source.y;
      const d = Math.hypot(dx, dy);
      const small = Math.min(unit * 0.17, d * 0.24);
      const large = small * 2.5;
      const projection = (small - large) / d;
      const cross = Math.sqrt(1 - projection * projection);
      p.rect(a, { stroke: small * 0.073, ink: p.color(0.3) });
      for (const sign of [-1, 1]) {
        const nx = (dx * projection - sign * dy * cross) / d;
        const ny = (dy * projection + sign * dx * cross) / d;
        p.line(
          { x: source.x + small * nx, y: source.y + small * ny },
          { x: detail.x + large * nx, y: detail.y + large * ny },
          { stroke: small * 0.083, ink: p.color(0.9) },
        );
      }
      for (const { center, r } of [
        { center: source, r: small },
        { center: detail, r: large },
      ]) {
        p.circle(center, r, { stroke: r * 0.055, ink: p.color(0.05) });
        for (let i = 0; i < 3; i++) {
          const at = (u = 0, v = 0) => ({
            x: center.x + r * u,
            y: center.y + r * (v + 0.28 * i),
          });
          p.path(
            [
              at(-0.65, -0.18),
              at(-0.25, -0.52),
              at(0.08, -0.32),
              at(0.37, -0.48),
              at(0.66, -0.2),
            ],
            {
              ink: p.color(0.35 + i * 0.31),
              stroke: r * 0.103,
              lineJoin: "round",
            },
          );
        }
      }
    },
  },
] satisfies readonly Work[];
