import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { VERSION } from "@mutant-night/core";

export function banner(): string {
  return `mutant-night ${VERSION}`;
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  console.log(banner());
}
