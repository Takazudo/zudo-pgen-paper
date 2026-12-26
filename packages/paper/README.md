# @takazudo/zudo-pgen-paper

Create and validate portable drawing data in Node, workers or browsers. The ESM package has no runtime dependencies. Its declarations only require the ES2022 library.

```ts
import {
  createDrawing,
  parseDrawing,
  type Drawing,
} from "@takazudo/zudo-pgen-paper";

const drawing: Drawing = createDrawing([
  {
    type: "path",
    points: [
      { x: 0, y: 16, outDx: 8 },
      { x: 24, y: 0, inDy: 12 },
    ],
    closed: false,
    ink: "#173248",
    stroke: 2,
    fill: null,
  },
]);

const restored = parseDrawing(JSON.parse(JSON.stringify(drawing)), {
  maxCommands: 8,
  maxVertices: 64,
});
```

`createDrawing` checks typed commands. `parseDrawing` checks a decoded versioned object. Both return a fresh drawing in paint order or throw a `PaperError` with a stable `code`. The optional limits count commands and aggregate path anchors. Bound the input byte size before decoding an external message.

Version 1 uses a top-left origin, positive x to the right and positive y down. A rectangle or ellipse uses a positive-size box. Paths require at least two anchors with optional relative cubic handles and an explicit `closed` flag. Supply six-digit hex colors. A zero-width stroke needs a fill. See the [drawing contract](https://github.com/Takazudo/zudo-pgen-paper/blob/main/CONTRACT.md) for details.

`DrawingApi`, `Draw`, `GuestRequest` and `GuestResponse` describe interfaces. This entry point does not execute scripts or paint a canvas.
