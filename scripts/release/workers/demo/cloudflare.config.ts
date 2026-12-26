import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "zudo-pgen-paper-demo",
    compatibilityDate: "2026-12-01",
    domains: ["zudo-pgen-paper-demo.zudolab.dev"],
    workersDev: false,
    previewUrls: false,
  },
});
