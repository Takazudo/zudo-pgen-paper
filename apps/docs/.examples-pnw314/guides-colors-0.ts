import {
  createRandom,
  createPaperRandom,
  buildDrawing,
} from "@takazudo/zudo-pgen-paper";
const a = createRandom(0),
  b = createRandom(0);
for (let i = 0; i < 8; i++) if (a() !== b()) throw Error("Replay");
const stream = createPaperRandom(31);
buildDrawing(
  (p) => {
    if (p.random() !== stream() || p.color(0.5) !== "#808080")
      throw Error("Palette or seed");
  },
  { width: 32, height: 32, seed: 0, palette: ["#000000", "#ffffff"] },
);
