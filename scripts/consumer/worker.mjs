import { parentPort } from "node:worker_threads";
import { createDrawing, parseDrawing } from "@takazudo/zudo-pgen-paper";
import "./geometry.js";

parentPort.postMessage(parseDrawing(createDrawing([])));
