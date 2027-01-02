import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-wayfinding-interchange",
    kind: "box",
    name: "Two lines, one transfer",
    ja: "二路線の乗換駅",
    palette: "Iris",
    count: 8,
    useEn:
      "For riders, drag a frame to stretch two rail lines around their shared double-ring station.",
    useJa:
      "乗客向けの路線図に。枠を広げると、二重環の乗換駅を中心に二路線が伸びます。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const u = Math.min(width, height) / 100;
      const at = (a = 0, b = 0) => ({
        x: x + (a * width) / 100,
        y: y + (b * height) / 100,
      });
      const hub = at(50, 50);
      for (const vertical of [false, true]) {
        const point = (a = 0, b = 0) => (vertical ? at(b, 100 - a) : at(a, b));
        const ink = p.color(vertical ? 1 : 0);
        const rail = { ink, stroke: 3 * u };
        p.path(
          [
            point(2, 24),
            point(19, 24),
            point(38, 50),
            hub,
            point(62, 50),
            point(81, 76),
            point(98, 76),
          ],
          rail,
        );
        for (const sign of [-1, 1]) {
          const end = 50 + 48 * sign,
            level = 50 + 26 * sign;
          p.line(point(end, level - 5), point(end, level + 5), rail);
          for (const [a = 0, b = 0] of [
            [12, 0],
            [22, 260 / 19],
            [33, 26],
          ]) {
            p.circle(point(50 + sign * a, 50 + sign * b), 2.7 * u, {
              ink,
              stroke: 1.6 * u,
              fill: "#0c0c15",
            });
          }
        }
      }
      for (const r of [8, 3.8])
        p.circle(hub, r * u, {
          ink: "#fff9f0",
          stroke: 2.2 * u,
          fill: "#0c0c15",
        });
    },
  },
  {
    id: "pg-wayfinding-venue-seats",
    kind: "box",
    name: "Stage and seating aisles",
    ja: "客席と中央通路",
    palette: "Citrus",
    count: 6,
    useEn:
      "For ushers, frame the stage and adjust Count to fan out seating rows with gaps for exits.",
    useJa:
      "客席係の案内図に。枠で舞台の幅を決め、本数で座席の段数を変えます。左右の空きが出入口です。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const at = (a = 0, b = 0) => ({
        x: x + (width * a) / 100,
        y: y + (height * b) / 100,
      });
      const rows = Math.min(8, g.count);
      p.path([at(36, 3), at(64, 3), at(70, 20), at(30, 20)], {
        closed: true,
        stroke: 0,
        fill: p.color(0),
      });
      p.line(at(32, 25), at(68, 25), {
        stroke: Math.min(width, height) * 0.018,
        ink: p.color(0.4),
      });
      for (let row = 0; row < rows; row++) {
        const r = 0.43 + (0.56 * row) / (rows - 1);
        const n = 5 + row;
        const aisle = Math.asin(0.092 / r);
        const step = (0.86 + 0.55 * r - aisle) / n;
        const depth = Math.min(0.05, 0.19 / (rows - 1));
        const exit = Math.floor(rows / 2) === row;
        for (const sign of [-1, 1])
          for (let seat = 0; seat < n; seat++) {
            if (exit && seat >= n - 3) continue;
            const angle = sign * (aisle + step * (seat + 0.5));
            const pos = (a = 0, d = 0) =>
              at(
                50 + 49 * (r + d) * Math.sin(angle + a),
                9 + 87 * (r + d) * Math.cos(angle + a),
              );
            const half = step * 0.36;
            p.path(
              [
                pos(-half, -depth),
                pos(half, -depth),
                pos(half, depth),
                pos(-half, depth),
              ],
              {
                closed: true,
                fill: p.color(0.16 + (0.78 * row) / (rows - 1)),
                stroke: 0,
              },
            );
          }
      }
    },
  },
  {
    id: "pg-wayfinding-terminal-bays",
    kind: "box",
    name: "Bus terminal turnaround",
    ja: "折返し式のバス乗り場",
    palette: "Lagoon",
    count: 5,
    useEn:
      "For dispatchers, drag the terminal footprint. Count fits more angled bays along the return lane.",
    useJa:
      "配車係の乗り場案内に。枠で通路を伸ばし、本数で折返し通路に沿う斜めのバースを増減します。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const u = Math.min(width, height) / 100;
      const at = (a = 0, b = 0) => ({
        x: x + (width * a) / 100,
        y: y + (height * b) / 100,
      });
      const n = Math.min(8, g.count),
        step = 72 / n;
      const lane = { ink: p.color(0), stroke: 2 * u };
      p.path(
        [
          at(43, 99),
          { ...at(43, 16), outDy: -0.17 * height },
          { ...at(57, 16), inDy: -0.17 * height },
          at(57, 99),
        ],
        lane,
      );
      for (const side of [-1, 1]) {
        const edge = 50 + 14 * side;
        for (let i = 0; i < n; i++) {
          const level = 24 + i * step;
          const end = 50 + 47 * side;
          const top = level - 0.55 * step;
          p.path(
            [
              at(edge, level),
              at(end, top),
              at(end, top + 0.72 * step),
              at(edge, level + 0.72 * step),
            ],
            { stroke: 1.5 * u, ink: p.color(0.35 + (0.5 * i) / (n - 1)) },
          );
        }
        const cx = 50 + 7 * side;
        for (const cy of [27, 77]) {
          p.path(
            [
              at(cx - 4, cy - 5 * side),
              at(cx, cy + 4 * side),
              at(cx + 4, cy - 5 * side),
            ],
            { closed: true, fill: lane.ink, stroke: 0 },
          );
        }
      }
    },
  },
  {
    id: "pg-wayfinding-floor-stack",
    kind: "box",
    name: "Atrium floor locator",
    ja: "吹き抜けと現在階",
    palette: "Iris",
    count: 3,
    useEn:
      "For visitors, drag to spread three floors vertically. A projecting landing marks the current floor beside the lift.",
    useJa:
      "館内案内に。枠を縦に伸ばすと3階分の間隔が広がり、昇降路の横に現在階の踊り場が張り出します。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const u = Math.min(width, height) / 100;
      const at = (a = 0, b = 0) => ({
        x: x + (width * a) / 100,
        y: y + (height * b) / 100,
      });
      const rim = { ink: p.color(0), stroke: 1.35 * u };
      for (let i = 2; i >= 0; i--) {
        const floor = (a = 0, b = 0) =>
          at(19 + 71 * a - 16 * b, 2 + i * 33 + 8 * a + 19 * b);
        const corner = floor(0, 0);
        const inner = floor(0.31, 0.29);
        const outline = [corner, floor(1, 0), floor(1, 1)];
        if (i === 1)
          outline.push(
            floor(0.84, 1),
            floor(0.84, 1.26),
            floor(0.46, 1.26),
            floor(0.46, 1),
          );
        outline.push(floor(0, 1));
        const opening = [
          inner,
          floor(0.31, 0.71),
          floor(0.69, 0.71),
          floor(0.69, 0.29),
        ];
        // Wind the atrium in the opposite direction so the center stays open.
        p.path([...outline, corner, ...opening, inner], {
          closed: true,
          fill: p.color(i === 1 ? 0.73 : 0.31),
          stroke: 0,
        });
        p.path(outline, { ...rim, closed: true });
        p.path(opening, { closed: true, ink: p.color(1), stroke: 1.1 * u });
        p.path(
          [
            floor(0.06, 0.23),
            floor(0.2, 0.23),
            floor(0.2, 0.58),
            floor(0.06, 0.58),
          ],
          { closed: true, fill: "#0c0c15", stroke: u, ink: rim.ink },
        );
      }
      for (const col of [17, 23]) p.line(at(col, 10), at(col, 76), rim);
    },
  },
  {
    id: "pg-wayfinding-roundabout",
    kind: "box",
    name: "One-way circle and fork",
    ja: "環道と二股の出口",
    palette: "Citrus",
    count: 5,
    useEn:
      "For drivers, frame the traffic circle and vary Count to space the approaches. Follow the arrows to the fork.",
    useJa:
      "運転者向けの交差点略図に。枠で環道の広さを、本数で流入路の間隔を変えます。三角矢の先に二股の出口があります。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const u = Math.min(width, height) / 100;
      const center = { x: x + width / 2, y: y + height / 2 };
      const n = Math.min(9, g.count);
      const road = { ink: p.color(0.38), stroke: 8 * u };
      p.circle(center, 26 * u, road);
      p.circle(center, 15 * u, { ink: p.color(0), stroke: 1.5 * u });
      p.circle(center, 10 * u, { fill: p.color(0.82), stroke: 0 });
      for (let i = 0; i < n; i++) {
        const radial = (angle = 0, r = 0, s = 0) => ({
          x: center.x + u * (r * Math.cos(angle) - s * Math.sin(angle)),
          y: center.y + u * (r * Math.sin(angle) + s * Math.cos(angle)),
        });
        const a = (i * 2 * Math.PI) / n;
        const b = a + Math.PI / n;
        const junction = radial(a, 38);
        p.line(radial(a, 26), i === 0 ? junction : radial(a, 47), road);
        if (i === 0)
          for (const side of [-1, 1])
            p.line(junction, radial(a, 48, 10 * side), road);
        p.path([radial(b, 19, -4), radial(b, 33, -4), radial(b, 26, 7)], {
          closed: true,
          fill: p.color(0),
          ink: "#0c0c15",
          stroke: 1.4 * u,
        });
      }
    },
  },
  {
    id: "pg-wayfinding-parking-aisle",
    kind: "box",
    name: "Staggered cycle parking",
    ja: "千鳥配置の駐輪場",
    palette: "Lagoon",
    count: 7,
    useEn:
      "For cyclists, frame a bike lot and adjust Count to space the wheel stops. Leave the entrance fan clear for turns.",
    useJa:
      "自転車利用者の案内に。枠で駐輪場を囲み、本数で車輪止めの間隔を変えます。入口の扇形は転回用です。",
    draw: function draw(p, g) {
      const { x, y, width, height } = g.box;
      const u = Math.min(width, height) / 100;
      const at = (a = 0, b = 0) => ({
        x: x + (a * width) / 100,
        y: y + (b * height) / 100,
      });
      const n = Math.min(12, g.count);
      const step = 78 / (n + 0.8);
      const rail = { stroke: 1.2 * u, ink: p.color(0.5) };
      for (const side of [-1, 1]) {
        const edge = 50 + side * 48;
        const mouth = 50 + side * 17;
        p.line(at(20, edge), at(98, edge), rail);
        for (let i = 0; i < n; i++) {
          const left = 20 + i * step;
          const span = i === n - 1 ? 1.8 * step : step;
          p.line(at(left, edge), at(left, mouth), rail);
          const stop = 50 + side * (i % 2 ? 32 : 41);
          p.line(at(left + 0.19 * span, stop), at(left + 0.81 * span, stop), {
            stroke: 3 * u,
            ink: p.color(0),
          });
        }
        p.line(at(98, edge), at(98, mouth), rail);
      }
      const turn = [at(2, 50)];
      for (let i = -10; i <= 10; i++) {
        const a = (i * Math.PI) / 32;
        turn.push(at(2 + 16 * Math.cos(a), 50 + 27 * Math.sin(a)));
      }
      p.path(turn, { closed: true, stroke: 1.6 * u, ink: p.color(0.2) });
      p.path([at(54, 42), at(61, 50), at(54, 58)], {
        stroke: 2.6 * u,
        ink: p.color(0),
      });
    },
  },
  {
    id: "pg-wayfinding-hike-grade",
    kind: "pen",
    name: "Trail bends and rest stops",
    ja: "散策路の急カーブと休憩所",
    palette: "Citrus",
    count: 4,
    useEn:
      "For walkers, trace a trail. Bend the handles to move warning signs to tight turns and benches to gentle stretches.",
    useJa:
      "散策者向けの略図に。道を描き、ハンドルで曲がりを変えると急カーブに注意標識、緩い区間にベンチが移ります。",
    draw: function draw(p, g) {
      const last = g.points.length - 1;
      const stride = Math.ceil(g.points.length / 256);
      const route = g.points.filter((_, i) => i % stride === 0 || i === last);
      const first = route[0],
        end = route.at(-1);
      if (!first || !end) return;
      p.path(route, { closed: g.closed, ink: p.color(0.3), stroke: 12 });
      // Compare incoming and outgoing directions over a short stretch of trail.
      const length2 = (x = 0, y = 0) => x * x + y * y;
      const samples = [{ x: first.x, y: first.y }];
      const steps = Math.min(64, Math.ceil(640 / route.length));
      for (const [i, a] of route.entries()) {
        const b = route[i + 1] ?? (g.closed ? first : null);
        if (!b) break;
        for (let j = 1; j <= steps; j++) {
          const t = j / steps,
            s = 1 - t;
          const cubic = (from = 0, to = 0, out = 0, into = 0) =>
            s * s * s * from +
            3 * s * t * (s * (from + out) + t * (to + into)) +
            t * t * t * to;
          const x = cubic(a.x, b.x, a.outDx, b.inDx);
          const y = cubic(a.y, b.y, a.outDy, b.inDy);
          const prev = samples.at(-1) ?? first;
          if (length2(x - prev.x, y - prev.y) >= 18 * 18)
            samples.push({ x, y });
        }
      }
      const turns = [];
      for (const [i, m] of samples.entries()) {
        const a = samples[i - 3],
          b = samples[i + 3];
        if (!a || !b) continue;
        const dx = m.x - a.x,
          dy = m.y - a.y,
          ux = b.x - m.x,
          uy = b.y - m.y;
        // Signed squared cosine preserves turn order without host-specific hypot rounding.
        const scale = length2(dx, dy) * length2(ux, uy);
        if (!scale) continue;
        const dot = dx * ux + dy * uy;
        const score = (dot * Math.abs(dot)) / scale;
        // Nearly straight runs tie. Prefer the first point along the route.
        turns.push({ ...m, i, score, rank: Math.round(score * 1e10) });
      }
      const occupied = [first, end];
      for (const warning of [true, false]) {
        turns.sort(
          (a, b) => (warning ? a.rank - b.rank : b.rank - a.rank) || a.i - b.i,
        );
        let placed = 0;
        for (const m of turns) {
          if (placed === 2) break;
          if (warning ? m.score > 0.82 * 0.82 : m.score < 0.98 * 0.98) continue;
          if (occupied.some((a) => length2(a.x - m.x, a.y - m.y) < 180 * 180))
            continue;
          occupied.push(m);
          placed++;
          // Keep signs clear of the canvas edge even on a high bend.
          const mark = {
            x: Math.max(55, Math.min(g.width - 55, m.x)),
            y: Math.max(58, Math.min(g.height - 55, m.y)),
          };
          const at = (x = 0, y = 0) => ({ x: mark.x + x, y: mark.y + y });
          const ink = "#0c0c15";
          if (warning) {
            p.path([at(0, -46), at(45, 32), at(-45, 32)], {
              closed: true,
              stroke: 5,
              ink,
              fill: p.color(0),
            });
            p.line(at(0, -15), at(0, 6), { stroke: 8, ink });
            p.circle(at(0, 17), 4, { fill: ink, stroke: 0 });
          } else {
            p.circle(mark, 44, { fill: ink, stroke: 5, ink: p.color(0.9) });
            const bench = { stroke: 7, ink: p.color(0) };
            p.line(at(-21, -15), at(21, -15), bench);
            p.line(at(-28, 2), at(28, 2), bench);
            for (const x of [-17, 17]) p.line(at(x, 2), at(x, 20), bench);
          }
        }
      }
      for (const finish of [false, true]) {
        const anchor = finish ? end : first;
        const side =
          anchor.x < 65 ? 1 : anchor.x > g.width - 65 ? -1 : finish ? 1 : -1;
        const at = (x = 0, y = 0) => ({
          x: anchor.x + side * x,
          y: anchor.y + (anchor.y < 90 ? -y : y),
        });
        const ink = p.color(finish ? 0.66 : 0);
        p.line(at(), at(0, -86), { stroke: 7, ink });
        p.path(
          finish
            ? [at(0, -86), at(61, -86), at(44, -65), at(61, -44), at(0, -44)]
            : [at(0, -86), at(61, -65), at(0, -44)],
          { closed: true, stroke: 0, fill: ink },
        );
        p.circle(at(), 11, { stroke: 5, ink, fill: "#0c0c15" });
      }
    },
  },
  {
    id: "pg-wayfinding-bus-stops",
    kind: "pen",
    name: "Evenly spaced bus stops",
    ja: "等間隔のバス停と折返し",
    palette: "Lagoon",
    count: 9,
    useEn:
      "For route planners, draw from the square to the turnaround. Reshape the line to redistribute stops by distance.",
    useJa:
      "バス路線の計画に。四角の始点から折返しまでを描き、曲線を変えると道のりに沿って停留所が等間隔に並び直します。",
    draw: function draw(p, g) {
      const stride = Math.ceil(g.points.length / 256);
      const route = g.points.filter(
        (_, i) => i % stride === 0 || i === g.points.length - 1,
      );
      const start = route[0];
      if (!start) return;
      const ink = p.color(0.36);
      p.path(route, { closed: g.closed, stroke: 15, ink });
      let tail = { x: start.x, y: start.y, d: 0 };
      const samples = [tail];
      const steps = Math.min(96, Math.ceil(960 / route.length));
      for (const [i, a] of route.entries()) {
        const b = route[i + 1] ?? (g.closed ? start : null);
        if (!b) break;
        for (let j = 1; j <= steps; j++) {
          const t = j / steps,
            s = 1 - t;
          const cubic = (from = 0, to = 0, out = 0, into = 0) =>
            s * s * s * from +
            3 * s * t * (s * (from + out) + t * (to + into)) +
            t * t * t * to;
          const x = cubic(a.x, b.x, a.outDx, b.inDx);
          const y = cubic(a.y, b.y, a.outDy, b.inDy);
          const d = tail.d + Math.hypot(x - tail.x, y - tail.y);
          if (d > tail.d) {
            tail = { x, y, d };
            samples.push(tail);
          }
        }
      }
      const n = Math.min(g.count, Math.floor(tail.d / 78));
      const gap = tail.d / (n + 1);
      let stop = 1;
      for (const [i, b] of samples.entries()) {
        const a = samples[i - 1];
        if (!a) continue;
        while (stop <= n && stop * gap <= b.d) {
          const t = (stop * gap - a.d) / (b.d - a.d);
          p.circle({ x: p.mix(a.x, b.x, t), y: p.mix(a.y, b.y, t) }, 20, {
            stroke: 8,
            ink: p.color(0),
            fill: "#0c0c15",
          });
          stop++;
        }
      }
      const prev = samples.at(-2);
      const angle =
        prev && tail.d > 1e-6
          ? Math.atan2(tail.y - prev.y, tail.x - prev.x)
          : 0;
      p.circle(
        { x: tail.x + 40 * Math.cos(angle), y: tail.y + 40 * Math.sin(angle) },
        40,
        { stroke: 14, ink: p.color(0.7) },
      );
      p.rect(
        { x: start.x - 24, y: start.y - 24, width: 48, height: 48 },
        { stroke: 5, ink: "#0c0c15", fill: p.color(0) },
      );
    },
  },
  {
    id: "pg-wayfinding-transfer-walk",
    kind: "pair",
    name: "Building transfer corridor",
    ja: "棟を結ぶ連絡通路",
    palette: "Iris",
    count: 2,
    useEn:
      "For visitors, select the departure and arrival buildings in order. The corridor turns between their doors, with arrows toward B.",
    useJa:
      "来館者の棟間移動に。出発棟、到着棟の順に選ぶと、入口の位置に合わせて通路が曲がり、矢印がBへ向きます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const ax = a.x + a.width / 2,
        ay = a.y + a.height / 2,
        bx = b.x + b.width / 2,
        by = b.y + b.height / 2;
      const vertical = Math.abs(by - ay) > Math.abs(bx - ax);
      const direction = (vertical ? by < ay : bx < ax) ? -1 : 1;
      const span = Math.abs(vertical ? by - ay : bx - ax);
      const cross = vertical ? bx - ax : by - ay;
      const widthA = vertical ? a.height : a.width,
        widthB = vertical ? b.height : b.width;
      // Use shorter entrance halls if the two selected frames overlap.
      const left = span < 1 ? -90 : Math.min(widthA / 2, span * 0.36);
      const right = span < 1 ? 90 : span - Math.min(widthB / 2, span * 0.36);
      const mid = (left + right) / 2;
      const bend = Math.abs(cross) >= 3;
      const u = Math.min(
        36,
        Math.max(1, (right - left) / 6),
        bend ? Math.abs(cross) / 3 : 36,
      );
      const at = (x = 0, y = 0) =>
        vertical
          ? { x: ax + y, y: ay + direction * x }
          : { x: ax + direction * x, y: ay + y };
      const side = cross < 0 ? -1 : 1;
      const wall = { ink: p.color(0), stroke: 0.2 * u };
      for (const sign of [-1, 1]) {
        const dy = sign * u;
        const corner = mid - side * dy;
        p.path(
          bend
            ? [
                at(left, dy),
                at(corner, dy),
                at(corner, cross + dy),
                at(right, cross + dy),
              ]
            : [at(left, dy), at(right, cross + dy)],
          wall,
        );
      }
      for (const arrival of [false, true]) {
        const door = arrival ? right : left;
        const level = arrival ? cross : 0;
        const depth = Math.max(
          2 * u,
          Math.min(5 * u, (arrival ? widthB : widthA) * 0.45),
        );
        const back = door + (arrival ? depth : -depth);
        const h = 2.6 * u;
        p.path(
          [
            at(door, level - u),
            at(door, level - h),
            at(back, level - h),
            at(back, level + h),
            at(door, level + h),
            at(door, level + u),
          ],
          { ink: p.color(arrival ? 1 : 0.65), stroke: 0.34 * u },
        );
        if (!bend && !arrival) continue;
        const y = bend ? level : cross / 2;
        const tip = (x = 0, v = 0) =>
          bend && !arrival
            ? at(mid + v * u, y + side * x * u)
            : at(mid + x * u, y + v * u);
        p.path(
          [tip(-0.48, -0.55), tip(0.65, 0), tip(-0.48, 0.55), tip(-0.15, 0)],
          { closed: true, fill: p.color(1), stroke: 0 },
        );
      }
    },
  },
  {
    id: "pg-wayfinding-ferry-crossing",
    kind: "pair",
    name: "Ferry between two piers",
    ja: "両岸を結ぶ渡し船",
    palette: "Lagoon",
    count: 2,
    useEn:
      "For passengers, pick two banks in travel order. Swap them to reverse the bow and wake between the piers.",
    useJa:
      "乗船客への航路案内に。両岸を乗る順に選ぶと桟橋が向かい合い、順を逆にすると船首と航跡が反転します。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const ax = a.x + a.width / 2,
        ay = a.y + a.height / 2;
      const dx = b.x + b.width / 2 - ax,
        dy = b.y + b.height / 2 - ay;
      const length = Math.hypot(dx, dy);
      const ux = length < 1 ? 1 : dx / length,
        uy = length < 1 ? 0 : dy / length;
      const edge = (box = a) =>
        Math.min(
          box.width / (2 * Math.max(1e-9, Math.abs(ux))),
          box.height / (2 * Math.max(1e-9, Math.abs(uy))),
        );
      const start = length < 1 ? -120 : Math.min(edge(a), 0.18 * length);
      const end = length < 1 ? 120 : length - Math.min(edge(b), 0.18 * length);
      const u = Math.max(0.06, (end - start) / 100);
      const at = (x = 0, y = 0) => ({
        x: ax + ux * (start + x * u) - uy * y * u,
        y: ay + uy * (start + x * u) + ux * y * u,
      });
      for (const side of [1, -1]) {
        const pier = (x = 0, y = 0) => at((side === 1 ? 0 : 100) + side * x, y);
        const ink = p.color(0);
        p.path([pier(-6, -38), pier(0, -26), pier(0, 26), pier(-6, 38)], {
          ink,
          stroke: 2.5 * u,
        });
        p.path([pier(0, -7), pier(15, -7), pier(15, 7), pier(0, 7)], {
          closed: true,
          stroke: 2 * u,
          ink,
        });
        for (let i = 3; i < 15; i += 4)
          p.line(pier(i, -7), pier(i, 7), { ink, stroke: u });
      }
      for (const offset of [0, 8])
        p.path(
          [at(25 + offset, -20), at(44 + offset, 0), at(25 + offset, 20)],
          { ink: p.color(0.61), stroke: 2 * u },
        );
      p.path([at(42, -9), at(59, -9), at(71, 0), at(59, 9), at(42, 9)], {
        closed: true,
        stroke: 1.6 * u,
        ink: "#0c0c15",
        fill: p.color(0.23),
      });
      p.path([at(47, -5), at(56, -5), at(56, 5), at(47, 5)], {
        closed: true,
        stroke: 0,
        fill: "#0c0c15",
      });
    },
  },
] satisfies readonly Work[];
