"use client";

import { computed, getScope, signal, type Ref } from "@takazudo/zfb/zudo-react";
import {
  createDrawingBuilder,
  createGuestRunner,
  GUEST_LIMITS,
  renderCanvas,
  toSvg,
  type Drawing,
  type PaperErrorCode,
} from "@takazudo/zudo-pgen-paper";
import { palette, samples, size } from "./playground-samples.js";

const control =
  "rounded-lg border border-muted px-hsp-sm py-hsp-xs text-caption focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2";
const button =
  control +
  " cursor-pointer font-semibold hover:border-accent disabled:cursor-not-allowed disabled:opacity-50";
const caption = "text-caption font-semibold text-muted";
const row = "flex flex-wrap items-center gap-hsp-xs";

export default function PaperPlayground({ lang }: { lang: "en" | "ja" }) {
  const ja = lang === "ja";
  const scope = getScope();
  const runner = createGuestRunner(
    createDrawingBuilder,
    () => new Worker("/dist/playground-worker.js", { type: "module" }),
  );
  const errors: Record<PaperErrorCode, string> = {
    INVALID_INPUT: ja
      ? "コードと入力値を確認してください。"
      : "Check the code and input values.",
    INVALID_COMMAND: ja
      ? "図形の座標やスタイルを確認してください。"
      : "Check shape coordinates and styles.",
    EXECUTION_FAILED: ja
      ? "ワーカーの起動または実行に失敗しました。draw 関数を確認して再実行してください。"
      : "Worker or script failed. Check function draw and run again.",
    LIMIT_EXCEEDED: ja
      ? "上限を超えました。コードや図形を減らしてください。"
      : "Limit exceeded. Shorten the code or use fewer shapes.",
    TIMEOUT: ja
      ? "時間切れです。ループや個数を見直して再実行してください。"
      : "Timed out. Check loops or reduce the count and run again.",
    CANCELLED: ja ? "停止しました。" : "Stopped.",
    UNSUPPORTED_VERSION: ja
      ? "未対応の描画形式です。"
      : "Unsupported drawing version.",
  };
  const sample = signal("0");
  const source = signal<string>(samples[0].source);
  const runButton: Ref<HTMLButtonElement> = { current: null };
  const stopButton: Ref<HTMLButtonElement> = { current: null };
  const editor: Ref<HTMLTextAreaElement> = { current: null };
  const canvas: Ref<HTMLCanvasElement> = { current: null };
  const fields = (
    [
      { name: "x", label: "X", value: size.width / 2, max: size.width },
      { name: "y", label: "Y", value: size.height / 2, max: size.height },
      {
        name: "count",
        label: ja ? "個数" : "Count",
        value: samples[0].count,
        max: GUEST_LIMITS.maxCommands,
      },
      {
        name: "seed",
        label: ja ? "シード" : "Seed",
        value: 31,
        max: 0xffffffff,
      },
    ] as const
  ).map((field) => ({
    ...field,
    ref: { current: null } as Ref<HTMLInputElement>,
  }));
  const active = signal("");
  const result = signal<Drawing | null>(null);
  const busy = computed(() => !!active.value);
  const empty = computed(() => !result.value);
  const status = signal("");
  const error = signal("");
  const commands = computed(() =>
    result.value ? JSON.stringify(result.value.commands, null, 2) : "[]",
  );
  let revision = 0;

  function finish() {
    if (document.activeElement === stopButton.current)
      runButton.current?.focus();
    active.value = "";
  }

  function clear() {
    revision++;
    if (active.value) runner.cancel(active.value);
    finish();
    result.value = null;
    status.value = error.value = "";
    canvas.current?.getContext("2d")?.clearRect(0, 0, size.width, size.height);
  }

  scope.onCleanup(() => {
    if (active.value) runner.cancel(active.value);
  });

  function reset(index: string) {
    clear();
    const selected = samples[Number(index)]!;
    source.value = selected.source;
    for (const { name, value, ref } of fields) {
      ref.current!.value = String(name === "count" ? selected.count : value);
    }
  }

  async function run() {
    if (active.value) return;
    clear();
    const code = editor.current!.value;
    if (
      !code.length ||
      (code.length <= GUEST_LIMITS.maxSourceBytes && !code.trim())
    ) {
      error.value = errors.INVALID_INPUT;
      editor.current!.focus();
      return;
    }
    const invalid = fields.find((field) => !field.ref.current!.validity.valid);
    if (invalid) {
      const input = invalid.ref.current!;
      error.value =
        invalid.label +
        (ja ? " の範囲 " : " range ") +
        input.min +
        "–" +
        input.max;
      input.focus();
      return;
    }
    const values = Object.fromEntries(
      fields.map(({ name, ref }) => [name, ref.current!.valueAsNumber]),
    ) as Record<(typeof fields)[number]["name"], number>;
    const { x, y, count, seed } = values;
    const id = String(revision);
    active.value = id;
    status.value = ja ? "実行中…" : "Running…";
    try {
      const response = await runner.run({
        id,
        source: code,
        limits: GUEST_LIMITS,
        input: { ...size, palette, seed, count, box: { ...size, x, y } },
      });
      if (scope.abortSignal.aborted || active.value !== id) return;
      status.value = "";
      if (!response.ok) {
        error.value = errors[response.error.code];
        return;
      }
      const context = canvas.current!.getContext("2d");
      if (!context) throw new Error();
      renderCanvas(context, response.drawing);
      result.value = response.drawing;
      status.value = ja ? "描画しました。" : "Drawing complete.";
    } catch {
      if (scope.abortSignal.aborted || active.value !== id) return;
      clear();
      error.value = ja
        ? "描画できませんでした。"
        : "Could not render the drawing.";
    } finally {
      if (!scope.abortSignal.aborted && active.value === id) finish();
    }
  }

  async function copy() {
    const current = revision;
    try {
      await navigator.clipboard.writeText(editor.current!.value);
      if (current === revision && !scope.abortSignal.aborted)
        status.value = ja ? "コピーしました。" : "Source copied.";
    } catch {
      if (current !== revision || scope.abortSignal.aborted) return;
      editor.current!.select();
      status.value = ja
        ? "選択範囲を手動でコピーしてください。"
        : "Copy the selected source manually.";
    }
  }

  function download(type: "svg" | "png") {
    const drawing = result.value;
    if (!drawing) return;
    function save(blob: Blob | null) {
      if (scope.abortSignal.aborted || result.value !== drawing) return;
      if (!blob) {
        error.value = ja ? "保存できませんでした。" : "Export failed.";
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "paper." + type;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    try {
      if (type === "png") canvas.current!.toBlob(save);
      else save(new Blob([toSvg(drawing, size)], { type: "image/svg+xml" }));
    } catch {
      save(null);
    }
  }

  return (
    <div class="flex min-w-0 flex-col gap-vsp-sm" data-paper-playground="">
      <div class="grid grid-cols-2 gap-hsp-xs rounded-lg bg-surface p-hsp-md sm:grid-cols-4 lg:flex lg:flex-wrap">
        <label class={"col-span-2 flex min-w-0 flex-col " + caption}>
          {ja ? "サンプル" : "Sample"}
          <select
            class={control + " min-w-0 bg-bg text-fg"}
            modelValue={sample}
            on:change={(e) => reset(e.currentTarget.value)}
          >
            {samples.map((item, index) => (
              <option value={String(index)}>{item[lang]}</option>
            ))}
          </select>
        </label>
        {fields.map(({ name, label, value, max, ref }) => (
          <label class={"flex min-w-0 flex-col " + caption}>
            {label}
            <input
              class={
                control +
                (name === "seed"
                  ? " w-full bg-bg text-fg lg:w-[9rem]"
                  : " w-full bg-bg text-fg lg:w-[6rem]")
              }
              style={{ "max-width": "100%" }}
              type="number"
              name={name}
              ref={ref}
              min={name === "count" ? "1" : "0"}
              max={String(max)}
              required
              step="1"
              value={value}
              on:input={clear}
            />
          </label>
        ))}
        <div class={row + " col-span-2 self-end lg:ml-auto"}>
          <button
            type="button"
            class={
              button + " bg-accent px-hsp-xl text-bg hover:bg-accent-hover"
            }
            ref={runButton}
            aria-disabled={busy}
            on:click={run}
          >
            {ja ? "実行" : "Run"}
          </button>
          <button
            type="button"
            class={button}
            ref={stopButton}
            disabled={computed(() => !active.value)}
            on:click={() => {
              clear();
              status.value = errors.CANCELLED;
            }}
          >
            {ja ? "停止" : "Stop"}
          </button>
          <button
            type="button"
            class={button}
            on:click={() => reset(sample.value)}
          >
            {ja ? "リセット" : "Reset"}
          </button>
        </div>
      </div>
      <div class={caption + " min-h-[1.6em]"}>
        <span role="status">{status}</span>
        <a class="lg:hidden" hidden={empty} href="#paper-preview">
          {ja ? " 結果を見る" : " View drawing"}
        </a>
        <span class="text-danger" role="alert">
          {error}
        </span>
      </div>
      <div class="grid grid-cols-1 gap-hsp-md lg:grid-cols-2">
        <div class="flex min-w-0 flex-col gap-vsp-xs">
          <div class={row + " justify-between"}>
            <label class={caption} for="paper-source">
              JavaScript
            </label>
            <button class={button} type="button" on:click={copy}>
              {ja ? "コードをコピー" : "Copy source"}
            </button>
          </div>
          <textarea
            id="paper-source"
            ref={editor}
            modelValue={source}
            on:input={clear}
            spellcheck={false}
            autocapitalize="off"
            class={
              control +
              " min-h-[26rem] w-full flex-1 resize-y bg-code-bg p-hsp-md font-mono leading-relaxed text-code-fg"
            }
          />
        </div>
        <div class="flex min-w-0 flex-col gap-vsp-xs">
          <div class={row + " justify-between"}>
            <span class={caption}>
              {ja ? "プレビュー" : "Preview"} · 640 × 480
            </span>
            <div class={row}>
              <button
                class={button}
                type="button"
                disabled={empty}
                on:click={() => download("png")}
              >
                PNG
              </button>
              <button
                class={button}
                type="button"
                disabled={empty}
                on:click={() => download("svg")}
              >
                SVG
              </button>
            </div>
          </div>
          <div class="relative overflow-hidden rounded-lg border border-muted">
            <canvas
              id="paper-preview"
              tabindex={-1}
              ref={canvas}
              width={size.width}
              height={size.height}
              class="block h-auto w-full"
              style={{ "background-color": "#fff" }}
              aria-label={ja ? "描画結果" : "Drawing preview"}
            />
            <div
              hidden={computed(() => !!result.value)}
              class="absolute inset-0 bg-surface"
            >
              <div class="flex h-full items-center justify-center text-caption text-muted">
                {ja
                  ? "実行するとここに表示されます"
                  : "Run to preview your drawing"}
              </div>
            </div>
          </div>
        </div>
      </div>
      <details class="min-w-0 rounded-lg border border-muted p-hsp-md">
        <summary class={"cursor-pointer " + caption}>
          {ja ? "描画命令" : "Drawing commands"} (
          {computed(() => result.value?.commands.length ?? 0)})
        </summary>
        <pre tabindex={0} class="max-h-[22rem] overflow-auto text-caption">
          {commands}
        </pre>
      </details>
    </div>
  );
}
