import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-nature-moon-phases",
    name: "From new moon to new moon",
    ja: "新月から次の新月まで",
    kind: "box",
    palette: "Citrus",
    count: 8,
    useEn:
      "For a class moon chart, drag a box to set the arc of this model. Read from left to right and compare which half is lit at each quarter.",
    useJa:
      "月の満ち欠けを学ぶ模式図。枠を縦に伸ばすと列が高く弧を描きます。左から順にたどり、上弦と下弦で光る側を比べます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const r = Math.min(w * 0.048, h * 0.14),
        k = 0.552285 * r;
      for (let i = 0; i <= 8; i++) {
        const a = (Math.PI * i) / 8,
          cx = x + w * (0.06 + 0.11 * i),
          cy = y + h * (0.78 - 0.55 * Math.sin(a));
        const side = i <= 4 ? 1 : -1,
          edge = side * Math.cos(2 * a);
        const ink = p.color((0.45 * Math.abs(i - 4)) / 4);
        p.circle({ x: cx, y: cy }, r, { ink, stroke: Math.min(4, r * 0.12) });
        if (i === 0 || i === 8) continue;
        p.path(
          [
            { x: cx, y: cy - r, outDx: side * k, inDx: edge * k },
            { x: cx + side * r, y: cy, inDy: -k, outDy: k },
            { x: cx, y: cy + r, inDx: side * k, outDx: edge * k },
            { x: cx + edge * r, y: cy, inDy: k, outDy: -k },
          ],
          { fill: ink, stroke: 0, closed: true },
        );
      }
    },
  },
  {
    id: "pg-nature-seed-section",
    name: "A bean breaks its coat",
    ja: "種皮を破る豆の幼根",
    kind: "box",
    palette: "Lagoon",
    count: 2,
    useEn:
      "For a germination lesson, stretch the frame of this model to separate the two seed leaves and trace the root tip outside the coat.",
    useJa:
      "発芽を学ぶ豆の断面模式図。枠を横に広げて子葉の間を開き、曲がった幼根の先が種皮を破る位置をたどります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const q = (u = 0, v = 0, i = 0, j = 0, a = 0, b = 0) => ({
        x: x + u * w,
        y: y + v * h,
        inDx: i * w,
        inDy: j * h,
        outDx: a * w,
        outDy: b * h,
      });
      const s = Math.min(1, w / 500, h / 350);
      for (const d of [0, 0.035]) {
        p.path(
          [
            q(0.44, 0.03 + d, -0.29, 0, 0.23, 0),
            q(0.86 - d, 0.43, 0, -0.23, 0, 0.24),
            q(0.62, 0.78 - d, 0.17, 0.04, -0.12, -0.03),
            q(0.34, 0.89 - d, 0.11, 0, -0.2, 0),
            q(0.04 + d, 0.48, 0, 0.21, 0, -0.24),
          ],
          {
            closed: true,
            stroke: (d ? 4 : 9) * s,
            ink: p.color(d ? 0.6 : 0.35),
          },
        );
      }
      const leaf = { closed: true, stroke: 6 * s, ink: p.color(0.16) };
      p.path(
        [
          q(0.42, 0.13, -0.15, 0, 0.08, 0.06),
          q(0.39, 0.55, 0.03, -0.15, -0.04, 0.13),
          q(0.29, 0.77, 0.07, -0.02, -0.09, -0.04),
          q(0.13, 0.47, 0, 0.13, 0, -0.19),
        ],
        leaf,
      );
      p.path(
        [
          q(0.53, 0.14, -0.02, 0.08, 0.12, 0.01),
          q(0.765, 0.42, 0, -0.12, 0, 0.11),
          q(0.622, 0.59, 0.06, 0, -0.08, -0.02),
          q(0.492, 0.49, 0, 0.05, 0, -0.09),
        ],
        leaf,
      );
      p.path(
        [
          q(0.4, 0.69, 0.05, 0.05, 0.07, -0.18),
          q(0.65, 0.65, -0.09, 0.02, 0.19, -0.04),
          q(0.97, 0.97, -0.04, -0.23, -0.14, -0.12),
          q(0.68, 0.75, 0.13, -0.02, -0.1, 0.01),
        ],
        { closed: true, fill: p.color(0), ink: "#0c0c15", stroke: 5 * s },
      );
    },
  },
  {
    id: "pg-nature-wing-veins",
    name: "Cells between wing veins",
    ja: "翅脈に囲まれた小室",
    kind: "box",
    palette: "Iris",
    count: 4,
    useEn:
      "For an insect study, widen this specimen diagram to spread the wings. Adjust Count to divide the long forewings and shorter hindwings into cells.",
    useJa:
      "昆虫観察用の標本模式図。枠を広げて長い前翅と短い後翅を展開し、本数を変えて翅脈が囲む小室を比べます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.max(2, Math.min(g.count, 8)),
        s = Math.min(w / 500, h / 370, 1);
      for (const side of [-1, 1]) {
        const q = (u = 0, v = 0) => ({
          x: x + w * (0.5 + side * u),
          y: y + h * v,
        });
        for (const front of [true, false]) {
          const ink = p.color(front ? 0 : 0.82);
          const vein = (t = 0, f = 1) => {
            const u = front
              ? 0.43 + 0.055 * Math.sin(t * Math.PI) - 0.09 * t
              : 0.32 - 0.24 * t + 0.076 * Math.sin(t * Math.PI);
            const v = front
              ? 0.035 + 0.41 * t
              : 0.51 + 0.46 * t + 0.11 * Math.sin(t * Math.PI);
            return q(p.mix(0.02, u, f), p.mix(front ? 0.42 : 0.53, v, f));
          };
          const rim = Array.from({ length: 17 }, (_, i) => vein(i / 16));
          p.path([vein(0, 0), ...rim], { closed: true, ink, stroke: 7 * s });
          for (let i = 0; i < n; i++) {
            const a = i / n,
              b = (i + 1) / n;
            p.path(
              [vein(a, 0.39), vein(a, 0.76), vein(b, 0.76), vein(b, 0.39)],
              {
                closed: true,
                ink: p.color(front ? 0.23 : 0.61),
                stroke: 4 * s,
              },
            );
            if (i) p.line(vein(a, 0), vein(a), { ink, stroke: 4 * s });
          }
        }
        p.bezier(q(0, 0.34), q(0.01, 0.19), q(0.09, 0.21), q(0.1, 0.09), {
          ink: p.color(1),
          stroke: 4 * s,
        });
        p.circle(q(0.1, 0.09), 7 * s, { fill: p.color(1), stroke: 0 });
      }
      p.ellipse(
        { x: x + 0.485 * w, y: y + 0.5 * h, width: 0.03 * w, height: 0.34 * h },
        { ink: p.color(0.8), stroke: s * 5 },
      );
      p.ellipse(
        {
          x: x + 0.464 * w,
          y: y + 0.325 * h,
          width: 0.072 * w,
          height: 0.29 * h,
        },
        { fill: p.color(1), stroke: 0 },
      );
      p.circle({ x: x + 0.5 * w, y: y + 0.287 * h }, 16 * s, {
        fill: p.color(0.73),
        stroke: 0,
      });
    },
  },
  {
    id: "pg-nature-tree-cores",
    name: "A slow spell in the rings",
    ja: "年輪の詰まった時期を探す",
    kind: "box",
    palette: "Citrus",
    count: 12,
    useEn:
      "For a tree growth lesson, widen the frame to lengthen the core sample. Match the close rings on the cut face to the enlarged strip in this model.",
    useJa:
      "木の成長を読む模式図。枠を横に広げると採取帯が伸びます。切り株で年輪の詰まった時期を、右の拡大試料と照合します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const cx = x + 0.295 * w,
        cy = y + 0.52 * h,
        s = Math.min(w / 580, h / 390, 1);
      const bands = [
        0.09, 0.21, 0.34, 0.48, 0.52, 0.56, 0.6, 0.64, 0.77, 0.88, 1,
      ];
      const ink = p.color(0.16);
      p.circle({ x: cx, y: cy }, 6 * s, { fill: ink, stroke: 0 });
      for (const r of bands) {
        const points = Array.from({ length: 48 }, (_, i) => {
          const a = (i * Math.PI) / 24,
            l = r * (1 + 0.051 * Math.sin(3 * a) + 0.035 * Math.sin(5 * a));
          return {
            x: cx + w * (l * 0.28 * Math.cos(a) + 0.028 * r * r),
            y: cy + h * l * 0.44 * Math.sin(a),
          };
        });
        p.path(points, {
          closed: true,
          stroke: s * (r === 1 ? 9 : 4),
          ink: p.color(r * 0.68),
        });
      }
      const left = x + 0.68 * w,
        right = x + 0.985 * w;
      for (const side of [-1, 1]) {
        const yy = cy + side * 0.042 * h;
        p.path(
          [
            { x: cx + w * 0.075, y: yy },
            { x: cx + w * 0.285, y: yy },
            { x: left, y: cy + side * 0.16 * h },
          ],
          { ink, stroke: 4 * s },
        );
      }
      p.rect(
        { x: left, y: cy - 0.16 * h, width: right - left, height: 0.32 * h },
        { ink, stroke: s * 6 },
      );
      for (const r of bands.slice(2, -1)) {
        const u =
          left + ((right - left) * (0.28 * r + 0.028 * r * r - 0.075)) / 0.21;
        p.line(
          { x: u, y: cy - 0.16 * h },
          { x: u, y: cy + 0.16 * h },
          { ink: p.color(r * 0.68), stroke: 5 * s },
        );
      }
    },
  },
  {
    id: "pg-nature-cloud-cycle",
    name: "From lake to cloud and back",
    ja: "湖から雲へ、山から湖へ",
    kind: "box",
    palette: "Lagoon",
    count: 5,
    useEn:
      "For a water cycle lesson, stretch this model vertically to lengthen the rising vapor and falling rain. Follow the stream back to the lake.",
    useJa:
      "水の循環を学ぶ模式図。枠を縦に伸ばすと蒸発と降水の矢印が長くなります。山から湖へ戻る水の道もたどれます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const q = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      const s = Math.min(1, w / 500, h / 350),
        water = p.color(0.53),
        sky = p.color(0.26);
      const cloud = (u = 0, v = 0, a = 0, b = 0) => ({
        ...q(u, v),
        outDx: a * w,
        outDy: b * h,
      });
      p.path(
        [
          cloud(0.28, 0.31, -0.12, 0),
          cloud(0.3, 0.15, 0.03, -0.16),
          cloud(0.52, 0.11, 0.07, -0.11),
          cloud(0.68, 0.16, 0.115, 0),
          q(0.7, 0.31),
        ],
        { closed: true, stroke: 8 * s, ink: sky },
      );
      p.path(
        [
          q(0.4, 0.85),
          q(0.68, 0.54),
          q(0.78, 0.67),
          q(0.85, 0.6),
          q(0.99, 0.85),
        ],
        { closed: true, ink: p.color(0), stroke: 7 * s },
      );
      p.path([q(0.58, 0.65), q(0.65, 0.635), q(0.69, 0.68), q(0.73, 0.605)], {
        stroke: 5 * s,
        ink: p.color(0),
      });
      p.bezier(q(0.69, 0.69), q(0.47, 0.79), q(0.83, 0.77), q(0.42, 0.88), {
        stroke: 10 * s,
        ink: water,
      });
      for (let j = 0; j < 3; j++) {
        const v = 0.83 + 0.065 * j;
        const waves = Array.from({ length: 9 }, (_, i) => ({
          ...q(0.03 + 0.024 * j + i * (0.055 - 0.006 * j), v),
          outDx: 0.018 * w,
          outDy: (i % 2 ? 1 : -1) * 0.04 * h,
        }));
        p.path(waves, { stroke: 6 * s, ink: water });
      }
      for (const rise of [true, false]) {
        const u = rise ? 0.19 : 0.705,
          v = rise ? 0.36 : 0.49,
          d = rise ? 1 : -1;
        const ink = rise ? sky : water;
        p.bezier(
          q(u, rise ? 0.765 : 0.33),
          q(u - 0.07, rise ? 0.65 : 0.365),
          q(u - 0.04, rise ? 0.46 : 0.425),
          q(u, v),
          { ink, stroke: s * 8 },
        );
        p.path(
          [q(u - 0.065, v + 0.035 * d), q(u, v), q(u + 0.012, v + 0.087 * d)],
          { stroke: 8 * s, ink },
        );
      }
      const n = Math.min(g.count, 9);
      for (let i = 0; i < n; i++) {
        const u = 0.34 + (0.245 * i) / (n - 1),
          v = 0.355 + (i % 2) * 0.08;
        p.line(q(u, v), q(u - 0.03, v + 0.106), { ink: water, stroke: s * 6 });
      }
    },
  },
  {
    id: "pg-nature-rock-cutaway",
    name: "Matching beds across a fault",
    ja: "断層を挟んだ地層のずれ",
    kind: "box",
    palette: "Iris",
    count: 4,
    useEn:
      "To teach fault displacement, draw a taller section to increase the vertical offset in this model. Match the dotted rock bed across the slanting break.",
    useJa:
      "断層の変位を学ぶ模式図。縦長の断面を描くと上下のずれが大きくなります。斜めの割れ目の両側で、点模様の層を探します。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const q = (u = 0, v = 0) => ({ x: x + u * w, y: y + v * h });
      const s = Math.min(1, w / 520, h / 350);
      const fault = (v = 0) => 0.64 - 0.28 * v;
      for (const side of [-1, 1]) {
        const edge = side < 0 ? 0.12 : 0.88;
        const bed = (i = 0, t = 0) => {
          const v = 0.18 + 0.16 * i + side * 0.115;
          return q(
            p.mix(edge, fault(v) + side * 0.018, t),
            v + 0.025 * Math.sin(2 * Math.PI * t),
          );
        };
        for (let i = 0; i < 4; i++) {
          const line = Array.from({ length: 17 }, (_, j) => bed(i, j / 16));
          const next = Array.from({ length: 17 }, (_, j) =>
            bed(i + 1, 1 - j / 16),
          );
          p.path([...line, ...next], {
            closed: true,
            ink: p.color(i / 3),
            stroke: 6 * s,
            fill: i === 2 ? p.color(0.65) : null,
          });
        }
        for (let i = 1; i < 8; i++)
          p.circle(bed(0.5, i / 8), 6 * s, { stroke: 0, fill: p.color(0.13) });
        const u = side < 0 ? 0.055 : 0.945,
          v = 0.5 + side * 0.18;
        p.line(q(u, 1 - v), q(u, v), { stroke: 8 * s, ink: p.color(1) });
        p.path(
          [q(u - 0.04, v - side * 0.08), q(u, v), q(u + 0.04, v - side * 0.08)],
          { stroke: 8 * s, ink: p.color(1) },
        );
      }
      p.line(q(fault(0.01), 0.01), q(fault(0.99), 0.99), {
        stroke: 5 * s,
        ink: p.color(0.95),
      });
    },
  },
  {
    id: "pg-nature-leaf-miner",
    name: "A widening leaf mine",
    ja: "葉に残る食べ進みの跡",
    kind: "pen",
    palette: "Lagoon",
    count: 3,
    useEn:
      "To study feeding traces, draw a larva’s route in this model. Drag handles to bend the widening mine or close the path to bring the exit back to the start.",
    useJa:
      "幼虫の食痕を観察する模式図。ペンのハンドルで細い道から袋状に広がる経路を曲げます。閉じると出口が始点に戻ります。",
    draw: function draw(p, g) {
      const n = g.points.length - (g.closed ? 0 : 1);
      const widths = Array.from(
        { length: 81 },
        (_, i) => 6 + (23 * i) / 80 + 42 * (i / 80) ** 15,
      );
      const trail = Array.from({ length: 81 }, (_, i) => {
        const step = (n * i) / 80,
          j = Math.min(n - 1, Math.floor(step)),
          t = step - j,
          u = 1 - t;
        const a = g.points.at(j) ?? { x: 0, y: 0 },
          b = g.points.at((j + 1) % g.points.length) ?? a;
        const start = u ** 3,
          out = 3 * u * u * t,
          into = 3 * u * t * t,
          end = t ** 3;
        const coord = (x = 0, dx = 0, y = 0, dy = 0) =>
          start * x + out * (x + dx) + into * (y + dy) + end * y;
        return {
          x: coord(a.x, a.outDx, b.x, b.inDx),
          y: coord(a.y, a.outDy, b.y, b.inDy),
        };
      });
      const xs = trail.map((a) => a.x),
        ys = trail.map((a) => a.y);
      const x = Math.min(...xs) - 64,
        y = Math.min(...ys) - Math.min(64, Math.max(25, Math.min(...ys) - 12));
      const w = Math.max(...xs) - x + 64,
        h =
          Math.max(...ys) -
          y +
          Math.min(64, Math.max(55, g.height - Math.max(...ys) - 12));
      const pouchRadius = 36;
      const cx = x + w / 2,
        cy = y + h / 2;
      let scale = 1;
      const q = (u = 0, v = 0, a = 0, b = 0) => ({
        x: cx + scale * w * (u - 0.5),
        y: cy + scale * h * (v - 0.5),
        outDx: scale * a * w,
        outDy: scale * b * h,
      });
      const bottom = () => q(0.71, 1, -0.3);
      const blade = () => [
        q(0, 0.79, 0, -0.79),
        q(0.31, 0, 0.32, 0),
        q(1, 0.18, 0, 0.82),
        bottom(),
      ];
      // The chords lie inside the convex leaf. Expand it until each
      // chord clears both round ends of every stroke and the final pouch.
      // Each sample also starts the next, wider segment. Leave 9 units
      // for the outline and a visible gap.
      const disks = trail.map(({ x, y }, i) => ({
        x: x - cx,
        y: y - cy,
        r: (widths.at(i + 1) ?? 2 * pouchRadius) / 2 + 9,
      }));

      // Bound nine adjacent disks at a time. The radii increase along
      // the trail, so the last radius also covers the rest of the run.
      const runs = [];
      for (let i = 0; i < disks.length; i += 9) {
        const part = disks.slice(i, i + 9);
        const xx = part.map((d) => d.x),
          yy = part.map((d) => d.y);
        runs.push({
          part,
          left: Math.min(...xx),
          right: Math.max(...xx),
          top: Math.min(...yy),
          bottom: Math.max(...yy),
          radius: part.at(-1)?.r ?? 0,
        });
      }
      let a = bottom();
      for (const b of blade()) {
        let px = a.x,
          py = a.y;
        for (let j = 1; j <= 6; j++) {
          const t = j / 6,
            u = 1 - t;
          const blend = t * t * (3 - 2 * t),
            handle = 3 * u * u * t;
          const ex = a.x + (b.x - a.x) * blend + a.outDx * handle;
          const ey = a.y + (b.y - a.y) * blend + a.outDy * handle;
          const nx = ey - py,
            ny = px - ex;
          const len = Math.hypot(nx, ny);
          const offset = nx * (px - cx) + ny * (py - cy);
          let reach = scale * offset;
          for (const run of runs) {
            const bound =
              (nx < 0 ? run.left : run.right) * nx +
              (ny < 0 ? run.top : run.bottom) * ny +
              run.radius * len;
            // Only project individual disks if the run could enlarge the leaf.
            if (bound <= reach) continue;
            for (const disk of run.part) {
              const distance = disk.x * nx + disk.y * ny + disk.r * len;
              if (distance > reach) reach = distance;
            }
          }
          if (reach > scale * offset) scale = reach / offset;
          px = ex;
          py = ey;
        }
        a = b;
      }
      // The leaf's four extremes bound the veins and the enclosed mine.
      // Include half the outline width on each side before fitting the whole.
      const rx = (scale * w) / 2 + 3,
        ry = (scale * h) / 2 + 3;
      let fit = 1;
      if (
        cx - rx <= 0 ||
        cx + rx >= g.width ||
        cy - ry <= 0 ||
        cy + ry >= g.height
      ) {
        const gap = Math.min(8, g.width / 8, g.height / 8);
        fit = Math.min(1, (g.width / 2 - gap) / rx, (g.height / 2 - gap) / ry);
        const shift = (center = 0, radius = 0, limit = 0) => {
          const inset = gap + fit * radius;
          return (
            Math.max(inset, Math.min(limit - inset, center)) - fit * center
          );
        };
        p.transform([
          fit,
          0,
          0,
          fit,
          shift(cx, rx, g.width),
          shift(cy, ry, g.height),
        ]);
      }
      // Paper transforms geometry but leaves stroke widths in drawing units.
      const green = p.color(0.32);
      p.path(blade(), { closed: true, ink: green, stroke: 6 * fit });
      p.line(q(0, 0.79), q(1, 0.18), { ink: green, stroke: 5 * fit });
      const vein = { ink: p.color(0.57), stroke: 3 * fit };
      for (let i = 1; i <= 5; i++) {
        const u = i * 0.15,
          v = 0.79 - 0.61 * u;
        for (const d of [-1, 1]) {
          p.bezier(
            q(u, v),
            q(u + 0.07, v + 0.035 * d),
            q(u + 0.093, v + 0.11 * d),
            q(u + 0.117, v + 0.16 * d),
            vein,
          );
        }
      }
      const mine = p.color(0);
      let prev = trail.at(0) ?? q(0.5, 0.5);
      for (const [i, a] of trail.entries()) {
        if (i)
          p.line(prev, a, {
            ink: mine,
            stroke: (widths.at(i) ?? 6) * fit,
            lineCap: "round",
          });
        prev = a;
      }
      p.circle(prev, pouchRadius, { fill: mine, stroke: 0 });
      p.circle(prev, 17, { fill: "#0c0c15", stroke: 0 });
    },
  },
  {
    id: "pg-nature-river-bends",
    name: "Point bars and cut banks",
    ja: "蛇行の内側と外側",
    kind: "pen",
    palette: "Lagoon",
    count: 3,
    useEn:
      "For a river lesson, draw a winding channel. Bend the handles to move the spindle-shaped bars inside each turn and erosion ticks outside. Close it to model a loop.",
    useJa:
      "川の働きを学ぶ模式図。ハンドルで流路を曲げると、内側に紡錘形の砂州、外側に侵食の短線が移ります。閉じると環状になります。",
    draw: function draw(p, g) {
      const size = Math.min(g.points.length, 120);
      const points = Array.from(
        { length: size },
        (_, i) =>
          g.points.at(Math.round((i * (g.points.length - 1)) / (size - 1))) ?? {
            x: 0,
            y: 0,
          },
      );
      const n = size - (g.closed ? 0 : 1);
      const point = (step = 0) => {
        const j = Math.floor(step),
          t = step - j,
          u = 1 - t;
        const a = points.at(j % size) ?? { x: 0, y: 0 },
          b = points.at((j + 1) % size) ?? a;
        const combine = (x = 0, dx = 0, y = 0, dy = 0) =>
          u ** 3 * x +
          3 * u * u * t * (x + dx) +
          3 * t * t * u * (y + dy) +
          t ** 3 * y;
        return {
          x: combine(a.x, a.outDx, b.x, b.inDx),
          y: combine(a.y, a.outDy, b.y, b.inDy),
        };
      };
      const banks = p.color(0.56);
      p.path(points, {
        closed: g.closed,
        ink: banks,
        stroke: 50,
        lineJoin: "round",
        lineCap: "round",
      });
      p.path(points, {
        closed: g.closed,
        ink: "#0c0c15",
        stroke: 38,
        lineJoin: "round",
        lineCap: "round",
      });
      const steps = Math.max(40, n * 2),
        delta = n / steps;
      const bends = [];
      let lastSign = 0,
        lastDepth = 0;
      for (let i = g.closed ? 0 : 2; i < steps - (g.closed ? 0 : 1); i++) {
        const a = point((g.closed ? n : 0) + (i - 2) * delta),
          b = point(i * delta),
          c = point((i + 2) * delta);
        const dx = c.x - a.x,
          dy = c.y - a.y,
          len = Math.hypot(dx, dy);
        const turn = dx * (a.y - b.y) - dy * (a.x - b.x);
        if (len <= 15 || Math.abs(turn) <= len * 2) {
          lastSign = 0;
          continue;
        }
        // Mark the strongest turn in a continuous bend just once.
        const sign = Math.sign(turn);
        const depth = Math.abs(turn) / len;
        if (sign === lastSign) {
          if (lastDepth >= depth) continue;
          bends.pop();
        }
        lastSign = sign;
        lastDepth = depth;
        bends.push({
          x: b.x,
          y: b.y,
          tx: dx / len,
          ty: dy / len,
          sign,
          depth,
        });
      }
      const placed = bends
        .sort((a, c) => c.depth - a.depth)
        .slice(0, 24)
        .filter((b, i, all) =>
          all.slice(0, i).every((a) => Math.hypot(b.x - a.x, b.y - a.y) >= 155),
        )
        .slice(0, 8);
      for (const b of placed) {
        const local = (u = 0, v = 0) => ({
          x: b.x + b.tx * u - b.sign * b.ty * v,
          y: b.y + b.ty * u + b.sign * b.tx * v,
        });
        const bar = local(0, 6);
        p.path(
          [
            local(-42, 19),
            {
              ...bar,
              inDx: -22 * b.tx,
              inDy: -22 * b.ty,
              outDx: 22 * b.tx,
              outDy: 22 * b.ty,
            },
            local(42, 19),
            local(0, 22),
          ],
          { closed: true, fill: p.color(0), stroke: 0 },
        );
        for (const u of [-34, -17, 0, 17, 34]) {
          const v = (u * u) / 185;
          p.line(local(u, v - 24), local(u * 1.12, v - 33), {
            ink: p.color(0.28),
            stroke: 5,
          });
        }
      }
      if (placed.length === 0)
        p.circle(point(n / 2), 8, { stroke: 0, fill: p.color(0.12) });
    },
  },
  {
    id: "pg-nature-pollination",
    name: "A bee carries pollen",
    ja: "葯から柱頭へ運ぶ花粉",
    kind: "pair",
    palette: "Citrus",
    count: 6,
    useEn:
      "For a pollination lesson, select an anther (A) then a stigma (B). Reverse the frames to turn the bee and the thinning trail of pollen in this model.",
    useJa:
      "受粉を学ぶ模式図。葯をA、柱頭をBとして枠を選びます。順序を逆にするとハチの向きが変わり、花粉の粒も新しいBに向かって減ります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - x,
        dy = b.y + b.height / 2 - y;
      const distance = Math.hypot(dx, dy),
        length = Math.max(200, distance);
      const tx = distance > 0.001 ? dx / distance : 1,
        ty = distance > 0.001 ? dy / distance : 0;
      const q = (u = 0, v = 0, i = 0, j = 0, m = 0, n = 0) => ({
        x: x + dx * 0.5 + length * ((u - 0.5) * tx - v * ty),
        y: y + dy * 0.5 + length * ((u - 0.5) * ty + v * tx),
        inDx: length * (i * tx - j * ty),
        inDy: length * (i * ty + j * tx),
        outDx: length * (m * tx - n * ty),
        outDy: length * (m * ty + n * tx),
      });
      const s = length / 700,
        ink = p.color(0.18);
      p.path([q(-0.1, 0.21, 0, 0, 0.11, -0.09), q(0, 0)], {
        ink,
        stroke: s * 10,
      });
      for (const side of [-1, 1]) {
        p.path(
          [
            q(side * 0.033, -0.102, side * 0.046, 0, -side * 0.035, 0),
            q(side * 0.037, 0.074, -side * 0.042, 0.006, side * 0.054, 0),
          ],
          { closed: true, stroke: 0, fill: ink },
        );
      }
      p.path(
        [
          q(1.12, 0.19, 0, 0, -0.08, -0.03),
          q(1, 0.023, 0.02, 0.07),
          q(0.92, -0.015, 0, 0.046, 0, -0.075),
          q(1, -0.067, -0.036, -0.05, 0.048, -0.04),
          q(1.08, -0.015, 0, -0.068, 0, 0.035),
          q(1.028, 0.027),
          q(1.14, 0.165, -0.06, -0.02),
        ],
        { closed: true, ink: p.color(0.71), stroke: 6 * s },
      );
      const pollen = Math.min(12, Math.max(5, g.count));
      for (let i = 0; i < 5; i++) {
        const grains = pollen - i;
        for (let j = 0; j < grains; j++) {
          p.circle(
            q(0.14 + i * 0.175 + (j % 2) * 0.023, 0.065 + j * 0.022),
            6 * s,
            { fill: ink, stroke: 0 },
          );
        }
      }
      for (const side of [-1, 1]) {
        p.path(
          [
            q(0.49, -0.086, side * 0.032, -0.12, side * 0.14, -0.06),
            q(
              0.49 + side * 0.09,
              -0.203,
              side * 0.059,
              0.015,
              -side * 0.035,
              -0.028,
            ),
          ],
          { closed: true, stroke: 6 * s, ink: p.color(0.95) },
        );
      }
      p.path(
        [
          q(0.367, -0.037, 0.1, -0.102, 0.095, 0.081),
          q(0.573, -0.037, -0.01, 0.055, -0.01, -0.072),
        ],
        { closed: true, ink, stroke: 7 * s },
      );
      for (let i = 0; i < 3; i++) {
        const u = 0.445 + i * 0.04;
        p.line(q(u, -0.084), q(u, 0.001), { ink, stroke: 12 * s });
      }
      p.circle(q(0.602, -0.046), 26 * s, { fill: p.color(0.42), stroke: 0 });
      p.circle(q(0.615, -0.055), 6 * s, { fill: "#0c0c15", stroke: 0 });
    },
  },
  {
    id: "pg-nature-shadow-eclipse",
    name: "Umbra and penumbra",
    ja: "食で生じる本影と半影",
    kind: "pair",
    palette: "Iris",
    count: 6,
    useEn:
      "For an eclipse model, select a light source (A) and an obstacle (B). Change their spacing to compare the solid umbra with the hatched penumbra behind B.",
    useJa:
      "食の仕組みを学ぶ模式図。光源Aと遮蔽物Bの枠を順に選びます。間隔を変えて、Bの先にできる塗りつぶした本影と斜線の半影を比べます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - x,
        dy = b.y + b.height / 2 - y;
      const distance = Math.hypot(dx, dy),
        length = Math.max(160, distance);
      const tx = distance > 0.001 ? dx / distance : 1,
        ty = distance > 0.001 ? dy / distance : 0;
      const q = (u = 0, v = 0) => ({
        x: x + dx / 2 + (u - 0.5) * length * tx - v * ty,
        y: y + dy / 2 + (u - 0.5) * length * ty + v * tx,
      });
      const sun = Math.min(
        length * 0.21,
        Math.max(18, Math.min(a.width, a.height) * 0.37),
      );
      const disk = Math.min(
        0.65 * sun,
        Math.max(9, Math.min(b.width, b.height) * 0.17),
      );
      const s = Math.min(1, length / 550),
        end = Math.min(0.25, (0.8 * disk) / (sun - disk));
      const inner = (t = 0) => disk + (disk - sun) * t,
        outer = (t = 0) => disk + (disk + sun) * t;
      const n = Math.max(3, Math.min(12, g.count));
      const hatch = { stroke: 4 * s, ink: p.color(0.84) };
      const umbra = p.color(0.35),
        penumbra = p.color(0.9),
        light = p.color(1);
      for (const sign of [-1, 1]) {
        for (const edge of [inner, outer]) {
          p.line(q(0, sign * edge(-1)), q(1 + end, sign * edge(end)), {
            ink: edge === inner ? umbra : penumbra,
            stroke: 5 * s,
          });
        }
        for (let i = 1; i <= n; i++) {
          const t = (i * end) / n,
            u = t - (0.65 * end) / n;
          p.line(q(1 + u, sign * inner(u)), q(1 + t, sign * outer(t)), hatch);
        }
      }
      p.path(
        [
          q(1, -disk),
          q(1 + end, -inner(end)),
          q(1 + end, inner(end)),
          q(1, disk),
        ],
        { closed: true, fill: p.color(0.33), stroke: 0 },
      );
      p.circle(q(0), sun, { fill: "#0c0c15", ink: light, stroke: 8 * s });
      p.circle(q(0), sun * 0.86, { fill: light, stroke: 0 });
      p.line(q(1, -disk), q(1, disk), {
        ink: p.color(0),
        stroke: 15 * s,
        lineCap: "round",
      });
    },
  },
] satisfies readonly Work[];
