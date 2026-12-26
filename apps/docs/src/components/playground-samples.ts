export const size = { width: 640, height: 480 } as const;
export const palette = ["#23447a", "#158e89", "#f5b544", "#db5149"] as const;

export const samples = [
  {
    en: "Spiral garden",
    ja: "らせんの花畑",
    count: 96,
    source: `function draw(p, g) {
  const { x, y } = g.box;
  for (let i = 0; i < g.count; i++) {
    const t = i / g.count;
    const a = i * 2.4;
    const r = Math.sqrt(t) * 204;
    p.circle({
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r
    }, 8 + 12 * t + 5 * p.random(), {
      fill: p.color(t), stroke: 0
    });
  }
}`,
  },
  {
    en: "Bézier fan",
    ja: "ベジェ曲線の扇",
    count: 24,
    source: `function draw(p, g) {
  const { x, y } = g.box;
  for (let i = 0; i < g.count; i++) {
    const t = i / g.count;
    const d = 200 - t * 400;
    p.bezier(
      { x: x - 240, y },
      { x: x - 80 + d, y: y + 260 },
      { x: x + 80 + d, y: y - 260 },
      { x: x + 240, y: y + d },
      { ink: p.color(t), stroke: 3 }
    );
  }
}`,
  },
  {
    en: "Seeded skyline",
    ja: "シードで作る街並み",
    count: 32,
    source: `function draw(p, g) {
  const { x, y, width } = g.box;
  const step = width / g.count;
  for (let i = 0; i < g.count; i++) {
    const height = 40 + 260 * p.random();
    p.rect({
      x: x - width / 2 + i * step,
      y: y + 150 - height,
      width: step * 0.8, height
    }, {
      radius: 5, stroke: 0,
      fill: p.color(p.random())
    });
  }
}`,
  },
] as const;
