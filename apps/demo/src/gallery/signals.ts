import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-signals-sample-hold",
    name: "Sample and hold",
    ja: "標本値の保持",
    kind: "box",
    palette: "Lagoon",
    count: 12,
    useEn:
      "For a sampling lesson, drag a box for a test sine wave. Increase Count to shorten each horizontal hold between dots.",
    useJa:
      "標本化の授業用。枠を描くと合成正弦波が広がり、本数を増やすと各標本点からの水平な保持区間が短くなります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = g.count;
      const s = Math.min(w, h) / 100;
      const phase = 3 * Math.PI;
      const sample = (t = 0) => ({
        x: x + w * t,
        y: y + h * (0.5 - 0.39 * Math.sin(t * phase)),
      });
      const curve = [];
      for (let i = 0; i <= 24; i++) {
        const rise = (-0.39 * h * phase * Math.cos((i * phase) / 24)) / 72;
        curve.push({
          ...sample(i / 24),
          inDx: -w / 72,
          inDy: -rise,
          outDx: w / 72,
          outDy: rise,
        });
      }
      p.line(
        { x, y: y + h / 2 },
        { x: x + w, y: y + h / 2 },
        { stroke: s * 1.5, ink: p.color(0.8) },
      );
      p.path(curve, { ink: p.color(0.35), stroke: s * 1.8 });
      const steps = [];
      for (let i = 0; i < n; i++) {
        const a = sample(i / n);
        steps.push(a, { x: x + (w * (i + 1)) / n, y: a.y });
      }
      p.polyline(steps, {
        stroke: Math.min(s * 2.2, (w / n) * 0.32),
        lineJoin: "round",
      });
      for (let i = 0; i < n; i++) {
        p.circle(sample(i / n), Math.min(s * 2.2, (w / n) * 0.32), {
          fill: p.color(0),
          stroke: 0,
        });
      }
    },
  },
  {
    id: "pg-signals-binary-pulses",
    name: "One byte, two line codes",
    ja: "1バイトを2方式で符号化",
    kind: "box",
    palette: "Iris",
    count: 8,
    useEn:
      "For coding lessons, widen the box to stretch the bit cells of 10110010. A high level above maps to a rising mid-bit edge below.",
    useJa:
      "符号化の教材。枠を広げて例題10110010の各ビットを伸ばします。上段の高レベルが下段の中央の立ち上がりに対応します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const bits = "10110010";
      const cell = w / bits.length;
      const s = Math.min(w, h) / 100;
      const level = [],
        mid = [];
      for (let i = 0; i <= bits.length; i++) {
        const left = x + i * cell;
        p.line(
          { x: left, y },
          { x: left, y: y + h },
          { ink: p.color(0.34), stroke: s * 1.5 },
        );
        if (i === bits.length) break;
        const bit = Number(bits[i]);
        const top = y + h * (0.36 - 0.28 * bit);
        const start = y + h * (0.64 + 0.28 * bit);
        const end = y + h * (0.92 - 0.28 * bit);
        level.push({ x: left, y: top }, { x: left + cell, y: top });
        mid.push(
          { x: left, y: start },
          { x: left + cell / 2, y: start },
          { x: left + cell / 2, y: end },
          { x: left + cell, y: end },
        );
        p.circle({ x: left + cell / 2, y: y + h * 0.5 }, s * 2.4, {
          stroke: s * 1.4,
          fill: bit ? p.color(0) : null,
        });
      }
      p.polyline(level, { ink: p.color(0), stroke: s * 2 });
      p.polyline(mid, { ink: p.color(1), stroke: s * 2 });
    },
  },
  {
    id: "pg-signals-filter-knee",
    name: "Low-pass corner",
    ja: "低域通過フィルターの折点",
    kind: "box",
    palette: "Citrus",
    count: 3,
    useEn:
      "For a filter lesson, widen the plot to spread three log decades. The bracket ends where the model starts losing 20 dB per decade.",
    useJa:
      "フィルターの教材。枠を広げて対数軸の3桁を展開します。括弧の端から周波数が10倍になるごとに20 dB下がる模式図です。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h) / 100;
      const at = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      const corner = 0.5;
      p.polyline([at(0, 0.19), at(0, 0.9), at(1, 0.9)], { stroke: s * 1.6 });
      for (let decade = 0; decade < 3; decade++) {
        for (let m = 1; m < 10; m++) {
          const u = (decade + Math.log10(m)) / 3;
          p.line(at(u, 0.9), at(u, m === 1 ? 1 : m === 5 ? 0.97 : 0.94), {
            stroke: s * (m === 1 ? 2 : 1.5),
          });
        }
      }
      p.line(at(1, 0.9), at(1, 1), { stroke: s * 2 });
      p.polyline(
        [at(0, 0.11), at(0, 0.05), at(corner, 0.05), at(corner, 0.11)],
        { stroke: s * 1.7, ink: p.color(0.35) },
      );
      p.line(at(corner, 0.11), at(corner, 0.9), {
        stroke: s * 1.5,
        ink: p.color(0.35),
      });
      p.polyline([at(0, 0.24), at(corner, 0.24), at(1, 0.84)], {
        stroke: s * 2.3,
        ink: p.color(0.68),
      });
      p.circle(at(corner, 0.24), s * 2.6, { stroke: 0, fill: p.color(0) });
    },
  },
  {
    id: "pg-signals-vector-sum",
    name: "Parallelogram of forces",
    ja: "力の平行四辺形",
    kind: "box",
    palette: "Lagoon",
    count: 2,
    useEn:
      "For mechanics students, make the box taller to increase both vertical components. The thick resultant reaches the opposite corner of the model.",
    useJa:
      "力学の作図練習。枠を縦に伸ばすと2力の鉛直成分が増し、太い合力の矢が模式図の対角に届きます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h) / 100;
      const o = { x: x + 0.06 * w, y: y + 0.92 * h };
      const a = { x: o.x + 0.63 * w, y: o.y - 0.18 * h };
      const b = { x: o.x + 0.22 * w, y: o.y - 0.68 * h };
      const sum = { x: a.x + b.x - o.x, y: a.y + b.y - o.y };
      const foot = { x: sum.x, y: o.y };
      p.polyline([o, foot, sum], { stroke: s * 1.5 });
      p.polyline(
        [
          { x: foot.x - 5 * s, y: foot.y },
          { x: foot.x - 5 * s, y: foot.y - 5 * s },
          { x: foot.x, y: foot.y - 5 * s },
        ],
        { stroke: s * 1.5 },
      );
      p.polyline([a, sum, b], { stroke: s * 1.5, ink: p.color(0.6) });
      for (const [i, tip] of [a, b, sum].entries()) {
        const angle = Math.atan2(tip.y - o.y, tip.x - o.x);
        const dx = Math.cos(angle) * s,
          dy = Math.sin(angle) * s;
        const ink = p.color([0.32, 0.68, 0][i] ?? 0);
        const size = i === 2 ? 9 : 7;
        p.line(o, tip, { ink, stroke: s * (i === 2 ? 3 : 2) });
        p.path(
          [
            tip,
            { x: tip.x - size * dx + 3 * dy, y: tip.y - size * dy - 3 * dx },
            { x: tip.x - size * dx - 3 * dy, y: tip.y - size * dy + 3 * dx },
          ],
          { closed: true, fill: ink, stroke: 0 },
        );
      }
      p.circle(o, s * 2.4, { stroke: 0, fill: p.color(0) });
    },
  },
  {
    id: "pg-signals-hysteresis",
    name: "Two switching thresholds",
    ja: "往復で異なる切替閾値",
    kind: "box",
    palette: "Iris",
    count: 2,
    useEn:
      "For a switch lesson, widen the box to separate the trip and reset points. Trace the model from the top right toward the left.",
    useJa:
      "スイッチの授業用。枠を広げると模式図の作動点と復帰点が離れます。右上から左へ矢印を追ってください。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h) / 100;
      const at = (u = 0, v = 0) => ({ x: x + u * w, y: y + v * h });
      const lo = 0.28,
        hi = 0.72;
      p.line(at(0, 0.5), at(1, 0.5), { stroke: s * 1.5, ink: p.color(0.35) });
      p.line(at(0.5, 0), at(0.5, 1), { stroke: s * 1.5, ink: p.color(0.35) });
      p.line(at(0, 0.84), at(lo, 0.84), { stroke: s * 2 });
      p.line(at(hi, 0.16), at(1, 0.16), { stroke: s * 2 });
      p.path([at(lo, 0.84), at(hi, 0.84), at(hi, 0.16), at(lo, 0.16)], {
        closed: true,
        stroke: s * 2,
      });
      for (const [i, a] of [
        at(0.56, 0.84),
        at(hi, 0.42),
        at(0.44, 0.16),
        at(lo, 0.58),
      ].entries()) {
        const dir = (-i * Math.PI) / 2;
        const dx = s * Math.cos(dir),
          dy = s * Math.sin(dir);
        p.polyline(
          [
            { x: a.x - 6 * dx + 4 * dy, y: a.y - 6 * dy - 4 * dx },
            a,
            { x: a.x - 6 * dx - 4 * dy, y: a.y - 6 * dy + 4 * dx },
          ],
          { ink: p.color(1), stroke: s * 2.4 },
        );
      }
    },
  },
  {
    id: "pg-signals-vernier",
    name: "Reading a vernier",
    ja: "副尺で小数を読む",
    kind: "box",
    palette: "Citrus",
    count: 6,
    useEn:
      "For metrology practice, draw a scale and shift its zero by 2–9 tenths with Count. The triangle marks zero and the ring marks the matching tick.",
    useJa:
      "測定の練習用の模式図。枠で目盛間隔を決め、本数2〜9で副尺を0.2〜0.9ずらします。三角がゼロ、丸が一致点です。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h) / 100;
      const pitch = w / 13;
      const match = Math.min(9, g.count);
      const zero = x + pitch * (1 + match / 10);
      const aligned = zero + match * pitch * 0.9;
      const upper = y + 0.45 * h,
        lower = y + 0.55 * h;
      p.line(
        { x, y: y + 0.17 * h },
        { x: x + w, y: y + 0.17 * h },
        { stroke: s * 1.6 },
      );
      for (let i = 0; i <= 13; i++) {
        const u = x + i * pitch;
        p.line(
          { x: u, y: y + h * (i % 5 === 0 ? 0.17 : 0.28) },
          { x: u, y: upper },
          { stroke: s * 1.6 },
        );
      }
      p.line(
        { x: zero, y: y + 0.82 * h },
        { x: zero + 9 * pitch, y: y + 0.82 * h },
        { ink: p.color(0.35), stroke: s * 1.6 },
      );
      for (let i = 0; i <= 10; i++) {
        const u = zero + i * pitch * 0.9;
        p.line(
          { x: u, y: lower },
          { x: u, y: y + h * (i % 5 === 0 ? 0.82 : 0.72) },
          { ink: p.color(0.35), stroke: s * 1.6 },
        );
      }
      p.line(
        { x: aligned, y: upper },
        { x: aligned, y: lower },
        { stroke: s * 2, ink: p.color(0.7) },
      );
      p.circle({ x: aligned, y: y + h * 0.5 }, s * 4.3, {
        stroke: s * 1.6,
        ink: p.color(0.7),
      });
      p.path(
        [
          { x: zero, y: y + h * 0.84 },
          { x: zero - s * 4, y: y + h * 0.92 },
          { x: zero + s * 4, y: y + h * 0.92 },
        ],
        { closed: true, fill: p.color(0), stroke: 0 },
      );
    },
  },
  {
    id: "pg-signals-trace-threshold",
    name: "Threshold crossings",
    ja: "しきい値を横切る波形",
    kind: "pen",
    palette: "Citrus",
    count: 12,
    useEn:
      "For trigger practice, draw a test trace across the midline. Bend the handles to move upward and downward crossings, marked by pointing triangles.",
    useJa:
      "トリガーの練習用。中央線を横切る模擬波形を描き、ハンドルを曲げると、立ち上がりの上向き三角と立ち下がりの下向き三角が移動します。",
    draw: function draw(p, g) {
      const level = g.height / 2;
      p.line(
        { x: 0, y: level },
        { x: g.width, y: level },
        { stroke: 8, ink: p.color(0.32) },
      );
      p.path(g.points, { closed: g.closed, stroke: 10 });
      let left = Math.min(24, Math.floor((3998 - g.points.length) / 3));
      let prior = 0;
      for (const [i, a] of g.points.entries()) {
        if (left <= 0) break;
        const b = g.points[i + 1] ?? (g.closed ? g.points[0] : undefined);
        if (!b) break;
        const y0 = a.y - level,
          y1 = y0 + (a.outDy ?? 0);
        const y3 = b.y - level,
          y2 = y3 + (b.inDy ?? 0);
        if (i === 0 && g.closed) {
          const last = g.points.at(-1);
          if (last)
            prior =
              a.inDy || last.y - level + (last.outDy ?? 0) || last.y - level;
        }
        // Split at vertical extrema before bracketing each crossing.
        const A = y3 - 3 * y2 + 3 * y1 - y0,
          B = 2 * (y0 - 2 * y1 + y2),
          C = y1 - y0;
        const disc = B * B - 4 * A * C;
        const cuts = [];
        if (A === 0) {
          if (B !== 0) cuts.push(-C / B);
        } else if (disc > 0) {
          const d = Math.sqrt(disc);
          cuts.push((-B - d) / (2 * A), (-B + d) / (2 * A));
        }
        const height = (t = 0) => ((A * t + 1.5 * B) * t + 3 * C) * t + y0;
        let low = 0,
          from = y0;
        for (const high of cuts
          .filter((t) => t > 0 && t < 1)
          .sort((u, v) => u - v)
          .concat(1)) {
          const to = high === 1 ? y3 : height(high);
          if ((from || prior) * to < 0 && left > 0) {
            let l = low,
              r = high;
            if (from !== 0) {
              for (let k = 0; k < 32; k++) {
                const t = (l + r) / 2;
                if (height(t) * from > 0) l = t;
                else r = t;
              }
            }
            const t = l,
              u = 1 - t;
            const x =
              u * u * u * a.x +
              3 * u * u * t * (a.x + (a.outDx ?? 0)) +
              3 * u * t * t * (b.x + (b.inDx ?? 0)) +
              t * t * t * b.x;
            const dir = to < 0 ? -1 : 1;
            const ink = p.color(dir < 0 ? 0.65 : 1);
            p.path(
              [
                { x, y: level + dir * 19 },
                { x: x - 16, y: level - dir * 12 },
                { x: x + 16, y: level - dir * 12 },
              ],
              { closed: true, stroke: 2, fill: ink, ink },
            );
            left--;
          }
          prior = from || prior;
          low = high;
          from = to;
        }
      }
    },
  },
  {
    id: "pg-signals-curve-tangents",
    name: "Tangent and normal",
    ja: "接線と法線の観察",
    kind: "pen",
    palette: "Iris",
    count: 4,
    useEn:
      "For geometry students, drag pen handles to bend a test curve. Tangents turn with its slope and the short normals stay perpendicular.",
    useJa:
      "幾何の教材。ペンのハンドルで例題の曲線を曲げると、傾きに沿って接線が回り、短い法線は直角を保ちます。",
    draw: function draw(p, g) {
      p.path(g.points, { closed: g.closed, stroke: 8, ink: p.color(0.65) });
      const segments = g.points.length - (g.closed ? 0 : 1);
      const n = Math.min(g.count, 8, Math.floor((4000 - g.points.length) / 7));
      for (let i = 0; i < n; i++) {
        const pos = (segments * (i + 0.5)) / n;
        const j = Math.floor(pos);
        const a = g.points[j],
          b = g.points[(j + 1) % g.points.length];
        if (!a || !b) continue;
        const t = pos - j,
          u = 1 - t;
        const axis = (v0 = 0, v1 = 0, v2 = 0, v3 = 0) => {
          const first = u * v0 + t * v1,
            mid = u * v1 + t * v2,
            last = u * v2 + t * v3;
          const l = u * first + t * mid,
            r = u * mid + t * last;
          return { value: u * l + t * r, slope: r - l };
        };
        const x = axis(a.x, a.x + (a.outDx ?? 0), b.x + (b.inDx ?? 0), b.x);
        const y = axis(a.y, a.y + (a.outDy ?? 0), b.y + (b.inDy ?? 0), b.y);
        const len = Math.hypot(x.slope, y.slope);
        const dx = len > 1e-7 ? x.slope / len : 1,
          dy = len > 1e-7 ? y.slope / len : 0;
        const at = (along = 0, normal = 0) => ({
          x: x.value + dx * along - dy * normal,
          y: y.value + dy * along + dx * normal,
        });
        p.line(at(-112), at(112), { stroke: 8 });
        p.line(at(), at(0, 62), { stroke: 8, ink: p.color(1) });
        p.polyline([at(18), at(18, 18), at(0, 18)], {
          stroke: 8,
          ink: p.color(1),
        });
        p.circle(at(), 7, { stroke: 0, fill: p.color(0) });
      }
    },
  },
  {
    id: "pg-signals-optical-relay",
    name: "Inverted lens image",
    ja: "レンズによる倒立像",
    kind: "pair",
    palette: "Lagoon",
    count: 3,
    useEn:
      "For optics students, select object A then image B. Their centers set the model axis. Three rays reunite at the inverted arrow tip.",
    useJa:
      "光学の教材。物体A、像Bの順に選ぶと両中心を結ぶ光軸が決まります。模式図の3本の光線は倒立した矢の先に集まります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const vx = b.x + b.width / 2 - x,
        vy = b.y + b.height / 2 - y;
      const length = Math.hypot(vx, vy);
      const dx = length > 1e-6 ? vx / length : 1,
        dy = length > 1e-6 ? vy / length : 0;
      const half = Math.max(48, length / 2);
      const h = Math.min(
        0.45 * half,
        0.42 * Math.max(24, Math.min(a.height, a.width, b.height, b.width)),
      );
      const at = (u = 0, v = 0) => ({
        x: x + vx / 2 + u * dx - v * dy,
        y: y + vy / 2 + u * dy + v * dx,
      });
      const s = Math.max(0.6, h / 22);
      p.line(at(-half * 1.2), at(half * 1.2), {
        stroke: s * 1.15,
        ink: p.color(0.3),
      });
      p.path(
        [
          {
            ...at(0, -1.45 * h),
            outDx: 0.38 * h * dx - 1.05 * h * dy,
            outDy: 0.38 * h * dy + 1.05 * h * dx,
            inDx: -0.38 * h * dx - 1.05 * h * dy,
            inDy: -0.38 * h * dy + 1.05 * h * dx,
          },
          {
            ...at(0, 1.45 * h),
            outDx: -0.38 * h * dx + 1.05 * h * dy,
            outDy: -0.38 * h * dy - 1.05 * h * dx,
            inDx: 0.38 * h * dx + 1.05 * h * dy,
            inDy: 0.38 * h * dy - 1.05 * h * dx,
          },
        ],
        { closed: true, ink: p.color(0.65), stroke: s * 1.2 },
      );
      const object = at(-half, -h),
        image = at(half, h);
      const rayInk = p.color(0.32);
      for (const k of [-1, 0, 1]) {
        p.polyline([object, at(0, k * h), image], {
          stroke: s * 1.25,
          ink: rayInk,
        });
      }
      for (const sign of [-1, 1]) {
        const arrow = (u = 0, v = 0) => at(sign * (half + u * h), sign * v * h);
        const ink = p.color(sign < 0 ? 0 : 0.68);
        p.line(arrow(), arrow(0, 1), { ink, stroke: s * 2 });
        p.path([arrow(0, 1), arrow(-0.18, 0.67), arrow(0.1, 0.67)], {
          closed: true,
          fill: ink,
          stroke: 0,
        });
        p.line(arrow(0, 0.35), arrow(0.2, 0.35), { ink, stroke: s * 1.6 });
        p.circle(at((sign * half) / 2), s * 1.6, {
          fill: p.color(0),
          stroke: 0,
        });
      }
      // Mark propagation on the two ray segments parallel to the axis.
      for (const sign of [-1, 1]) {
        const u = (sign * half) / 2,
          v = sign * h;
        p.path(
          [
            at(u + 3 * s, v),
            at(u - 3 * s, v - 2 * s),
            at(u - 3 * s, v + 2 * s),
          ],
          {
            closed: true,
            stroke: 0,
            fill: rayInk,
          },
        );
      }
    },
  },
  {
    id: "pg-signals-feedback-path",
    name: "Negative feedback loop",
    ja: "負帰還の信号経路",
    kind: "pair",
    palette: "Citrus",
    count: 2,
    useEn:
      "For control lessons, select input A then output B. Swapping them turns the model loop. Follow the outer arrow back to the minus sign.",
    useJa:
      "制御の教材。入力Aと出力Bを選びます。順序を入れ替えると模式図の向きが変わります。外側の帰還矢印を減算記号まで追います。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const vx = b.x + b.width / 2 - x,
        vy = b.y + b.height / 2 - y;
      const length = Math.hypot(vx, vy);
      const dx = length > 1e-6 ? vx / length : 1,
        dy = length > 1e-6 ? vy / length : 0;
      const span = Math.max(110, length);
      const s = Math.min(span / 100, Math.max(2, (a.height + b.height) / 80));
      const at = (u = 0, v = 0) => ({
        x: x + vx / 2 + (u - 0.5) * span * dx - v * s * dy,
        y: y + vy / 2 + (u - 0.5) * span * dy + v * s * dx,
      });
      const back = p.color(0.66);
      const node = 0.25,
        r = (7 * s) / span;
      p.line(at(0), at(node - r), { stroke: s * 1.6 });
      p.circle(at(node), s * 7, { stroke: s * 1.3 });
      p.line(at(node + r), at(1), { stroke: s * 1.6 });
      p.polyline([at(1), at(1, 27), at(node, 27), at(node, 7)], {
        stroke: s * 1.6,
        ink: back,
      });
      p.circle(at(0), s * 2.8, { stroke: s });
      p.circle(at(1), s * 2.4, { stroke: 0, fill: p.color(0) });
      p.path([at(node - r), at(node - 2 * r, -3), at(node - 2 * r, 3)], {
        closed: true,
        stroke: 0,
        fill: p.color(0),
      });
      p.path([at(0.83), at(0.83 - r, -3), at(0.83 - r, 3)], {
        closed: true,
        stroke: 0,
        fill: p.color(0),
      });
      p.path([at(0.55, 27), at(0.55 + r, 24), at(0.55 + r, 30)], {
        closed: true,
        stroke: 0,
        fill: back,
      });
      p.path([at(node, 7), at(node - r * 0.45, 14), at(node + r * 0.45, 14)], {
        closed: true,
        stroke: 0,
        fill: back,
      });
      p.line(at(node - 0.4 * r), at(node + 0.4 * r), { stroke: s });
      p.line(at(node, -2.8), at(node, 2.8), { stroke: s });
      p.line(at(node - 1.65 * r, 10), at(node - 0.65 * r, 10), {
        stroke: s * 1.4,
        ink: back,
      });
    },
  },
] satisfies readonly Work[];
