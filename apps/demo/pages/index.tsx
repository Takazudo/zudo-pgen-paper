import { clientScript } from "@takazudo/zfb";
import { canvasSize } from "../src/templates.js";

const name = "zudo-pgen-paper";
const description = "Draw, edit and export vector art with JavaScript.";
const site = "https://zudo-pgen-paper-demo.zudolab.dev/";
const card = site + "social-card.png";

function label(en: string, ja: string) {
  return (
    <>
      <span lang="en">{en}</span>
      <span lang="ja">{ja}</span>
    </>
  );
}
function Tools() {
  return (
    <aside class="tools">
      <h2>{label("Tools", "ツール")}</h2>
      <button
        id="works"
        aria-haspopup="dialog"
        aria-controls="gallery"
        disabled
      >
        <i aria-hidden="true">▦</i>
        {label("Works", "作品")}
      </button>
      <h3>{label("Standard", "標準ツール")}</h3>
      <div id="standard" />
      <h3>{label("Collection", "コレクション")}</h3>
      <div id="collection" />
      <h3>{label("My tools", "自分のツール")}</h3>
      <div id="mine" />
      <p id="empty">
        {label(
          "Duplicate a tool to make your own.",
          "ツールを複製して追加できます。",
        )}
      </p>
      <section class="layers">
        <h2>
          {label("Layers", "レイヤー")} <small id="total" />
        </h2>
        <p>
          {label("Pick two frames for Bridge.", "2つの枠を選んで結びます。")}
        </p>
        <div id="layers" />
      </section>
    </aside>
  );
}
function Gallery() {
  return (
    <dialog id="gallery" aria-labelledby="galleryTitle">
      <div class="row">
        <h2 id="galleryTitle">{label("Works", "作品")}</h2>
        <span class="space" />
        <form method="dialog">
          <button>{label("Close", "閉じる")}</button>
        </form>
      </div>
      <div class="row filters">
        <label>
          {label("Title, use or ID", "題名・用途・ID")}
          <input type="search" id="workSearch" />
        </label>
        <label>
          {label("Category", "分類")}
          <select id="workCategory" />
        </label>
        <button id="workReset">{label("Reset", "リセット")}</button>
      </div>
      <div class="row">
        <p id="workStatus" role="status" />
        <button id="workRetry" hidden>
          {label("Retry", "再試行")}
        </button>
      </div>
      <div id="workCards" />
    </dialog>
  );
}
function Board() {
  return (
    <article>
      <div class="bar">
        <button id="undo">{label("↶ Undo", "↶ 戻す")}</button>
        <button id="redo">{label("↷ Redo", "↷ やり直す")}</button>
        <span class="space" />
        <button id="clear">{label("Clear", "白紙")}</button>
        <button id="load">{label("Sample", "作例")}</button>
      </div>
      <div class="mat">
        <div class="art">
          <canvas
            id="canvas"
            {...canvasSize}
            tabindex={0}
            aria-describedby="hint"
          />
          <canvas id="guide" {...canvasSize} aria-hidden="true" />
        </div>
      </div>
      <div class="readout">
        <span>1200 × 800</span>
        <span id="stats" />
      </div>
      <div class="controls">
        <div class="row">
          <strong id="input" />
          <button id="example">{label("Example input", "入力例")}</button>
          <button id="finish">{label("Finish path", "パス確定")}</button>
          <button id="cancel">{label("Cancel", "取り消す")}</button>
        </div>
        <p id="hint" />
        <div class="row actions">
          <button class="primary" id="run">
            {label("▷ Run", "▷ 実行")}
          </button>
          <button id="stop" hidden>
            {label("Stop", "停止")}
          </button>
          <button id="apply">{label("Add to canvas", "作品に追加")}</button>
          <label>
            <input id="solo" type="checkbox" />
            {label("Solo preview", "試し描きのみ")}
          </label>
        </div>
        <div id="status" role="status">
          {label("Loading…", "読み込み中…")}
        </div>
      </div>
    </article>
  );
}
function Editor() {
  return (
    <aside class="editor">
      <h2 id="title" />
      <p id="usage" hidden />
      <div class="row">
        <h3>{label("Palette", "配色")}</h3>
        <div id="palettes" />
      </div>
      <label class="row" id="countRow">
        {label("Count", "本数")}
        <input type="range" id="count" min="2" max="64" />
        <output id="amount" />
      </label>
      <div class="row">
        <h3>JavaScript</h3>
        <code id="kind" />
      </div>
      <textarea
        id="source"
        spellcheck={false}
        autocapitalize="off"
        autocomplete="off"
        wrap="off"
        readonly
        aria-label="JavaScript"
      />
      <div class="row" id="original">
        <button id="copy">{label("Duplicate & edit", "複製して編集")}</button>
        <button id="remix">{label("Try remix", "アレンジ例")}</button>
      </div>
      <div id="editing" hidden>
        <label>
          {label("Name", "名前")}
          <input id="name" maxlength={48} />
        </label>
        <div class="row">
          <button id="discard">{label("Discard", "戻る")}</button>
          <button id="test">{label("▷ Run", "▷ 実行")}</button>
          <button id="register">
            {label("Register tool", "ツールに登録")}
          </button>
        </div>
        <p>
          {label(
            "Run a preview before registering. Tools last in this tab only.",
            "試し描き後に登録できます。登録はこのタブ内のみです。",
          )}
        </p>
      </div>
      <div class="row">
        <button id="js">{label("Save JS ↓", "JSを保存 ↓")}</button>
        <button id="help">{label("API guide", "APIガイド")}</button>
      </div>
      <p>
        {label(
          "Capture a gesture, then run different tools on the same input. Ctrl/⌘ + Enter runs the code.",
          "入力を変えずに複数のツールで試せます。Ctrl/⌘ + Enter で実行。",
        )}
      </p>
    </aside>
  );
}
export default function Demo() {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta
          http-equiv="Content-Security-Policy"
          content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"
        />
        <title>{name}</title>
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
        <meta name="description" content={description} />
        <meta property="og:title" content={name} />
        <meta property="og:site_name" content={name} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={site} />
        <meta property="og:image" content={card} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={name} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={card} />
        <link rel="stylesheet" href="/studio.css" />
        <script type="module" src={clientScript("studio")} />
      </head>
      <body data-worker={clientScript("paper-worker")}>
        <header>
          <h1>
            <img src="/mark.svg" width="32" height="32" alt="" />
            {name}
          </h1>
          <span class="subtitle">
            /　{label("Drawing studio", "ドローイングスタジオ")}
          </span>
          <span class="space" />
          <button id="language">{label("日本語", "EN")}</button>
          <button id="json">JSON ↓</button>
          <button id="png">PNG ↓</button>
        </header>
        <main>
          <Tools />
          <Board />
          <Editor />
        </main>
        <footer>
          <span>@takazudo/zudo-pgen-paper</span>
          <a href="/licenses.txt">{label("Licenses", "ライセンス")}</a>
        </footer>
        <Gallery />
        <dialog id="dialog" aria-labelledby="heading">
          <h2 id="heading">{name} API</h2>
          <p>
            {label(
              "Use M, E or P to choose a standard tool. Drag on the canvas or choose Example input, then Run. Add the preview as a single undoable operation. Ctrl/⌘ + Z undoes, Shift redoes.",
              "M・E・P で標準ツールを選び、ドラッグか入力例で形を指定して実行。結果は1操作で追加されます。Ctrl/⌘ + Z で戻し、Shift を加えてやり直せます。",
            )}
          </p>
          <code>
            function draw(p, g) {"{"} p.ellipse(g.box, {"{"} ink: p.color(0.5){" "}
            {"}"}); {"}"}
          </code>
          <p>
            {label(
              "Duplicate a tool with the right input. g.box holds x, y, width, height. g.points includes relative handles. g.targets contains only the two selected frames. Use g.count for repetition.",
              "入力に合うツールを複製します。g.box は x, y, width, height、g.points は相対ハンドル付きの点列、g.targets は選択した2枠のみです。反復には g.count を使います。",
            )}
          </p>
          <p>
            {label(
              "Run starts a fresh QuickJS worker. Limits include 200 ms, 192 commands and 4,000 anchors. JSON and PNG contain only the committed drawing. Save JavaScript separately.",
              "実行ごとに新しい QuickJS Worker を使います。上限は200ミリ秒、192命令、4,000頂点です。JSON と PNG は確定した作品のみ。JavaScript は別に保存します。",
            )}
          </p>
          <form method="dialog">
            <button>{label("Close", "閉じる")}</button>
          </form>
        </dialog>
      </body>
    </html>
  );
}
