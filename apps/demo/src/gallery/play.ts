import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-play-ladder-lottery",
    name: "Follow the ladder",
    ja: "あみだくじの行き先",
    kind: "box",
    palette: "Lagoon",
    count: 10,
    useEn:
      "Drag to space the lanes. Change Count to add rungs, then trace from a top ring, crossing every rung you meet. The solid dot starts a worked route.",
    useJa:
      "枠を広げると道の間隔が変わり、本数で横棒が増減。上の丸から下り、出会う横棒は必ず渡ります。塗り丸が見本の出発点です。",
    draw: function draw(p, g) {
      const b = g.box,
        n = Math.min(18, g.count);
      const s = Math.min(b.width / 6, b.height / (n + 4));
      const at = (lane = 0, t = 0) => ({
        x: b.x + ((lane + 0.5) * b.width) / 6,
        y: b.y + t * b.height,
      });
      const base = { stroke: s * 0.16, ink: p.color(0.64) };
      for (let i = 0; i < 6; i++) {
        p.line(at(i, 0.08), at(i, 0.92), base);
        p.circle(at(i, 0.06), s * 0.36, base);
        p.rect(
          {
            x: at(i).x - s * 0.35,
            y: at(i, 0.94).y - s * 0.35,
            width: s * 0.7,
            height: s * 0.7,
          },
          base,
        );
      }
      let lane = 1;
      const route = [at(lane, 0.06)];
      for (let i = 0; i < n; i++) {
        const t = 0.1 + (0.8 * (i + 1)) / (n + 1);
        const left = (2 * i + 1) % 5;
        p.line(at(left, t), at(left + 1, t), base);
        if (lane === left || lane === left + 1) {
          route.push(at(lane, t));
          lane = lane === left ? left + 1 : left;
          route.push(at(lane, t));
        }
      }
      route.push(at(lane, 0.94));
      p.path(route, { stroke: s * 0.32 });
      p.circle(at(1, 0.06), s * 0.38, { stroke: 0, fill: p.color(0) });
      p.circle(at(lane, 0.94), s * 0.48, { stroke: 0, fill: p.color(0) });
    },
  },
  {
    id: "pg-play-balance-puzzle",
    name: "The missing weight",
    ja: "天秤に足りない重り",
    kind: "box",
    palette: "Citrus",
    count: 5,
    useEn:
      "Stretch the model beam by dragging a box. Count equal steps from the pivot. How many identical discs go in the empty square to balance it?",
    useJa:
      "枠で天秤の模式図を伸縮。支点から等間隔の目盛りを数え、空いた四角に同じ重りを何枚足せば釣り合うか考えます。",
    draw: function draw(p, g) {
      const b = g.box,
        s = Math.min(b.width / 7, b.height / 4);
      const at = (tick = 0, t = 0) => ({
        x: b.x + ((1 + tick) * b.width) / 7,
        y: b.y + t * b.height,
      });
      const line = { ink: p.color(0.3), stroke: s * 0.085 };
      p.path([at(2, 0.22), at(1.38, 0.9), at(2.62, 0.9)], {
        ...line,
        closed: true,
      });
      p.line(at(0, 0.22), at(5, 0.22), { stroke: s * 0.14 });
      for (let i = 0; i <= 5; i++)
        p.circle(at(i, 0.22), s * (i === 2 ? 0.16 : 0.095), {
          fill: p.color(0.7),
          stroke: 0,
        });
      for (const i of [0, 5]) {
        p.path([at(i - 0.8, 0.68), at(i, 0.22), at(i + 0.8, 0.68)], line);
        p.path(
          [
            at(i - 0.85, 0.68),
            at(i - 0.64, 0.81),
            at(i + 0.64, 0.81),
            at(i + 0.85, 0.68),
          ],
          { closed: true, fill: p.color(0.3), stroke: 0 },
        );
      }
      for (const i of [-0.28, 0.28, 0, 4.72]) {
        p.circle(
          { x: at(i).x, y: at(i, 0.68).y - s * (i === 0 ? 0.79 : 0.28) },
          s * 0.25,
          { fill: p.color(0), stroke: 0 },
        );
      }
      p.rect(
        {
          x: at(5.28).x - s * 0.23,
          y: at(5, 0.68).y - 0.52 * s,
          width: s * 0.46,
          height: s * 0.46,
        },
        { stroke: s * 0.055, ink: p.color(0.72) },
      );
    },
  },
  {
    id: "pg-play-tile-slide",
    name: "Eight tiles, one gap",
    ja: "空きマスへスライド",
    kind: "box",
    palette: "Iris",
    count: 8,
    useEn:
      "Drag a box to resize the puzzle. Slide one neighbor along an arrow. Restore one to eight dots in reading order with the gap last.",
    useJa:
      "枠で盤を伸縮。矢印に沿って隣の駒を空きへ動かし、点の数を左上から横に1〜8、右下を空きに戻します。",
    draw: function draw(p, g) {
      const b = g.box,
        w = b.width / 3,
        h = b.height / 3,
        s = Math.min(w, h);
      const board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
      let gap = 8;
      for (const next of [7, 4, 3, 0, 1, 2, 5, 4, 7, 6, 3, 4]) {
        board[gap] = board[next] ?? 0;
        board[next] = 0;
        gap = next;
      }
      p.rect(b, { stroke: s * 0.04, radius: s * 0.16 });
      board.forEach((value, i) => {
        const x = b.x + ((i % 3) + 0.5) * w,
          y = b.y + (Math.floor(i / 3) + 0.5) * h;
        if (!value) {
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            const at = (r = 0, t = 0) => ({
              x: x + s * (r * Math.cos(a) - t * Math.sin(a)),
              y: y + s * (r * Math.sin(a) + t * Math.cos(a)),
            });
            p.path([at(0.31, -0.1), at(0.18), at(0.31, 0.1)], {
              stroke: s * 0.06,
            });
          }
          return;
        }
        const ink = p.color((value - 1) / 7);
        p.rect(
          {
            x: x - w * 0.43,
            y: y - h * 0.43,
            width: w * 0.86,
            height: h * 0.86,
          },
          { radius: s * 0.12, stroke: s * 0.04, ink },
        );
        for (let j = 0; j < value; j++) {
          const spot = [0, 8, 2, 6, 3, 5, 1, 7][j] ?? 4;
          const k = j === value - 1 && value % 2 ? 4 : spot;
          p.circle(
            {
              x: x + ((k % 3) - 1) * s * 0.24,
              y: y + (Math.floor(k / 3) - 1) * s * 0.24,
            },
            s * 0.076,
            { stroke: 0, fill: ink },
          );
        }
      });
    },
  },
  {
    id: "pg-play-fold-mirror",
    name: "Mirror the butterfly",
    ja: "鏡に映るチョウの羽",
    kind: "box",
    palette: "Lagoon",
    count: 12,
    useEn:
      "Drag a wide or tall box to reshape this symmetry exercise. Join the dots across the dashed fold to complete the other wing.",
    useJa:
      "枠の縦横で羽の形が変わる線対称の練習図。破線を折り目に、左の輪郭と対になる点を右で結びます。",
    draw: function draw(p, g) {
      const b = g.box,
        s = Math.min(b.width, b.height);
      const at = (u = 0, v = 0) => ({
        x: b.x + u * b.width,
        y: b.y + v * b.height,
      });
      for (let i = 0; i < 12; i++)
        p.line(at(0.5, i / 12), at(0.5, (i + 0.5) / 12), {
          stroke: s * 0.01,
          ink: p.color(0.65),
        });
      const wing = [
        [0.5, 0.39],
        [0.34, 0.16],
        [0.1, 0.06],
        [0.04, 0.21],
        [0.09, 0.43],
        [0.23, 0.5],
        [0.12, 0.6],
        [0.15, 0.81],
        [0.26, 0.94],
        [0.36, 0.87],
        [0.44, 0.65],
        [0.5, 0.6],
      ];
      p.path(
        wing.map(([u, v]) => at(u, v)),
        { stroke: s * 0.018, ink: p.color(0.28) },
      );
      for (const [u = 0, v = 0] of wing)
        p.circle(at(1 - u, v), s * 0.022, { stroke: 0, fill: p.color(0) });
      p.ellipse(
        {
          x: at(0.48).x,
          y: at(0, 0.31).y,
          width: 0.04 * b.width,
          height: 0.41 * b.height,
        },
        { fill: p.color(0.64), stroke: 0 },
      );
      for (const sign of [-1, 1])
        p.line(at(0.5, 0.35), at(0.5 + sign * 0.05, 0.21), {
          stroke: s * 0.012,
        });
    },
  },
  {
    id: "pg-play-shape-sequence",
    name: "Which turn comes next?",
    ja: "回転カードの空欄",
    kind: "box",
    palette: "Citrus",
    count: 8,
    useEn:
      "Drag a grid for a pattern exercise. Read across each row from the top. Follow the side count and the turning dot, then fill the last card.",
    useJa:
      "枠に合わせて並ぶ規則性の練習カード。上の段から右へ読み、辺の数と丸印の回転を手掛かりに最後の空欄を埋めます。",
    draw: function draw(p, g) {
      const b = g.box,
        cols = b.width >= b.height ? 4 : 2;
      const w = b.width / cols,
        h = (b.height * cols) / 8,
        s = Math.min(w, h);
      for (let i = 0; i < 8; i++) {
        const x = b.x + ((i % cols) + 0.5) * w,
          y = b.y + (Math.floor(i / cols) + 0.5) * h;
        p.rect(
          {
            x: x - 0.455 * w,
            y: y - 0.455 * h,
            width: 0.91 * w,
            height: 0.91 * h,
          },
          {
            radius: s * 0.07,
            stroke: s * (i === 7 ? 0.055 : 0.022),
            ink: p.color(i === 7 ? 0 : 0.83),
          },
        );
        if (i === 7) break;
        const sides = 3 + (i % 3);
        const shape = Array.from({ length: sides }, (_, k) => {
          const a = Math.PI * (i / 4 - 0.5 + (2 * k) / sides);
          return { x: x + 0.3 * s * Math.cos(a), y: y + 0.3 * s * Math.sin(a) };
        });
        p.path(shape, { closed: true, stroke: s * 0.045, ink: p.color(0.35) });
        p.circle(shape[0] ?? { x, y }, s * 0.068, {
          stroke: 0,
          fill: p.color(0),
        });
      }
    },
  },
  {
    id: "pg-play-mini-golf",
    name: "One bank to the cup",
    ja: "壁を使う卓上パット",
    kind: "box",
    palette: "Lagoon",
    count: 2,
    useEn:
      "Drag the model green wider to flatten the shot. Aim from the ball at the top rail and bank between the two blocks into the cup.",
    useJa:
      "枠を広げると反射角が変わるパットの模式図。ボールから上の壁の印を狙い、二つの障害物を避けてカップへ。",
    draw: function draw(p, g) {
      const b = g.box,
        s = Math.min(b.width, b.height);
      const at = (u = 0, v = 0) => ({
        x: b.x + u * b.width,
        y: b.y + v * b.height,
      });
      p.rect(b, { radius: 0.065 * s, stroke: 0.023 * s, ink: p.color(0.28) });
      for (const [u, v] of [
        [0.08, 0.12],
        [0.43, 0.57],
      ]) {
        p.rect(
          { ...at(u, v), width: 0.18 * b.width, height: 0.24 * b.height },
          { radius: 0.02 * s, fill: p.color(0.68), stroke: 0 },
        );
      }
      const ball = at(0.1, 0.82),
        bank = at(0.5, 0),
        cup = at(0.9, 0.82);
      p.path([ball, bank, cup], { stroke: 0.012 * s });
      p.circle(ball, 0.043 * s, { stroke: 0, fill: p.color(0) });
      p.circle(bank, 0.034 * s, { stroke: 0.014 * s, fill: p.color(0.3) });
      p.circle(cup, 0.06 * s, { stroke: 0.023 * s });
      p.line(cup, at(0.9, 0.49), { stroke: 0.012 * s });
      p.path([at(0.9, 0.49), at(0.82, 0.55), at(0.9, 0.59)], {
        closed: true,
        stroke: 0,
        fill: p.color(0),
      });
    },
  },
  {
    id: "pg-play-dot-join",
    name: "Finish the dotted trail",
    ja: "二重丸から点つなぎ",
    kind: "pen",
    palette: "Citrus",
    count: 18,
    useEn:
      "Bend a trail with the pen and adjust Count for denser dots. Start at the double ring and continue the single sample line. Close a loop by returning to the ring.",
    useJa:
      "描いた線の角を残し、ハンドルに沿って点を配置。本数で密度を調整し、二重丸から見本の一辺に続けて結びます。閉じた線なら始点へ戻ります。",
    draw: function draw(p, g) {
      const stride = Math.ceil(g.points.length / 64);
      const anchors = g.points.filter(
        (_, i) => i % stride === 0 || i === g.points.length - 1,
      );
      const first = anchors[0];
      if (!first) return;
      const dots = [{ x: first.x, y: first.y }];
      const segments = anchors.length - (g.closed ? 0 : 1);
      const steps = Math.max(1, Math.ceil(g.count / segments));
      for (let i = 0; i < segments; i++) {
        const a = anchors[i],
          b = anchors[(i + 1) % anchors.length];
        if (!a || !b) continue;
        for (let j = 1; j <= steps; j++) {
          if (g.closed && i === segments - 1 && j === steps) break;
          const t = j / steps,
            u = 1 - t;
          const axis = (v = 0, out = 0, w = 0, into = 0) =>
            u * u * u * v +
            3 * t * u * u * (v + out) +
            3 * t * t * u * (w + into) +
            t * t * t * w;
          const straight = !(a.outDx || a.outDy || b.inDx || b.inDy);
          const x = straight
              ? u * a.x + t * b.x
              : axis(a.x, a.outDx, b.x, b.inDx),
            y = straight ? u * a.y + t * b.y : axis(a.y, a.outDy, b.y, b.inDy);
          const prev = dots.at(-1);
          if (prev && Math.hypot(x - prev.x, y - prev.y) < 1e-6) continue;
          dots.push({ x, y });
        }
      }
      let spacing = 80;
      for (const [i, dot] of dots.entries()) {
        const prev = dots[i - 1];
        if (prev)
          spacing = Math.min(
            spacing,
            Math.hypot(dot.x - prev.x, dot.y - prev.y),
          );
      }
      const r = Math.max(5, spacing * 0.2);
      const next = dots[1];
      if (next) p.line(dots[0] ?? first, next, { stroke: 0.62 * r });
      for (const [i, dot] of dots.entries()) {
        if (i === 0) {
          for (const scale of [1.15, 2.15])
            p.circle(dot, r * scale, { stroke: r * 0.5 });
        } else
          p.circle(dot, r, {
            stroke: 0,
            fill: p.color((i / dots.length) * 0.7),
          });
      }
    },
  },
  {
    id: "pg-play-marble-track",
    name: "Marble fork",
    ja: "分かれ道の玉転がし",
    kind: "pen",
    palette: "Iris",
    count: 6,
    useEn:
      "Draw a marble run. The gates tilt with the bends. Follow the main track to the catcher or take the arrow at the fork. A loop ends where it starts.",
    useJa:
      "コースを描くと曲がりに合わせて門が傾きます。玉を本線の受け皿へ運ぶか、分岐の矢印へ。閉路では始点がゴールです。",
    draw: function draw(p, g) {
      const stride = Math.ceil(g.points.length / 96);
      const path = g.points.filter(
        (_, i) => i % stride === 0 || i === g.points.length - 1,
      );
      const n = path.length - (g.closed ? 0 : 1);
      const gates = Math.min(12, g.count);
      const track = { ink: p.color(0.4), stroke: 10 };
      p.path(path, { ...track, closed: g.closed });
      for (let i = 0; i <= gates; i++) {
        const stop = i === gates;
        const time = stop ? n : (n * (i + 0.5)) / gates;
        const k = Math.min(n - 1, Math.floor(time));
        const a = path[k],
          b = path[(k + 1) % path.length];
        if (!a || !b) continue;
        const t = time - k,
          u = 1 - t;
        const axis = (v = 0, out = 0, w = 0, into = 0) => {
          const m = v + out,
            h = w + into;
          return [
            u ** 3 * v + 3 * u * u * t * m + 3 * u * t * t * h + t ** 3 * w,
            u * u * out + 2 * u * t * (h - m) - t * t * into,
            u * (h - m - out) + t * (m - h - into),
          ];
        };
        const [x = 0, vx = 0, ax = 0] = axis(a.x, a.outDx, b.x, b.inDx);
        const [y = 0, vy = 0, ay = 0] = axis(a.y, a.outDy, b.y, b.inDy);
        // At zero speed, use the outgoing bend, or approach the catcher from behind.
        let dx = vx,
          dy = vy;
        if (Math.hypot(dx, dy) <= 1e-6) {
          dx = stop ? -ax : ax;
          dy = stop ? -ay : ay;
          if (Math.hypot(dx, dy) <= 1e-6) {
            dx = b.x - a.x;
            dy = b.y - a.y;
          }
        }
        const angle = Math.hypot(dx, dy) > 1e-6 ? Math.atan2(dy, dx) : 0;
        const c = Math.cos(angle),
          s = Math.sin(angle);
        const at = (along = 0, across = 0) => ({
          x: x + c * along - s * across,
          y: y + s * along + c * across,
        });
        if (stop) {
          p.path(
            [at(-20, -44), at(24, -36), at(35, 0), at(24, 36), at(-20, 44)],
            { stroke: 14, ink: p.color(1) },
          );
          p.circle(at(), 14, { stroke: 0, fill: p.color(0) });
          break;
        }
        const half = Math.min(
          29 + 11 * (i % 3),
          Math.max(14, Math.min(x, y, g.width - x, g.height - y) - 16),
        );
        p.line(at(0, -half), at(0, half), { stroke: 7 });
        for (const side of [-half, half])
          p.circle(at(0, side), 10, { stroke: 0, fill: p.color(0) });
        if (i === Math.floor(gates / 2)) {
          const tip = at(62, -174);
          const side =
            tip.x < 18 ||
            tip.y < 18 ||
            tip.x > g.width - 18 ||
            tip.y > g.height - 18
              ? 1
              : -1;
          p.path([at(), at(62, side * 84), at(62, side * 139)], {
            stroke: 9,
            ink: p.color(0.8),
          });
          p.path([at(38, side * 132), at(62, side * 174), at(86, side * 132)], {
            closed: true,
            fill: p.color(0.8),
            stroke: 0,
          });
        }
      }
    },
  },
  {
    id: "pg-play-match-silhouette",
    name: "Match the three shadows",
    ja: "三つの影絵合わせ",
    kind: "pair",
    palette: "Citrus",
    count: 3,
    useEn:
      "Pick two layers to place outlines on A and shuffled shadows on B. Follow the example link and match the other two by shape.",
    useJa:
      "二層を選ぶとAに駒、Bに並べ替えた影が入ります。見本の線を手掛かりに、残る二組を形で結びます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const left = Math.min(a.x, b.x),
        right = Math.max(a.x + a.width, b.x + b.width);
      const top = Math.min(a.y, b.y),
        bottom = Math.max(a.y + a.height, b.y + b.height);
      const span = right - left;
      const overlap =
        Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) &&
        Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);
      // Splitting overlapping panels keeps their combined bounds. Fit both
      // together, including strokes, even when handles extend off the page.
      const pad = Math.min(g.width, g.height) * 0.015;
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / span,
        (g.height - 2 * pad) / (bottom - top),
      );
      const shift = (lo = 0, hi = 0, size = 0) =>
        Math.max(
          pad - lo * scale,
          Math.min(((lo + hi) * (1 - scale)) / 2, size - pad - hi * scale),
        );
      const dx = shift(left, right, g.width),
        dy = shift(top, bottom, g.height);
      if (scale < 1 || dx || dy) p.transform([scale, 0, 0, scale, dx, dy]);
      const frames = g.targets.map((f, i) =>
        overlap ? { ...f, x: left + i * span * 0.52, width: span * 0.48 } : f,
      );
      const reverse = !overlap && a.x + a.width / 2 > b.x + b.width / 2;
      const ends = [];
      for (const [i, f] of frames.entries()) {
        const s = Math.min(f.width, f.height);
        p.rect(f, {
          stroke: s * 0.012 * scale,
          radius: s * 0.09,
          ink: p.color(0.75),
        });
        for (let j = 0; j < 3; j++) {
          const shape = (j + 2 * i) % 3;
          const x =
            f.x +
            f.width * (j === 2 ? 0.5 : (j === 0) !== reverse ? 0.27 : 0.73);
          // Keep the linked pieces on the sides facing the other row.
          const down = a.y + a.height / 2 <= b.y + b.height / 2;
          const y = f.y + f.height * ((j === 2) === down ? 0.73 : 0.3);
          const at = (u = 0, v = 0) => ({
            x: x + u * s * 0.18,
            y: y + v * s * 0.18,
          });
          const style = {
            stroke: s * 0.022 * scale,
            ink: p.color(i ? 0.35 : 0),
            fill: i ? p.color(0.35) : null,
          };
          if (shape === 0) {
            p.path(
              [
                at(-1, 0),
                at(0, -1),
                at(1, 0),
                at(0.6, 0),
                at(0.6, 0.9),
                at(-0.6, 0.9),
                at(-0.6, 0),
              ],
              { ...style, closed: true },
            );
          } else if (shape === 1) {
            p.path(
              Array.from({ length: 10 }, (_, k) => {
                const r = k % 2 ? 0.48 : 1.1,
                  angle = (k * Math.PI) / 5;
                return at(r * Math.sin(angle), -r * Math.cos(angle));
              }),
              { ...style, closed: true },
            );
          } else {
            p.path(
              [
                at(-1, -0.6),
                at(-0.45, -0.27),
                at(0.3, -0.8),
                at(1, 0),
                at(0.3, 0.8),
                at(-0.45, 0.27),
                at(-1, 0.6),
              ],
              { ...style, closed: true },
            );
            ends.push(at((i === 0) !== reverse ? 1 : -1, 0));
          }
        }
      }
      const [start, end] = ends;
      if (start && end)
        p.line(start, end, {
          stroke:
            Math.min(a.width, b.width, a.height, b.height) * 0.018 * scale,
          ink: p.color(0.5),
        });
    },
  },
  {
    id: "pg-play-spot-change",
    name: "What changed on the desk?",
    ja: "机の上の違い探し",
    kind: "pair",
    palette: "Lagoon",
    count: 2,
    useEn:
      "Choose two layers to fit a desk scene into each frame. Ignore the change of scale and find the one missing detail in B.",
    useJa:
      "二層を選ぶと各枠の縦横に合わせて机の絵が変形します。大きさの違いを除いて、Bで消えたものを一つ探します。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const left = Math.min(a.x, b.x),
        right = Math.max(a.x + a.width, b.x + b.width);
      const top = Math.min(a.y, b.y),
        bottom = Math.max(a.y + a.height, b.y + b.height);
      const span = right - left;
      const overlap =
        Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) &&
        Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);
      // Splitting overlapping panels keeps their combined bounds. Fit both
      // together, including strokes, even when handles extend off the page.
      const pad = Math.min(g.width, g.height) * 0.015;
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / span,
        (g.height - 2 * pad) / (bottom - top),
      );
      const shift = (lo = 0, hi = 0, size = 0) =>
        Math.max(
          pad - lo * scale,
          Math.min(((lo + hi) * (1 - scale)) / 2, size - pad - hi * scale),
        );
      const dx = shift(left, right, g.width),
        dy = shift(top, bottom, g.height);
      if (scale < 1 || dx || dy) p.transform([scale, 0, 0, scale, dx, dy]);
      for (const [i, f] of g.targets.entries()) {
        const width = overlap ? f.width * 0.48 : f.width;
        const height = f.height;
        const x = overlap ? (i ? right - width : left) : f.x;
        const s = Math.min(width, height);
        const at = (u = 0, v = 0) => ({
          x: x + width * u,
          y: f.y + height * v,
        });
        const box = (x = 0, y = 0, w = 0, h = 0) => ({
          ...at(x, y),
          width: w * width,
          height: h * height,
        });
        const stroke = s * 0.018 * scale;
        p.rect(box(0.02, 0.02, 0.96, 0.96), { stroke, radius: 0.06 * s });
        p.line(at(0.04, 0.76), at(0.96, 0.76), { stroke: stroke * 1.6 });
        for (const u of [0.13, 0.87])
          p.line(at(u, 0.77), at(u, 0.94), { stroke: stroke * 2 });
        for (let k = 0; k < 3; k++) {
          const v = 0.67 - 0.1 * k,
            u = 0.11 + (k % 2) * 0.05;
          p.rect(box(u, v, 0.32, 0.085), {
            stroke,
            radius: 0.025 * s,
            ink: p.color(0.28),
          });
          p.line(at(u + 0.07, v), at(u + 0.07, v + 0.085), { stroke });
        }
        p.path(
          [at(0.2, 0.46), at(0.17, 0.31), at(0.37, 0.31), at(0.34, 0.46)],
          { stroke, closed: true, fill: p.color(0.7) },
        );
        p.line(at(0.27, 0.31), at(0.27, 0.19), { stroke });
        for (const side of [-1, 1]) {
          p.path(
            [
              at(0.27, 0.24),
              at(0.27 + side * 0.04, 0.14),
              at(0.27 + side * 0.14, 0.12),
              at(0.27 + side * 0.1, 0.21),
            ],
            { closed: true, fill: p.color(0.24), stroke: 0 },
          );
        }
        p.ellipse(box(0.64, 0.13, 0.22, 0.26), { stroke });
        p.path([at(0.75, 0.17), at(0.75, 0.26), at(0.81, 0.29)], { stroke });
        p.rect(box(0.59, 0.54, 0.19, 0.21), {
          stroke,
          radius: 0.035 * s,
          ink: p.color(0.26),
        });
        p.line(at(0.6, 0.6), at(0.77, 0.6), { stroke });
        if (i === 0)
          p.bezier(
            at(0.78, 0.58),
            at(0.91, 0.55),
            at(0.91, 0.73),
            at(0.78, 0.71),
            { stroke },
          );
      }
    },
  },
] satisfies readonly Work[];
