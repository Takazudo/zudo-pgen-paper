import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-space-room-plan",
    name: "Studio door clearance",
    ja: "ワンルームの扉と家具",
    kind: "box",
    palette: "Lagoon",
    count: 4,
    useEn:
      "Planning a studio? Resize the room to see how a bed and desk fit around the door swing.",
    useJa:
      "一人暮らしの家具配置に。部屋の枠を変えると、扉の開閉域を空けてベッドと机が収まります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h),
        wall = { stroke: s * 0.042 };
      const at = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      const hinge = at(0.1, 1),
        r = 0.29 * s;
      const tip = { x: hinge.x, y: hinge.y - r };
      const jamb = { x: hinge.x + r, y: hinge.y };
      p.path([hinge, at(0, 1), at(), at(0.36)], wall);
      p.path([at(0.78), at(1), at(1, 1), jamb], wall);
      for (const v of [-0.01, 0.01])
        p.line(at(0.36, v), at(0.78, v), {
          ink: p.color(0.4),
          stroke: s * 0.009,
        });
      p.line(hinge, tip, { stroke: s * 0.021, ink: p.color(0.4) });
      p.path(
        [
          { ...tip, outDx: r * 0.552285 },
          { ...jamb, inDy: -r * 0.552285 },
        ],
        { stroke: 0.01 * s, ink: p.color(0.6) },
      );
      const piece = (u = 0, v = 0, a = 0, b = 0, solid = false) =>
        p.rect(
          { ...at(u, v), width: a * w, height: b * h },
          {
            ink: p.color(0.4),
            stroke: s * 0.012,
            radius: 0.018 * s,
            fill: solid ? p.color(0.85) : null,
          },
        );
      piece(0.66, 0.22, 0.28, 0.7);
      piece(0.69, 0.26, 0.22, 0.13, true);
      p.line(at(0.66, 0.49), at(0.94, 0.49), {
        ink: p.color(0.4),
        stroke: s * 0.01,
      });
      piece(0.08, 0.09, 0.39, 0.2);
      piece(0.19, 0.33, 0.16, 0.13, true);
      piece(0.46, 0.65, 0.14, 0.25);
    },
  },
  {
    id: "pg-space-stair-section",
    name: "Landing between flights",
    ja: "踊り場のある階段断面",
    kind: "box",
    palette: "Citrus",
    count: 10,
    useEn:
      "For a section sketch, stretch the box to change the pitch. Adjust Count to divide the climb around a long landing.",
    useJa:
      "階段断面の検討に。枠の縦横比で勾配が変わり、本数を増やすと長い踊り場の前後が細かい段になります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.min(24, g.count),
        mid = Math.floor(n / 2);
      const rise = (h * 0.71) / n,
        tread = w / (n + 2),
        rail = h * 0.26,
        s = Math.min(w, h);
      const steps = [{ x, y: y + h }],
        posts = [];
      let u = x;
      for (let i = 1; i <= n; i++) {
        const v = y + h - rise * i;
        steps.push({ x: u, y: v });
        posts.push({ x: u, y: v });
        u += tread * (i === mid ? 3 : 1);
        steps.push({ x: u, y: v });
        if (i === mid) posts.push({ x: u - tread, y: v });
        if (i === n) posts.push({ x: u, y: v });
      }
      p.path(steps, { stroke: s * 0.022 });
      const top = posts.map((a) => ({ x: a.x, y: a.y - rail }));
      for (const a of posts)
        p.line(
          a,
          { x: a.x, y: a.y - rail },
          { stroke: s * 0.008, ink: p.color(0.67) },
        );
      p.path(top, { stroke: s * 0.019, ink: p.color(0.33) });
    },
  },
  {
    id: "pg-space-roof-truss",
    name: "Gable truss joints",
    ja: "切妻屋根の小屋組み",
    kind: "box",
    palette: "Iris",
    count: 8,
    useEn:
      "For a framing lesson, drag a taller box to raise the ridge. Change Count to rejoin the zigzag braces at new nodes.",
    useJa:
      "小屋組みの模式図で節点を説明。枠を高くすると棟が上がり、本数を変えると斜材の接点が移ります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.max(6, Math.min(18, 4 * Math.floor(g.count / 4) + 2));
      const s = Math.min(w, h);
      const joint = (i = 0, high = false) => ({
        x: x + (w * i) / n,
        y: y + h * (high ? Math.abs((2 * i) / n - 1) : 1),
      });
      p.path([joint(), joint(n / 2, true), joint(n)], {
        closed: true,
        stroke: s * 0.024,
      });
      const web = [];
      for (let i = 0; i <= n; i++) {
        const high = i % 2 === 1;
        web.push(joint(i, high));
        if (i > 0 && i < n)
          p.line(joint(i), joint(i, true), {
            ink: p.color(0.36),
            stroke: s * 0.007,
          });
      }
      p.path(web, { stroke: s * 0.015, ink: p.color(0.75) });
      for (const node of web)
        p.circle(node, s * 0.018, { fill: p.color(1), stroke: s * 0.005 });
    },
  },
  {
    id: "pg-space-courtyard",
    name: "Three courtyard shadows",
    ja: "中庭に落ちる三つの影",
    kind: "box",
    palette: "Citrus",
    count: 3,
    useEn:
      "For a daylight lesson, resize the block. Compare how far three imaginary shadows reach across the open court.",
    useJa:
      "日照の説明用に建物の枠を変更。中庭の縦横比に応じて、仮想の三方向から落ちる影の重なりが変わる模式図です。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h),
        d = 0.15 * s;
      const inner = { x: x + d, y: y + d, width: w - 2 * d, height: h - 2 * d };
      p.rect(g.box, { stroke: 0.016 * s });
      p.rect(inner, { stroke: 0.016 * s });
      for (const i of [0, 1])
        for (const j of [0, 1])
          p.line(
            { x: x + i * w, y: y + j * h },
            { x: inner.x + i * inner.width, y: inner.y + j * inner.height },
            { stroke: 0.008 * s },
          );
      for (const side of [-1, 0, 1]) {
        const ink = p.color((side + 1) * 0.45);
        const left = side === -1;
        const at = (u = 0, v = 0) =>
          side === 0
            ? { x: inner.x + u * inner.width, y: inner.y + v * s }
            : {
                x: inner.x + (left ? 0 : inner.width) - side * v * s,
                y: inner.y + u * inner.height,
              };
        const a = at(0, side === 1 ? 0.39 : 0.16),
          b = at(1, side === 1 ? 0.13 : 0.47);
        p.path([at(), at(1), b, a], {
          closed: true,
          fill: ink,
          stroke: 0,
          opacity: 0.24,
        });
        p.line(a, b, { ink, stroke: 0.012 * s });
        p.path([at(0.5, -0.13), at(0.5, -0.025)], { stroke: 0.013 * s, ink });
        p.path([at(0.46, -0.07), at(0.5, -0.025), at(0.54, -0.07)], {
          stroke: 0.013 * s,
          ink,
        });
      }
    },
  },
  {
    id: "pg-space-exploded-desk",
    name: "Desk assembly guides",
    ja: "机の組み立て分解図",
    kind: "box",
    palette: "Lagoon",
    count: 4,
    useEn:
      "Illustrating assembly? Widen the box to extend the rails. Follow the dashed guides from the top to all four legs.",
    useJa:
      "机の組立手順を描くときに。枠を広げると横桟が伸び、天板から四脚までの接合位置を破線で追えます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h);
      const at = (u = 0, v = 0, z = 0) => ({
        x: w * (u + 0.23 * z) + x,
        y: h * (v - 0.18 * z) + y,
      });
      const edge = { ink: p.color(0.34), stroke: 0.009 * s, closed: true };
      p.path([at(0, 0.18), at(0.77, 0.18), at(0.77, 0.18, 1), at(0, 0.18, 1)], {
        ...edge,
        fill: p.color(0.84),
      });
      p.path([at(0, 0.18), at(0, 0.23), at(0.77, 0.23), at(0.77, 0.18)], edge);
      p.path(
        [at(0.77, 0.18), at(0.77, 0.23), at(0.77, 0.23, 1), at(0.77, 0.18, 1)],
        edge,
      );
      for (const z of [0.9, 0.1]) {
        const q = (u = 0, v = 0) => at(u, v, z);
        for (const u of [0.06, 0.71]) {
          for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
            const v = 0.25 + k * 0.054;
            p.line(q(u, v), q(u, v + 0.024), { stroke: 0.008 * s });
          }
          p.path(
            [
              q(u - 0.024, 0.715),
              q(u + 0.024, 0.715),
              q(u + 0.024, 1),
              q(u - 0.024, 1),
            ],
            { ...edge, fill: p.color(0.65) },
          );
        }
        p.path([q(0.06, 0.45), q(0.71, 0.45), q(0.71, 0.51), q(0.06, 0.51)], {
          ...edge,
          fill: p.color(0.35),
        });
      }
    },
  },
  {
    id: "pg-space-vault-section",
    name: "Keystones and shared piers",
    ja: "連続アーチと要石",
    kind: "box",
    palette: "Citrus",
    count: 3,
    useEn:
      "For an arcade study, drag the elevation and vary Count. Each new arch shares a pier while its keystone narrows.",
    useJa:
      "回廊の立面スケッチに。枠を描いて本数を増やすと、隣と柱を共有するアーチが増え、頂部の要石が細くなります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.min(8, g.count),
        span = w / (n + 0.36),
        spring = y + 0.48 * h;
      const s = Math.min(h, span);
      for (let i = 0; i <= n; i++) {
        const u = x + span * (i + 0.18);
        p.rect(
          {
            x: u - span * 0.086,
            y: spring + 0.06 * h,
            width: span * 0.172,
            height: h * 0.46,
          },
          { stroke: 0.024 * s },
        );
        p.rect(
          {
            x: u - span * 0.17,
            y: spring,
            width: 0.34 * span,
            height: 0.06 * h,
          },
          { fill: p.color(0.38), stroke: 0 },
        );
        if (i === n) break;
        const c = u + span / 2;
        for (const outer of [true, false]) {
          const rx = span * (outer ? 0.5 : 0.39),
            ry = h * (outer ? 0.43 : 0.34);
          p.path(
            [
              { x: c - rx, y: spring, outDy: -ry * 0.552285 },
              {
                x: c,
                y: spring - ry,
                inDx: -rx * 0.552285,
                outDx: rx * 0.552285,
              },
              { x: c + rx, y: spring, inDy: -ry * 0.552285 },
            ],
            { stroke: s * 0.025 },
          );
        }
        p.path(
          [
            { x: c - span * 0.1, y: y + h * 0.015 },
            { x: c + span * 0.1, y: y + h * 0.015 },
            { x: c + span * 0.055, y: y + h * 0.18 },
            { x: c - span * 0.055, y: y + h * 0.18 },
          ],
          { closed: true, fill: p.color(0.64), stroke: s * 0.012 },
        );
      }
    },
  },
  {
    id: "pg-space-facade-rhythm",
    name: "Shopfronts on a slope",
    ja: "坂道に並ぶ店先",
    kind: "pen",
    palette: "Lagoon",
    count: 7,
    useEn:
      "Sketch a street elevation. Bend the ground line to step the plinths while walls stay upright and sills stay level.",
    useJa:
      "街路の立面スケッチに。地盤線を曲げると、壁は鉛直、窓台は水平のまま、基壇が坂の段差を吸収します。",
    draw: function draw(p, g) {
      const last = g.points.length - 1;
      const step = Math.ceil(g.points.length / 16);
      const points = [];
      for (let i = 0; i < last; i += step) points.push(g.points[i]);
      points.push(g.points[last]);
      const samples = [];
      const divisions = Math.min(20, Math.floor(96 / points.length));
      for (const [i, a] of points.entries()) {
        const b = points[(i + 1) % points.length];
        if (!a || !b || (!g.closed && i === points.length - 1)) break;
        for (let j = i ? 1 : 0; j <= divisions; j++) {
          const t = j / divisions,
            s = 1 - t;
          const cubic = (v = 0, w = 0, out = 0, into = 0) =>
            s * s * s * v +
            3 * s * s * t * (v + out) +
            3 * s * t * t * (w + into) +
            t * t * t * w;
          samples.push({
            x: cubic(a.x, b.x, a.outDx, b.inDx),
            y: 220 + 0.65 * cubic(a.y, b.y, a.outDy, b.inDy),
          });
        }
      }
      const ground = samples;
      p.path(ground, { stroke: 7 });
      const xs = ground.map((a) => a.x);
      const left = Math.min(...xs),
        right = Math.max(...xs),
        width = right - left;
      const n = width < 32 ? 1 : Math.min(12, g.count);
      // Share adjacent edges and use the sampled endpoint exactly.
      // Only a collapsed profile needs a nominal frontage.
      const edge = (i = 0) =>
        width < 1 ? left + 70 * i : i === n ? right : left + (width * i) / n;
      // A strictly monotone street already has a unique height at each sample.
      const ordered =
        ground.every((a, i) => !i || a.x > (xs[i - 1] ?? a.x)) ||
        ground.every((a, i) => !i || a.x < (xs[i - 1] ?? a.x));
      // Only folded streets need a height search at interior samples.
      const cuts = new Set(ordered ? [] : xs);
      for (let i = 0; i <= n; i++) cuts.add(edge(i));
      const positions = [...cuts].sort((a, b) => a - b);
      const heights = new Map();
      // Follow the pen in either direction. Visit only cuts that the
      // current segment crosses, keeping the uppermost intersection.
      let first = 0;
      for (let i = 1; i < ground.length; i++) {
        const a = ground[i - 1],
          b = ground[i];
        if (!a || !b) continue;
        const lo = Math.min(a.x, b.x),
          hi = Math.max(a.x, b.x);
        while (first > 0 && (positions[first - 1] ?? -Infinity) >= lo) first--;
        while ((positions[first] ?? Infinity) < lo) first++;
        for (let j = first; j < positions.length; j++) {
          const x = positions[j];
          if (x === undefined || x > hi) break;
          const y =
            a.x === b.x
              ? Math.min(a.y, b.y)
              : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
          heights.set(x, Math.min(heights.get(x) ?? Infinity, y));
        }
      }
      const level = (x = 0) =>
        heights.get(x) ?? Math.min(...ground.map((a) => a.y));
      const fill = p.color(0.82),
        ink = p.color(0.4);
      let start = { x: left, y: level(left) };
      for (let i = 0; i < n; i++) {
        const x = start.x,
          u = edge(i + 1),
          bay = u - x;
        const base = ground
          .filter((a) => a.x > x && a.x < u)
          .sort((a, b) => a.x - b.x);
        const end = { x: u, y: level(u) };
        const plinth = [
          start,
          ...(ordered ? base : base.map((a) => ({ x: a.x, y: level(a.x) }))),
          end,
        ];
        start = end;
        const floor = Math.min(...plinth.map((a) => a.y)) - 18;
        p.path([...plinth, { x: u, y: floor }, { x, y: floor }], {
          closed: true,
          fill,
          stroke: 2,
        });
        p.rect(
          { x, y: floor - 155, width: bay, height: 155 },
          { stroke: 6, ink },
        );
        p.rect(
          { x: x + 0.21 * bay, y: floor - 116, width: 0.58 * bay, height: 78 },
          { stroke: 4 },
        );
        p.line(
          { x: x + 0.12 * bay, y: floor - 38 },
          { x: x + 0.88 * bay, y: floor - 38 },
          { stroke: 9 },
        );
      }
    },
  },
  {
    id: "pg-space-canopy-ribs",
    name: "Swept canopy ribs",
    ja: "曲面の庇と奥行き梁",
    kind: "pen",
    palette: "Iris",
    count: 5,
    useEn:
      "For a canopy sketch, draw a section and pull its handles. The roof follows the curve with beams at the main joints.",
    useJa:
      "庇の形を検討するときに。断面を描いてハンドルを引くと、屋根が曲面になり、主な折れ点から奥へ梁が通ります。",
    draw: function draw(p, g) {
      // Sample joints directly, keeping both ends.
      const size = g.points.length;
      const dense = size > 256;
      const joints = dense ? 8 : Math.min(size, 36);
      const front = [];
      for (let i = 0; i < joints; i++) {
        const a = g.points[Math.round((i * (size - 1)) / (joints - 1))];
        if (!a) continue;
        front.push({
          x: 50 + 0.8 * a.x,
          y: 155 + 0.76 * a.y,
          inDx: 0.8 * (a.inDx ?? 0),
          inDy: 0.76 * (a.inDy ?? 0),
          outDx: 0.8 * (a.outDx ?? 0),
          outDy: 0.76 * (a.outDy ?? 0),
        });
      }
      const start = front[0];
      if (!start) return;
      if (front.every((a) => Math.hypot(a.x - start.x, a.y - start.y) < 1))
        front.push({ ...start, x: start.x + 90 });
      const depth = (t = 0) => ({ x: 126 * t, y: -112 * t });
      const n = Math.min(dense ? 3 : 10, g.count);
      const offset = depth(1);
      const light = p.color(0.2),
        shade = p.color(0.5);
      const beam = p.color(1);
      const brace = dense ? beam : p.color(0.93),
        pin = dense ? beam : p.color(0.75);
      // A missing handle defaults to zero.
      const pt = (x = 0, y = 0, inDx = 0, inDy = 0, outDx = 0, outDy = 0) => {
        if (!inDx && !inDy)
          return outDx || outDy ? { x, y, outDx, outDy } : { x, y };
        return outDx || outDy
          ? { x, y, inDx, inDy, outDx, outDy }
          : { x, y, inDx, inDy };
      };
      // Follow each cubic back along the far edge with reversed handles.
      for (const [i, a] of front.entries()) {
        const b = front[(i + 1) % front.length];
        if (!b || (!g.closed && i === front.length - 1)) break;
        p.path(
          [
            pt(a.x, a.y, 0, 0, a.outDx, a.outDy),
            pt(b.x, b.y, b.inDx, b.inDy),
            pt(b.x + offset.x, b.y + offset.y, 0, 0, b.inDx, b.inDy),
            pt(a.x + offset.x, a.y + offset.y, a.outDx, a.outDy),
          ],
          {
            closed: true,
            stroke: 0,
            fill: i % 2 ? shade : light,
            opacity: 0.32,
          },
        );
        if (dense) continue;
        const mid = {
          x: (a.x + b.x) / 2 + (3 * (a.outDx + b.inDx)) / 8,
          y: (a.y + b.y) / 2 + (3 * (a.outDy + b.inDy)) / 8,
        };
        p.line(
          mid,
          { x: mid.x + offset.x, y: mid.y + offset.y },
          { stroke: 5, ink: brace },
        );
      }
      for (let i = n; i >= 0; i--) {
        const d = depth(i / n);
        p.path(
          front.map((a) =>
            pt(a.x + d.x, a.y + d.y, a.inDx, a.inDy, a.outDx, a.outDy),
          ),
          {
            closed: g.closed,
            stroke: i === 0 ? 10 : i === n ? 6 : 3,
            ink: p.color((i / n) * 0.7),
          },
        );
      }
      for (const a of front) {
        const joint = { x: a.x, y: a.y };
        p.line(
          joint,
          { x: a.x + offset.x, y: a.y + offset.y },
          { stroke: 9, ink: beam },
        );
        if (!dense) p.circle(joint, 9, { fill: pin, stroke: 3 });
      }
    },
  },
  {
    id: "pg-space-sight-lines",
    name: "Sight cone and depth intervals",
    ja: "視野と距離の区切り",
    kind: "pair",
    palette: "Citrus",
    count: 5,
    useEn:
      "For a sightline study, select viewer A then target B. Swap the layers to move the apex and redraw equal depth intervals.",
    useJa:
      "見通しの説明に。視点A、対象Bの順に選択。逆にすると視野の頂点が移り、等間隔の距離線も引き直されます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      // Control handles may extend outside the canvas. Fit both frames
      // together, reserving room for the eye marker and the target stroke.
      const left = Math.min(a.x, b.x),
        top = Math.min(a.y, b.y);
      const right = Math.max(a.x + a.width, b.x + b.width),
        bottom = Math.max(a.y + a.height, b.y + b.height);
      const pad = 24;
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / (right - left),
        (g.height - 2 * pad) / (bottom - top),
      );
      const shift = (lo = 0, hi = 0, size = 0) =>
        Math.max(
          pad - scale * lo,
          Math.min((size * (1 - scale)) / 2, size - pad - scale * hi),
        );
      const tx = shift(left, right, g.width),
        ty = shift(top, bottom, g.height);
      const project = (x = 0, y = 0) => ({
        x: tx + scale * x,
        y: ty + scale * y,
      });
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const eye = project(x, y);
      const dx = b.x + b.width / 2 - x,
        dy = b.y + b.height / 2 - y;
      const vertical = Math.abs(dx) < Math.abs(dy);
      const target = (u = 0) =>
        vertical
          ? project(b.x + b.width * u, b.y + (dy < 0 ? 0 : b.height))
          : project(b.x + (dx < 0 ? 0 : b.width), b.y + b.height * u);
      const l = target(),
        r = target(1);
      const ray = (end = l, t = 1) => ({
        x: eye.x + t * (end.x - eye.x),
        y: eye.y + t * (end.y - eye.y),
      });
      p.path([eye, l, r], {
        closed: true,
        fill: p.color(0.86),
        opacity: 0.23,
        stroke: 0,
      });
      p.path([l, eye, r], { stroke: 7 });
      p.line(l, r, { stroke: 12, ink: p.color(0.33) });
      const n = Math.min(g.count, 16),
        ink = p.color(0.58);
      for (let i = 1; i < n; i++)
        p.line(ray(l, i / n), ray(r, i / n), { stroke: 4, ink });
      p.line(eye, target(0.5), { stroke: 5 });
      p.circle(eye, 15, { stroke: 6, fill: p.color(0.67) });
    },
  },
  {
    id: "pg-space-two-point-room",
    name: "Street corner in perspective",
    ja: "街角の二点透視図",
    kind: "pair",
    palette: "Iris",
    count: 4,
    useEn:
      "For a perspective lesson, pick two layers as vanishing points. Reverse them to shift the near corner and its window rows.",
    useJa:
      "二点透視の作図練習に。二層の中心を消失点に選び、順を逆にすると手前の角が移り、窓列の収束が変わります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const A = { x: a.x + a.width / 2, y: a.y + a.height / 2 },
        B = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      if (Math.hypot(B.x - A.x, B.y - A.y) < 1) {
        A.x -= 140;
        B.x += 140;
      }
      const corner = { x: A.x * 0.56 + B.x * 0.44, y: A.y * 0.56 + B.y * 0.44 };
      const sideways = Math.abs(B.x - A.x) < Math.abs(B.y - A.y) * 0.6;
      const h = Math.min(240, 0.34 * Math.hypot(B.x - A.x, B.y - A.y));
      const n = Math.min(8, g.count);
      for (const vp of [A, B]) {
        const at = (t = 0, v = 0) => ({
          x: (1 - t) * (corner.x + (sideways ? h * v : 0)) + t * vp.x,
          y: (1 - t) * (corner.y + (sideways ? 0 : h * v)) + t * vp.y,
        });
        const ink = p.color(vp === A ? 0.1 : 0.9);
        for (const v of [-1, 1]) p.line(at(0.74, v), vp, { stroke: 3, ink });
        p.path([at(0, -1), at(0.74, -1), at(0.74, 1), at(0, 1)], {
          closed: true,
          stroke: 7,
          ink,
        });
        for (let i = 0; i < n; i++) {
          // Equal steps in object space get shorter with distance.
          const project = (k = 0) => 1 - 1 / (1 + (2.5 * k) / n);
          const l = project(i + 0.12),
            r = project(i + 0.86);
          for (const v of [-0.75, 0.13])
            p.path([at(l, v), at(r, v), at(r, v + 0.58), at(l, v + 0.58)], {
              closed: true,
              stroke: 3,
              ink,
              fill: ink,
              opacity: 0.68,
            });
        }
        p.circle(vp, 9, { stroke: 4, fill: ink });
      }
      p.line(
        { x: corner.x - (sideways ? h : 0), y: corner.y - (sideways ? 0 : h) },
        { x: corner.x + (sideways ? h : 0), y: corner.y + (sideways ? 0 : h) },
        { stroke: 10 },
      );
    },
  },
] satisfies readonly Work[];
