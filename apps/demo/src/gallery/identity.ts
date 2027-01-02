import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-identity-name-pass",
    name: "Crew photo pass",
    ja: "切欠き付きスタッフ証",
    kind: "box",
    palette: "Lagoon",
    count: 3,
    useEn:
      "For check-in crews. Drag a wider badge to extend the name field, or a tall one to put it below the photo.",
    useJa:
      "受付で配るスタッフ証。横長にドラッグすると氏名欄が伸び、縦長にすると写真の下に移ります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h),
        dark = "#0c0c15";
      const at = (u = 0, v = 0) => ({ x: x + w * u, y: y + h * v });
      const box = (u = 0, v = 0, a = 1, b = 1) => ({
        ...at(u, v),
        width: w * a,
        height: h * b,
      });
      p.path([at(), at(0.89), at(1, 0.12), at(1, 1), at(0, 1)], {
        closed: true,
        stroke: s * 0.018,
        fill: "#192139",
        ink: p.color(0.4),
      });
      p.rect(box(0.4, 0.055, 0.2, 0.054), {
        radius: s * 0.034,
        stroke: s * 0.011,
        ink: p.color(0),
        fill: dark,
      });
      p.rect(box(0, 0.17, 1, 0.2), { fill: p.color(0.32), stroke: 0 });
      for (let i = 0; i < 3; i++) {
        const a = 0.74 + i * 0.07;
        p.path([at(a, 0.21), at(a + 0.044, 0.27), at(a, 0.33)], {
          ink: dark,
          stroke: s * 0.022,
        });
      }
      const tall = w < h;
      const photo = tall
        ? box(0.25, 0.414, 0.5, 0.305)
        : box(0.055, 0.44, 0.29, 0.47);
      p.rect(photo, { stroke: s * 0.012, ink: p.color(0.6), fill: dark });
      for (const dx of [0, 1])
        for (const dy of [0, 1]) {
          const a = photo.x + photo.width * dx,
            b = photo.y + photo.height * dy;
          p.path(
            [
              { x: a + (1 - 2 * dx) * s * 0.061, y: b },
              { x: a, y: b },
              { x: a, y: b + (1 - 2 * dy) * s * 0.061 },
            ],
            { stroke: s * 0.022, ink: p.color(0) },
          );
        }
      if (!tall)
        for (let i = 0; i < 6; i++) {
          const a = 0.42 + i * 0.037;
          p.line(at(a, 0.49), at(a + 0.018, 0.44), {
            stroke: s * 0.016,
            ink: p.color(i / 5),
          });
        }
      p.rect(tall ? box(0.08, 0.77, 0.84, 0.17) : box(0.41, 0.56, 0.53, 0.29), {
        radius: s * 0.018,
        fill: p.color(0),
        stroke: 0,
      });
    },
  },
  {
    id: "pg-identity-stamp-rally",
    name: "Passport to the prize desk",
    ja: "景品引換付きスタンプラリー",
    kind: "box",
    palette: "Citrus",
    count: 8,
    useEn:
      "For rally hosts. Drag the card to space eight stamp stops along a winding route to the large claim box.",
    useJa:
      "回遊イベントの台紙。ドラッグで枠を広げると、引換欄まで蛇行する8か所の押印間隔が広がります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const s = Math.min(w, h),
        r = s * 0.099;
      const frame = { stroke: s * 0.012, ink: p.color(0) };
      p.rect(g.box, { ...frame, radius: s * 0.05, fill: "#241c2b" });
      const stop = (i = 0) => {
        const row = Math.floor(i / 3),
          col = row === 1 ? 2 - (i % 3) : i % 3;
        return {
          x: x + w * (0.175 + 0.31 * col),
          y: y + h * (0.19 + 0.31 * row),
        };
      };
      const link = { ink: p.color(0.33), stroke: s * 0.012 };
      const outlines = [0, 4, 5, 6].map((sides) =>
        Array.from({ length: sides }, (_, j) => {
          const angle = (j * 2 * Math.PI) / sides - Math.PI / 2;
          return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
        }),
      );
      let a = stop(0);
      for (let i = 0; i < 8; i++) {
        const b = stop(i + 1);
        const dx = Math.sign(b.x - a.x),
          dy = Math.sign(b.y - a.y);
        const gap = i === 7 ? 0.135 * w : r * 1.13;
        const tip = { x: b.x - dx * gap, y: b.y - dy * gap };
        p.line({ x: a.x + dx * r * 1.13, y: a.y + dy * r * 1.13 }, tip, link);
        p.path(
          [-1, 0, 1].map((k) => ({
            x: tip.x - r * (0.29 * Math.abs(k) * dx + 0.24 * k * dy),
            y: tip.y - r * (0.29 * Math.abs(k) * dy + 0.24 * k * dx),
          })),
          link,
        );
        const outline = outlines[i % 4];
        if (!outline?.length) p.circle(a, r, frame);
        else
          p.path(
            outline.map((pt) => ({ x: a.x + pt.x, y: a.y + pt.y })),
            { ...frame, closed: true },
          );
        a = b;
      }
      const prize = a;
      p.rect(
        {
          x: prize.x - w * 0.116,
          y: prize.y - h * 0.125,
          width: w * 0.232,
          height: h * 0.25,
        },
        { radius: s * 0.028, ink: p.color(0.64), stroke: s * 0.02 },
      );
      p.rect(
        {
          x: prize.x - w * 0.095,
          y: prize.y - h * 0.05,
          width: w * 0.19,
          height: h * 0.15,
        },
        { ...frame, radius: s * 0.008 },
      );
      p.path(
        [-1, 0, 1].map((k) => ({
          x: prize.x + k * r * 0.35,
          y: prize.y - h * (0.073 + 0.021 * Math.abs(k)),
        })),
        { ...frame },
      );
    },
  },
  {
    id: "pg-identity-wristband",
    name: "Re-entry lightning band",
    ja: "稲妻の再入場バンド",
    kind: "box",
    palette: "Iris",
    count: 5,
    useEn:
      "For gate staff. Drag along the long side to orient the clasp and stretch the strap around the lightning cutout.",
    useJa:
      "ゲートで再入場を識別。ドラッグした枠の長辺に沿って留め具が向きを変え、稲妻の両側の帯が伸びます。",
    draw: function draw(p, g) {
      const b = g.box,
        vertical = b.height > b.width;
      const length = Math.max(b.width, b.height),
        s = Math.min(b.width, b.height, length * 0.19);
      const at = (u = 0, v = 0) => ({
        x: b.x + b.width / 2 + (vertical ? -v * s : u * length),
        y: b.y + b.height / 2 + (vertical ? u * length : v * s),
      });
      const dark = "#0c0c15";
      p.path(
        [
          at(-0.5, -0.18),
          at(-0.47, -0.32),
          at(0.4, -0.32),
          at(0.4, -0.14),
          at(0.439, -0.14),
          at(0.439, -0.26),
          at(0.5, 0),
          at(0.439, 0.26),
          at(0.439, 0.14),
          at(0.4, 0.14),
          at(0.4, 0.32),
          at(-0.47, 0.32),
          at(-0.5, 0.18),
        ],
        { closed: true, fill: p.color(0.04), stroke: 0 },
      );
      for (let i = 0; i < 5; i++)
        p.circle(at(-0.454 + 0.052 * i), s * 0.072, { fill: dark, stroke: 0 });
      for (let i = 0; i < 4; i++) {
        const u = 0.205 + i * 0.044;
        p.line(at(u, -0.32), at(u - 0.035, 0.32), {
          stroke: s * 0.084,
          ink: p.color(0.45 + i * 0.16),
        });
      }
      p.path(
        [
          at(-0.137, -0.18),
          at(-0.08, -0.5),
          at(0.09, -0.5),
          at(0.142, 0),
          at(0.08, 0.5),
          at(-0.09, 0.5),
          at(-0.137, 0.18),
        ],
        { closed: true, ink: dark, stroke: s * 0.047, fill: p.color(0.85) },
      );
      p.path(
        [
          at(-0.022, -0.36),
          at(0.064, -0.36),
          at(0.007, -0.057),
          at(0.068, -0.057),
          at(-0.042, 0.37),
          at(-0.014, 0.071),
          at(-0.082, 0.071),
        ],
        { closed: true, stroke: 0, fill: dark },
      );
    },
  },
  {
    id: "pg-identity-podium-award",
    name: "Pleated winner’s rosette",
    ja: "表彰用の扇ひだロゼット",
    kind: "box",
    palette: "Citrus",
    count: 18,
    useEn:
      "For award presenters. Drag a tall box for longer tails and adjust Count to fold more pleats around the blank medal.",
    useJa:
      "表彰式の胸飾り。縦長にドラッグすると垂れが伸び、本数を増やすと無地のメダルを囲むひだが細かくなります。",
    draw: function draw(p, g) {
      const b = g.box,
        r = Math.min(b.width * 0.49, b.height * 0.34);
      const x = b.x + b.width / 2,
        y = b.y + r;
      const bottom = b.y + b.height;
      const dark = "#0c0c15";
      for (const sign of [-1, 1]) {
        const tip = (d = 0, up = 0) => ({
          x: x + sign * r * d,
          y: bottom - up * r,
        });
        p.path(
          [
            { x, y },
            { x: x + sign * r * 0.47, y },
            tip(0.92),
            tip(0.61, 0.27),
            tip(0.36, 0.11),
          ],
          {
            closed: true,
            fill: p.color(sign < 0 ? 0.65 : 0.33),
            ink: dark,
            stroke: r * 0.029,
          },
        );
        p.line({ x: x + sign * r * 0.35, y: y + r * 0.73 }, tip(0.67, 0.39), {
          ink: dark,
          stroke: r * 0.037,
        });
      }
      const folds = Math.max(8, Math.min(36, g.count));
      const polar = (index = 0, d = 1) => {
        const angle = (index * 2 * Math.PI) / folds;
        return {
          x: x + r * d * Math.cos(angle),
          y: y + r * d * Math.sin(angle),
        };
      };
      const even = p.color(0.44),
        odd = p.color(0.24);
      const crease = { closed: true, stroke: 0, fill: p.color(0.07) };
      for (let i = 0; i < folds; i++) {
        const tip = polar(i + 0.36);
        p.path(
          [
            polar(i - 0.42, 0.39),
            polar(i - 0.21, 0.84),
            tip,
            polar(i + 1.03, 0.86),
            polar(i + 0.81, 0.43),
          ],
          {
            closed: true,
            ink: dark,
            stroke: r * 0.022,
            fill: i % 2 ? odd : even,
          },
        );
        p.path([polar(i, 0.48), tip, polar(i + 0.53, 0.45)], crease);
      }
      p.circle({ x, y }, r * 0.6, {
        ink: dark,
        stroke: r * 0.041,
        fill: p.color(0.66),
      });
      p.circle({ x, y }, r * 0.49, {
        ink: dark,
        stroke: r * 0.028,
        fill: p.color(0),
      });
    },
  },
  {
    id: "pg-identity-photo-booth",
    name: "Curtain call photo frame",
    ja: "記念撮影の舞台幕",
    kind: "box",
    palette: "Iris",
    count: 5,
    useEn:
      "For photo booth hosts. Drag to widen the space between the curtains. Count changes the hanging stars.",
    useJa:
      "記念撮影用に横へドラッグして幕の間を広げます。本数で上部に吊るす星の数を変えられます。",
    draw: function draw(p, g) {
      const b = g.box,
        w = b.width,
        h = b.height,
        s = Math.min(w, h);
      const dark = "#0c0c15";
      const at = (u = 0, v = 0) => ({ x: b.x + u * w, y: b.y + v * h });
      p.rect(b, { stroke: s * 0.022, ink: p.color(0.35) });
      p.path(
        [
          at(0),
          at(1),
          { ...at(1, 0.08), outDx: -w * 0.2 },
          {
            ...at(0.59, 0.046),
            inDx: w * 0.14,
            inDy: h * 0.16,
            outDx: -w * 0.23,
            outDy: h * 0.15,
          },
          { ...at(0, 0.085), inDx: w * 0.18, inDy: h * 0.093 },
        ],
        { closed: true, fill: p.color(0.32), ink: dark, stroke: s * 0.012 },
      );
      const cord = p.color(0),
        accent = p.color(1);
      for (const side of [0, 1]) {
        const d = side ? -1 : 1;
        const tie = side ? 0.455 : 0.61;
        const edge = (u = 0, v = 0) => at(side + d * u, v);
        const style = Object.freeze({
          closed: true,
          stroke: s * 0.012,
          ink: dark,
          fill: p.color(side ? 0.59 : 0.74),
        });
        p.path(
          [
            edge(),
            edge(0.24),
            {
              ...edge(0.122, tie),
              inDx: d * w * 0.112,
              inDy: -h * 0.15,
              outDx: d * w * 0.067,
              outDy: h * 0.15,
            },
            edge(side ? 0.185 : 0.15, 1),
            edge(0, 1),
          ],
          style,
        );
        for (const k of [0.07, 0.15]) {
          p.path(
            [
              edge(k),
              {
                ...edge(k * 0.58, tie),
                inDx: d * w * k * 0.53,
                inDy: -h * 0.21,
              },
              edge(k * 0.88, 1),
            ],
            { stroke: s * 0.012, ink: dark },
          );
        }
        p.path(
          [
            edge(0, tie - 0.054),
            edge(0.144, tie - 0.03),
            edge(0.144, tie + 0.035),
            edge(0, tie + 0.047),
          ],
          { ...style, fill: accent },
        );
      }
      const n = Math.min(9, Math.max(2, g.count));
      const star = Array.from({ length: 8 }, (_, j) => {
        const a = (j * Math.PI) / 4,
          r = s * (j % 2 ? 0.012 : 0.036);
        return { x: r * Math.cos(a), y: r * Math.sin(a) };
      });
      for (let i = 0; i < n; i++) {
        const u = 0.28 + (0.44 * i) / (n - 1),
          v = i % 2 ? 0.181 : 0.227;
        p.line(at(u, 0.03), at(u, v), { stroke: s * 0.007, ink: cord });
        const center = at(u, v);
        p.path(
          star.map((pt) => ({ x: center.x + pt.x, y: center.y + pt.y })),
          { closed: true, fill: i % 2 ? cord : accent, stroke: 0 },
        );
      }
      p.rect(
        { ...at(0.215, 0.848), width: w * 0.57, height: h * 0.152 },
        {
          ink: p.color(0.21),
          stroke: s * 0.017,
          radius: s * 0.035,
          fill: "#201938",
        },
      );
      for (const u of [0.254, 0.746])
        p.circle(at(u, 0.924), s * 0.014, { fill: accent, stroke: 0 });
    },
  },
  {
    id: "pg-identity-record-sleeve",
    name: "Listening room record sleeve",
    ja: "試聴展示のレコード袋",
    kind: "box",
    palette: "Lagoon",
    count: 6,
    useEn:
      "For record curators. Drag a wider box to slide the disc and tilted liner farther out of the square jacket.",
    useJa:
      "試聴コーナーの展示用。横長にドラッグすると、正方形の袋から円盤と傾いた内袋がさらにのぞきます。",
    draw: function draw(p, g) {
      const b = g.box,
        s = Math.min(b.width / 1.7, b.height / 1.35);
      const reach = Math.min(0.7, 0.22 + (0.33 * b.width) / b.height);
      const x = b.x + (b.width - s * (1 + reach)) / 2,
        y = b.y + (b.height - s * 1.35) / 2 + s * 0.35;
      const at = (u = 0, v = 0) => ({ x: x + s * u, y: y + s * v });
      const dark = "#0c0c15",
        edge = { ink: p.color(0), stroke: s * 0.016 };
      const center = at(0.5 + reach, 0.38);
      p.circle(center, 0.49 * s, { ...edge, fill: dark });
      for (let i = 0; i < 6; i++)
        p.circle(center, s * (0.445 - i * 0.04), {
          stroke: 0.009 * s,
          ink: p.color(0.25 + i * 0.12),
        });
      p.circle(center, 0.168 * s, { stroke: 0, fill: p.color(0.07) });
      p.circle(center, 0.032 * s, { stroke: 0, fill: dark });
      const a = reach * 0.52;
      p.path(
        [
          at(0.06, -0.13),
          at(0.96 + a, -0.32),
          at(1.14 + a, 0.57),
          at(0.24, 0.76),
        ],
        { closed: true, fill: p.color(0.41), ink: dark, stroke: s * 0.016 },
      );
      p.line(at(0.22, -0.07), at(0.91 + a, -0.215), {
        ink: dark,
        stroke: s * 0.025,
      });
      p.path(
        [
          at(),
          { ...at(0.38), outDy: s * 0.16 },
          { ...at(0.62), inDy: s * 0.16 },
          at(1),
          at(1, 1),
          at(0, 1),
        ],
        { ...edge, closed: true, fill: "#13203c" },
      );
      p.rect(
        { ...at(0.04, 0.05), width: s * 0.104, height: s * 0.9 },
        { stroke: 0, fill: p.color(0.07) },
      );
      for (let i = 0; i < 3; i++)
        p.line(at(0.04, 0.74 + i * 0.05), at(0.144, 0.74 + i * 0.05), {
          ink: dark,
          stroke: s * 0.022,
        });
      for (let i = 0; i < 6; i++) {
        const v = 0.36 + i * 0.087;
        p.path(
          [
            at(0.24, v),
            { ...at(0.49, v - 0.115), inDx: -s * 0.16, outDx: s * 0.16 },
            { ...at(0.743, v + 0.018), inDx: -s * 0.12, outDx: s * 0.087 },
            at(0.92, v - 0.093),
          ],
          { stroke: s * 0.044, ink: p.color(i / 5) },
        );
      }
    },
  },
  {
    id: "pg-identity-festival-lights",
    name: "Festival pendant lights",
    ja: "会場を照らす吊り電飾",
    kind: "pen",
    palette: "Citrus",
    count: 15,
    useEn:
      "For venue decorators. Bend the wire with the pen or close a loop. The shades hang straight down even on slopes.",
    useJa:
      "会場装飾用にペンで配線を曲げたり閉じたりします。線の傾きにかかわらず笠と電球は真下に下がります。",
    draw: function draw(p, g) {
      const pts = g.points,
        spans = pts.length - (g.closed ? 0 : 1);
      // Resolve relative handles once per span, even on the closing segment.
      const controls = (i = 0) => {
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (!a || !b) throw Error();
        return {
          i,
          a,
          b,
          outX: a.x + (a.outDx ?? 0),
          outY: a.y + (a.outDy ?? 0),
          inX: b.x + (b.inDx ?? 0),
          inY: b.y + (b.inDy ?? 0),
        };
      };
      let span = controls();
      const sample = (q = 0) => {
        const i = Math.min(spans - 1, Math.floor(q)),
          t = q - i,
          u = 1 - t;
        if (span.i !== i) span = controls(i);
        // The two coordinates use the same four Bézier weights.
        const startWeight = u * u * u,
          outWeight = 3 * u * u * t,
          inWeight = 3 * u * t * t,
          endWeight = t * t * t;
        return {
          x:
            startWeight * span.a.x +
            outWeight * span.outX +
            inWeight * span.inX +
            endWeight * span.b.x,
          y:
            startWeight * span.a.y +
            outWeight * span.outY +
            inWeight * span.inY +
            endWeight * span.b.y,
        };
      };
      // A bounded length table keeps spacing independent of anchor density.
      const steps = Math.min(384, spans * 48);
      const start = sample(),
        lengths = [0];
      const sampledWire = pts.length > 256 ? [start] : null;
      let prev = start,
        length = 0;
      for (let i = 1; i <= steps; i++) {
        const pt = sample((i * spans) / steps);
        length += Math.hypot(pt.x - prev.x, pt.y - prev.y);
        sampledWire?.push(pt);
        lengths.push(length);
        prev = pt;
      }
      let cursor = 1;
      const along = (fraction = 0) => {
        if (length < 1)
          return { x: start.x + 120 * (fraction - 0.5), y: start.y };
        const goal = length * fraction;
        while (cursor < steps && (lengths[cursor] ?? 0) < goal) cursor++;
        const low = lengths[cursor - 1] ?? 0,
          range = (lengths[cursor] ?? 0) - low;
        return sample(
          ((cursor - 1 + (range ? (goal - low) / range : 0)) * spans) / steps,
        );
      };
      const wire = { stroke: 5, ink: p.color(0.07) };
      if (length < 1) p.line(along(0), along(1), wire);
      else p.path(sampledWire ?? pts, { ...wire, closed: g.closed });
      const n = Math.min(g.count, 27, Math.max(2, Math.floor(length / 55)));
      const unit = Math.min(1, (length < 1 ? 120 : length) / n / 64);
      const dark = "#0c0c15";
      const hook = { stroke: 0, fill: p.color(0.4) };
      const bulb = p.color(0);
      const shades = [0, 1, 2].map((i) => p.color(0.28 + (0.58 * i) / 2));
      for (let i = 0; i < n; i++) {
        const a = along((i + 0.5) / n);
        const s = Math.min(unit, Math.max(0.12, (g.height - a.y - 4) / 105));
        const drop = (i % 2 ? 62 : 31) * s;
        const at = (dx = 0, dy = 0) => ({
          x: a.x + s * dx,
          y: a.y + drop + s * dy,
        });
        p.line(a, at(), { ...wire, stroke: s * 4 });
        p.circle(a, 6 * s, hook);
        p.circle(at(0, 23), 16 * s, {
          ink: dark,
          stroke: s * 3,
          fill: bulb,
        });
        p.path([at(-8), at(8), at(24, 21), at(-24, 21)], {
          closed: true,
          stroke: s * 3,
          ink: dark,
          fill: shades[i % 3] ?? bulb,
        });
      }
    },
  },
  {
    id: "pg-identity-finish-arch",
    name: "Chequered finish gantry",
    ja: "市松布のゴールゲート",
    kind: "pen",
    palette: "Lagoon",
    count: 24,
    useEn:
      "For race organisers. Trace the top edge to bend the two rows of checks. The ends set the posts, or close the path for a loop.",
    useJa:
      "レースのゴール用。上辺を描くと二段の市松布が曲がり、両端に柱が立ちます。閉じると輪になります。",
    draw: function draw(p, g) {
      const pts = g.points,
        spans = pts.length - (g.closed ? 0 : 1);
      const sample = (q = 0) => {
        const i = Math.min(spans - 1, Math.floor(q)),
          t = q - i,
          u = 1 - t;
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (!a || !b) throw Error();
        // The two coordinates use the same four Bézier weights.
        const startWeight = u * u * u,
          outWeight = 3 * u * u * t,
          inWeight = 3 * u * t * t,
          endWeight = t * t * t;
        return {
          x:
            startWeight * a.x +
            outWeight * (a.x + (a.outDx ?? 0)) +
            inWeight * (b.x + (b.inDx ?? 0)) +
            endWeight * b.x,
          y:
            startWeight * a.y +
            outWeight * (a.y + (a.outDy ?? 0)) +
            inWeight * (b.y + (b.inDy ?? 0)) +
            endWeight * b.y,
        };
      };
      // A bounded length table keeps spacing independent of anchor density.
      const straight =
        spans === 1 &&
        !pts[0]?.outDx &&
        !pts[0]?.outDy &&
        !pts[1]?.inDx &&
        !pts[1]?.inDy;
      const steps = straight ? 1 : Math.min(384, spans * 48);
      const start = sample(),
        lengths = [0];
      let prev = start,
        length = 0;
      for (let i = 1; i <= steps; i++) {
        const pt = sample((i * spans) / steps);
        length += Math.hypot(pt.x - prev.x, pt.y - prev.y);
        lengths.push(length);
        prev = pt;
      }
      let cursor = 1;
      const along = (fraction = 0) => {
        if (length < 1)
          return { x: start.x + 120 * (fraction - 0.5), y: start.y };
        if (straight)
          return {
            x: start.x + (prev.x - start.x) * fraction,
            y: start.y + (prev.y - start.y) * fraction,
          };
        const goal = length * fraction;
        while (cursor < steps && (lengths[cursor] ?? 0) < goal) cursor++;
        const low = lengths[cursor - 1] ?? 0,
          range = (lengths[cursor] ?? 0) - low;
        return sample(
          ((cursor - 1 + (range ? (goal - low) / range : 0)) * spans) / steps,
        );
      };
      // Use complete pairs of checks and avoid crowding short spans.
      const n =
        2 *
        Math.max(
          2,
          Math.min(16, Math.floor(length / 96), Math.round(g.count / 2)),
        );
      const size = Math.min(29, ((length < 1 ? 120 : length) / n) * 0.72);
      const rail = Array.from({ length: 2 * n + 1 }, (_, i) =>
        along(i / (2 * n)),
      );
      const end = rail[g.closed && length >= 1 ? n : 2 * n] ?? start;
      const first = rail[0] ?? start;
      const footing =
        Math.max(first.y, end.y) +
        Math.min(255, Math.max(42, g.height - Math.max(first.y, end.y) - 35));
      const dark = "#0c0c15";
      const light = p.color(0),
        seam = p.color(0.45);
      const post = p.color(0.62),
        shoe = p.color(0.23);
      for (const a of [first, end]) {
        const spread = first.x > end.x ? -52 : 52;
        const x =
          a.x +
          (Math.abs(first.x - end.x) < 100
            ? a === first
              ? -spread
              : spread
            : 0);
        const base = { x, y: footing };
        p.line(a, base, { stroke: 23, ink: post });
        p.line(a, base, { stroke: 8, ink: dark });
        p.rect(
          { x: x - 23, y: footing - 34, width: 46, height: 34 },
          { stroke: 0, fill: shoe },
        );
        p.rect(
          { x: x - 44, y: footing, width: 88, height: 19 },
          { radius: 4, stroke: 0, fill: light },
        );
      }
      // Each cross-section belongs to both rows and may join two columns.
      const sections = rail.map((a, i) => {
        const b = rail[i - 1] ?? (g.closed ? rail[2 * n - 1] : a) ?? a;
        const c = rail[i + 1] ?? (g.closed ? rail[1] : a) ?? a;
        const dx = c.x - b.x,
          dy = c.y - b.y,
          d = Math.hypot(dx, dy);
        const x = size * (d > 1e-6 ? dy / d : 0),
          y = size * (d > 1e-6 ? dx / d : 1);
        return {
          center: a,
          upper: { x: a.x + x, y: a.y - y },
          lower: { x: a.x - x, y: a.y + y },
        };
      });
      const bright = { closed: true, fill: light };
      const shade = Object.freeze({ closed: true, fill: dark });
      p.save();
      p.style({ stroke: 1.6, ink: seam });
      for (let i = 0; i < n; i++) {
        const j = 2 * i;
        const a = sections[j],
          b = sections[j + 1],
          c = sections[j + 2];
        if (!a || !b || !c) throw Error();
        p.path(
          [a.center, b.center, c.center, c.upper, b.upper, a.upper],
          i % 2 ? bright : shade,
        );
        p.path(
          [a.center, b.center, c.center, c.lower, b.lower, a.lower],
          i % 2 ? shade : bright,
        );
      }
      p.restore();
    },
  },
  {
    id: "pg-identity-linked-seals",
    name: "Split kingfisher seal",
    ja: "共同開催のカワセミ割印",
    kind: "pair",
    palette: "Citrus",
    count: 2,
    useEn:
      "For co-hosts. Pick A then B to put the wing and beak on facing edges. Align the two seams to complete the bird.",
    useJa:
      "共催者の控え用。A、Bの順で選ぶと向かい合う縁に翼とくちばしが分かれ、切り口を合わせると一羽になります。",
    draw: function draw(p, g) {
      // Keep the two frames intact. Separate facing edges before fitting the pair.
      const a = { ...g.targets[0] },
        b = { ...g.targets[1] };
      const dx = b.x - a.x + (b.width - a.width) / 2,
        dy = b.y - a.y + (b.height - a.height) / 2;
      const gap =
        Math.max(Math.min(a.width, a.height), Math.min(b.width, b.height)) *
        0.06;
      const across = (a.width + b.width) / 2 + gap - Math.abs(dx),
        down = (a.height + b.height) / 2 + gap - Math.abs(dy);
      const vertical = across > 0 && (down <= 0 || Math.abs(dy) > Math.abs(dx));
      const dir = (vertical ? dy : dx) < 0 ? -1 : 1;
      const axis = vertical ? "y" : "x";
      const shift = (dir * Math.max(0, vertical ? down : across)) / 2;
      a[axis] -= shift;
      b[axis] += shift;

      // Relative handles can put editable layer bounds outside the canvas.
      const pad = Math.min(g.width, g.height) * 0.02;
      const minX = Math.min(a.x, b.x),
        minY = Math.min(a.y, b.y);
      const width = Math.max(a.x + a.width, b.x + b.width) - minX,
        height = Math.max(a.y + a.height, b.y + b.height) - minY;
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / width,
        (g.height - 2 * pad) / height,
      );
      const origin = (start = 0, size = 0, limit = 0) =>
        Math.max(
          pad,
          Math.min(
            start + (size * (1 - scale)) / 2,
            limit - pad - size * scale,
          ),
        );
      const x0 = origin(minX, width, g.width),
        y0 = origin(minY, height, g.height);
      for (const t of [a, b]) {
        t.x = x0 + (t.x - minX) * scale;
        t.y = y0 + (t.y - minY) * scale;
        t.width *= scale;
        t.height *= scale;
      }
      const r = Math.min(a.width, b.width, a.height, b.height) * 0.43;
      const dark = "#0c0c15";
      for (const left of [true, false]) {
        const t = left ? a : b,
          side = left ? dir : -dir;
        const x = t.x + t.width * (vertical ? 0.5 : (1 + side) / 2);
        const y = t.y + t.height * (vertical ? (1 + side) / 2 : 0.5);
        const at = (u = 0, v = 0) => ({
          x: x + r * (vertical ? -v : dir * u),
          y: y + r * (vertical ? dir * u : v),
        });
        const far = ((left ? -1 : 1) * (vertical ? t.height : t.width)) / r;
        const half = (vertical ? t.width : t.height) / (2 * r);
        p.path(
          [
            at(0, -0.51),
            at(0, -half),
            at(far, -half),
            at(far, half),
            at(0, half),
            at(0, 0.56),
          ],
          { ink: p.color(0.67), stroke: r * 0.034 },
        );
        for (const v of [-0.91, 0.91])
          p.line(at(0, v), at(left ? -0.13 : 0.13, v), {
            ink: p.color(0),
            stroke: r * 0.041,
          });
        // Traverse the outside contour continuously from wing to bill.
        const outline = left
          ? [
              at(0, 0.56),
              at(-0.89, 0.87),
              at(-0.53, 0.28),
              at(-0.96, 0.03),
              at(-0.54, -0.04),
              at(-0.85, -0.69),
              at(-0.24, -0.34),
              at(0, -0.51),
            ]
          : [
              at(0, -0.51),
              {
                ...at(0.56, -0.35),
                inDx: vertical ? r * 0.35 : 0,
                inDy: vertical ? 0 : -r * 0.35,
              },
              at(1, -0.17),
              at(0.5, -0.08),
              at(0.36, 0.28),
              at(0, 0.56),
            ];
        p.path(outline, {
          fill: p.color(0.32),
          ink: p.color(0),
          stroke: r * 0.037,
        });
        if (left)
          p.path(
            [
              at(-0.52, -0.29),
              at(-0.1, 0.04),
              at(-0.52, 0.12),
              at(-0.27, 0.04),
            ],
            { closed: true, fill: dark, stroke: 0 },
          );
        else {
          p.circle(at(0.29, -0.27), r * 0.103, { fill: dark, stroke: 0 });
          p.circle(at(0.31, -0.3), r * 0.034, { fill: p.color(0), stroke: 0 });
        }
      }
    },
  },
  {
    id: "pg-identity-exhibit-key",
    name: "Specimen label key",
    ja: "標本展示と記入式凡例",
    kind: "pair",
    palette: "Lagoon",
    count: 3,
    useEn:
      "For exhibit guides. Select the specimen tray first and the label panel second. Matching symbols keep each blank paired as the frames move.",
    useJa:
      "展示案内用。標本の枠、説明の枠の順に選択します。枠を動かしても三つの記号で標本と記入欄を照合できます。",
    draw: function draw(p, g) {
      // Keep the two frames intact. Separate facing edges before fitting the pair.
      const a = { ...g.targets[0] },
        b = { ...g.targets[1] };
      const dx = b.x - a.x + (b.width - a.width) / 2,
        dy = b.y - a.y + (b.height - a.height) / 2;
      const gap =
        Math.max(Math.min(a.width, a.height), Math.min(b.width, b.height)) *
        0.06;
      const across = (a.width + b.width) / 2 + gap - Math.abs(dx),
        down = (a.height + b.height) / 2 + gap - Math.abs(dy);
      const vertical = across > 0 && (down <= 0 || Math.abs(dy) > Math.abs(dx));
      const dir = (vertical ? dy : dx) < 0 ? -1 : 1;
      const axis = vertical ? "y" : "x";
      const shift = (dir * Math.max(0, vertical ? down : across)) / 2;
      a[axis] -= shift;
      b[axis] += shift;

      // Relative handles can put editable layer bounds outside the canvas.
      const pad = Math.min(g.width, g.height) * 0.02;
      const minX = Math.min(a.x, b.x),
        minY = Math.min(a.y, b.y);
      const width = Math.max(a.x + a.width, b.x + b.width) - minX,
        height = Math.max(a.y + a.height, b.y + b.height) - minY;
      const scale = Math.min(
        1,
        (g.width - 2 * pad) / width,
        (g.height - 2 * pad) / height,
      );
      const origin = (start = 0, size = 0, limit = 0) =>
        Math.max(
          pad,
          Math.min(
            start + (size * (1 - scale)) / 2,
            limit - pad - size * scale,
          ),
        );
      const x0 = origin(minX, width, g.width),
        y0 = origin(minY, height, g.height);
      for (const t of [a, b]) {
        t.x = x0 + (t.x - minX) * scale;
        t.y = y0 + (t.y - minY) * scale;
        t.width *= scale;
        t.height *= scale;
      }
      const dark = "#0c0c15";
      const unit = Math.min(a.width, a.height, b.width, b.height);
      for (const tray of [true, false]) {
        const t = tray ? a : b,
          s = Math.min(t.width, t.height);
        p.rect(t, {
          radius: s * 0.05,
          stroke: s * 0.015,
          ink: p.color(tray ? 0.36 : 0.7),
        });
        for (let i = 0; i < 3; i++) {
          const y = t.y + t.height * (0.2 + i * 0.3),
            x = t.x + t.width * 0.14;
          const r = unit * 0.062;
          const symbol = { fill: p.color(i / 2), stroke: 0 };
          if (i === 0) p.circle({ x, y }, r, symbol);
          else if (i === 1)
            p.path(
              [
                { x, y: y - r * 1.2 },
                { x: x + r * 1.1, y: y + r },
                { x: x - r * 1.1, y: y + r },
              ],
              { ...symbol, closed: true },
            );
          else
            p.rect({ x: x - r, y: y - r, width: 2 * r, height: 2 * r }, symbol);
          if (!tray) {
            p.rect(
              {
                x: t.x + t.width * 0.29,
                y: y - t.height * 0.083,
                width: t.width * (0.62 - 0.112 * i),
                height: t.height * 0.166,
              },
              { radius: s * 0.019, ink: p.color(0), stroke: s * 0.012 },
            );
            continue;
          }
          const at = (u = 0, v = 0) => ({
            x: t.x + t.width * (0.59 + u),
            y: y + t.height * v,
          });
          if (i === 0) {
            p.path(
              [
                at(-0.29, 0.1),
                at(-0.18, -0.09),
                at(0.15, -0.12),
                at(0.29, -0.04),
                at(0.2, 0.08),
                at(-0.18, 0.117),
              ],
              { ...symbol, closed: true },
            );
            p.path(
              [
                at(-0.18, -0.09),
                at(-0.07, 0.013),
                at(0.12, -0.005),
                at(0.15, -0.12),
                at(0.12, -0.005),
                at(0.2, 0.08),
              ],
              { stroke: s * 0.013, ink: dark },
            );
            p.line(at(-0.07, 0.013), at(-0.18, 0.117), {
              ink: dark,
              stroke: s * 0.013,
            });
          } else if (i === 1) {
            p.path(
              [
                {
                  ...at(-0.22, 0.067),
                  outDx: 0.1 * t.width,
                  outDy: -0.19 * t.height,
                },
                {
                  ...at(0.28, -0.103),
                  inDx: -0.2 * t.width,
                  outDx: -0.1 * t.width,
                  outDy: 0.23 * t.height,
                },
                {
                  ...at(-0.22, 0.067),
                  inDx: 0.2 * t.width,
                  inDy: 0.071 * t.height,
                },
              ],
              symbol,
            );
            p.line(at(-0.3, 0.1), at(-0.19, 0.062), {
              ink: p.color(0.5),
              stroke: s * 0.014,
            });
            p.line(at(-0.21, 0.065), at(0.174, -0.064), {
              ink: dark,
              stroke: s * 0.013,
            });
            for (let j = 0; j < 3; j++)
              p.line(
                at(-0.108 + j * 0.089, 0.03 - j * 0.03),
                at(-0.074 + j * 0.089, -0.032 - j * 0.03),
                { ink: dark, stroke: s * 0.01 },
              );
          } else {
            p.path(
              Array.from({ length: 13 }, (_, k) => {
                const angle = (k - 6) * 0.175;
                return at(
                  0.28 * Math.sin(angle),
                  0.113 - (k % 2 ? 0.202 : 0.232) * Math.cos(angle),
                );
              }).concat([at(0.049, 0.113), at(-0.049, 0.113)]),
              { ...symbol, closed: true },
            );
            for (let k = -2; k <= 2; k++)
              p.line(
                at(0.018 * k, 0.092),
                at(0.079 * k, -0.068 + 0.011 * k * k),
                { ink: dark, stroke: s * 0.011 },
              );
          }
        }
      }
    },
  },
] satisfies readonly Work[];
