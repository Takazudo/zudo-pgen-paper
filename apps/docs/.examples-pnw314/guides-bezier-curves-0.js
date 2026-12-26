import { createDrawing } from "@takazudo/zudo-pgen-paper";
const arch = createDrawing([
    {
        type: "path",
        closed: false,
        points: [
            { x: 0, y: 30, outDy: -30 },
            { x: 40, y: 30, inDy: -30 },
        ],
        ink: "#143452",
        stroke: 3,
        fill: null,
    },
]);
if (arch.commands[0]?.type !== "path")
    throw Error("Missing path");
