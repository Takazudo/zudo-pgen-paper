import { createDrawing, parseDrawing } from "@takazudo/zudo-pgen-paper";
const badge = createDrawing([
    {
        type: "ellipse",
        box: { x: 4, y: 4, width: 32, height: 32 },
        ink: "#143452",
        stroke: 2,
        fill: "#FFBC48",
    },
]);
if (badge.commands.length !== 1)
    throw Error("Expected one mark");
const saved = JSON.stringify(badge);
const restored = parseDrawing(JSON.parse(saved), {
    maxCommands: 1,
    maxVertices: 0,
});
if (JSON.stringify(restored) !== saved)
    throw Error("Changed drawing");
