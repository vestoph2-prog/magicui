import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { STATE_DIR } from "./paths.js";

const FILE = join(STATE_DIR, "last-report.md");

export const writeReport = (lines) => {
  mkdirSync(STATE_DIR, { recursive: true });
  const text = `${lines.join("\n")}\n`;
  writeFileSync(FILE, text);
  process.stdout.write(text);
};

if (process.argv[1]?.endsWith("report.js")) {
  process.stdout.write(existsSync(FILE) ? readFileSync(FILE, "utf8") : "Отчётов ещё нет.\n");
}
