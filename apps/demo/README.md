# Drawing studio · ドローイングスタジオ

Open **Tools → Works**. Filter by title, use or ID in English or Japanese, then switch among matching categories. Select a card, choose **Example input** and **Solo preview**, then press **Run**. You can also drag a box, draw a path or check two layers in order. Only **Add to canvas** commits a preview as one operation. Duplicate a work to edit its source, run it and register a private copy for this tab. Save JavaScript separately. JSON and PNG include only committed marks.

**ツール → 作品** を開き、日英の題名・用途や ID で絞り込み、分類を選びます。カードを選択し、**入力例 → 試し描きのみ → 実行** で形を確認できます。ドラッグで枠を描く、パスを入力する、レイヤーを順に二つ選ぶ方法もあります。**作品に追加** で試し描きを一操作として確定します。**複製して編集** でコードを変え、実行後にこのタブ専用のツールとして登録できます。JS は別に保存してください。JSON と PNG の対象は確定した図形だけです。

## Authoring · 作品の追加

Each category owns `src/gallery/<slug>.ts` and `test/gallery-<slug>.test.mjs`. All ten categories are required. Each file must provide all ten IDs listed in `src/gallery/types.ts`, with the prefix `pg-<slug>-`. The first six slots use box gestures, the next two use pen and the last two use pair. The build orders items by slot even when declarations differ. Never import code from a URL or execute downloaded source on the host.

分類ごとに上記の作品ファイルとテストを一つずつ用意します。全十分類が必須です。分類ごとに指定 ID を十件すべて使ってください。順に枠が六件、ペンと二枠が二件ずつです。生成順は ID 表で決まります。外部コードを取り込まず、配信ソースの実行は隔離環境に限定します。

- Use only `import type { Work } from "./types.js"` and export `const works = […] satisfies readonly Work[]`. Supply `id`, `kind`, English `name`, Japanese `ja`, `useEn` and `useJa` explaining what the input changes, `count` (integer 2–64), `palette` (Citrus, Lagoon, Iris or Milk), and `draw: function draw(p, g) { … }`. Keep every helper inside the function. Use only plain JavaScript after type stripping, bounded loops and the provided drawing API.
- 型だけを読み込み、日英の題名と用途・入力で変わる点、既定の本数・配色、単独で動く描画関数を指定します。補助関数も内部で定義します。相対ハンドルと閉路、二枠の順序、極端な縦横比、重なる点を考慮してください。
- In your test, import `runWork` from `./gallery-helpers.mjs` and your own category from `../src/gallery/<slug>.ts`. For example, `const drawing = await runWork(works[0], { box: { x: 80, y: 50, width: 500, height: 300 } }, { count: 2 })`. Omitting the gesture uses the studio example. Overrides are guest input fields, including palette arrays. Assert each work's distinguishing geometry.
- 個別テストは自分の分類と共通ヘルパーで独立に実行します。省略時はスタジオの入力例を使います。各作の特徴を図形の構造から確認します。

## Checks · 確認手順

Run from the repository root on Node 26.15.0 with bundled npm. Replace `layout` in the individual test with an installed category. Run the extended guest checks separately to avoid loading the worker pool during other tests.

リポジトリ直下で実行します。個別テストの `layout` は追加した分類に置き換え、負荷の高い追加検査は別に直列で実行します。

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

In another shell with Playwright 1.66.1 and Chromium available via `NODE_PATH` and `CHROMIUM`, run the following. Check all 100 works across eight combinations of viewport, language and theme. Set `GALLERY_EVIDENCE` to a separate directory for screenshots.

別シェルで Playwright と Chromium を指定し、下記を実行します。全100作品を画面幅・言語・配色の8通りで確認します。画像を保存する場合は `GALLERY_EVIDENCE` で作業場所の外を指定します。

```sh
node apps/demo/test/browser.cjs http://127.0.0.1:4127/
EXPECT_WORKS=100 node apps/demo/test/gallery-browser.cjs http://127.0.0.1:4127/
```

The gallery index contains descriptions and defaults. Opening a category fetches its sources and validated drawings once. Only reviewed repository functions run at build time. Previews use the same formatted source, worker and limits as the studio. Keep generated `public/works/` and `dist/` out of commits.

一覧は説明と既定値を持ち、分類を初めて開いたときにソースと検証済み図形を取得します。ビルドでは同梱の確認済み関数のみ実行します。試し描きはスタジオと同じ整形済みソース・ワーカー・上限を使います。生成ファイルはコミットしません。

## Catalogue · 作品一覧

Box = drag a rectangle (枠をドラッグ), pen = draw a path (ペンで描く), pair = select two layers in order (二層を順に選択). Search by the full ID below. 下表の ID でも検索できます。

### Page layout · 紙面設計

| ID                        | Input / 入力 | Work                               | 作品                          |
| ------------------------- | ------------ | ---------------------------------- | ----------------------------- |
| `pg-layout-book-gutter`   | box          | Facing pages with a binding margin | 綴じ代を取った見開き          |
| `pg-layout-story-beats`   | box          | Five-shot storyboard               | 緩急をつける5カットの絵コンテ |
| `pg-layout-photo-contact` | box          | Contact sheet with a crop pick     | 一コマを選ぶコンタクトシート  |
| `pg-layout-ticket-tear`   | box          | Admission ticket and matching stub | 照合印のある半券つき入場券    |
| `pg-layout-radial-menu`   | box          | Half-dial selector                 | 指針で選ぶ半円メニュー        |
| `pg-layout-shelf-tags`    | box          | Mixed shelf tag sheet              | 大小の折り返し棚札            |
| `pg-layout-margin-index`  | pen          | Chapter tabs on a curved edge      | 原稿の縁に沿う章索引          |
| `pg-layout-caption-river` | pen          | Alternating margin notes           | 曲線の両側に置く割注          |
| `pg-layout-spread-bleed`  | pair         | Trim lines and outer crop marks    | 外トンボと見開きの仕上がり線  |
| `pg-layout-detail-loupe`  | pair         | Detail callout with tangent guides | 接線で結ぶ部分拡大図          |

### Wayfinding · 案内と移動

| ID                             | Input / 入力 | Work                       | 作品                     |
| ------------------------------ | ------------ | -------------------------- | ------------------------ |
| `pg-wayfinding-interchange`    | box          | Two lines, one transfer    | 二路線の乗換駅           |
| `pg-wayfinding-venue-seats`    | box          | Stage and seating aisles   | 客席と中央通路           |
| `pg-wayfinding-terminal-bays`  | box          | Bus terminal turnaround    | 折返し式のバス乗り場     |
| `pg-wayfinding-floor-stack`    | box          | Atrium floor locator       | 吹き抜けと現在階         |
| `pg-wayfinding-roundabout`     | box          | One-way circle and fork    | 環道と二股の出口         |
| `pg-wayfinding-parking-aisle`  | box          | Staggered cycle parking    | 千鳥配置の駐輪場         |
| `pg-wayfinding-hike-grade`     | pen          | Trail bends and rest stops | 散策路の急カーブと休憩所 |
| `pg-wayfinding-bus-stops`      | pen          | Evenly spaced bus stops    | 等間隔のバス停と折返し   |
| `pg-wayfinding-transfer-walk`  | pair         | Building transfer corridor | 棟を結ぶ連絡通路         |
| `pg-wayfinding-ferry-crossing` | pair         | Ferry between two piers    | 両岸を結ぶ渡し船         |

### Reading data · データの読み方

| ID                           | Input / 入力 | Work                             | 作品                       |
| ---------------------------- | ------------ | -------------------------------- | -------------------------- |
| `pg-charts-waterfall`        | box          | Inventory waterfall              | 入出庫と最終在庫           |
| `pg-charts-box-whisker`      | box          | Queue time distributions         | 窓口別の待ち時間分布       |
| `pg-charts-slope-ranking`    | box          | League table shifts              | リーグ順位の入れ替わり     |
| `pg-charts-punch-calendar`   | box          | Practice streak calendar         | 練習量と連続記録           |
| `pg-charts-partition-tree`   | box          | Storage by project and file type | 案件とファイル種別の容量比 |
| `pg-charts-uncertainty-band` | box          | Demand forecast ranges           | 需要予測の二重区間         |
| `pg-charts-profile-extrema`  | pen          | Peaks and troughs                | 推移の山と谷               |
| `pg-charts-baseline-area`    | pen          | Deviation from a straight trend  | 直線傾向との差             |
| `pg-charts-paired-cohorts`   | pair         | Course retention checkpoints     | 二講座の継続率             |
| `pg-charts-flow-balance`     | pair         | Three-way budget split           | 三部門への予算配分         |

### Paper crafts · 紙工作と加工図

| ID                       | Input / 入力 | Work                     | 作品                   |
| ------------------------ | ------------ | ------------------------ | ---------------------- |
| `pg-craft-carton-net`    | box          | Tuck-top carton net      | 差し込み式の小箱       |
| `pg-craft-wallet-fold`   | box          | Envelope folding order   | 封筒の折り重ね順       |
| `pg-craft-accordion-map` | box          | Concertina pocket map    | 蛇腹地図の山と谷       |
| `pg-craft-paper-lantern` | box          | Lantern slit guide       | 提灯の切り込みと持ち手 |
| `pg-craft-pinwheel-cut`  | box          | Four-blade pinwheel      | 四枚羽根の風車         |
| `pg-craft-pop-up-steps`  | box          | Pop-up stair card        | 飛び出す階段カード     |
| `pg-craft-seam-notches`  | pen          | Seam matching notches    | 型紙の合印と布目       |
| `pg-craft-bend-relief`   | pen          | Round-ended bend reliefs | 曲げ逃げの先丸溝       |
| `pg-craft-hinge-tabs`    | pair         | Alternating hinge leaves | 蝶番の筒節と通し軸     |
| `pg-craft-dovetail`      | pair         | Dovetail fitting pair    | 蟻継ぎの組み合わせ     |

### Time & schedules · 時間と進行

| ID                       | Input / 入力 | Work                  | 作品                     |
| ------------------------ | ------------ | --------------------- | ------------------------ |
| `pg-time-gantt-links`    | box          | Production milestones | 制作工程と節目           |
| `pg-time-focus-blocks`   | box          | Focus and break dial  | 集中と休憩の時計         |
| `pg-time-year-wheel`     | box          | Seasonal workload     | 四季と繁忙期             |
| `pg-time-shift-overlap`  | box          | Three-shift handovers | 三交替の引継ぎ           |
| `pg-time-sprint-board`   | box          | One card over limit   | 進行中の上限超過         |
| `pg-time-exposure-sheet` | box          | Key frames and holds  | 原画と止めのタイムシート |
| `pg-time-motion-spacing` | pen          | In-between spacing    | 中割りの加速比較         |
| `pg-time-rest-intervals` | pen          | Walking breaks        | 散歩と休止の記録         |
| `pg-time-timezone-bands` | pair         | Shared working hours  | 二地点の共通稼働時間     |
| `pg-time-relay-baton`    | pair         | Handoff window        | 工程の受け渡し           |

### Space · 空間の図解

| ID                        | Input / 入力 | Work                           | 作品                 |
| ------------------------- | ------------ | ------------------------------ | -------------------- |
| `pg-space-room-plan`      | box          | Studio door clearance          | ワンルームの扉と家具 |
| `pg-space-stair-section`  | box          | Landing between flights        | 踊り場のある階段断面 |
| `pg-space-roof-truss`     | box          | Gable truss joints             | 切妻屋根の小屋組み   |
| `pg-space-courtyard`      | box          | Three courtyard shadows        | 中庭に落ちる三つの影 |
| `pg-space-exploded-desk`  | box          | Desk assembly guides           | 机の組み立て分解図   |
| `pg-space-vault-section`  | box          | Keystones and shared piers     | 連続アーチと要石     |
| `pg-space-facade-rhythm`  | pen          | Shopfronts on a slope          | 坂道に並ぶ店先       |
| `pg-space-canopy-ribs`    | pen          | Swept canopy ribs              | 曲面の庇と奥行き梁   |
| `pg-space-sight-lines`    | pair         | Sight cone and depth intervals | 視野と距離の区切り   |
| `pg-space-two-point-room` | pair         | Street corner in perspective   | 街角の二点透視図     |

### Nature studies · 自然観察の教材

| ID                         | Input / 入力 | Work                         | 作品                     |
| -------------------------- | ------------ | ---------------------------- | ------------------------ |
| `pg-nature-moon-phases`    | box          | From new moon to new moon    | 新月から次の新月まで     |
| `pg-nature-seed-section`   | box          | A bean breaks its coat       | 種皮を破る豆の幼根       |
| `pg-nature-wing-veins`     | box          | Cells between wing veins     | 翅脈に囲まれた小室       |
| `pg-nature-tree-cores`     | box          | A slow spell in the rings    | 年輪の詰まった時期を探す |
| `pg-nature-cloud-cycle`    | box          | From lake to cloud and back  | 湖から雲へ、山から湖へ   |
| `pg-nature-rock-cutaway`   | box          | Matching beds across a fault | 断層を挟んだ地層のずれ   |
| `pg-nature-leaf-miner`     | pen          | A widening leaf mine         | 葉に残る食べ進みの跡     |
| `pg-nature-river-bends`    | pen          | Point bars and cut banks     | 蛇行の内側と外側         |
| `pg-nature-pollination`    | pair         | A bee carries pollen         | 葯から柱頭へ運ぶ花粉     |
| `pg-nature-shadow-eclipse` | pair         | Umbra and penumbra           | 食で生じる本影と半影     |

### Signals & measurement · 計測と信号の図解

| ID                           | Input / 入力 | Work                     | 作品                     |
| ---------------------------- | ------------ | ------------------------ | ------------------------ |
| `pg-signals-sample-hold`     | box          | Sample and hold          | 標本値の保持             |
| `pg-signals-binary-pulses`   | box          | One byte, two line codes | 1バイトを2方式で符号化   |
| `pg-signals-filter-knee`     | box          | Low-pass corner          | 低域通過フィルターの折点 |
| `pg-signals-vector-sum`      | box          | Parallelogram of forces  | 力の平行四辺形           |
| `pg-signals-hysteresis`      | box          | Two switching thresholds | 往復で異なる切替閾値     |
| `pg-signals-vernier`         | box          | Reading a vernier        | 副尺で小数を読む         |
| `pg-signals-trace-threshold` | pen          | Threshold crossings      | しきい値を横切る波形     |
| `pg-signals-curve-tangents`  | pen          | Tangent and normal       | 接線と法線の観察         |
| `pg-signals-optical-relay`   | pair         | Inverted lens image      | レンズによる倒立像       |
| `pg-signals-feedback-path`   | pair         | Negative feedback loop   | 負帰還の信号経路         |

### Games & worksheets · 遊びとワークシート

| ID                         | Input / 入力 | Work                      | 作品               |
| -------------------------- | ------------ | ------------------------- | ------------------ |
| `pg-play-ladder-lottery`   | box          | Follow the ladder         | あみだくじの行き先 |
| `pg-play-balance-puzzle`   | box          | The missing weight        | 天秤に足りない重り |
| `pg-play-tile-slide`       | box          | Eight tiles, one gap      | 空きマスへスライド |
| `pg-play-fold-mirror`      | box          | Mirror the butterfly      | 鏡に映るチョウの羽 |
| `pg-play-shape-sequence`   | box          | Which turn comes next?    | 回転カードの空欄   |
| `pg-play-mini-golf`        | box          | One bank to the cup       | 壁を使う卓上パット |
| `pg-play-dot-join`         | pen          | Finish the dotted trail   | 二重丸から点つなぎ |
| `pg-play-marble-track`     | pen          | Marble fork               | 分かれ道の玉転がし |
| `pg-play-match-silhouette` | pair         | Match the three shadows   | 三つの影絵合わせ   |
| `pg-play-spot-change`      | pair         | What changed on the desk? | 机の上の違い探し   |

### Events & print · イベントと印刷素材

| ID                            | Input / 入力 | Work                         | 作品                       |
| ----------------------------- | ------------ | ---------------------------- | -------------------------- |
| `pg-identity-name-pass`       | box          | Crew photo pass              | 切欠き付きスタッフ証       |
| `pg-identity-stamp-rally`     | box          | Passport to the prize desk   | 景品引換付きスタンプラリー |
| `pg-identity-wristband`       | box          | Re-entry lightning band      | 稲妻の再入場バンド         |
| `pg-identity-podium-award`    | box          | Pleated winner’s rosette     | 表彰用の扇ひだロゼット     |
| `pg-identity-photo-booth`     | box          | Curtain call photo frame     | 記念撮影の舞台幕           |
| `pg-identity-record-sleeve`   | box          | Listening room record sleeve | 試聴展示のレコード袋       |
| `pg-identity-festival-lights` | pen          | Festival pendant lights      | 会場を照らす吊り電飾       |
| `pg-identity-finish-arch`     | pen          | Chequered finish gantry      | 市松布のゴールゲート       |
| `pg-identity-linked-seals`    | pair         | Split kingfisher seal        | 共同開催のカワセミ割印     |
| `pg-identity-exhibit-key`     | pair         | Specimen label key           | 標本展示と記入式凡例       |
