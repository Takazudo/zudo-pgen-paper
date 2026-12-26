import {
  createGuestRunner,
  runTrusted,
  GUEST_LIMITS,
  type BuilderFactory,
  type Draw,
  type GuestWorker,
  type GuestInput,
  type GuestResponse,
} from "@takazudo/zudo-pgen-paper";
import type {
  startGuestWorker,
  GuestWorkerPort,
} from "@takazudo/zudo-pgen-paper/worker";

// The worker entry and host API must typecheck without loading optional peers.
export function install(
  start: typeof startGuestWorker,
  port: GuestWorkerPort,
): Promise<void> {
  return start(port);
}

export async function draw(
  createBuilder: BuilderFactory,
  worker: () => GuestWorker,
  input: GuestInput,
): Promise<GuestResponse> {
  if (false) {
    // TypeScript accepts async callbacks for a void return type.
    const rejected: Draw<GuestInput> = async () => {
      throw new Error("Unexpected async draw");
    };
    runTrusted(rejected, input, createBuilder);

    // @ts-expect-error Guest source cannot select the trusted entry point.
    runTrusted("function draw() {}", input, createBuilder);
  }
  runTrusted(
    (p, g) => {
      if (g.box) p.rect(g.box);
    },
    input,
    createBuilder,
  );
  const runner = createGuestRunner(createBuilder, worker);
  return runner.run({
    id: "one",
    source: "function draw(p, g) { if (g.box) p.rect(g.box) }",
    input,
    limits: GUEST_LIMITS,
  });
}
