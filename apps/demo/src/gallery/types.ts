import type { Draw, DrawingInput } from "@takazudo/zudo-pgen-paper";
import type { Gesture, Kind, Tool } from "../templates.js";

export type Summary = Omit<Tool, "source"> & { useEn: string; useJa: string };
export type Work = {
  [K in Kind]: Summary & {
    kind: K;
    draw: Draw<DrawingInput & { count: number } & Gesture[K]>;
  };
}[Kind];

// Order also defines the gesture for each slot (six box, two pen, two pair).
export const categories = {
  layout: {
    name: "Page layout",
    ja: "紙面設計",
    ids: [
      "book-gutter",
      "story-beats",
      "photo-contact",
      "ticket-tear",
      "radial-menu",
      "shelf-tags",
      "margin-index",
      "caption-river",
      "spread-bleed",
      "detail-loupe",
    ],
  },
  wayfinding: {
    name: "Wayfinding",
    ja: "案内と移動",
    ids: [
      "interchange",
      "venue-seats",
      "terminal-bays",
      "floor-stack",
      "roundabout",
      "parking-aisle",
      "hike-grade",
      "bus-stops",
      "transfer-walk",
      "ferry-crossing",
    ],
  },
  charts: {
    name: "Reading data",
    ja: "データの読み方",
    ids: [
      "waterfall",
      "box-whisker",
      "slope-ranking",
      "punch-calendar",
      "partition-tree",
      "uncertainty-band",
      "profile-extrema",
      "baseline-area",
      "paired-cohorts",
      "flow-balance",
    ],
  },
  craft: {
    name: "Paper crafts",
    ja: "紙工作と加工図",
    ids: [
      "carton-net",
      "wallet-fold",
      "accordion-map",
      "paper-lantern",
      "pinwheel-cut",
      "pop-up-steps",
      "seam-notches",
      "bend-relief",
      "hinge-tabs",
      "dovetail",
    ],
  },
  time: {
    name: "Time & schedules",
    ja: "時間と進行",
    ids: [
      "gantt-links",
      "focus-blocks",
      "year-wheel",
      "shift-overlap",
      "sprint-board",
      "exposure-sheet",
      "motion-spacing",
      "rest-intervals",
      "timezone-bands",
      "relay-baton",
    ],
  },
  space: {
    name: "Space",
    ja: "空間の図解",
    ids: [
      "room-plan",
      "stair-section",
      "roof-truss",
      "courtyard",
      "exploded-desk",
      "vault-section",
      "facade-rhythm",
      "canopy-ribs",
      "sight-lines",
      "two-point-room",
    ],
  },
  nature: {
    name: "Nature studies",
    ja: "自然観察の教材",
    ids: [
      "moon-phases",
      "seed-section",
      "wing-veins",
      "tree-cores",
      "cloud-cycle",
      "rock-cutaway",
      "leaf-miner",
      "river-bends",
      "pollination",
      "shadow-eclipse",
    ],
  },
  signals: {
    name: "Signals & measurement",
    ja: "計測と信号の図解",
    ids: [
      "sample-hold",
      "binary-pulses",
      "filter-knee",
      "vector-sum",
      "hysteresis",
      "vernier",
      "trace-threshold",
      "curve-tangents",
      "optical-relay",
      "feedback-path",
    ],
  },
  play: {
    name: "Games & worksheets",
    ja: "遊びとワークシート",
    ids: [
      "ladder-lottery",
      "balance-puzzle",
      "tile-slide",
      "fold-mirror",
      "shape-sequence",
      "mini-golf",
      "dot-join",
      "marble-track",
      "match-silhouette",
      "spot-change",
    ],
  },
  identity: {
    name: "Events & print",
    ja: "イベントと印刷素材",
    ids: [
      "name-pass",
      "stamp-rally",
      "wristband",
      "podium-award",
      "photo-booth",
      "record-sleeve",
      "festival-lights",
      "finish-arch",
      "linked-seals",
      "exhibit-key",
    ],
  },
} as const;
export type Slug = keyof typeof categories;
export type Category = { slug: Slug; works: Summary[] };

export function validateCategory({ slug, works }: Category) {
  if (
    typeof slug !== "string" ||
    !Object.hasOwn(categories, slug) ||
    !Array.isArray(works) ||
    works.length !== 10
  )
    throw new Error(`Invalid category: ${slug}`);
  for (const [i, suffix] of categories[slug].ids.entries()) {
    const id = `pg-${slug}-${suffix}`;
    const work = works[i];
    if (
      !work ||
      work.id !== id ||
      work.kind !== (i < 6 ? "box" : i < 8 ? "pen" : "pair") ||
      !["Citrus", "Lagoon", "Iris", "Milk"].includes(work.palette) ||
      !Number.isInteger(work.count) ||
      work.count < 2 ||
      work.count > 64 ||
      ![work.name, work.ja, work.useEn, work.useJa].every(
        (s) => typeof s === "string" && s.trim(),
      )
    )
      throw new Error(`Invalid work or missing ID: ${id}`);
  }
}
