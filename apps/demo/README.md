# Drawing studio · ドローイングスタジオ

Open **Tools → Works**. Filter by title, use or ID in English or Japanese, then switch among matching categories. Select a card, choose **Example input** and **Solo preview**, then press **Run**. You can also drag a box, draw a path or check two layers in order. Only **Add to canvas** commits a preview as one operation. Duplicate a work to edit its source, run it and register a private copy for this tab. Save JavaScript separately. JSON and PNG include only committed marks.

**ツール → 作品** を開き、日英の題名・用途や ID で絞り込み、分類を選びます。カードを選択し、**入力例 → 試し描きのみ → 実行** で形を確認できます。ドラッグで枠を描く、パスを入力する、レイヤーを順に二つ選ぶ方法もあります。**作品に追加** で試し描きを一操作として確定します。**複製して編集** でコードを変え、実行後にこのタブ専用のツールとして登録できます。JS は別に保存してください。JSON と PNG の対象は確定した図形だけです。

## Authoring · 作品の追加

Each category owns `src/gallery/<slug>.ts` and `test/gallery-<slug>.test.mjs`. During development, an absent category is skipped. A present file must provide all ten IDs listed in `src/gallery/types.ts`, with the prefix `pg-<slug>-`. The first six slots use box gestures, the next two use pen and the last two use pair. The build orders items by slot even when declarations differ. Never import code from a URL or execute downloaded source on the host.

分類ごとに上記の作品ファイルとテストを一つずつ用意します。制作中に限り、未着の分類は省略できます。用意した分類では指定 ID を十件すべて使ってください。順に枠が六件、ペンと二枠が二件ずつです。生成順は ID 表で決まります。外部コードを取り込まず、配信ソースの実行は隔離環境に限定します。

- Use only `import type { Work } from "./types.js"` and export `const works = […] satisfies readonly Work[]`. Supply `id`, `kind`, English `name`, Japanese `ja`, `useEn` and `useJa` explaining what the input changes, `count` (integer 2–64), `palette` (Citrus, Lagoon, Iris or Milk), and `draw: function draw(p, g) { … }`. Keep every helper inside the function. Use only plain JavaScript after type stripping, bounded loops and the provided drawing API.
- 型だけを読み込み、日英の題名と用途・入力で変わる点、既定の本数・配色、単独で動く描画関数を指定します。補助関数も内部で定義します。相対ハンドルと閉路、二枠の順序、極端な縦横比、重なる点を考慮してください。
- In your test, import `runWork` from `./gallery-helpers.mjs` and your own category from `../src/gallery/<slug>.ts`. For example, `const drawing = await runWork(works[0], { box: { x: 80, y: 50, width: 500, height: 300 } }, { count: 2 })`. Omitting the gesture uses the studio example. Overrides are guest input fields, including palette arrays. Assert each work's distinguishing geometry.
- 個別テストは自分の分類と共通ヘルパーで独立に実行します。省略時はスタジオの入力例を使います。各作の特徴を図形の構造から確認します。

## Checks · 確認手順

Run from the repository root on Node 26.15.0 with bundled npm. Replace `layout` in the individual test with an installed category. Skip that line in an empty checkout. Run the extended guest checks separately to avoid loading the worker pool during other tests.

リポジトリ直下で実行します。個別テストの `layout` は追加した分類に置き換え、空の状態ではその行を省略します。負荷の高い追加検査は別に直列で実行します。

```sh
npm ci
npm run build:package
node --test apps/demo/test/gallery-layout.test.mjs
npm test -w apps/demo
node apps/demo/test/gallery-helpers.mjs
npm run build -w apps/demo
sha256sum apps/demo/dist/works/*.json > /tmp/paper-works-first.sha
npm run build -w apps/demo
sha256sum apps/demo/dist/works/*.json | diff -u /tmp/paper-works-first.sha -
npm run check
python3 -m http.server 4127 --bind 127.0.0.1 --directory apps/demo/dist
```

In another shell with Playwright 1.66.1 and Chromium available via `NODE_PATH` and `CHROMIUM`, run the following. Set `EXPECT_WORKS` to 0, 10 or 100 for an empty, single-category or complete build. Set `GALLERY_EVIDENCE` to a separate directory for screenshots.

別シェルで Playwright と Chromium を指定し、下記を実行します。空・一分類・全分類の順に `EXPECT_WORKS` を 0・10・100 に設定します。画像を保存する場合は `GALLERY_EVIDENCE` で作業場所の外を指定します。

```sh
node apps/demo/test/browser.cjs http://127.0.0.1:4127/
node apps/demo/test/gallery-browser.cjs http://127.0.0.1:4127/
```

The gallery index contains descriptions and defaults. Opening a category fetches its sources and validated drawings once. Only reviewed repository functions run at build time. Previews use the same formatted source, worker and limits as the studio. Keep generated `public/works/` and `dist/` out of commits.

一覧は説明と既定値を持ち、分類を初めて開いたときにソースと検証済み図形を取得します。ビルドでは同梱の確認済み関数のみ実行します。試し描きはスタジオと同じ整形済みソース・ワーカー・上限を使います。生成ファイルはコミットしません。

### Isolated checks during development · 制作中の単独検査

To exercise the single-category path before any real works arrive, use a disposable export of the commit. Leave the original checkout clean. In that export only, create one category using the ten suffixes from `categories.layout.ids` and the contract above. Use distinct sample labels, `Milk`, count 6, and a simple rectangle for box, a path through the supplied points with the supplied closed flag for pen, and an ellipse in the first target for pair. Declare the ten entries in reverse order to test sorting. Format this temporary module with the workspace Prettier. Run the build, serial guest sweep and browser checks above with `EXPECT_WORKS=10`. Leave the other nine categories absent. Remove the temporary module and rebuild to verify that only `works/index.json` remains. Discard the export and never commit these fixtures.

実作品の到着前は、対象コミットを一時ディレクトリに展開し、そこだけで `layout` の十件を逆順に用意します。検査用の題名を付け、配色は Milk、本数は 6 とします。枠は矩形、ペンは閉路指定を反映したパス、二枠は先頭の枠内の楕円で確認します。他の九分類は作らず、上記のビルドと実行検査、十件のブラウザ検査を行います。検査用モジュールを取り除き、再ビルドで一覧以外の生成物が残らないことを確認します。仮データは必ず破棄します。
