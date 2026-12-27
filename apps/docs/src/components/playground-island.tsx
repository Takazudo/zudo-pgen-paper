import { Island } from "@takazudo/zfb";
import PaperPlayground from "./paper-playground.js";

// Keep a single static island target visible to ZFB's MDX scanner.
export function PlaygroundIsland({ lang }: { lang: "en" | "ja" }) {
  return (
    <>
      <Island when="load">
        <PaperPlayground lang={lang} />
      </Island>
    </>
  );
}
