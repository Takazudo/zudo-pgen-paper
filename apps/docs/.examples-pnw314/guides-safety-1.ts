// browser
import {
  createGuestRunner,
  createDrawingBuilder,
  runTrusted,
  GUEST_LIMITS,
  type GuestInput,
  type ExecutionLimits,
} from "@takazudo/zudo-pgen-paper";
const input: GuestInput = {
  width: 64,
  height: 32,
  seed: 31,
  palette: ["#143452", "#ffbc48"],
};
const source = "function draw(p,g){p.line({x:0,y:8},{x:g.width,y:8})}";
const runner = createGuestRunner(
  createDrawingBuilder,
  () =>
    new Worker(new URL("./paper-worker.js", import.meta.url), {
      type: "module",
    }),
);
function request(
  id: string,
  limits: Partial<ExecutionLimits> = {},
  text = source,
) {
  return runner.run({
    id,
    input,
    source: text,
    limits: { ...GUEST_LIMITS, ...limits },
  });
}
const pending = request("old");
runner.cancel("old");
const fresh = request("current");
const old = await pending;
if (old.ok || old.error.code !== "CANCELLED") throw Error("Cancellation");
const current = await fresh;
if (current.id !== "current" || !current.ok)
  throw Error("Stale or failed request");

const budgets: Partial<ExecutionLimits>[] = [
  { maxSourceBytes: 8 },
  { maxInputBytes: 8 },
  { maxOutputBytes: 8 },
  { maxCommands: 0 },
  { maxVertices: 1 },
];
for (const [i, limit] of budgets.entries()) {
  const result = await request("limit-" + i, limit);
  if (result.ok || result.error.code !== "LIMIT_EXCEEDED")
    throw Error("Budget " + i);
}
const memory = await request(
  "heap",
  { maxMemoryBytes: 1048576 },
  "function draw(){new Uint8Array(17000000)}",
);
if (memory.ok || memory.error.code !== "EXECUTION_FAILED") throw Error("Heap");
const timeout = await request(
  "deadline",
  { timeoutMs: 10 },
  "function draw(){while(true){}}",
);
if (timeout.ok || timeout.error.code !== "TIMEOUT") throw Error("Deadline");
const recovered = await request("recovered");
const expected = runTrusted(
  (p, g) => {
    p.line({ x: 0, y: 8 }, { x: g.width, y: 8 });
  },
  input,
  createDrawingBuilder,
);
if (
  !recovered.ok ||
  JSON.stringify(recovered.drawing) !== JSON.stringify(expected)
)
  throw Error("Recovery");
