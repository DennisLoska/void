import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CloudflareConfig } from "../config/cloudflare.config";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.join(ROOT, "dist");
const OUT = path.resolve(
  process.env.CLOUDFLARE_OUT || path.join(ROOT, ".cloudflare", "output", "v1"),
);

if (!existsSync(DIST)) {
  throw new Error("dist/ does not exist. Run `bun run build` before `bun run build:cf`.");
}

const workerDir = path.join(OUT, "workers", "default");
const assetsDir = path.join(workerDir, "assets");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(workerDir, { recursive: true });
writeFileSync(
  path.join(OUT, "config.json"),
  JSON.stringify(
    {
      producer: { name: CloudflareConfig.PROJECT_NAME, version: "1.0.0" },
      buildContext: { isPreview: false },
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  path.join(workerDir, "worker.config.json"),
  JSON.stringify(CloudflareConfig.buildWorkerConfig(true), null, 2) + "\n",
);
cpSync(DIST, assetsDir, { recursive: true });

console.log(`Prepared Cloudflare Build Output v1 -> ${OUT}`);
