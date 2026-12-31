import {
  GUEST_LIMITS,
  parseDrawing,
  renderCanvas,
} from "@takazudo/zudo-pgen-paper";
import { canvasSize, type Tool } from "../templates.js";
import {
  categories,
  validateCategory,
  type Category,
  type Slug,
  type Summary,
} from "./types.js";

async function json(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

async function loadIndex(): Promise<Category[]> {
  const index = await json("/works/index.json");
  if (
    !Array.isArray(index) ||
    new Set(index.map((c) => c.slug)).size !== index.length
  )
    throw new Error("Invalid works index");
  index.forEach(validateCategory);
  return index;
}

async function loadCategory({ slug, works }: Category) {
  const data = await json(`/works/${slug}.json`);
  if (!Array.isArray(data) || data.length !== works.length)
    throw new Error(slug);
  return works.map(({ id }, i) => {
    const item = data[i];
    if (
      item.id !== id ||
      typeof item.source !== "string" ||
      !item.source.startsWith("function draw(p, g) {") ||
      new TextEncoder().encode(item.source).length > GUEST_LIMITS.maxSourceBytes
    )
      throw new Error(id);
    const drawing = parseDrawing(item.drawing, GUEST_LIMITS);
    if (!drawing.commands.length) throw new Error(id);
    return { source: item.source as string, drawing };
  });
}

export function gallery(
  t: (en: string, ja: string) => string,
  select: (work: Summary & Tool) => void,
) {
  const open = document.querySelector<HTMLButtonElement>("#works")!;
  const dialog = document.querySelector<HTMLDialogElement>("#gallery")!;
  const search = document.querySelector<HTMLInputElement>("#workSearch")!;
  const category = document.querySelector<HTMLSelectElement>("#workCategory")!;
  const reset = document.querySelector<HTMLButtonElement>("#workReset")!;
  const retry = document.querySelector<HTMLButtonElement>("#workRetry")!;
  const status = document.getElementById("workStatus")!;
  const cards = document.getElementById("workCards")!;
  let index: ReturnType<typeof loadIndex> | undefined;
  const cache = new Map<Slug, ReturnType<typeof loadCategory>>();
  let revision = 0;
  let current = "";
  let shownLanguage = "";
  async function show() {
    const ticket = ++revision;
    const fresh = () => dialog.open && ticket === revision;
    retry.hidden = true;
    cards.replaceChildren();
    cards.scrollTop = 0;
    status.textContent = t("Loading…", "読み込み中…");
    try {
      index ??= loadIndex().catch((error) => {
        index = undefined;
        throw error;
      });
      const all = await index;
      if (!fresh()) return;
      const query = search.value.trim().toLowerCase();
      const matches = all
        .map((group) => ({
          group,
          works: group.works.filter((w) =>
            [w.name, w.ja, w.useEn, w.useJa, w.id].some((s) =>
              s.toLowerCase().includes(query),
            ),
          ),
        }))
        .filter((m) => m.works.length);
      const total = matches.reduce((sum, m) => sum + m.works.length, 0);
      category.replaceChildren(
        ...matches.map(({ group: { slug }, works }) => {
          const { name, ja } = categories[slug];
          return new Option(t(name, ja) + " (" + works.length + ")", slug);
        }),
      );
      category.disabled = !total;
      const match = matches.find((m) => m.group.slug === current) ?? matches[0];
      if (!match) {
        status.textContent = all.length
          ? t(
              "No matches. Try a different search.",
              "該当なし。検索条件を変えてみてください。",
            )
          : t("No works yet.", "作品はまだありません。");
        return;
      }
      const { group, works } = match;
      const slug = group.slug;
      current = category.value = slug;
      if (!cache.has(slug))
        cache.set(
          slug,
          loadCategory(group).catch((error) => {
            cache.delete(slug);
            throw error;
          }),
        );
      const items = await cache.get(slug)!;
      if (!fresh()) return;
      const buttons = works.map((work) => {
        const { source, drawing } = items[group.works.indexOf(work)]!;
        const button = document.createElement("button");
        button.dataset.work = work.id;
        const canvas = Object.assign(
          document.createElement("canvas"),
          canvasSize,
        );
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#0c0c15";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        renderCanvas(ctx, drawing);
        const title = document.createElement("strong");
        title.textContent = t(work.name, work.ja);
        const use = document.createElement("small");
        use.textContent = t(work.useEn, work.useJa);
        button.append(canvas, title, use);
        button.onclick = () => {
          if (!dialog.open || !button.isConnected || open.disabled) return;
          dialog.close();
          select({ ...work, source });
        };
        return button;
      });
      cards.replaceChildren(...buttons);
      shownLanguage = document.documentElement.lang;
      status.textContent = t(
        `Showing ${works.length} of ${total} works`,
        `全${total}件中 ${works.length}件を表示`,
      );
    } catch {
      if (!fresh()) return;
      status.textContent = t(
        "Could not load works.",
        "作品を読み込めませんでした。",
      );
      retry.hidden = false;
    }
  }
  open.onclick = () => {
    dialog.showModal();
    search.focus();
    // Reopen the last page without recreating up to ten full-resolution canvases.
    if (
      !cards.childElementCount ||
      shownLanguage !== document.documentElement.lang
    )
      void show();
  };
  dialog.onclose = () => {
    if (!dialog.open) {
      ++revision;
      open.focus({ preventScroll: true });
    }
  };
  search.oninput = show;
  category.onchange = () => {
    current = category.value;
    void show();
  };
  reset.onclick = () => {
    search.value = current = "";
    search.focus();
    void show();
  };
  retry.onclick = show;
  return dialog;
}
