import { defineConfig } from "@takazudo/zfb/config";
import { zudoDoc } from "@takazudo/zudo-doc/config";

export default defineConfig(
  zudoDoc({
    chromeBindingsModule: "./src/chrome-bindings.tsx",
    siteName: "zudo-pgen-paper",
    siteDescription:
      "Create portable vector drawings in JavaScript and TypeScript.",
    siteUrl: "https://zudo-pgen-paper.zudolab.dev",
    githubUrl: "https://github.com/Takazudo/zudo-pgen-paper",
    logo: "/mark.svg",
    metaTags: {
      description: true,
      keywords: false,
      ogImage: "/social-card.png",
      ogSiteName: true,
      twitterCard: "summary_large_image",
    },
    favicon: "/mark.svg",
    headerBrand: { icon: "/mark.svg" },
    trailingSlash: true,
    cjkFriendly: true,
    // Include the execution and error sections at the end of the API reference.
    searchMaxBodyLength: 12000,
    home: {
      wide: true,
      introMarkdown:
        "Build a drawing from rectangles, ellipses and Bézier paths. Validate it in a worker, save it as JSON and let your application choose how to paint it.",
      sections: [
        {
          type: "doc-cards",
          docs: [
            "getting-started/introduction",
            "getting-started/installation",
            "getting-started/first-drawing",
            "guides/bezier-curves",
            "reference/api",
            "reference/examples",
          ],
        },
        { type: "site-tree", variant: "described" },
      ],
    },
    locales: {
      ja: {
        label: "JA",
        dir: "src/content/docs-ja",
        description: "JavaScript と TypeScript で描くベクター図形",
        introMarkdown:
          "長方形、楕円、ベジェ曲線を組み合わせて描いてみましょう。ワーカーで検証し、JSON で保存できます。描画先はアプリケーションで選べます。",
      },
    },
    sidebarResizer: true,
    sidebarToggle: true,
    tocToggle: true,
    sitemap: true,
    llmsTxt: true,
    translations: {
      en: {
        "nav.playground": "Playground",
        "nav.start": "Getting Started",
        "nav.guides": "Guides",
        "nav.reference": "Reference",
        "nav.changes": "Changelog",
      },
      ja: {
        "nav.playground": "試し描き",
        "nav.start": "はじめに",
        "nav.guides": "ガイド",
        "nav.reference": "リファレンス",
        "nav.changes": "変更履歴",
      },
    },
    headerNav: [
      {
        label: "Playground",
        labelKey: "nav.playground",
        path: "/docs/playground",
        categoryMatch: "playground",
      },
      {
        label: "Getting Started",
        labelKey: "nav.start",
        path: "/docs/getting-started",
        categoryMatch: "getting-started",
      },
      {
        label: "Guides",
        labelKey: "nav.guides",
        path: "/docs/guides",
        categoryMatch: "guides",
      },
      {
        label: "Reference",
        labelKey: "nav.reference",
        path: "/docs/reference",
        categoryMatch: "reference",
      },
      {
        label: "Changelog",
        labelKey: "nav.changes",
        path: "/docs/changelog",
        categoryMatch: "changelog",
      },
    ],
    headerRightItems: [
      "github-link",
      "theme-toggle",
      "search",
      "language-switcher",
    ].map((component) => ({ type: "component" as const, component })),
  }),
);
