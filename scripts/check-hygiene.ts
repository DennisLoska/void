import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SCAN_DIRS = ["config", "data", "src", "scripts", "tests", "docs", ".github"];
const TEXT_EXT = new Set([".ts", ".mts", ".mjs", ".js", ".css", ".html", ".json", ".md", ".yml", ".yaml", ".svg"]);
const EMDASH = "\u2014";

const failures: string[] = [];

function walk(dir: string): void {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full);
      continue;
    }
    if (!TEXT_EXT.has(path.extname(name))) continue;
    const text = readFileSync(full, "utf8");
    if (text.includes(EMDASH)) {
      failures.push(`Forbidden em-dash (U+2014) found in ${path.relative(ROOT, full)}`);
    }
  }
}

for (const dir of SCAN_DIRS) {
  const full = path.join(ROOT, dir);
  try {
    if (statSync(full).isDirectory()) walk(full);
  } catch {
    // optional directory
  }
}

for (const rootFile of ["AGENTS.md", "README.md", "package.json", "vite.config.ts", "eslint.config.mjs"]) {
  const full = path.join(ROOT, rootFile);
  try {
    const text = readFileSync(full, "utf8");
    if (text.includes(EMDASH)) {
      failures.push(`Forbidden em-dash (U+2014) found in ${rootFile}`);
    }
  } catch {
    // optional
  }
}

if (failures.length > 0) {
  console.error("Hygiene check failed:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}

console.log("Hygiene check passed (zero em-dashes, clean source tree).");
