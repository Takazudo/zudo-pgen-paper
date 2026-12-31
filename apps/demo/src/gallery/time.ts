import type { Work } from "./types.js";

export const works = [
  {
    id: "pg-time-gantt-links",
    name: "Production milestones",
    ja: "制作工程と節目",
    kind: "box",
    palette: "Lagoon",
    count: 5,
    useEn:
      "Plan a mock production. Drag out the schedule and vary Count to link more stages before the final diamond.",
    useJa:
      "制作進行の仮工程表。枠を広げ、本数で工程を増やすと、最後の菱形まで折線がつながります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.min(10, g.count),
        step = (w * 0.9) / n,
        row = h / n;
      const r = Math.min(step * 0.28, row * 0.25, w * 0.045);
      const bar = Math.min(row * 0.46, step * 0.55);
      for (let i = 0; i < n; i++) {
        const left = x + i * step,
          cy = y + (i + 0.5) * row;
        const width = step * (i % 2 ? 0.59 : 0.78);
        const ink = p.color(i / (n - 1));
        p.rect(
          { x: left, y: cy - bar / 2, width, height: bar },
          { stroke: 0, fill: ink, radius: bar * 0.12 },
        );
        const end = left + width,
          next = left + step;
        const bend = (end + next) / 2;
        const stroke = Math.min(step, row) * 0.065;
        if (i < n - 1) {
          p.path(
            [
              { x: end, y: cy },
              { x: bend, y: cy },
              { x: bend, y: cy + row },
              { x: next, y: cy + row },
            ],
            { ink, stroke },
          );
        } else {
          p.line({ x: end, y: cy }, { x: next + r * 0.1, y: cy }, { stroke });
          const center = next + r * 1.1;
          p.path(
            [
              { x: center - r, y: cy },
              { x: center, y: cy - r },
              { x: center + r, y: cy },
              { x: center, y: cy + r },
            ],
            { closed: true, stroke },
          );
        }
      }
    },
  },
  {
    id: "pg-time-focus-blocks",
    name: "Focus and break dial",
    ja: "集中と休憩の時計",
    kind: "box",
    palette: "Citrus",
    count: 5,
    useEn:
      "Pace a study session. Drag a dial and change Count to divide it into focus arcs and short breaks ending at twin ticks.",
    useJa:
      "学習の時間配分を決める時計。枠を描き、本数で集中の弧と休憩の隙間を分けます。二重目盛が一周の終わりです。",
    draw: function draw(p, g) {
      const b = g.box,
        r = Math.min(b.width, b.height) * 0.39;
      const n = Math.min(g.count, 16),
        step = (2 * Math.PI) / n;
      function point(angle = 0, scale = 1) {
        return {
          x: b.x + b.width / 2 + r * scale * Math.sin(angle),
          y: b.y + b.height / 2 - r * scale * Math.cos(angle),
        };
      }
      for (let i = 0; i < n; i++) {
        const start = (i + 0.12) * step,
          span = 0.76 * step;
        const segments = Math.ceil(span / (Math.PI / 2));
        const k = ((4 * r) / 3) * Math.tan(span / segments / 4);
        const arc = Array.from({ length: segments + 1 }, (_, j) => {
          const a = start + (span * j) / segments;
          const dx = k * Math.cos(a),
            dy = k * Math.sin(a);
          return { ...point(a), inDx: -dx, inDy: -dy, outDx: dx, outDy: dy };
        });
        p.path(arc, {
          ink: p.color(i / (n - 1)),
          stroke: r * 0.21,
          lineCap: "butt",
        });
      }
      for (const sign of [-1, 1]) {
        const a = sign * Math.min(0.045, step * 0.045);
        p.line(point(a, 0.72), point(a, 1.2), {
          stroke: r * Math.min(0.036, step * 0.038),
        });
      }
    },
  },
  {
    id: "pg-time-year-wheel",
    name: "Seasonal workload",
    ja: "四季と繁忙期",
    kind: "box",
    palette: "Iris",
    count: 4,
    useEn:
      "Sketch a sample year for a shop. Size the wheel by dragging and set the peak bracket in months with Count, up to eleven.",
    useJa:
      "お店の年間計画例。ドラッグで季節の輪を描き、本数で外側の繁忙期を月単位で最長11か月まで伸ばせます。",
    draw: function draw(p, g) {
      const b = g.box,
        r = Math.min(b.width, b.height) * 0.47;
      const point = (month = 0, f = 1) => ({
        x: b.x + b.width / 2 + r * f * Math.sin((month * Math.PI) / 6),
        y: b.y + b.height / 2 - r * f * Math.cos((month * Math.PI) / 6),
      });
      for (let i = 0; i < 4; i++) {
        const edge = Array.from(
          { length: 25 },
          (_, j) => i * 3 + 0.08 + (j * 2.84) / 24,
        );
        p.path(
          [
            ...edge.map((m) => point(m, 0.79)),
            ...edge.reverse().map((m) => point(m, 0.57)),
          ],
          { fill: p.color(i / 3), stroke: 0, closed: true },
        );
      }
      for (let i = 0; i < 12; i++)
        p.circle(point(i + 0.5, 0.44), r * 0.045, {
          fill: p.color(Math.floor(i / 3) / 3),
          stroke: 0,
        });
      const n = Math.min(11, g.count);
      const arc = Array.from({ length: n * 8 + 1 }, (_, j) =>
        point(10 + j / 8),
      );
      p.path([point(10, 0.87), ...arc, point(10 + n, 0.87)], {
        stroke: r * 0.043,
        lineJoin: "round",
      });
    },
  },
  {
    id: "pg-time-shift-overlap",
    name: "Three-shift handovers",
    ja: "三交替の引継ぎ",
    kind: "box",
    palette: "Lagoon",
    count: 2,
    useEn:
      "Draft a sample rota. Drag a 24-hour grid and set two to four hours of handover with Count. Only shared hours are hatched.",
    useJa:
      "三交替の勤務例。枠を一日として描き、本数で引継ぎ時間を変えると、重なる時間だけ斜線が広がります。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const hour = w / 24,
        row = h / 3,
        stroke = Math.min(hour * 0.19, row * 0.05);
      const overlap = Math.min(4, g.count);
      for (const i of [0, 24]) {
        p.line(
          { x: x + i * hour, y },
          { x: x + i * hour, y: y + h },
          { stroke },
        );
      }
      for (let i = 0; i < 3; i++) {
        const start = 4 + 8 * i,
          end = start + 8 + overlap;
        const top = y + row * (i + 0.17),
          height = row * 0.66;
        const ink = p.color(i * 0.36);
        for (const day of [0, 24]) {
          const a = Math.max(day, start),
            z = Math.min(day + 24, end);
          if (z <= a) continue;
          p.rect(
            { x: x + (a - day) * hour, y: top, width: (z - a) * hour, height },
            { ink, stroke, fill: ink, opacity: 0.28 },
          );
          p.rect(
            { x: x + (a - day) * hour, y: top, width: (z - a) * hour, height },
            { ink, stroke },
          );
        }
        for (const handover of [start % 24, (start + 8) % 24]) {
          const m = overlap * 2;
          for (let j = 0; j < m; j++) {
            const left = x + hour * (handover + j / 2);
            p.line(
              { x: left, y: top + height },
              { x: left + hour / 2, y: top },
              { ink, stroke: stroke * 0.78 },
            );
          }
        }
      }
    },
  },
  {
    id: "pg-time-sprint-board",
    name: "One card over limit",
    ja: "進行中の上限超過",
    kind: "box",
    palette: "Citrus",
    count: 3,
    useEn:
      "Review a sample sprint. Drag out three columns and change the work limit with Count. One extra card floats above the middle stack.",
    useJa:
      "チームの進捗確認例。枠を描き、本数で進行中の上限を変えると、未着手と完了の間で超過分の一枚が浮きます。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const col = w / 3,
        n = Math.min(6, g.count),
        row = (0.72 * h) / n;
      const stroke = Math.min(row * 0.061, col * 0.027);
      for (const i of [1, 2])
        p.line(
          { x: x + i * col, y: y + 0.25 * h },
          { x: x + i * col, y: y + h },
          { stroke, opacity: 0.5 },
        );
      for (let i = 0; i < 3; i++) {
        const left = x + (i + 0.09) * col,
          ink = p.color(i * 0.34);
        const cards = i === 0 ? n - 1 : i === 1 ? n : Math.ceil(n / 2);
        for (let j = 0; j < cards; j++) {
          const top = y + h - row * (j + 1);
          const box = {
            x: left,
            y: top,
            width: 0.82 * col,
            height: row * 0.81,
          };
          p.rect(box, { ink, stroke, radius: stroke * 1.5 });
          const mid = top + 0.4 * row;
          if (i === 1)
            p.rect(
              {
                x: left + 0.07 * col,
                y: mid - 0.07 * row,
                width: 0.4 * col,
                height: 0.14 * row,
              },
              { fill: ink, stroke: 0 },
            );
          if (i === 2)
            p.path(
              [
                { x: left + 0.27 * col, y: mid },
                { x: left + 0.37 * col, y: mid + 0.16 * row },
                { x: left + 0.57 * col, y: mid - 0.17 * row },
              ],
              { ink, stroke: stroke * 1.4 },
            );
        }
      }
      for (let j = 0; j < 5; j++) {
        const a = x + (1.06 + 0.18 * j) * col;
        p.line(
          { x: a, y: y + 0.225 * h },
          { x: a + col * 0.115, y: y + 0.225 * h },
          { stroke },
        );
      }
      const a = x + 1.075 * col;
      p.path(
        [
          { x: a, y: y + 0.05 * h },
          { x: a + col * 0.82, y },
          { x: a + col * 0.85, y: y + 0.13 * h },
          { x: a + col * 0.03, y: y + 0.18 * h },
        ],
        { closed: true, fill: p.color(0.48), stroke: 0 },
      );
    },
  },
  {
    id: "pg-time-exposure-sheet",
    name: "Key frames and holds",
    ja: "原画と止めのタイムシート",
    kind: "box",
    palette: "Milk",
    count: 4,
    useEn:
      "Block out a sample shot. Drag a timing sheet and vary the drawing columns with Count. Read down from each key circle to its stop bar.",
    useJa:
      "作画用のコマ割り例。ドラッグで表を描き、本数で作画列を増減します。原画の丸から下の横棒までが保持区間です。",
    draw: function draw(p, g) {
      const { x, y, width: w, height: h } = g.box;
      const n = Math.min(g.count, 8),
        col = (w * 0.9) / n,
        frame = h / 16;
      const r = Math.min(frame * 0.42, col * 0.14),
        stroke = r * 0.46;
      const axis = x + 0.05 * w;
      p.line({ x: axis, y }, { x: axis, y: y + h }, { stroke });
      for (let j = 0; j <= 16; j++) {
        const a = y + frame * j;
        p.line(
          { x: axis - (j % 4 ? 0.017 : 0.045) * w, y: a },
          { x: axis, y: a },
          { stroke },
        );
        if (j % 4 === 0)
          p.line(
            { x: x + 0.1 * w, y: a },
            { x: x + w, y: a },
            { stroke: stroke * 0.6, opacity: 0.45 },
          );
      }
      for (let i = 0; i <= n; i++) {
        const left = x + 0.1 * w + col * i;
        p.line(
          { x: left, y },
          { x: left, y: y + h },
          { stroke: stroke * 0.57, opacity: 0.52 },
        );
        if (i === n) break;
        const mid = left + col * 0.5;
        for (let j = i % 3; j <= 13;) {
          const end = Math.min(16, j + 3 + ((i + j) % 4));
          const key = y + (j + 0.55) * frame,
            stop = y + (end - 0.35) * frame;
          const ink = p.color(i / (n - 1));
          p.circle({ x: mid, y: key }, r, { stroke, ink });
          p.line({ x: mid, y: key + r }, { x: mid, y: stop }, { stroke, ink });
          p.line(
            { x: mid - 1.6 * r, y: stop },
            { x: mid + 1.6 * r, y: stop },
            { stroke, ink },
          );
          j = end;
        }
      }
    },
  },
  {
    id: "pg-time-motion-spacing",
    name: "In-between spacing",
    ja: "中割りの加速比較",
    kind: "pen",
    palette: "Iris",
    count: 8,
    useEn:
      "Compare animation timing on a sample move. Bend a path and set the steps with Count. Open rings travel evenly, solid dots accelerate.",
    useJa:
      "動画の中割りの模式図。ペンで経路を曲げ、本数で分割します。白抜きは等速、塗りは加速で、始終点を共有します。",
    draw: function draw(p, g) {
      const path = g.points.filter(
        (_, i) =>
          i % Math.ceil(g.points.length / 64) === 0 ||
          i === g.points.length - 1,
      );
      const first = path[0] ?? { x: 0, y: 0 };
      const samples = [{ x: first.x, y: first.y, d: 0 }];
      let last = first,
        length = 0;
      // Measure the curve first so the rings stay equally spaced even on slow bends.
      const steps = Math.min(72, Math.ceil(512 / path.length));
      for (const [i, a] of path.entries()) {
        const b = path[i + 1] ?? first;
        if (i === path.length - 1 && !g.closed) break;
        // A straight leg needs only its endpoint in the distance table.
        const curved = a.outDx || a.outDy || b.inDx || b.inDy;
        const dx = b.x - a.x,
          dy = b.y - a.y;
        for (let j = curved ? 1 : steps; j <= steps; j++) {
          const t = j / steps,
            u = 1 - t;
          const blend = t * t * (3 - 2 * t);
          const bend = 3 * t * u;
          const x =
            j === steps
              ? b.x
              : a.x +
                dx * blend +
                bend * (u * (a.outDx ?? 0) + t * (b.inDx ?? 0));
          const y =
            j === steps
              ? b.y
              : a.y +
                dy * blend +
                bend * (u * (a.outDy ?? 0) + t * (b.inDy ?? 0));
          length += Math.hypot(x - last.x, y - last.y);
          const sample = { x, y, d: length };
          samples.push(sample);
          last = sample;
        }
      }
      // Each dot precedes its ring, so one pass finds both sets of positions.
      let cursor = 0;
      function at(t = 0) {
        const d = t * length;
        while (cursor < samples.length && (samples[cursor]?.d ?? 0) < d)
          cursor++;
        const b = samples[cursor];
        const a = samples[cursor - 1];
        if (!a || !b) return b ?? last;
        const k = (d - a.d) / (b.d - a.d || 1);
        return { x: p.mix(a.x, b.x, k), y: p.mix(a.y, b.y, k) };
      }
      const n = Math.min(24, g.count, Math.max(2, Math.floor(length / 28)));
      const r = Math.max(2, Math.min(25, (length / n) * 0.17));
      p.path(path, { closed: g.closed, stroke: 0.16 * r, opacity: 0.55 });
      const marks = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        // Keep each intermediate dot 35–65% of one step behind its ring.
        // The lag peaks halfway, so successive dots move farther each step.
        const lag = i === 0 || i === n ? 0 : 0.35 + 1.2 * t * (1 - t);
        const accelerated = (i - lag) / n;
        return {
          dot: at(accelerated),
          ring: at(t),
          ringRadius: r,
          dotRadius: 0.53 * r,
        };
      });
      // Distant steps can be neighbors at a hairpin. Leave up to two
      // units of air after the ring, half its stroke and the dot (1 + .12 + .53).
      const reach = 1.65 * r + 2;
      for (const mark of marks.slice(1, -1)) {
        for (const other of marks) {
          const dx = mark.dot.x - other.ring.x;
          if (Math.abs(dx) >= reach) continue;
          const gap = Math.hypot(dx, mark.dot.y - other.ring.y);
          if (gap === 0 || gap >= reach) continue;
          const margin = Math.min(2, gap / 4);
          const limit = Math.max(0.02, (gap - margin) / 1.65);
          other.ringRadius = Math.min(other.ringRadius, limit);
          mark.dotRadius = Math.min(mark.dotRadius, 0.53 * limit);
        }
      }
      const fill = p.color(0.95);
      for (const [i, mark] of marks.entries()) {
        const { ring, ringRadius, dot, dotRadius } = mark;
        p.circle(ring, ringRadius, { stroke: 0.24 * ringRadius });
        p.circle(dot, i === 0 || i === n ? 0.53 * ringRadius : dotRadius, {
          fill,
          stroke: 0,
        });
      }
    },
  },
  {
    id: "pg-time-rest-intervals",
    name: "Walking breaks",
    ja: "散歩と休止の記録",
    kind: "pen",
    palette: "Lagoon",
    count: 7,
    useEn:
      "Map an imaginary walk. Click at each rest and drag for bends. Twin rings mark stops, and Count divides each leg into short bands.",
    useJa:
      "散歩の記録例。休止地点を打ち、ドラッグで道を曲げます。休止は二重の輪、本数で歩いた区間の帯を分けます。",
    draw: function draw(p, g) {
      const path = g.points.filter(
        (_, i) =>
          i % Math.ceil(g.points.length / 16) === 0 ||
          i === g.points.length - 1,
      );
      const first = path[0] ?? { x: 0, y: 0 };
      // Two bands per leg. Spread extra bands across the walk as stops get denser.
      const extra =
        (Math.min(12, g.count) - 2) * Math.min(1, (4 / path.length) ** 2);
      const colors = 2 + Math.ceil(extra);
      const inks = Array.from({ length: colors }, (_, j) =>
        p.color(0.22 + (0.56 * j) / colors),
      );
      let r = 42;
      for (const [i, a] of path.entries()) {
        if (i === path.length - 1 && !g.closed) break;
        const b = path[i + 1] ?? first;
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        if (distance > 0) r = Math.min(r, distance * 0.12);
      }
      r = Math.max(1.5, r);
      // Outer radius plus both half strokes is 1.32r. A cubic stays inside
      // the box of its four controls, even when it doubles back on a stop.
      const clearance = r * 1.33;
      const clearance2 = clearance * clearance;
      for (const [i, a] of path.entries()) {
        if (i === path.length - 1 && !g.closed) break;
        const b = path[i + 1] ?? first;
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const ox = a.outDx ?? 0,
          oy = a.outDy ?? 0;
        const ix = b.inDx ?? 0,
          iy = b.inDy ?? 0;
        // Reject distant stops once per leg, using its entire control box.
        const x0 = Math.min(a.x, a.x + ox, b.x + ix, b.x) - clearance;
        const x1 = Math.max(a.x, a.x + ox, b.x + ix, b.x) + clearance;
        const y0 = Math.min(a.y, a.y + oy, b.y + iy, b.y) - clearance;
        const y1 = Math.max(a.y, a.y + oy, b.y + iy, b.y) + clearance;
        const near = path.filter(
          (q) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1,
        );
        function point(t = 0) {
          const u = 1 - t,
            f = t * t * (3 - 2 * t),
            bend = 3 * t * u;
          return {
            x: a.x + dx * f + bend * (u * ox + t * ix),
            y: a.y + dy * f + bend * (u * oy + t * iy),
          };
        }
        // Trim the leg once at each stop before dividing it into bands.
        function trim(start = 0, dir = 1, stop = a) {
          for (let k = 1; k < 12; k++) {
            const t = start + (dir * k) / 24,
              q = point(t);
            if (Math.hypot(q.x - stop.x, q.y - stop.y) > r * 1.4) return t;
          }
          return 0.5;
        }
        const start = trim(),
          end = trim(1, -1, b);
        if (end <= start) continue;
        const n = 2 + Math.floor((i + 1) * extra) - Math.floor(i * extra);
        const step = (end - start) / n;
        // A cubic subcurve's handles are its endpoint derivatives times span / 3.
        function anchor(t = 0, span = 0) {
          const u = 1 - t;
          const chord = 2 * t * u,
            left = u * (1 - 3 * t),
            right = t * (2 - 3 * t);
          const { x, y } = point(t);
          const hx = span * (chord * dx + left * ox + right * ix);
          const hy = span * (chord * dy + left * oy + right * iy);
          return { x, y, hx, hy };
        }
        function outside(from = anchor(), to = anchor()) {
          const x = from.x + from.hx,
            y = from.y + from.hy;
          const u = to.x + to.hx,
            v = to.y + to.hy;
          const left = Math.min(from.x, x, u, to.x);
          const right = Math.max(from.x, x, u, to.x);
          const top = Math.min(from.y, y, v, to.y);
          const bottom = Math.max(from.y, y, v, to.y);
          for (const stop of near) {
            const gapX = Math.max(left - stop.x, stop.x - right, 0);
            if (gapX > clearance) continue;
            const gapY = Math.max(top - stop.y, stop.y - bottom, 0);
            if (gapX * gapX + gapY * gapY <= clearance2) return false;
          }
          return true;
        }
        for (const [j, ink] of inks.entries()) {
          if (j === n) break;
          const t = start + step * (j + 0.09),
            span = step * 0.82;
          let from = anchor(t, span),
            to = anchor(t + span, -span),
            stroke = r * 0.48;
          if (!outside(from, to)) {
            // Keep a contiguous clear run. Long bands on sparse walks can
            // afford finer cuts without increasing the dense-walk budget.
            const cuts = path.length * n <= 8 ? 16 : 4;
            const part = span / cuts;
            let run = 0,
              best = 0,
              last = 0;
            for (let k = 1; k <= cuts; k++) {
              const left = anchor(t + (k - 1) * part, part);
              const right = anchor(t + k * part, -part);
              run = outside(left, right) ? run + 1 : 0;
              if (run > best) {
                best = run;
                last = k;
              }
            }
            if (!best) continue;
            from = anchor(t + (last - best) * part, best * part);
            to = anchor(t + last * part, -best * part);
            if (best < cuts) {
              const chord = Math.hypot(to.x - from.x, to.y - from.y);
              if (chord < 1) continue;
              stroke = Math.min(stroke, chord / 2);
            }
          }
          p.path(
            [
              { x: from.x, y: from.y, outDx: from.hx, outDy: from.hy },
              { x: to.x, y: to.y, inDx: to.hx, inDy: to.hy },
            ],
            {
              ink,
              stroke,
              lineCap: "butt",
            },
          );
        }
      }
      const ink = p.color(0.35);
      for (const a of path) {
        p.circle(a, r, { stroke: r * 0.16 });
        p.circle(a, r * 0.48, { stroke: r * 0.2, ink });
      }
    },
  },
  {
    id: "pg-time-timezone-bands",
    name: "Shared working hours",
    ja: "二地点の共通稼働時間",
    kind: "pair",
    palette: "Iris",
    count: 10,
    useEn:
      "Plan a mock call across time zones. Pick two layers. Position sets start time, Count sets duration and brackets mark shared hours.",
    useJa:
      "時差のある拠点の会議例。二層の横位置で始業、本数で勤務時間を変えます。共通時間の括弧は日界で分かれます。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const start = (x = 0) => 16 + Math.floor((10 * x) / g.width);
      const span = Math.min(18, g.count);
      const active = (hour = 0, x = 0) =>
        (((hour - start(x)) % 24) + 24) % 24 < span;
      const shared = (hour = 0) => active(hour, a.x) && active(hour, b.x);
      const stacked = a.y + a.height > b.y && b.y + b.height > a.y;
      for (const [i, box] of g.targets.entries()) {
        const { x, y, width: w, height: h } = box;
        const hour = w / 24,
          mid = y + (stacked ? (i ? 0.71 : 0.29) : 0.5) * h;
        const size = Math.min(h * 0.36, w * 0.32),
          stroke = Math.min(hour * 0.29, size * 0.055);
        const ink = p.color(i * 0.94);
        p.line(
          { x, y: mid },
          { x: x + w, y: mid },
          { ink, stroke, opacity: 0.5 },
        );
        for (let j = 0; j <= 24; j++) {
          const dy = size * (j % 6 ? 0.045 : 0.135);
          p.line(
            { x: x + j * hour, y: mid - dy },
            { x: x + j * hour, y: mid + dy },
            { ink, stroke: stroke * 0.65 },
          );
        }
        // Cut both the shift and its bracket at the edges of this 24-hour ruler.
        for (const bracket of [false, true]) {
          let left = -1;
          for (let j = 0; j <= 24; j++) {
            if (j < 24 && (bracket ? shared(j) : active(j, x))) {
              if (left < 0) left = j;
            } else if (left >= 0) {
              const x1 = x + left * hour,
                x2 = x + j * hour;
              if (bracket) {
                const d = (i ? -1 : 1) * size;
                p.path(
                  [
                    { x: x1, y: mid + d * 0.32 },
                    { x: x1, y: mid + d * 0.58 },
                    { x: x2, y: mid + d * 0.58 },
                    { x: x2, y: mid + d * 0.32 },
                  ],
                  { ink: p.color(0.66), stroke: stroke * 1.4 },
                );
              } else {
                p.rect(
                  {
                    x: x1,
                    y: mid - size * 0.21,
                    width: x2 - x1,
                    height: size * 0.42,
                  },
                  { fill: ink, stroke: 0 },
                );
              }
              left = -1;
            }
          }
        }
      }
    },
  },
  {
    id: "pg-time-relay-baton",
    name: "Handoff window",
    ja: "工程の受け渡し",
    kind: "pair",
    palette: "Citrus",
    count: 2,
    useEn:
      "Check a sample handoff. Pick A then B. An hourglass marks a wait between flags. Overlap along the time axis gives parallel bars.",
    useJa:
      "チーム間の引継ぎ例。A、B の順に層を選びます。二つの旗の間は待機の砂時計、横に重なると同時作業の二本線になります。",
    draw: function draw(p, g) {
      const [a, b] = g.targets;
      const forward = b.x + b.width / 2 >= a.x + a.width / 2;
      const from = forward ? a.x + a.width : a.x,
        to = forward ? b.x : b.x + b.width;
      const gap = (to - from) * (forward ? 1 : -1);
      const r = Math.max(
        0.25,
        Math.min(a.width, b.width, a.height, b.height) * 0.14,
      );
      const upper = a.y + a.height * 0.32,
        lower = b.y + b.height * 0.68;
      const mid = (from + to) / 2,
        y = (upper + lower) / 2;
      for (const [i, box] of g.targets.entries()) {
        const x = i ? to : from,
          cy = i ? lower : upper;
        const ink = p.color(i * 0.67);
        const dir = (i ? 1 : -1) * (forward ? 1 : -1);
        const dy = (i ? 1 : -1) * r;
        p.rect(
          { x: box.x, y: cy - r * 0.3, width: box.width, height: r * 0.6 },
          { fill: ink, stroke: 0, radius: r * 0.12 },
        );
        p.line({ x, y: cy }, { x, y: cy + dy * 2 }, { ink, stroke: r * 0.14 });
        p.path(
          [
            { x, y: cy + dy * 2 },
            { x: x + dir * r * 1.24, y: cy + dy * 1.48 },
            { x, y: cy + dy },
          ],
          { fill: ink, stroke: 0, closed: true },
        );
      }
      const size = gap > 0 ? Math.min(r, gap * 0.35) : r;
      const stroke = Math.min(size * 0.15, r * 0.14);
      if (gap > 0) {
        p.path(
          [
            { x: from, y: upper },
            { x: from, y },
            { x: mid - size, y },
          ],
          { stroke },
        );
        p.path(
          [
            { x: to, y: lower },
            { x: to, y },
            { x: mid + size, y },
          ],
          { stroke, ink: p.color(0.67) },
        );
        for (const sign of [-1, 1]) {
          p.path(
            [
              { x: mid - size * 0.76, y: y + sign * size },
              { x: mid + size * 0.76, y: y + sign * size },
              { x: mid, y },
            ],
            { closed: true, stroke, ink: p.color(0.32) },
          );
        }
      } else if (gap === 0) {
        p.line({ x: mid, y: upper }, { x: mid, y: lower }, { stroke });
      } else {
        const left = Math.max(a.x, b.x),
          right = Math.min(a.x + a.width, b.x + b.width);
        const center = (left + right) / 2;
        for (const sign of [-1, 1]) {
          p.line(
            { x: center + sign * r * 0.33, y: y - r * 0.69 },
            { x: center + sign * r * 0.33, y: y + r * 0.69 },
            { stroke: r * 0.29, ink: p.color(0.33) },
          );
        }
      }
    },
  },
] satisfies readonly Work[];
