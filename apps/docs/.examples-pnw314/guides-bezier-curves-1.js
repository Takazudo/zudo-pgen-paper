import { cubicAt, cubicControls } from "@takazudo/zudo-pgen-paper";
const a = { x: 0, y: 30, outDy: -30 }, b = { x: 40, y: 30, inDy: -30 };
const top = cubicAt([a, ...cubicControls(a, b), b], 0.5);
if (top.x !== 20 || top.y !== 7.5)
    throw Error("Arch");
