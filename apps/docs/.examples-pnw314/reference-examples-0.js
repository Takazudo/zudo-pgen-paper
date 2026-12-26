import { createDrawing, parseDrawing, PaperError, } from "@takazudo/zudo-pgen-paper";
const empty = createDrawing([], { maxCommands: 0, maxVertices: 0 });
try {
    parseDrawing({ ...empty, version: 2 });
    throw Error("Unexpected version accepted");
}
catch (error) {
    if (!(error instanceof PaperError) || error.code !== "UNSUPPORTED_VERSION")
        throw error;
}
