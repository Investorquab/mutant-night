import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The real sample project the referee tests run against. */
export const SAMPLE_DIR = fileURLToPath(new URL("../../../fixtures/sample/", import.meta.url));

/** Installs the sample project's dependencies once, when they are missing. */
export default function setup(): void {
  if (existsSync(path.join(SAMPLE_DIR, "node_modules"))) {
    return;
  }
  const result = spawnSync("pnpm", ["install", "--ignore-workspace", "--frozen-lockfile"], {
    cwd: SAMPLE_DIR,
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error(
      `pnpm install in ${SAMPLE_DIR} failed (${result.error?.message ?? `exit ${result.status}`})`,
    );
  }
}
