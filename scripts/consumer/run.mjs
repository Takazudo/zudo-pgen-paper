import assert from "node:assert/strict";
import { once } from "node:events";
import { Worker } from "node:worker_threads";
import "./index.js";

const worker = new Worker(new URL("./worker.mjs", import.meta.url));
const [message, exit] = await Promise.all([
  once(worker, "message"),
  once(worker, "exit"),
]);
assert.deepEqual(message, [{ version: 1, commands: [] }]);
assert.deepEqual(exit, [0]);
