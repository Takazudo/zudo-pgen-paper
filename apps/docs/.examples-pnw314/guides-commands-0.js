import { buildDrawing, translate } from "@takazudo/zudo-pgen-paper";
const drawing = buildDrawing((p) => {
    p.group((q) => {
        q.transform(translate(8, 0));
        q.style({ fill: q.palette[1], stroke: 0 });
        q.circle({ x: 10, y: 10 }, 5);
    });
    p.line({ x: 0, y: 10 }, { x: 32, y: 10 });
}, { width: 32, height: 20, seed: 3, palette: ["#143452", "#ffbc48"] });
const [disc, line] = drawing.commands;
if (disc?.type !== "ellipse" ||
    disc.box.x !== 13 ||
    disc.fill !== "#ffbc48" ||
    line?.type !== "path" ||
    line.fill !== null ||
    line.stroke !== 5 ||
    line.points[0]?.x !== 0)
    throw Error("Group state");
