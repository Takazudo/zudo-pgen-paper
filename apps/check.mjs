import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DRAWING_VERSION, parseDrawing } from "@takazudo/zudo-pgen-paper";
import { signal } from "@takazudo/zfb/zudo-react";

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
assert.equal(read("./docs/dist/paper.json").drawingVersion, DRAWING_VERSION);
const drawing = signal(parseDrawing(read("./demo/dist/example.json")));
assert.equal(drawing.value.commands[0].type, "ellipse");
