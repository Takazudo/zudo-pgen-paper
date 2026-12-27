import { defineChromeBindings } from "@takazudo/zudo-doc/chrome-bindings";
import { PlaygroundIsland } from "./components/playground-island.js";

export const chromeBindings = defineChromeBindings({
  mdxExtras: { PaperPlayground: PlaygroundIsland },
});
