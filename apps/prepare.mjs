// ZFB 10.2 resolves packages through the app's node_modules even when npm
// hoists every workspace dependency to the root.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("node_modules", { recursive: true });

// Both sites use the same logo, favicon and share card.
for (const file of ["mark.svg", "social-card.png"]) {
  copyFileSync(new URL(`./brand/${file}`, import.meta.url), `public/${file}`);
}
