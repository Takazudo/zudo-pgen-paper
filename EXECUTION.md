# Running drawing functions

The application selects a trusted drawing builder and the execution path. Treat file contents, pasted code and editable examples as data. Reading a drawing, opening a project or rendering a preview must never start a script. Keep editable source outside the drawing, require an explicit Run action and persist only a validated successful drawing. Do not accept a mode, worker URL, function, builder, quotas or tool registration from a file.

## Trusted tools

Use `runTrusted(draw, input, createDrawingBuilder)` only for synchronous functions installed and audited by the host. A function receives the builder's API and the typed input, emits marks and returns nothing. The builder factory receives `(input, limits)` and returns `{ api, finish() }`. Paper passes `TRUSTED_LIMITS` and checks the completed drawing again. The application must check tool identity, version, parameter types, ranges and step sizes and resolve explicitly selected geometry before calling it.

The reference runner allows 1,800 output paths and 90,000 output vertices. Paper applies these as command and aggregate path-anchor limits. The reference host separately limits input geometry to 100,000 vertices, with up to 24 selections per role and 256 gesture points. Preserve those checks in that host. The normal drawing parser retains its independent optional limits.

Trusted calls run with the caller's privileges and can block. Geometry counts do not bound computation time or process memory. Run expensive trusted work off the UI thread. Set job deadlines, memory and concurrency quotas in the host according to its hardware and workload. Recheck parameter extremes, references, elapsed time and memory when adding tools. An example sweep and its limitations are recorded in [issue #5](https://github.com/Takazudo/zudo-pgen-paper/issues/5#issuecomment-8103095121).

## Dedicated guest worker

Install both optional peers only in the application that bundles the worker.

```sh
npm install --save-exact quickjs-emscripten-core@0.32.0 @jitl/quickjs-singlefile-browser-release-sync@0.32.0
```

Use a separate worker entry and bundle it as a browser module. The variant embeds the WASM bytes. Keep the MIT notices for quickjs-emscripten and QuickJS with redistributed bundles. The package root imports neither the VM nor browser APIs at load time.

```js
// paper-worker.js
import { startGuestWorker } from "@takazudo/zudo-pgen-paper/worker";

await startGuestWorker(self);
```

Pass your application's `createDrawingBuilder` to the runner. Only the host creates the worker and supplies a unique ID for each invocation.

```js
import { createGuestRunner, GUEST_LIMITS } from "@takazudo/zudo-pgen-paper";

export function editor(createDrawingBuilder, showDrawing, errorNode) {
  const runner = createGuestRunner(
    createDrawingBuilder,
    () =>
      new Worker(new URL("./paper-worker.js", import.meta.url), {
        type: "module",
      }),
  );
  let current;
  return {
    async run(source) {
      if (current) runner.cancel(current);
      const id = (current = crypto.randomUUID());
      const response = await runner.run({
        id,
        source,
        input: {
          width: 400,
          height: 300,
          seed: 31,
          palette: ["#002255", "#ff8800"],
        },
        limits: GUEST_LIMITS,
      });
      if (id !== current) return;
      current = undefined;
      errorNode.textContent = response.ok ? "" : response.error.message;
      if (response.ok) showDrawing(response.drawing);
    },
    cancel() {
      if (current) runner.cancel(current);
    },
  };
}
```

A guest script defines a synchronous JavaScript function. It may use ordinary loops, functions and arrays. It must emit commands through the API and return `undefined`. Use `p.random()` for reproducible results. Each call begins with a fresh seeded stream. A zero seed uses 31.

```js
function draw(p, g) {
  for (let i = 0; i < 4; i++) {
    const y = g.height * p.random();
    p.line({ x: 0, y }, { x: g.width, y }, { ink: p.color(i / 3) });
  }
}
```

The guest has `rect`, `ellipse`, `circle`, `line`, `path`, `polyline`, `bezier`, `palette`, `mix`, `color`, `random`, `style`, `group`, `save`, `restore` and `transform`. State operations require a builder with the matching capabilities. Colors are six-digit sRGB hex strings with a leading #.

Use balanced save and restore calls. Each group has its own stack. Its API expires when the callback returns or throws, even for detached methods. The callback must return `undefined` synchronously. On failure, the group discards its operations and restores the random stream to its entry state.

Only supply plain, already decoded JSON input. Live proxies are outside this contract. The runner rebuilds positive width and height up to 6,000, an unsigned 32-bit integer seed and 2–8 palette colors. Supported optional fields are `box`, `points` (2–4,000 anchors), `closed` (boolean), `targets` (1–24 boxes) and `count` (integer 1–192). Other fields are omitted. Send only normalized geometry explicitly chosen by the host. Do not send layer records, credentials, pixels or background patterns.

## Limits and recovery

| Resource                                              | Guest ceiling                              |
| ----------------------------------------------------- | ------------------------------------------ |
| UTF-8 source                                          | 12,000 bytes                               |
| UTF-8 JSON of copied input                            | 131,072 bytes                              |
| UTF-8 operation list and reconstructed drawing        | 300,000 bytes each                         |
| QuickJS heap and stack                                | 6 MiB and 256 KiB                          |
| QuickJS elapsed time                                  | 200 ms                                     |
| Worker startup and response watchdogs                 | 5,500 ms and 950 ms                        |
| Operations and saved state depth                      | 1,024 and 32                               |
| Commands and aggregate path anchors                   | 192 and 4,000                              |
| Coordinates, relative handles and matrix coefficients | −6,000 through 6,000                       |
| Box dimensions, radius and stroke width               | 0.02–6,000, 0–6,000 and 0–180 respectively |

The 200 ms elapsed budget covers parsing the guest program (including the copied input) and executing it. Time spent waiting for CPU counts. The 950 ms response watchdog starts when the worker is ready and includes this budget. Hosts that require the previous 80 ms ceiling can set `timeoutMs: 80`.

The host can tighten `GUEST_LIMITS` using integer values. The minimum heap setting is 1 MiB. Geometry budgets can be zero. All other request limits must be positive. Stack, operation and watchdog limits are fixed. A runner accepts one active call at a time. Cancellation by ID works during startup and execution. Every outcome terminates the worker. Start the next job with the same runner to obtain a fresh worker. Late messages from the previous worker are ignored.

Branch on `response.ok` and `response.error.code`. Invalid input, malformed operations, limit overruns, timeouts, cancellation and execution failures yield no partial drawing. Syntax errors, guest exceptions and VM allocation or stack failures can all yield `EXECUTION_FAILED`. Never display an exception object as HTML. Localize errors by code and use text-only diagnostic output.

## Operating boundary

Only QuickJS evaluates guest source. The VM has no module loader, host callbacks, DOM, browser storage, credentials or network APIs. The worker receives a copied request. The VM receives source, copied drawing input and a guest-local API. The host checks the returned string length before JSON parsing, rebuilds allowed operation arguments, enforces aggregate limits and checks the final v1 drawing independently. No guest function runs during replay.

The application, builder, worker bundle, VM implementation, JavaScript runtime and browser remain trusted. A dedicated worker can itself access browser facilities. Serve a fixed, reviewed bundle from a controlled origin. Restrict the page's worker sources and send a separate [Content Security Policy on the worker response](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy). For a self-contained module, test `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'`. [WebAssembly compilation](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src#unsafe_webassembly_execution) does not require enabling host JavaScript string evaluation.

[QuickJS runtime limits](https://github.com/justjake/quickjs-emscripten) cover VM allocations and cooperative interrupts. Worker startup, WASM memory, copied strings, browser timers, host replay and rendering have separate costs. Timeouts can be delayed by scheduling. Bound inbound files before decoding, rate-limit jobs and keep secrets out of the worker's origin. Patch and retest the runtime and dependencies. Use a separate restricted process with service-level resource controls for adversarial multi-tenant workloads.
