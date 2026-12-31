import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-charts-waterfall",
    name: "Inventory waterfall",
    ja: "入出庫と最終在庫",
    kind: "box",
    palette: "Citrus",
    count: 7,
    useEn:
      "Trace a mock stock ledger. Drag a taller box to magnify each delivery and withdrawal. The outline shows the balance.",
    useJa:
      "倉庫担当が架空の入出庫を追う図。枠を縦に伸ばすと増減が拡大し、最後の白抜き棒に残数が出ます。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const changes = [38, 26, -17, 35, -23, -12, 21];
      const step = width / (changes.length + 1);
      const w = step * 0.68;
      const stroke = Math.min(5, w / 8, height / 45);
      const zero = y + height;
      const level = (n = 0) => zero - (height * n) / 90;
      p.line({ x, y: zero }, { x: x + width, y: zero }, { stroke });
      let stock = 0;
      for (const [i, change] of changes.entries()) {
        const start = level(stock);
        stock += change;
        const end = level(stock);
        const left = x + step * (i + 0.16);
        p.rect(
          {
            x: left,
            y: Math.min(start, end),
            width: w,
            height: Math.abs(end - start),
          },
          { stroke: 0, fill: p.color(change > 0 ? 0.24 : 0.76) },
        );
        p.line({ x: left + w, y: end }, { x: left + step, y: end }, { stroke });
      }
      p.rect(
        {
          x: x + width - step * 0.84,
          y: level(stock),
          width: w,
          height: zero - level(stock),
        },
        { stroke: stroke * 1.6 },
      );
    },
  },
  {
    id: "pg-charts-box-whisker",
    name: "Queue time distributions",
    ja: "窓口別の待ち時間分布",
    kind: "box",
    palette: "Lagoon",
    count: 4,
    useEn:
      "Compare four simulated queues. Widen the frame to spread out the whiskers, median bars and isolated outliers.",
    useJa:
      "窓口担当が架空の待ち時間を比較。枠を広げると、ひげの両端、箱の中の中央値、外れ値の丸が横に離れます。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      // Low whisker, quartiles, high whisker and one outlier, in minutes.
      const queues = [
        [5, 13, 18, 25, 41, 52],
        [18, 26, 33, 39, 49, 3],
        [9, 17, 29, 32, 40, 57],
        [21, 31, 36, 43, 54, 7],
      ];
      const pitch = height / queues.length;
      const unit = Math.min(pitch, width / 6);
      const stroke = unit * 0.045;
      for (const [i, row] of queues.entries()) {
        const [lo = 0, q1 = 0, median = 0, q3 = 0, hi = 0, outlier = 0] =
          row.map((v) => x + (width * v) / 60);
        const mid = y + (i + 0.5) * pitch;
        const dy = pitch * 0.24;
        const ink = p.color(i / 4);
        p.line({ x: lo, y: mid }, { x: hi, y: mid }, { stroke, ink });
        for (const cap of [lo, hi])
          p.line(
            { x: cap, y: mid - dy * 0.6 },
            { x: cap, y: mid + dy * 0.6 },
            { stroke, ink },
          );
        p.rect(
          { x: q1, y: mid - dy, width: q3 - q1, height: 2 * dy },
          { stroke, ink, fill: "#0c0c15" },
        );
        p.line(
          { x: median, y: mid - dy },
          { x: median, y: mid + dy },
          { stroke: stroke * 2, ink },
        );
        p.circle({ x: outlier, y: mid }, unit * 0.09, { stroke, ink });
      }
    },
  },
  {
    id: "pg-charts-slope-ranking",
    name: "League table shifts",
    ja: "リーグ順位の入れ替わり",
    kind: "box",
    palette: "Iris",
    count: 6,
    useEn:
      "Track six teams across two mock rounds. Narrow the frame to steepen the crossings. Upward triangles mark gains.",
    useJa:
      "解説者が架空のリーグの前後順位を比較。枠を狭めると交差が急になり、順位を上げた組の右端に上向きの三角が付きます。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const finish = [3, 1, 5, 2, 6, 4];
      const r = Math.min(width / 28, height / 26);
      const row = (rank = 1) => y + ((rank - 0.5) * height) / finish.length;
      for (const [i, rank] of finish.entries()) {
        const a = { x: x + 2 * r, y: row(i + 1) };
        const b = { x: x + width - 2 * r, y: row(rank) };
        const ink = p.color(i / (finish.length - 1));
        p.line(a, b, { stroke: r * 0.8, ink: "#0c0c15" });
        p.line(a, b, { stroke: r * 0.4, ink });
        p.circle(a, r * 0.72, { stroke: 0, fill: ink });
        if (rank < i + 1) {
          p.path(
            [
              { x: b.x, y: b.y - r },
              { x: b.x + r, y: b.y + r * 0.8 },
              { x: b.x - r, y: b.y + r * 0.8 },
            ],
            { closed: true, fill: ink, stroke: 0 },
          );
        } else p.circle(b, r * 0.72, { stroke: 0, fill: ink });
      }
    },
  },
  {
    id: "pg-charts-punch-calendar",
    name: "Practice streak calendar",
    ja: "練習量と連続記録",
    kind: "box",
    palette: "Citrus",
    count: 10,
    useEn:
      "Read a sample practice log from Monday down. Drag a frame to space the weeks. Dot area shows minutes. Only the longest streak is boxed.",
    useJa:
      "練習者向けの架空の記録。枠を広げると週の間隔が開きます。上から月〜日、円の面積は時間、空欄は休み、囲みは最長の連続日です。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const minutes = [
        [10, 25, 0, 0, 40, 20, 0],
        [0, 15, 30, 40, 0, 10, 25],
        [40, 0, 0, 25, 20, 0, 10],
        [0, 40, 15, 30, 0, 20, 0],
        [20, 10, 40, 30, 20, 35, 10],
        [0, 0, 25, 0, 10, 15, 40],
        [0, 35, 10, 30, 0, 0, 25],
        [15, 10, 0, 40, 0, 20, 10],
        [0, 30, 40, 10, 20, 0, 0],
        [35, 0, 20, 10, 25, 0, 40],
      ].flat();
      const dx = (width * 7) / minutes.length,
        dy = height / 7;
      const size = Math.min(dx, dy);
      let run = 0,
        best = 0,
        end = 0;
      for (const [day, m] of minutes.entries()) {
        if (!m) {
          run = 0;
          continue;
        }
        const amount = m / 40;
        p.circle(
          {
            x: x + (Math.floor(day / 7) + 0.5) * dx,
            y: y + ((day % 7) + 0.5) * dy,
          },
          size * 0.34 * Math.sqrt(amount),
          { fill: p.color(0.8 - 0.8 * amount), stroke: 0 },
        );
        if (++run > best) {
          best = run;
          end = day;
        }
      }
      for (let start = end - best + 1; start <= end;) {
        const days = Math.min(7 - (start % 7), end - start + 1);
        p.rect(
          {
            x: x + Math.floor(start / 7) * dx + dx * 0.04,
            y: y + (start % 7) * dy + dy * 0.04,
            width: dx * 0.92,
            height: dy * (days - 0.08),
          },
          { stroke: size * 0.065, radius: size * 0.25, ink: p.color(0.46) },
        );
        start += days;
      }
    },
  },
  {
    id: "pg-charts-partition-tree",
    name: "Storage by project and file type",
    ja: "案件とファイル種別の容量比",
    kind: "box",
    palette: "Lagoon",
    count: 9,
    useEn:
      "Audit mock storage. Drag a tall or wide box to turn the cuts. Wide gaps separate projects, narrow gaps divide file types by size.",
    useJa:
      "管理者向けの架空の容量内訳。枠を縦長にすると分割方向が変わります。広い隙間で案件を、狭い隙間で種類別の容量比を示します。",
    draw: function draw(p, g) {
      const projects = [
        [24, 12, 12],
        [16, 8, 8],
        [10, 6, 4],
      ];
      const sum = (values = [0]) => values.reduce((a, b) => a + b, 0);
      const gap = Math.min(g.box.width, g.box.height) * 0.012;
      function split(box = g.box, weights = [1], project = -1, index = 0) {
        if (weights.length > 1) {
          const [first = 1, ...rest] = weights;
          const share = first / sum(weights);
          const horizontal = box.width >= box.height;
          const side = horizontal ? "width" : "height";
          const axis = horizontal ? "x" : "y";
          const cut = box[side] * share;
          split({ ...box, [side]: cut }, [first], project, index);
          split(
            { ...box, [axis]: box[axis] + cut, [side]: box[side] - cut },
            rest,
            project,
            index + 1,
          );
          return;
        }
        if (project < 0) {
          const inner = {
            x: box.x + gap,
            y: box.y + gap,
            width: box.width - 2 * gap,
            height: box.height - 2 * gap,
          };
          p.rect(inner, { ink: p.color(index / 3), stroke: gap });
          split(inner, projects[index], index);
        } else {
          const fill = p.color((project * 3 + index) / 8);
          p.rect(box, { fill, stroke: gap * 0.65, ink: "#0c0c15" });
        }
      }
      split(g.box, projects.map(sum));
    },
  },
  {
    id: "pg-charts-uncertainty-band",
    name: "Demand forecast ranges",
    ja: "需要予測の二重区間",
    kind: "box",
    palette: "Iris",
    count: 6,
    useEn:
      "Plan with mock demand. Stretch the frame vertically to compare two widening ranges around the median after the cutoff line.",
    useJa:
      "発注担当向けの架空の需要。枠を縦に伸ばすと、縦線で区切った実績の後に、予測中央値を囲む二重の幅が広がります。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const observed = [22, 31, 25, 47, 41, 54];
      const forecast = [50, 62, 56, 68, 64, 70];
      const step = width / (observed.length + forecast.length - 1);
      const unit = Math.min(width, height);
      const series = [...observed, ...forecast].map((value, i) => ({
        x: x + i * step,
        y: y + height * (1 - value / 100),
      }));
      const future = series.slice(observed.length - 1);
      for (const spread of [0.045, 0.021]) {
        const edge = (side = 1) =>
          future.map((q, i) => ({
            x: q.x,
            y: q.y + side * i * height * spread,
          }));
        p.path([...edge(), ...edge(-1).reverse()], {
          closed: true,
          fill: p.color(spread > 0.03 ? 0.42 : 0.58),
          opacity: spread > 0.03 ? 0.32 : 0.52,
          stroke: unit * 0.005,
          ink: p.color(0.42),
        });
      }
      const cut = x + step * (observed.length - 1);
      p.line(
        { x: cut, y },
        { x: cut, y: y + height },
        { stroke: unit * 0.009, ink: p.color(0.8) },
      );
      p.path(series, { stroke: unit * 0.018, ink: p.color(0.04) });
      for (const q of series.slice(0, observed.length))
        p.circle(q, unit * 0.023, { stroke: 0, fill: p.color(1) });
    },
  },
  {
    id: "pg-charts-profile-extrema",
    name: "Peaks and troughs",
    ja: "推移の山と谷",
    kind: "pen",
    palette: "Citrus",
    count: 12,
    useEn:
      "Sketch a sample trend for a class. Pull the handles to move the peak triangles and trough rings. Endpoints are excluded.",
    useJa:
      "授業で使う架空の推移をペンで描きます。ハンドルを引くと山の三角と谷の輪が移動します。両端は除きます。",
    draw: function draw(p, g) {
      const points = g.points;
      const first = points[0];
      p.path(points, { closed: g.closed, stroke: 9 });
      // Keep every profile anchor. A peak needs three additional vertices.
      const limit = Math.min(g.count, Math.floor((4000 - points.length) / 3));
      let marks = 0;
      function mark(x = 0, y = 0, peak = false) {
        if (marks >= limit) return;
        marks++;
        if (peak) {
          p.path(
            [
              { x, y: y - 24 },
              { x: x - 28, y: y + 16 },
              { x: x + 28, y: y + 16 },
            ],
            { closed: true, stroke: 4, fill: p.color(0.64) },
          );
        } else
          p.circle({ x, y }, 22, {
            fill: "#0c0c15",
            stroke: 10,
            ink: p.color(0.85),
          });
      }
      let incoming = 0;
      for (const [i, a] of points.entries()) {
        if (marks >= limit) break;
        const b = points[i + 1] ?? (g.closed ? points[0] : undefined);
        if (!b) break;
        const x1 = a.x + (a.outDx ?? 0),
          y1 = a.y + (a.outDy ?? 0);
        const x2 = b.x + (b.inDx ?? 0),
          y2 = b.y + (b.inDy ?? 0);
        const u = y1 - a.y,
          v = y2 - y1,
          w = b.y - y2;
        // A stationary segment has no slope. Keep the last incoming slope
        // across repeated anchors, but still inspect loops with handles.
        if (
          a.x === b.x &&
          a.y === b.y &&
          x1 === a.x &&
          x2 === a.x &&
          y1 === a.y &&
          y2 === a.y
        )
          continue;
        // At a corner, compare the first nonzero slopes on either side.
        const outgoing = u || v || w;
        if (i < points.length - 1 && incoming * outgoing < 0)
          mark(a.x, a.y, incoming < 0);
        incoming = w || v || u;
        // The vertical derivative divided by three is A t² + B t + u.
        const A = u - 2 * v + w,
          B = 2 * (v - u),
          D = B * B - 4 * A * u;
        const roots =
          Math.abs(A) < 1e-10
            ? B
              ? [-u / B]
              : []
            : D > 0
              ? [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]
              : [];
        for (const t of roots) {
          if (t <= 1e-8 || t >= 1 - 1e-8) continue;
          const s = 1 - t;
          const cubic = (a = 0, b = 0, c = 0, d = 0) =>
            s * s * s * a + 3 * s * t * (s * b + t * c) + t * t * t * d;
          mark(
            cubic(a.x, x1, x2, b.x),
            cubic(a.y, y1, y2, b.y),
            2 * A * t + B > 0,
          );
        }
      }
      if (
        first &&
        !marks &&
        points.every((q) => q.x === first.x && q.y === first.y)
      )
        p.circle(first, 5, { fill: p.color(0), stroke: 0 });
    },
  },
  {
    id: "pg-charts-baseline-area",
    name: "Deviation from a straight trend",
    ja: "直線傾向との差",
    kind: "pen",
    palette: "Lagoon",
    count: 36,
    useEn:
      "Sketch a sample series for a report. Move the endpoints to tilt the baseline. Hatching changes direction at each crossing.",
    useJa:
      "報告用の架空の推移をペンで描きます。両端を動かすと基準線が傾き、交点ごとに差を示す斜線の向きが替わります。",
    draw: function draw(p, g) {
      const a = g.points[0],
        b = g.points.at(-1);
      if (!a || !b) return;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const ux = length > 1e-6 ? (b.x - a.x) / length : 1;
      const uy = length > 1e-6 ? (b.y - a.y) / length : 0;
      const span = length > 1e-6 ? length : 40;
      const local = (x = 0, y = 0) => ({
        u: (x - a.x) * ux + (y - a.y) * uy,
        v: (y - a.y) * ux - (x - a.x) * uy,
      });
      const world = (u = 0, v = 0) => ({
        x: a.x + ux * u - uy * v,
        y: a.y + uy * u + ux * v,
      });

      // On very dense traces keep the curve and baseline without partial hatching.
      const count = Math.min(g.count, Math.floor(512 / g.points.length));
      const hits = Array(count * 2).fill(Infinity);
      const step = span / Math.max(1, count);
      const crossings = [0, span];
      const cubic = (v0 = 0, v1 = 0, v2 = 0, v3 = 0) => {
        const A = v3 - 3 * v2 + 3 * v1 - v0,
          B = 3 * (v2 - 2 * v1 + v0),
          C = 3 * (v1 - v0);
        return (t = 0) => ((A * t + B) * t + C) * t + v0;
      };
      // Split each projected cubic at its turning points. Each resulting
      // monotone interval has at most one intersection with a given line.
      for (const [i, q] of g.points.entries()) {
        const r = g.points[i + 1] ?? (g.closed ? g.points[0] : undefined);
        if (!r || !count) break;
        const controls = [
          local(q.x, q.y),
          local(q.x + (q.outDx ?? 0), q.y + (q.outDy ?? 0)),
          local(r.x + (r.inDx ?? 0), r.y + (r.inDy ?? 0)),
          local(r.x, r.y),
        ];
        // The closing edge can lie on the baseline. Its projection is zero
        // up to roundoff and must not hide the nearest off-axis hit.
        if (controls.every((c) => Math.abs(c.v) < 1e-9)) continue;
        const u = cubic(...controls.map((c) => c.u)),
          v = cubic(...controls.map((c) => c.v));
        for (const side of [0, -1, 1]) {
          const [m = 0, n = 0, o = 0, z = 0] = controls.map((c) =>
            side ? c.u - 0.42 * side * c.v : c.v,
          );
          const f = cubic(m, n, o, z);
          const A = z - 3 * o + 3 * n - m,
            B = o - 2 * n + m,
            C = n - m;
          const D = B * B - A * C;
          const turns =
            Math.abs(A) < 1e-9
              ? B
                ? [-C / (2 * B)]
                : []
              : D > 0
                ? [(-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A]
                : [];
          let start = 0;
          for (const end of [
            ...turns.filter((t) => t > 0 && t < 1).sort((a, b) => a - b),
            1,
          ]) {
            const low = f(start),
              high = f(end);
            const first = side
              ? Math.max(0, Math.ceil(Math.min(low, high) / step - 0.5))
              : 0;
            const last = side
              ? Math.min(
                  count - 1,
                  Math.floor(Math.max(low, high) / step - 0.5),
                )
              : 0;
            for (let k = first; k <= last; k++) {
              const level = side ? (k + 0.5) * step : 0;
              if (
                level < Math.min(low, high) ||
                level > Math.max(low, high) ||
                low === high
              )
                continue;
              let left = start,
                right = end;
              for (let j = 0; j < 28; j++) {
                const mid = (left + right) / 2;
                const below = f(mid) < level;
                if (below === high > low) left = mid;
                else right = mid;
              }
              const t = (left + right) / 2;
              if (!side) crossings.push(u(t));
              else if (side * v(t) > 1e-9) {
                const index = 2 * k + (side > 0 ? 1 : 0);
                hits[index] = Math.min(hits[index], Math.abs(v(t)));
              }
            }
            start = end;
          }
        }
      }
      for (const [i, d] of hits.entries()) {
        if (!Number.isFinite(d) || d < 2) continue;
        const start = (Math.floor(i / 2) + 0.5) * step;
        const end = start + 0.42 * d;
        if (crossings.some((x) => x > start && x < end)) continue;
        const side = i % 2 ? 1 : -1;
        p.line(world(start), world(end, side * d), {
          stroke: Math.min(6, step / 3),
          ink: p.color(side > 0 ? 0.35 : 0.72),
        });
      }
      p.line(world(), world(span), { stroke: 5, ink: p.color(0.25) });
      // Reserve two anchors for the baseline. Only the two largest inputs
      // need thinning. Spread omissions through the interior, keeping both ends.
      const excess = g.points.length - (4000 - 2);
      const curve =
        excess > 0
          ? g.points.filter(
              (_, i) =>
                i !== Math.floor(g.points.length / (excess + 1)) &&
                !(excess === 2 && i === Math.floor((2 * g.points.length) / 3)),
            )
          : g.points;
      p.path(curve, { closed: g.closed, stroke: 9 });
    },
  },
  {
    id: "pg-charts-paired-cohorts",
    name: "Course retention checkpoints",
    ja: "二講座の継続率",
    kind: "pair",
    palette: "Iris",
    count: 39,
    useEn:
      "Compare two mock classes. Select A then B. Frame area sets enrollment, step height shows retention and the brackets link the same lesson.",
    useJa:
      "講師が架空の二講座を比較。A、Bの順に選ぶと枠の面積が初期人数に、階段の高さが継続率になり、同じ回を括弧で結びます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const overlap =
        Math.abs(a.x + a.width / 2 - b.x - b.width / 2) <
          (a.width + b.width) / 2 &&
        Math.abs(a.y + a.height / 2 - b.y - b.height / 2) <
          (a.height + b.height) / 2;
      const checkpoint = Math.round(((g.count - 2) * 5) / 62);
      const links = [];
      for (const [i, frame] of g.targets.entries()) {
        const x = overlap ? frame.x + i * frame.width * 0.54 : frame.x;
        const w = overlap ? frame.width * 0.46 : frame.width;
        const h = frame.height;
        const n = Math.max(10, Math.round((frame.width * h) / 1000));
        const rates = i ? [100, 92, 74, 54, 46, 32] : [100, 78, 72, 68, 59, 52];
        const ink = p.color(i ? 0.86 : 0.04);
        const unit = Math.min(w, h);
        const zero = frame.y + h * 0.9;
        const step = (w * 0.9) / rates.length;
        p.line(
          { x, y: zero },
          { x: x + w, y: zero },
          { ink, stroke: unit * 0.009 },
        );
        const stairs = [];
        for (const [lesson, rate] of rates.entries()) {
          const remaining = Math.round((n * rate) / 100);
          const y = zero - (h * 0.78 * remaining) / n;
          const left = x + 0.05 * w + lesson * step;
          stairs.push({ x: left, y }, { x: left + step, y });
          if (lesson === checkpoint)
            links.push({ x: left + step / 2, y, unit, ink });
        }
        p.path(stairs, { stroke: unit * 0.026, ink });
      }
      const [u, v] = links;
      if (!u || !v) return;
      const bend = (v.y - u.y) * 0.62;
      p.path(
        [
          { x: u.x, y: u.y, outDy: bend },
          { x: v.x, y: v.y, inDy: -bend },
        ],
        {
          stroke: Math.min(u.unit, v.unit) * 0.014,
          ink: p.color(0.52),
        },
      );
      for (const q of links) {
        const direction = (q === u ? 1 : -1) * (u.x > v.x ? -1 : 1);
        const d = q.unit * 0.065;
        const x = q.x - direction * d;
        p.path(
          [
            { x: q.x, y: q.y - d },
            { x, y: q.y - d },
            { x, y: q.y + d },
            { x: q.x, y: q.y + d },
          ],
          { stroke: d * 0.35, ink: q.ink },
        );
        p.circle(q, d * 0.5, { stroke: 0, fill: q.ink });
      }
    },
  },
  {
    id: "pg-charts-flow-balance",
    name: "Three-way budget split",
    ja: "三部門への予算配分",
    kind: "pair",
    palette: "Citrus",
    count: 3,
    useEn:
      "Trace an illustrative budget. Select A then B to steer one ribbon into three outlets. Their widths add up to the inlet.",
    useJa:
      "経理向けの架空の予算図。A、Bの順に選ぶと帯がその方向へ分かれ、三つの出口の幅を足すと入口の幅になります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const x = a.x + a.width / 2,
        y = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - x,
        dy = b.y + b.height / 2 - y;
      const distance = Math.hypot(dx, dy);
      const unit = Math.min(a.width, a.height, b.width, b.height);
      const width = unit * 0.52;
      const length = Math.max(distance, unit * 0.8);
      const pad = (length - distance) / 2;
      const ux = distance > 1e-6 ? dx / distance : 1,
        uy = distance > 1e-6 ? dy / distance : 0;
      const point = (s = 0, t = 0) => ({
        x: x + ux * (s - pad) - uy * t,
        y: y + uy * (s - pad) + ux * t,
      });
      const weights = [5, 3, 2];
      const total = weights.reduce((s, v) => s + v, 0);
      let offset = -width / 2;
      const start = length * 0.24;
      const handle = (length - start) * 0.46;
      const outDx = handle * ux,
        outDy = handle * uy;
      for (const [i, value] of weights.entries()) {
        const part = (width * value) / total;
        const dest = offset + (i - 1) * width * 0.36;
        const fill = p.color(i * 0.4 + 0.12);
        p.path(
          [
            { ...point(start, offset), outDx, outDy },
            { ...point(length, dest), inDx: -outDx, inDy: -outDy },
            { ...point(length, dest + part), outDx: -outDx, outDy: -outDy },
            { ...point(start, offset + part), inDx: outDx, inDy: outDy },
          ],
          { closed: true, fill, stroke: 0 },
        );
        p.line(point(length, dest), point(length, dest + part), {
          ink: p.color(0),
          stroke: width * 0.08,
        });
        offset += part;
      }
      p.path(
        [
          point(0, -width / 2),
          point(start, -width / 2),
          point(start, width / 2),
          point(0, width / 2),
        ],
        { closed: true, fill: p.color(0), stroke: 0 },
      );
    },
  },
] satisfies readonly Work[];
