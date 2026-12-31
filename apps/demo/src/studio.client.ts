import {
  createGuestRunner,
  createDrawingBuilder,
  GUEST_LIMITS,
  renderCanvas,
  parseDrawing,
  type Drawing,
  type PaperErrorCode,
} from "@takazudo/zudo-pgen-paper";
import { gallery } from "./gallery/client.js";
import type { Summary } from "./gallery/types.js";
import { capture } from "./gesture.js";
import { History, flatten, frame, marks } from "./scene.js";
import {
  canvasSize,
  palettes,
  parameters,
  type Examples,
  type Tool,
  type Palette,
} from "./templates.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => $<HTMLButtonElement>(id);
const input = (id: string) => $<HTMLInputElement>(id);
const ja = () => document.documentElement.lang === "ja";
const t = (en: string, jp: string) => (ja() ? jp : en);
const label = (item: { name: string; ja: string }) => t(item.name, item.ja);
const source = $<HTMLTextAreaElement>("source");
const canvas = $<HTMLCanvasElement>("canvas");
const context = canvas.getContext("2d")!;
const overlay = $<HTMLCanvasElement>("guide").getContext("2d")!;
const dialog = $<HTMLDialogElement>("dialog");

function download(blob: Blob, name: string) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 20000);
}
function paint(ctx: CanvasRenderingContext2D, drawings: Drawing[]) {
  ctx.fillStyle = "#0c0c15";
  ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);
  for (const drawing of drawings) renderCanvas(ctx, drawing);
}
function message(text: string, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}
function failure(code: PaperErrorCode) {
  const errors: Record<PaperErrorCode, string> = {
    INVALID_INPUT: t(
      "Check the gesture and parameters.",
      "入力と設定を確認してください。",
    ),
    INVALID_COMMAND: t(
      "Check geometry, colors and stroke.",
      "形状、色、線幅を確認してください。",
    ),
    LIMIT_EXCEEDED: t(
      "Reduce the code size or number of marks.",
      "コード量や図形数を減らしてください。",
    ),
    EXECUTION_FAILED: t(
      "Check draw(p, g) and try again.",
      "draw(p, g) を確認して再実行してください。",
    ),
    TIMEOUT: t(
      "The tool took too long. Simplify the loop.",
      "時間切れです。ループを短くしてください。",
    ),
    CANCELLED: t("Stopped.", "停止しました。"),
    UNSUPPORTED_VERSION: t(
      "Unsupported drawing version.",
      "未対応のバージョンです。",
    ),
  };
  message(code + " · " + errors[code], true);
}

function studio({ tools, scene }: Examples) {
  const history = new History(
    scene.map((layer) => ({
      ...layer,
      drawing: parseDrawing(layer.drawing, GUEST_LIMITS),
    })),
  );
  const starter = history.current;
  const url = document.body.dataset.worker!;
  const runner = createGuestRunner(
    createDrawingBuilder,
    () => new Worker(url, { type: "module" }),
  );
  let serial = 0,
    active: string | undefined;
  type Selection = Tool & Partial<Pick<Summary, "useEn" | "useJa">>;
  let selected: Selection = tools[0]!;
  let tool = { ...selected };
  let editing = false;
  let preview: Drawing | undefined;
  let refs: number[] = [];
  const gesture = capture(
    canvas,
    () => tool.kind,
    invalidate,
    () => gesture.guide(overlay, []),
  );
  const targets = () =>
    refs.map((index) => frame(history.current[index]!.drawing));
  const icons = ["□", "◯", "⌁", "▣", "◎", "≋", "⇝"];
  const toolButtons: HTMLButtonElement[] = [];
  const swatches = new Map<Palette, HTMLButtonElement>();
  function addTool(item: Tool, i: number) {
    const b = document.createElement("button");
    b.dataset.tool = item.id;
    const icon = document.createElement("i");
    icon.textContent = icons[i] ?? "✧";
    const text = document.createElement("span");
    b.append(icon, text);
    b.onclick = () => select(item);
    $(i < 3 ? "standard" : i < 7 ? "collection" : "mine").append(b);
    toolButtons.push(b);
  }
  tools.forEach(addTool);
  const works = gallery(t, select);
  for (const palette of Object.keys(palettes) as Palette[]) {
    const b = document.createElement("button");
    b.title = palette;
    b.setAttribute("aria-label", palette);
    const swatch = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    swatch.setAttribute("viewBox", "0 0 32 16");
    palettes[palette].forEach((color, i) => {
      const stripe = document.createElementNS(swatch.namespaceURI, "rect");
      stripe.setAttribute("x", String(i * 8));
      stripe.setAttribute("width", "8");
      stripe.setAttribute("height", "16");
      stripe.setAttribute("fill", color);
      swatch.append(stripe);
    });
    b.append(swatch);
    b.onclick = () => {
      tool.palette = palette;
      invalidate();
    };
    $("palettes").append(b);
    swatches.set(palette, b);
  }

  function layers() {
    const list = $("layers");
    list.replaceChildren();
    history.current.forEach((layer, i) => {
      const row = document.createElement("label");
      const c = document.createElement("input");
      c.type = "checkbox";
      c.checked = refs.includes(i);
      c.onchange = () => {
        refs = refs.filter((n) => n !== i);
        if (c.checked) refs = [...refs, i].slice(-2);
        gesture.selectPair();
        updateRefs();
        if (tool.kind === "pair") invalidate();
      };
      const name = document.createElement("span");
      name.textContent = label(layer);
      name.title = name.textContent;
      const n = document.createElement("small");
      n.textContent = String(layer.drawing.commands.length);
      row.append(c, name, n, document.createElement("b"));
      list.prepend(row);
    });
    updateRefs();
  }
  function updateRefs() {
    Array.from($("layers").children)
      .reverse()
      .forEach((row, i) => {
        row.querySelector("input")!.checked = refs.includes(i);
        row.querySelector("b")!.textContent = ["A", "B"][refs.indexOf(i)] ?? "";
      });
  }
  function board() {
    const drawings = input("solo").checked
      ? []
      : history.current.map((l) => l.drawing);
    if (preview) drawings.push(preview);
    paint(context, drawings);
    overlay.clearRect(0, 0, canvas.width, canvas.height);
    if (!preview && showGuide) gesture.guide(overlay, targets());
  }
  function refresh() {
    const n = history.current.length;
    $("total").textContent = String(n);
    $("stats").textContent =
      marks(history.current) +
      t(" marks", " 図形") +
      (preview
        ? " + " + preview.commands.length + t(" preview", " 試し描き")
        : "");
    button("undo").disabled = !history.canUndo;
    button("redo").disabled = !history.canRedo;
    for (const id of ["clear", "json", "png"]) button(id).disabled = !n;
    $("empty").hidden = tools.length > 7;
    toolButtons.forEach((b, i) => {
      const item = tools[i]!;
      b.disabled = editing;
      b.lastElementChild!.textContent = b.title = label(item);
      b.setAttribute("aria-pressed", String(selected === item));
    });
    $("title").textContent = editing
      ? t("Edit copy", "複製を編集")
      : label(tool);
    $("original").hidden = editing;
    $("editing").hidden = !editing;
    const index = tools.indexOf(selected);
    button("remix").hidden = index < 0 || index >= 3;
    button("works").disabled = editing;
    button("works").setAttribute("aria-pressed", String(index < 0));
    $("usage").hidden = index >= 0;
    $("usage").textContent =
      index < 0 ? t(selected.useEn!, selected.useJa!) : "";
    source.readOnly = !editing;
    $("countRow").hidden = !editing && !tool.source.includes("g.count");
    input("count").value = String(tool.count);
    $("amount").textContent = String(tool.count);
    for (const [palette, b] of swatches)
      b.setAttribute("aria-pressed", String(palette === tool.palette));
    $("kind").textContent = {
      box: "g.box",
      pen: "g.points",
      pair: "g.targets",
    }[tool.kind];
    const ready = gesture.read(targets());
    $("input").textContent = ready
      ? t("Input ready", "入力済み")
      : t("Capture input", "入力を指定");
    $("hint").textContent = {
      box: t(
        "Drag a box or use Example input. Shift for a square, Alt from center.",
        "ドラッグか入力例で枠を指定。Shift で正方形、Alt で中心から。",
      ),
      pen: t(
        "Click anchors, drag handles. Enter finishes, click the first point to close.",
        "クリックで頂点、ドラッグで曲線。Enter で確定、始点を押して閉じます。",
      ),
      pair: t(
        "Check two layers in order, A then B, or use the example frames.",
        "レイヤーを A、B の順に2つ選択するか、入力例を使います。",
      ),
    }[tool.kind];
    canvas.setAttribute("aria-label", t("Drawing canvas", "描画キャンバス"));
    button("finish").hidden = tool.kind !== "pen";
    button("finish").disabled = gesture.anchors < 2 || gesture.dragging;
    button("test").disabled = button("run").disabled =
      !!active || !ready || !source.value.trim();
    button("stop").hidden = !active;
    button("apply").disabled = !preview || editing;
    button("register").disabled = !preview || !input("name").value.trim();
    board();
  }
  let showGuide = true;
  function invalidate() {
    showGuide = true;
    if (active) runner.cancel(active);
    active = undefined;
    preview = undefined;
    message("");
    refresh();
  }
  function select(item: Selection) {
    gesture.reset();
    selected = item;
    tool = { ...item };
    editing = false;
    source.value = tool.source;
    source.scrollTop = source.scrollLeft = 0;
    invalidate();
  }
  function duplicate(remix: boolean) {
    gesture.reset();
    if (remix) {
      const index = tools.indexOf(selected);
      if (index < 0 || index >= 3) return;
      const variant = tools[index + 3]!;
      tool = { ...variant };
    }
    input("name").value = t("My ", "マイ ") + label(tool);
    source.value = tool.source;
    editing = true;
    input("solo").checked = true;
    if (!gesture.read(targets()) && tool.kind !== "pair") gesture.useExample();
    else invalidate();
    source.focus();
  }
  async function run() {
    const g = gesture.read(targets());
    if (active || !g || !source.value.trim()) return;
    preview = undefined;
    const id = (active = String(++serial));
    message(t("Running…", "実行中…"));
    refresh();
    const result = await runner.run({
      id,
      source: source.value,
      input: parameters(tool, g),
      limits: GUEST_LIMITS,
    });
    if (id !== active) return;
    active = undefined;
    if (!result.ok) failure(result.error.code);
    else if (!result.drawing.commands.length)
      message(t("Draw at least one mark.", "1つ以上描いてください。"), true);
    else {
      preview = result.drawing;
      message(
        editing
          ? t(
              "Preview ready. Register your tool to use it.",
              "試し描き完了。登録すると使えます。",
            )
          : t(
              "Preview ready. Add it to keep the result.",
              "試し描き完了。作品に追加して確定します。",
            ),
      );
    }
    refresh();
  }
  function changed() {
    refs = [];
    gesture.reset();
    gesture.selectPair();
    input("solo").checked = false;
    layers();
    invalidate();
    showGuide = false;
    overlay.clearRect(0, 0, canvas.width, canvas.height);
  }
  function cancel() {
    gesture.clear();
    if (tool.kind === "pair") {
      refs = [];
      updateRefs();
    }
    invalidate();
  }
  $("run").onclick = run;
  $("test").onclick = () => {
    canvas.scrollIntoView({ block: "center" });
    void run();
  };
  $("stop").onclick = () => {
    invalidate();
    message(t("Stopped.", "停止しました。"));
  };
  $("apply").onclick = () => {
    if (!preview || editing) return;
    if (!history.append({ name: tool.name, ja: tool.ja, drawing: preview })) {
      message(
        t(
          "Canvas limit: 60 operations or 1,800 marks.",
          "作品の上限は60操作・1,800図形です。",
        ),
        true,
      );
      return;
    }
    changed();
    message(t("Added as one operation.", "1操作で追加しました。"));
  };
  $("example").onclick = () => {
    refs = [];
    updateRefs();
    gesture.useExample();
  };
  $("cancel").onclick = cancel;
  $("finish").onclick = () => gesture.finish();
  $("solo").onchange = board;
  $("clear").onclick = () => {
    history.replace([]);
    changed();
  };
  $("load").onclick = () => {
    history.replace(starter);
    changed();
  };
  $("undo").onclick = () => {
    history.move(false);
    changed();
  };
  $("redo").onclick = () => {
    history.move(true);
    changed();
  };
  $("copy").onclick = () => duplicate(false);
  $("remix").onclick = () => duplicate(true);
  $("discard").onclick = () => {
    input("solo").checked = false;
    select(selected);
    button("copy").focus();
  };
  $("register").onclick = () => {
    const name = input("name").value.trim();
    if (!preview || !editing || !name) return;
    selected = {
      ...tool,
      id: "custom-" + tools.length,
      name,
      ja: name,
      source: source.value,
    };
    tool = { ...selected };
    addTool(selected, tools.length);
    tools.push(selected);
    editing = false;
    input("solo").checked = false;
    message(
      t(
        "Registered. Add the preview or capture another gesture.",
        "登録しました。作品に追加するか、次の入力を指定できます。",
      ),
    );
    refresh();
    button("apply").focus();
  };
  source.oninput = invalidate;
  input("name").oninput = () => {
    button("register").disabled = !preview || !input("name").value.trim();
  };
  input("count").oninput = () => {
    tool.count = input("count").valueAsNumber;
    invalidate();
  };
  $("language").onclick = () => {
    message("");
    document.documentElement.lang = t("ja", "en");
    layers();
    refresh();
  };
  $("help").onclick = () => dialog.showModal();
  $("js").onclick = () =>
    download(
      new Blob([source.value], { type: "text/javascript" }),
      "paper-" + tool.kind + ".js",
    );
  $("json").onclick = () =>
    download(
      new Blob([JSON.stringify(flatten(history.current), null, 2)], {
        type: "application/json",
      }),
      "paper.json",
    );
  $("png").onclick = () => {
    const output = Object.assign(document.createElement("canvas"), canvasSize);
    paint(
      output.getContext("2d")!,
      history.current.map((l) => l.drawing),
    );
    output.toBlob((blob) => {
      if (blob) download(blob, "paper.png");
    });
  };
  document.addEventListener("keydown", (e) => {
    if (dialog.open || works.open || e.isComposing) return;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void run();
      return;
    }
    if (
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLInputElement
    )
      return;
    if (e.key === "Escape") {
      cancel();
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        button(e.shiftKey ? "redo" : "undo").click();
      }
      return;
    }
    if (e.key === "Enter" && e.target === canvas) {
      gesture.finish();
      return;
    }
    const i = ["m", "e", "p"].indexOf(e.key.toLowerCase());
    if (i !== -1 && !editing && !e.altKey) select(tools[i]!);
  });
  layers();
  select(selected);
}

document.documentElement.lang = navigator.language.startsWith("ja")
  ? "ja"
  : "en";
fetch("/examples.json")
  .then((r) => r.json())
  .then(studio)
  .catch(() =>
    message(
      t(
        "Cannot load examples. Reload the page.",
        "作例を読み込めません。再読み込みしてください。",
      ),
      true,
    ),
  );
