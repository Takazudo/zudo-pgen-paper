import { parentPort } from "node:worker_threads";
import { createDrawing, parseDrawing } from "@takazudo/zudo-pgen-paper";

parentPort.postMessage(parseDrawing(createDrawing([])));
