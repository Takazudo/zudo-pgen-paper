import { DRAWING_VERSION } from "@takazudo/zudo-pgen-paper";

export default function data() {
  return Response.json({ drawingVersion: DRAWING_VERSION });
}
