import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/ocr", { recursive: true });
for (const [file, name] of [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["tesseract.js/dist/worker.min.js.LICENSE.txt", "worker.min.js.LICENSE.txt"],
  ["tesseract.js-core/tesseract-core-lstm.wasm.js", "core.wasm.js"],
  ["tesseract.js-core/LICENSE", "LICENSE.txt"],
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
])
  copyFileSync("node_modules/" + file, "public/ocr/" + name);
