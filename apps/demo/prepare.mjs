import { writeFileSync } from "node:fs";
import { format } from "prettier";
import { examples } from "./src/templates.ts";
import { prepareGallery } from "./gallery.mjs";

// Use the workspace formatter to remove the indentation of nested examples
// and keep repeated root format checks clean after a local build.
const kit = examples();
for (const tool of kit.tools) {
  tool.source = (
    await format(tool.source, { parser: "babel", printWidth: 42 })
  ).trim();
}
writeFileSync(
  "public/examples.json",
  await format(JSON.stringify(kit), { parser: "json" }),
);

await prepareGallery();
