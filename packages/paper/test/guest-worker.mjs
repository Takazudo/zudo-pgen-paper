import { parentPort } from "node:worker_threads";
import { startGuestWorker } from "@takazudo/zudo-pgen-paper/worker";

await startGuestWorker(parentPort);
