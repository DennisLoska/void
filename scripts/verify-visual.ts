import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { startLocalServer } from "./serve-local";

const ROOT = path.resolve(import.meta.dirname, "..");
const SCREENSHOTS_DIR = path.join(ROOT, "artifacts", "screenshots");

const CHROMIUM_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
] as const;

interface CdpMessage {
  id?: number;
  method?: string;
  sessionId?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
}

interface CaptureSpec {
  readonly filename: string;
  readonly route: string;
  readonly width: number;
  readonly height: number;
  readonly mobile: boolean;
  readonly deviceScaleFactor: number;
  readonly mode: "night" | "parchment" | "dreamcore";
  readonly scrollToSelector?: string;
}

const CAPTURES: readonly CaptureSpec[] = [
  {
    filename: "mobile-se-320.png",
    route: "/",
    width: 320,
    height: 568,
    mobile: true,
    deviceScaleFactor: 2,
    mode: "night",
  },
  {
    filename: "mobile-390.png",
    route: "/",
    width: 390,
    height: 844,
    mobile: true,
    deviceScaleFactor: 2,
    mode: "night",
  },
  {
    filename: "tablet-768.png",
    route: "/",
    width: 768,
    height: 1024,
    mobile: true,
    deviceScaleFactor: 2,
    mode: "night",
  },
  {
    filename: "laptop-1024.png",
    route: "/",
    width: 1024,
    height: 768,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
  },
  {
    filename: "desktop-night.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
  },
  {
    filename: "desktop-parchment.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "parchment",
  },
  {
    filename: "desktop-dreamcore.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "dreamcore",
  },
  {
    filename: "desktop-privacy.png",
    route: "/privacy",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
  },
  {
    filename: "desktop-act2-garden.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
    scrollToSelector: "#origins",
  },
  {
    filename: "desktop-act3-tarot.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
    scrollToSelector: "#ethos",
  },
  {
    filename: "desktop-act4-spine.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
    scrollToSelector: "#ascent",
  },
  {
    filename: "desktop-act5-curtain.png",
    route: "/",
    width: 1440,
    height: 900,
    mobile: false,
    deviceScaleFactor: 1,
    mode: "night",
    scrollToSelector: "#worlds",
  },
];

interface PageInspection {
  readonly scrollWidth: number;
  readonly innerWidth: number;
  readonly clientWidth: number;
  readonly h1Text: string;
  readonly h1Visible: boolean;
}

function resolveChromium(): string {
  const fromEnv = process.env.LOSKA_CHROMIUM?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  for (const bin of ["chromium", "google-chrome", "chromium-browser"]) {
    const found = Bun.which(bin);
    if (found) return found;
  }
  throw new Error("No Chromium binary found. Set LOSKA_CHROMIUM or install /usr/bin/chromium.");
}

function argText(arg: { type?: string; value?: unknown; description?: string }): string {
  if (arg.value !== undefined) {
    return typeof arg.value === "string" ? arg.value : JSON.stringify(arg.value);
  }
  return arg.description ?? arg.type ?? "";
}

async function main(): Promise<void> {
  mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  const server = startLocalServer({ port: 0 });
  const executable = resolveChromium();
  const profileDir = mkdtempSync(path.join(tmpdir(), "loska-visual-"));

  const proc = Bun.spawn(
    [
      executable,
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu-sandbox",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--mute-audio",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );

  const cleanupProfile = (): void => {
    const root = path.resolve(tmpdir()) + path.sep;
    if (path.resolve(profileDir).startsWith(`${root}loska-visual-`)) {
      rmSync(profileDir, { recursive: true, force: true });
    }
  };

  let ws: WebSocket | null = null;

  try {
    const endpoint = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Chromium did not expose a DevTools endpoint within 30s")),
        30_000,
      );
      let buf = "";
      let found = false;
      (async () => {
        const dec = new TextDecoder();
        const reader = (proc.stderr as ReadableStream<Uint8Array>).getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (found) continue;
          buf += dec.decode(value, { stream: true });
          const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
          if (m && m[1]) {
            found = true;
            clearTimeout(timeout);
            resolve(m[1]);
          }
        }
        if (!found) {
          clearTimeout(timeout);
          reject(new Error(`Chromium exited before DevTools came up:\n${buf}`));
        }
      })().catch(reject);
    });

    ws = new WebSocket(endpoint);
    const sock = ws;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP WebSocket handshake timed out")), 15_000);
      sock.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      sock.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Failed to connect to CDP WebSocket"));
      };
    });

    let nextId = 1;
    let closed = false;
    const pending = new Map<
      number,
      { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }
    >();
    let pageSessionId = "";
    let onLoad: (() => void) | null = null;
    let activeErrors: string[] = [];

    sock.onmessage = (event) => {
      const msg = JSON.parse(String(event.data)) as CdpMessage;
      if (msg.id !== undefined) {
        const waiter = pending.get(msg.id);
        if (!waiter) return;
        pending.delete(msg.id);
        if (msg.error) waiter.reject(new Error(msg.error.message));
        else waiter.resolve(msg.result ?? {});
        return;
      }

      if (msg.sessionId !== pageSessionId) return;
      const params = msg.params ?? {};

      switch (msg.method) {
        case "Page.loadEventFired":
          onLoad?.();
          break;
        case "Runtime.consoleAPICalled": {
          const type = String(params.type ?? "");
          if (type === "error" || type === "assert") {
            const args = (params.args ?? []) as Parameters<typeof argText>[0][];
            activeErrors.push(`console.${type}: ${args.map(argText).join(" ")}`);
          }
          break;
        }
        case "Runtime.exceptionThrown": {
          const details = params.exceptionDetails as {
            text?: string;
            exception?: { description?: string };
          };
          activeErrors.push(
            `exception: ${details.exception?.description ?? details.text ?? "Uncaught exception"}`,
          );
          break;
        }
        case "Log.entryAdded": {
          const entry = params.entry as { level?: string; text?: string; url?: string };
          if (entry.level === "error") {
            activeErrors.push(
              `log.error: ${entry.url ? `${entry.text ?? "error"} (${entry.url})` : (entry.text ?? "error")}`,
            );
          }
          break;
        }
      }
    };

    sock.onclose = () => {
      closed = true;
      for (const waiter of pending.values()) {
        waiter.reject(new Error("CDP WebSocket closed"));
      }
      pending.clear();
    };

    const send = (
      method: string,
      params: Record<string, unknown> = {},
      sessionId?: string,
      timeoutMs = 30_000,
    ): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        if (closed) {
          reject(new Error("CDP socket closed"));
          return;
        }
        const id = nextId++;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (err) => {
            clearTimeout(timer);
            reject(err);
          },
        });
        sock.send(JSON.stringify({ id, method, params, sessionId }));
      });

    const targets = (await send("Target.getTargets")) as {
      targetInfos: Array<{ targetId: string; type: string }>;
    };
    const targetId =
      targets.targetInfos.find((t) => t.type === "page")?.targetId ??
      ((await send("Target.createTarget", { url: "about:blank" })).targetId as string);

    pageSessionId = (
      (await send("Target.attachToTarget", { targetId, flatten: true })) as { sessionId: string }
    ).sessionId;

    await send("Page.enable", {}, pageSessionId);
    await send("Runtime.enable", {}, pageSessionId);
    await send("Log.enable", {}, pageSessionId);

    const evaluate = async <T>(expression: string): Promise<T> => {
      const res = (await send(
        "Runtime.evaluate",
        { expression, awaitPromise: true, returnByValue: true },
        pageSessionId,
      )) as {
        result: { value?: T };
        exceptionDetails?: { text?: string; exception?: { description?: string } };
      };
      if (res.exceptionDetails) {
        throw new Error(
          res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? "Runtime.evaluate failed",
        );
      }
      return res.result.value as T;
    };

    const navigate = async (url: string): Promise<void> => {
      const loaded = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Load timed out for ${url}`)), 30_000);
        onLoad = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      const nav = await send("Page.navigate", { url }, pageSessionId);
      if (nav.errorText) {
        throw new Error(`Navigation failed for ${url}: ${String(nav.errorText)}`);
      }
      await loaded;
      onLoad = null;
    };

    const failures: string[] = [];
    console.log(`\nCapturing ${CAPTURES.length} responsive & theme visual snapshots into ${SCREENSHOTS_DIR}:`);

    for (const spec of CAPTURES) {
      activeErrors = [];

      await send(
        "Emulation.setDeviceMetricsOverride",
        {
          width: spec.width,
          height: spec.height,
          deviceScaleFactor: spec.deviceScaleFactor,
          mobile: spec.mobile,
        },
        pageSessionId,
      );

      // Navigate via about:blank first so every capture starts with a fresh document & clean state.
      await navigate(`${server.url}${spec.route}`);

      // Reset persisted theme/lens state before applying target mode.
      await evaluate<void>(`(async () => {
        try { localStorage.removeItem("loska.state.v1"); } catch {}
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        const root = document.documentElement;
        const mode = ${JSON.stringify(spec.mode)};

        if (mode === "parchment") {
          const btn = document.querySelector('[data-action="toggle-theme"]');
          if (btn instanceof HTMLElement && root.dataset.theme !== "parchment") {
            btn.click();
          } else {
            root.dataset.theme = "parchment";
          }
        } else if (mode === "dreamcore") {
          if (root.dataset.theme === "parchment") {
            const themeBtn = document.querySelector('[data-action="toggle-theme"]');
            if (themeBtn instanceof HTMLElement) themeBtn.click();
            else root.dataset.theme = "night";
          }
          const lensBtn = document.querySelector('[data-action="toggle-lens"]');
          if (lensBtn instanceof HTMLElement && root.dataset.lens !== "dreamcore") {
            lensBtn.click();
          } else {
            root.dataset.lens = "dreamcore";
          }
        } else {
          if (root.dataset.theme === "parchment") {
            const themeBtn = document.querySelector('[data-action="toggle-theme"]');
            if (themeBtn instanceof HTMLElement) themeBtn.click();
            else root.dataset.theme = "night";
          }
          if (root.dataset.lens === "dreamcore") {
            const lensBtn = document.querySelector('[data-action="toggle-lens"]');
            if (lensBtn instanceof HTMLElement) lensBtn.click();
            else root.dataset.lens = "chiaroscuro";
          }
        }

        const scrollSel = ${JSON.stringify(spec.scrollToSelector ?? "")};
        if (scrollSel) {
          const target = document.querySelector(scrollSel);
          if (target instanceof HTMLElement) {
            target.scrollIntoView({ behavior: "instant", block: "start" });
          }
          await new Promise((r) => setTimeout(r, 250));
        }

        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()`);

      const inspection = await evaluate<PageInspection>(`(() => {
        const h1 = document.querySelector("h1");
        let h1Visible = false;
        let h1Text = "";
        if (h1) {
          h1Text = (h1.textContent || "").trim();
          const style = getComputedStyle(h1);
          const rect = h1.getBoundingClientRect();
          h1Visible =
            h1Text.length > 0 &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number.parseFloat(style.opacity || "1") > 0 &&
            rect.width > 0 &&
            rect.height > 0;
        }
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          clientWidth: document.documentElement.clientWidth,
          h1Text,
          h1Visible,
        };
      })()`);

      const shot = (await send(
        "Page.captureScreenshot",
        { format: "png" },
        pageSessionId,
      )) as { data: string };
      const pngBytes = Buffer.from(shot.data, "base64");
      const outPath = path.join(SCREENSHOTS_DIR, spec.filename);
      writeFileSync(outPath, pngBytes);

      const overflow =
        inspection.scrollWidth > inspection.innerWidth ||
        inspection.scrollWidth > inspection.clientWidth;

      const capFailures: string[] = [];
      if (overflow) {
        capFailures.push(
          `horizontal overflow (scrollWidth=${inspection.scrollWidth}, innerWidth=${inspection.innerWidth}, clientWidth=${inspection.clientWidth})`,
        );
      }
      if (!inspection.h1Visible) {
        capFailures.push(`visible <h1> missing or empty (text=${JSON.stringify(inspection.h1Text)})`);
      }
      if (activeErrors.length > 0) {
        capFailures.push(`console/runtime errors: ${activeErrors.join("; ")}`);
      }
      if (pngBytes.byteLength === 0) {
        capFailures.push("empty PNG screenshot");
      }

      const statusLabel = capFailures.length === 0 ? "PASS" : "FAIL";
      console.log(
        `  [${statusLabel}] ${spec.filename.padEnd(22)} ${String(spec.width).padStart(4)}x${String(spec.height).padEnd(4)} route=${spec.route.padEnd(8)} overflow=${inspection.scrollWidth}/${inspection.innerWidth} h1=${JSON.stringify(inspection.h1Text)} bytes=${pngBytes.byteLength}`,
      );

      for (const msg of capFailures) {
        failures.push(`${spec.filename}: ${msg}`);
      }
    }

    try {
      await send("Browser.close", {}, undefined, 5_000);
    } catch {
      // ignore close errors
    }

    if (failures.length > 0) {
      console.error("\nVisual verification FAILED:\n" + failures.map((f) => `  - ${f}`).join("\n"));
      process.exitCode = 1;
    } else {
      console.log(`\nVisual verification PASSED (${CAPTURES.length}/${CAPTURES.length} viewports clean).`);
    }
  } finally {
    try {
      ws?.close();
    } catch {
      // ignore
    }
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
    const exited = await Promise.race([
      proc.exited.then(() => true),
      new Promise<boolean>((r) => setTimeout(() => r(false), 5_000)),
    ]);
    if (!exited) {
      try {
        proc.kill("SIGKILL");
      } catch {
        // ignore
      }
      await proc.exited;
    }
    cleanupProfile();
    await server.stop();
  }
}

await main();
