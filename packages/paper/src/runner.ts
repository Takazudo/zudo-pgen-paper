import { parseDrawing } from "./drawing.js";
import { PaperError } from "./errors.js";
import type { GuestRequest, GuestResponse } from "./execution.js";
import { copyRequest, field, type GuestInput } from "./guest-data.js";
import { replay, type BuilderFactory } from "./guest-output.js";
import type { Draw, Drawing, DrawingInput, DrawingLimits } from "./types.js";

export const TRUSTED_LIMITS: DrawingLimits = Object.freeze({
  maxCommands: 1800,
  maxVertices: 90_000,
});

/** Only invoke audited functions registered by the application itself. */
export function runTrusted<Input extends DrawingInput>(
  draw: Draw<Input>,
  input: Input,
  createBuilder: BuilderFactory,
): Drawing {
  if (typeof draw !== "function")
    throw new PaperError(
      "INVALID_INPUT",
      "Expected a trusted drawing function",
    );
  const builder = createBuilder(input, TRUSTED_LIMITS);
  const result: unknown = draw(builder.api, input);
  if (result !== undefined) {
    // Observe native promises directly, even across realms or when the
    // callback has shadowed the promise's own then or catch.
    const ignoreRejection = () => {};
    try {
      void Promise.prototype.then.call(result, undefined, ignoreRejection);
    } catch {
      // The intrinsic rejects non-promise receivers. A fresh promise
      // assimilates structural thenables and captures throwing then getters.
      void new Promise<unknown>((resolve) => resolve(result)).catch(
        ignoreRejection,
      );
    }
    throw new PaperError(
      "EXECUTION_FAILED",
      "Expected a synchronous draw function returning void",
    );
  }
  return parseDrawing(builder.finish(), TRUSTED_LIMITS);
}

/** Structural so ordinary imports require neither browser nor Node declarations. */
export interface GuestWorker {
  postMessage(data: unknown): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  addEventListener(type: "error" | "messageerror", listener: () => void): void;
  terminate(): void;
}

export interface GuestRunner {
  run(request: GuestRequest<GuestInput>): Promise<GuestResponse>;
  cancel(id: string): boolean;
}

function failure(id: string, error: unknown): GuestResponse {
  const issue =
    error instanceof PaperError
      ? error
      : new PaperError("EXECUTION_FAILED", "Guest worker failed");
  return { id, ok: false, error: issue.toJSON() };
}

function decode(
  data: unknown,
  request: GuestRequest,
  builder: BuilderFactory,
): GuestResponse {
  const { id } = request;
  switch (field(data, "status")) {
    case "result":
      return {
        id,
        ok: true,
        drawing: replay(field(data, "output"), request, builder),
      };
    case "timeout":
      throw new PaperError("TIMEOUT", "Guest execution timed out");
    case "limit":
      throw new PaperError("LIMIT_EXCEEDED", "Guest resource limit exceeded");
    default:
      throw new PaperError(
        "EXECUTION_FAILED",
        "Check the syntax and body of function draw(p, input)",
      );
  }
}

/** One active call per runner. Allocate a fresh dedicated worker for each run. */
export function createGuestRunner(
  createBuilder: BuilderFactory,
  createWorker: () => GuestWorker,
): GuestRunner {
  let active: { id: string; cancel(): void } | undefined;
  const clock = globalThis as typeof globalThis & {
    setTimeout(callback: () => void, ms: number): unknown;
    clearTimeout(timer: unknown): void;
  };
  return {
    cancel(id) {
      if (!active || active.id !== id) return false;
      active.cancel();
      return true;
    },
    async run(value) {
      let id = "";
      let request: GuestRequest<GuestInput>;
      try {
        const key = field(value, "id");
        if (typeof key === "string" && key.length <= 160) id = key;
        if (active)
          throw new PaperError(
            "INVALID_INPUT",
            "Cancel the active guest request first",
          );
        request = copyRequest(value);
      } catch (error) {
        return failure(id, error);
      }
      return new Promise<GuestResponse>((resolve) => {
        let worker: GuestWorker | undefined;
        let timer: unknown;
        let ready = false;
        const finish = (response: GuestResponse) => {
          if (active !== call) return;
          active = undefined;
          clock.clearTimeout(timer);
          try {
            worker?.terminate();
          } finally {
            resolve(response);
          }
        };
        const fail = (error: unknown) => finish(failure(id, error));
        const call = {
          id,
          cancel: () =>
            fail(new PaperError("CANCELLED", "Guest request cancelled")),
        };
        active = call;
        const timeout = () =>
          fail(
            new PaperError(
              "TIMEOUT",
              ready
                ? "Guest worker timed out"
                : "Guest worker startup timed out",
            ),
          );
        try {
          const own = createWorker();
          worker = own;
          timer = clock.setTimeout(timeout, 5500);
          own.addEventListener("error", () => fail(undefined));
          own.addEventListener("messageerror", () => fail(undefined));
          own.addEventListener("message", ({ data }) => {
            if (active !== call) return;
            try {
              if (!ready) {
                if (field(data, "status") !== "ready")
                  throw new PaperError(
                    "EXECUTION_FAILED",
                    "Guest worker could not start",
                  );
                ready = true;
                clock.clearTimeout(timer);
                // Independent watchdog for a stalled VM or unresponsive worker.
                timer = clock.setTimeout(timeout, 950);
                own.postMessage(request);
              } else if (field(data, "id") === id) {
                finish(decode(data, request, createBuilder));
              }
            } catch (error) {
              fail(error);
            }
          });
        } catch (error) {
          fail(error);
        }
      });
    },
  };
}
