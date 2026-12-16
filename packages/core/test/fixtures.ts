import { readFileSync } from "node:fs";

const here = new URL("./fixtures/", import.meta.url);

/** The parsed JSON Stryker wrote for `fixtures/sample` (28 killed, 23 survived). */
export function sampleReportJson(): unknown {
  return JSON.parse(readFileSync(new URL("sample-mutation.json", here), "utf8"));
}

/** A copy of a sample source file the report refers to, e.g. `src/cart.js`. */
export function sampleSource(file: string): string {
  return readFileSync(new URL(file.replace(/^src\//, "sample-src/"), here), "utf8");
}
