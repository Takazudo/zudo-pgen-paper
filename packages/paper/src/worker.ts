import {
  DefaultIntrinsics,
  newQuickJSWASMModuleFromVariant,
  type QuickJSWASMModule,
} from "quickjs-emscripten-core";
import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import { PaperError } from "./errors.js";
import { checkBytes, copyRequest } from "./guest-data.js";
import type { GuestRequest } from "./execution.js";

// This source runs exclusively inside QuickJS. Only JSON leaves the VM.
// No host functions, promises, module loader or object references are bound.
const bridge = `function (draw, input) {
  const operations = [];
  // Snapshot mutable geometry and styles at the time of the call.
  const put = (...op) => {
    operations.push(JSON.stringify(op, (_, value) =>
      typeof value === "number" && !Number.isFinite(value) ? "nonfinite" : value));
  };
  let depth = 0;
  const palette = Object.freeze(input.palette.slice());
  let seed = input.seed || 31;
  function mix(a, b, t) {
    if (![a, b, t].every(Number.isFinite)) throw new TypeError();
    if (t === 0) return a || 0;
    if (t === 1) return b || 0;
    const delta = b - a;
    const value = Number.isFinite(delta) ? a + delta * t : a * (1 - t) + b * t;
    if (!Number.isFinite(value)) throw new TypeError();
    return value || 0;
  }
  function groupError(message) {
    const error = new Error(message);
    error.code = "EXECUTION_FAILED";
    return error;
  }
  // Detached methods need a lifetime check at call time.
  // Each nested group closes independently, before its result is checked.
  function invokeGroup(callback) {
    let active = true;
    function check() {
      if (!active) throw groupError("Drawing group has ended");
    }
    const scope = {
      get palette() { check(); return palette; }
    };
    for (const key of Object.keys(api)) {
      if (key === "palette") continue;
      scope[key] = (...args) => {
        check();
        return api[key](...args);
      };
    }
    try {
      return callback(Object.freeze(scope));
    } finally {
      active = false;
    }
  }
  const api = Object.freeze({
    palette, mix,
    random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    color(t) {
      if (!Number.isFinite(t)) throw new TypeError();
      const n = Math.max(0, Math.min(1, t)) * (palette.length - 1);
      const i = Math.min(palette.length - 2, Math.floor(n));
      const channel = (color, k) => parseInt(color.slice(k, k + 2), 16);
      let hex = "#";
      for (const k of [1, 3, 5]) {
        const value = mix(channel(palette[i], k), channel(palette[i + 1], k), n - i);
        hex += Math.round(value).toString(16).padStart(2, "0");
      }
      return hex;
    },
    rect(box, options = {}) { put("rect", box, options); },
    ellipse(box, options = {}) { put("ellipse", box, options); },
    circle({x, y}, radius, options = {}) {
      if (!Number.isFinite(radius) || !Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError();
      put("ellipse", { x: x-radius, y: y-radius, width: radius*2, height: radius*2 }, options);
    },
    line(a, b, options = {}) { put("line", a, b, options); },
    path(points, options = {}) { put("path", points, options); },
    polyline(points, options = {}) { put("polyline", points, options); },
    bezier(a, c, d, b, options = {}) {
      if (![a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y].every(Number.isFinite)) throw new TypeError();
      put("path", [
        {x:a.x, y:a.y, outDx:c.x-a.x, outDy:c.y-a.y},
        {x:b.x, y:b.y, inDx:d.x-b.x, inDy:d.y-b.y}
      ], {...options, closed:false});
    },
    style(options) { put("style", options); },
    transform(matrix) { put("transform", matrix); },
    save() { put("save"); depth++; },
    restore() {
      if (!depth) throw new RangeError();
      put("restore");
      depth--;
    },
    group(callback) {
      const parent = depth;
      const checkpoint = operations.length;
      const savedSeed = seed;
      put("save");
      depth = 0;
      try {
        if (invokeGroup(callback) !== undefined)
          throw groupError("Expected a synchronous callback returning void");
        while (depth) api.restore();
        put("restore");
      } catch (error) {
        operations.length = checkpoint;
        seed = savedSeed;
        throw error;
      } finally {
        depth = parent;
      }
    },
  });
  if (draw(api, input) !== undefined) throw new TypeError();
  return "[" + operations.join(",") + "]";
}`;

function execute(vm: QuickJSWASMModule, request: GuestRequest): string {
  const { source, input, limits } = request;
  const rt = vm.newRuntime();
  try {
    rt.setMemoryLimit(limits.maxMemoryBytes);
    rt.setMaxStackSize(256 * 1024);
    rt.removeModuleLoader();
    const ctx = rt.newContext({
      intrinsics: { ...DefaultIntrinsics, Date: false },
    });
    try {
      const program = `"use strict";\n${source}\n;(${bridge})(draw, ${JSON.stringify(input)});`;
      // Only VM startup and trusted request preparation precede the deadline.
      // Parsing and executing every byte of guest source share the same budget.
      const deadline = performance.now() + limits.timeoutMs;
      const expired = () => performance.now() >= deadline;
      rt.setInterruptHandler(expired);
      const result = ctx.evalCode(program, "guest.js", { type: "global" });
      try {
        if (expired())
          throw new PaperError("TIMEOUT", "Guest execution timed out");
        // Never coerce a thrown guest value or send its text to the host.
        if (result.error || ctx.typeof(result.value) !== "string")
          throw new PaperError("EXECUTION_FAILED", "Guest script failed");
        const output = ctx.getString(result.value);
        checkBytes(output, limits.maxOutputBytes, "output bytes");
        return output;
      } finally {
        (result.error ?? result.value).dispose();
      }
    } finally {
      ctx.dispose();
    }
  } finally {
    rt.dispose();
  }
}

export interface GuestWorkerPort {
  postMessage(value: unknown): void;
  addEventListener(
    type: "message",
    receive: (event: { data: unknown }) => void,
  ): void;
}

/** Call once in a dedicated worker. The port processes exactly one request. */
export async function startGuestWorker(port: GuestWorkerPort): Promise<void> {
  if ("document" in globalThis) throw new Error("Use a dedicated worker");
  try {
    const vm = await newQuickJSWASMModuleFromVariant(variant);
    // Compile the group bridge in a disposable VM under the startup watchdog.
    // This fixed sample runs before any request or guest source is received.
    vm.evalCode(`"use strict"; (${bridge})(
      p => p.group(q => q.rect({x: 0, y: 0, width: 1, height: 1}, {stroke: q.random()})),
      {palette: ["#000000", "#ffffff"], seed: 1}
    )`);
    let used = false;
    port.addEventListener("message", ({ data }) => {
      if (used) return;
      used = true;
      let id = "";
      try {
        const request = copyRequest(data);
        id = request.id;
        const output = execute(vm, request);
        port.postMessage({ id, status: "result", output });
      } catch (error) {
        const code = error instanceof PaperError ? error.code : undefined;
        const status =
          code === "TIMEOUT"
            ? "timeout"
            : code === "LIMIT_EXCEEDED"
              ? "limit"
              : "error";
        port.postMessage({ id, status });
      }
    });
    port.postMessage({ status: "ready" });
  } catch {
    port.postMessage({ status: "failed" });
  }
}
