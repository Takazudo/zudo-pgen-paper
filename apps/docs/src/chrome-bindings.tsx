import { defineChromeBindings } from "@takazudo/zudo-doc/chrome-bindings";
import { PlaygroundIsland } from "./components/playground-island.js";

export const chromeBindings = defineChromeBindings({
  sidebarsConfig: {
    playground: { items: [], scopeRoot: "configured" },
    "getting-started": { items: [], scopeRoot: "configured" },
    guides: { items: [], scopeRoot: "configured" },
    reference: { items: [], scopeRoot: "configured" },
    changelog: { items: [], scopeRoot: "configured" },
  },
  mdxExtras: { PaperPlayground: PlaygroundIsland },
});
