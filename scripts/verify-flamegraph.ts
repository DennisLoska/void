import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SiteConfig } from "../config/site.config";
import type { VoidPerfSnapshot } from "../src/env";
import { startLocalServer } from "./serve-local";

const ROOT = path.resolve(import.meta.dirname, "..");
const ARTIFACTS_DIR = path.join(ROOT, "artifacts");

const CHROMIUM_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
] as const;

const TRACE_CATEGORIES = [
  "devtools.timeline",
  "v8.execute",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "blink.user_timing",
];

interface CdpMessage {
  id?: number;
  method?: string;
  sessionId?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
}

interface TraceEvent {
  readonly name?: string;
  readonly cat?: string;
  readonly ph?: string;
  readonly ts?: number;
  readonly dur?: number;
  readonly pid?: number;
  readonly tid?: number;
  readonly args?: Record<string, unknown>;
}

interface HotFunctionStat {
  readonly name: string;
  readonly calls: number;
  readonly selfMs: number;
  readonly totalMs: number;
}

interface LongTaskRecord {
  readonly tsUs: number;
  readonly durationMs: number;
}

interface FrameTimingSummary {
  readonly source: "trace" | "raf";
  readonly count: number;
  readonly p50Ms: number | null;
  readonly p95Ms: number | null;
  readonly maxMs: number | null;
}

interface FlamegraphReport {
  readonly timestamp: string;
  readonly url: string;
  readonly traceEventCount: number;
  readonly mainThread: { readonly pid: number; readonly tid: number } | null;
  readonly topHotEvents: readonly HotFunctionStat[];
  readonly longTasks: {
    readonly thresholdMs: number;
    readonly count: number;
    readonly maxDurationMs: number;
    readonly entries: readonly LongTaskRecord[];
  };
  readonly frames: FrameTimingSummary;
  readonly perfSnapshot: VoidPerfSnapshot | null;
  readonly consoleErrors: readonly string[];
  readonly uncaughtExceptions: readonly string[];
  readonly passed: boolean;
}

function resolveChromium(): string {
  const fromEnv = process.env.VOID_CHROMIUM?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  for (const bin of ["chromium", "google-chrome", "chromium-browser"]) {
    const found = Bun.which(bin);
    if (found) return found;
  }
  throw new Error("No Chromium binary found. Set VOID_CHROMIUM or install /usr/bin/chromium.");
}

function argText(arg: { type?: string; value?: unknown; description?: string }): string {
  if (arg.value !== undefined) {
    return typeof arg.value === "string" ? arg.value : JSON.stringify(arg.value);
  }
  return arg.description ?? arg.type ?? "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return roundMs(sorted[idx] ?? 0);
}

function findRendererMainThread(
  events: readonly TraceEvent[],
  targetOrigin: string,
): { pid: number; tid: number } | null {
  // 1. Prefer the exact renderer main thread that navigated/loaded our target origin.
  for (const ev of events) {
    if (typeof ev.pid !== "number" || typeof ev.tid !== "number") continue;
    const args = ev.args;
    if (!args) continue;
    const data = args.data as Record<string, unknown> | undefined;
    const beginData = args.beginData as Record<string, unknown> | undefined;
    const candidateUrl =
      (typeof data?.documentLoaderURL === "string" ? data.documentLoaderURL : null) ??
      (typeof data?.url === "string" ? data.url : null) ??
      (typeof beginData?.url === "string" ? beginData.url : null);
    if (
      candidateUrl &&
      candidateUrl.startsWith(targetOrigin) &&
      (ev.name === "CommitLoad" || ev.name === "navigationStart" || ev.name === "ParseHTML")
    ) {
      return { pid: ev.pid, tid: ev.tid };
    }
  }

  // 2. Fallback: pick CrRendererMain with the most RunTask events.
  const named: Array<{ pid: number; tid: number }> = [];
  for (const ev of events) {
    if (ev.ph === "M" && ev.name === "thread_name" && typeof ev.pid === "number" && typeof ev.tid === "number") {
      const threadName = ev.args?.name;
      if (threadName === "CrRendererMain") {
        named.push({ pid: ev.pid, tid: ev.tid });
      }
    }
  }

  const runTaskCounts = new Map<string, { pid: number; tid: number; count: number }>();
  for (const ev of events) {
    if (ev.name === "RunTask" && typeof ev.pid === "number" && typeof ev.tid === "number") {
      const key = `${ev.pid}:${ev.tid}`;
      const existing = runTaskCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        runTaskCounts.set(key, { pid: ev.pid, tid: ev.tid, count: 1 });
      }
    }
  }

  if (named.length > 0) {
    let best = named[0]!;
    let bestCount = -1;
    for (const candidate of named) {
      const count = runTaskCounts.get(`${candidate.pid}:${candidate.tid}`)?.count ?? 0;
      if (count > bestCount) {
        bestCount = count;
        best = candidate;
      }
    }
    return best;
  }

  let fallback: { pid: number; tid: number; count: number } | null = null;
  for (const entry of runTaskCounts.values()) {
    if (!fallback || entry.count > fallback.count) {
      fallback = entry;
    }
  }
  return fallback ? { pid: fallback.pid, tid: fallback.tid } : null;
}

function labelForTraceEvent(ev: TraceEvent): string {
  const baseName = ev.name ?? "unknown";
  const data = (ev.args?.data ?? ev.args) as Record<string, unknown> | undefined;
  const fnName = typeof data?.functionName === "string" && data.functionName.trim()
    ? data.functionName.trim()
    : null;
  const url = typeof data?.url === "string" && data.url.trim()
    ? path.basename(data.url.trim())
    : null;

  if (fnName && url) return `${baseName}:${fnName} (${url})`;
  if (fnName) return `${baseName}:${fnName}`;
  if (url && (baseName === "EvaluateScript" || baseName === "v8.compile")) {
    return `${baseName} (${url})`;
  }
  return baseName;
}

interface Span {
  readonly label: string;
  readonly startUs: number;
  readonly endUs: number;
}

function analyzeTrace(
  events: readonly TraceEvent[],
  targetOrigin: string,
  rafIntervalsMs: readonly number[],
): {
  mainThread: { pid: number; tid: number } | null;
  topHotEvents: HotFunctionStat[];
  longTasks: { thresholdMs: number; count: number; maxDurationMs: number; entries: LongTaskRecord[] };
  frames: FrameTimingSummary;
} {
  const mainThread = findRendererMainThread(events, targetOrigin);
  // Shared CI runners have no GPU and a slow CPU, so the workflow allows them more.
  const thresholdMs = Number(process.env.VOID_MAX_LONG_TASK_MS) || SiteConfig.BUDGETS.maxLongTaskMs;

  const spans: Span[] = [];
  const openBegins: Array<{ label: string; startUs: number }> = [];
  const longTaskEntries: LongTaskRecord[] = [];
  let maxLongTaskMs = 0;

  const mainEvents = mainThread
    ? events.filter((ev) => ev.pid === mainThread.pid && ev.tid === mainThread.tid)
    : [];

  const sortedMain = [...mainEvents].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));

  for (const ev of sortedMain) {
    const ts = ev.ts;
    if (typeof ts !== "number") continue;

    if (ev.ph === "X" && typeof ev.dur === "number" && ev.dur >= 0) {
      const durMs = ev.dur / 1000;
      if (ev.name === "RunTask") {
        if (durMs > maxLongTaskMs) {
          maxLongTaskMs = durMs;
        }
        if (durMs > thresholdMs) {
          longTaskEntries.push({ tsUs: ts, durationMs: roundMs(durMs) });
        }
      }
      spans.push({
        label: labelForTraceEvent(ev),
        startUs: ts,
        endUs: ts + ev.dur,
      });
    } else if (ev.ph === "B") {
      openBegins.push({ label: labelForTraceEvent(ev), startUs: ts });
    } else if (ev.ph === "E" && openBegins.length > 0) {
      const opened = openBegins.pop()!;
      if (ts >= opened.startUs) {
        spans.push({
          label: opened.label,
          startUs: opened.startUs,
          endUs: ts,
        });
      }
    }
  }

  // Sort spans by startUs ascending, longer duration first for nesting reconstruction.
  spans.sort((a, b) => a.startUs - b.startUs || b.endUs - a.endUs);

  const stats = new Map<string, { calls: number; totalUs: number; selfUs: number }>();
  const stack: Array<{ span: Span; childUs: number }> = [];

  const closeTop = (): void => {
    const top = stack.pop();
    if (!top) return;
    const totalUs = Math.max(0, top.span.endUs - top.span.startUs);
    const selfUs = Math.max(0, totalUs - top.childUs);
    const existing = stats.get(top.span.label);
    if (existing) {
      existing.calls += 1;
      existing.totalUs += totalUs;
      existing.selfUs += selfUs;
    } else {
      stats.set(top.span.label, { calls: 1, totalUs, selfUs });
    }
    const parent = stack[stack.length - 1];
    if (parent) {
      parent.childUs += totalUs;
    }
  };

  for (const span of spans) {
    while (stack.length > 0 && (stack[stack.length - 1]?.span.endUs ?? 0) <= span.startUs) {
      closeTop();
    }
    stack.push({ span, childUs: 0 });
  }
  while (stack.length > 0) {
    closeTop();
  }

  const topHotEvents: HotFunctionStat[] = Array.from(stats.entries())
    .map(([name, val]) => ({
      name,
      calls: val.calls,
      selfMs: roundMs(val.selfUs / 1000),
      totalMs: roundMs(val.totalUs / 1000),
    }))
    .sort((a, b) => b.selfMs - a.selfMs || b.totalMs - a.totalMs)
    .slice(0, 10);

  // Extract rendered frame timestamps scoped to our page renderer process.
  const mainFrameTs: number[] = [];
  const drawFrameTs: number[] = [];
  for (const ev of events) {
    if (typeof ev.ts !== "number") continue;
    if (mainThread && ev.pid !== mainThread.pid) continue;
    if (ev.name === "BeginMainThreadFrame" && (ev.ph === "I" || ev.ph === "i" || ev.ph === "X" || ev.ph === "B")) {
      mainFrameTs.push(ev.ts);
    } else if (ev.name === "DrawFrame" && (ev.ph === "I" || ev.ph === "i" || ev.ph === "X" || ev.ph === "B")) {
      drawFrameTs.push(ev.ts);
    }
  }

  const chosenTraceTs = (mainFrameTs.length >= 2 ? mainFrameTs : drawFrameTs).sort((a, b) => a - b);
  const traceIntervals: number[] = [];
  for (let i = 1; i < chosenTraceTs.length; i += 1) {
    const deltaMs = ((chosenTraceTs[i] ?? 0) - (chosenTraceTs[i - 1] ?? 0)) / 1000;
    if (deltaMs > 0 && deltaMs < 1000) {
      traceIntervals.push(deltaMs);
    }
  }

  const useTrace = traceIntervals.length >= 5;
  const intervals = (useTrace ? traceIntervals : rafIntervalsMs).slice().sort((a, b) => a - b);
  const frameCount = useTrace ? chosenTraceTs.length : rafIntervalsMs.length + (rafIntervalsMs.length > 0 ? 1 : 0);

  const frames: FrameTimingSummary = {
    source: useTrace ? "trace" : "raf",
    count: frameCount,
    p50Ms: percentile(intervals, 50),
    p95Ms: percentile(intervals, 95),
    maxMs: intervals.length > 0 ? roundMs(intervals[intervals.length - 1] ?? 0) : null,
  };

  return {
    mainThread,
    topHotEvents,
    longTasks: {
      thresholdMs,
      count: longTaskEntries.length,
      maxDurationMs: roundMs(maxLongTaskMs),
      entries: longTaskEntries,
    },
    frames,
  };
}

async function main(): Promise<void> {
  mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const server = startLocalServer({ port: 0 });
  const executable = resolveChromium();
  const profileDir = mkdtempSync(path.join(tmpdir(), "void-flamegraph-"));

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
      "--mute-audio",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );

  const cleanupProfile = (): void => {
    const root = path.resolve(tmpdir()) + path.sep;
    if (path.resolve(profileDir).startsWith(`${root}void-flamegraph-`)) {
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
    const traceEvents: TraceEvent[] = [];
    const consoleErrors: string[] = [];
    const uncaughtExceptions: string[] = [];

    let pageSessionId = "";
    let onLoad: (() => void) | null = null;
    let onTracingComplete: (() => void) | null = null;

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

      if (msg.method === "Tracing.dataCollected") {
        const chunk = msg.params?.value;
        if (Array.isArray(chunk)) {
          for (const item of chunk) {
            traceEvents.push(item as TraceEvent);
          }
        }
        return;
      }

      if (msg.method === "Tracing.tracingComplete") {
        onTracingComplete?.();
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
            consoleErrors.push(args.map(argText).join(" "));
          }
          break;
        }
        case "Runtime.exceptionThrown": {
          const details = params.exceptionDetails as {
            text?: string;
            exception?: { description?: string };
          };
          uncaughtExceptions.push(details.exception?.description ?? details.text ?? "Uncaught exception");
          break;
        }
        case "Log.entryAdded": {
          const entry = params.entry as { level?: string; text?: string; url?: string };
          if (entry.level === "error") {
            consoleErrors.push(entry.url ? `${entry.text ?? "error"} (${entry.url})` : (entry.text ?? "error"));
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
    await send("Performance.enable", {}, pageSessionId);
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
      pageSessionId,
    );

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

    // Warm Chromium's system fontconfig cache across serif/sans/mono once on about:blank
    // so Tracing measures our page's real Frame 1 layout rather than cold OS font discovery.
    await evaluate<void>(`new Promise((resolve) => {
      document.body.innerHTML =
        '<span style="font-family:serif">s</span>' +
        '<span style="font-family:serif;font-style:italic">i</span>' +
        '<span style="font-family:sans-serif">a</span>' +
        '<span style="font-family:monospace">m</span>';
      void document.body.offsetHeight;
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    })`);

    // Start Chrome DevTools tracing on the browser target.
    await send("Tracing.start", {
      transferMode: "ReportEvents",
      traceConfig: {
        recordMode: "recordUntilFull",
        includedCategories: TRACE_CATEGORIES,
      },
    });

    const loadPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Page load timed out")), 30_000);
      onLoad = () => {
        clearTimeout(timer);
        resolve();
      };
    });

    const nav = await send("Page.navigate", { url: `${server.url}/` }, pageSessionId);
    if (nav.errorText) {
      throw new Error(`Navigation failed: ${String(nav.errorText)}`);
    }
    await loadPromise;
    onLoad = null;

    // Wait up to 2500ms for deferred desktop PixiJS stage boot.
    await sleep(2200);

    // Smoothly scroll down the page and exercise interactive controls if present.
    await evaluate<void>(`(async () => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const steps = 6;
      for (let i = 1; i <= steps; i += 1) {
        window.scrollTo({ top: Math.round((maxScroll * i) / steps), behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));

      for (const selector of [
        '[data-action="toggle-theme"]',
        '[data-action="toggle-lens"]',
        '[data-action="ladder-step"]',
      ]) {
        const el = document.querySelector(selector);
        if (el instanceof HTMLElement) {
          el.click();
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
        }
      }
    })()`);

    // Wait 1200ms of live rendering while sampling requestAnimationFrame intervals.
    const rafIntervalsMs = await evaluate<number[]>(`new Promise((resolve) => {
      const intervals = [];
      let last = performance.now();
      const start = last;
      function tick(now) {
        intervals.push(now - last);
        last = now;
        if (now - start >= 1200) {
          resolve(intervals);
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    })`);

    const perfSnapshot = await evaluate<VoidPerfSnapshot | null>(
      `window.__VOID_PERF__ ? { ...window.__VOID_PERF__ } : null`,
    );

    const tracingDone = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Tracing.tracingComplete timed out")), 30_000);
      onTracingComplete = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    await send("Tracing.end");
    await tracingDone;
    onTracingComplete = null;

    const tracePath = path.join(ARTIFACTS_DIR, "devtools-trace.json");
    writeFileSync(tracePath, JSON.stringify({ traceEvents }), "utf8");

    const analysis = analyzeTrace(traceEvents, server.url, rafIntervalsMs);
    const cls = perfSnapshot?.cls ?? 0;

    const passed =
      consoleErrors.length === 0 &&
      uncaughtExceptions.length === 0 &&
      analysis.longTasks.count === 0 &&
      cls <= 0;

    const report: FlamegraphReport = {
      timestamp: new Date().toISOString(),
      url: `${server.url}/`,
      traceEventCount: traceEvents.length,
      mainThread: analysis.mainThread,
      topHotEvents: analysis.topHotEvents,
      longTasks: analysis.longTasks,
      frames: analysis.frames,
      perfSnapshot,
      consoleErrors,
      uncaughtExceptions,
      passed,
    };

    const reportPath = path.join(ARTIFACTS_DIR, "flamegraph-report.json");
    writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");

    console.log(`\nChrome DevTools CDP Flame Graph Report (${report.traceEventCount} trace events):`);
    console.log(
      `  Main-thread long tasks (> ${report.longTasks.thresholdMs}ms): ${report.longTasks.count} (max=${report.longTasks.maxDurationMs}ms)`,
    );
    console.log(
      `  Frames (${report.frames.source}): count=${report.frames.count}  p50=${report.frames.p50Ms ?? "n/a"}ms  p95=${report.frames.p95Ms ?? "n/a"}ms  max=${report.frames.maxMs ?? "n/a"}ms`,
    );
    console.log(
      `  Telemetry (__VOID_PERF__): ${
        perfSnapshot
          ? `cls=${perfSnapshot.cls} lcp=${perfSnapshot.lcpMs}ms stageLoaded=${perfSnapshot.stageLoaded} fps=${perfSnapshot.stageFps} avgFrame=${perfSnapshot.stageFrameAvgMs}ms`
          : "not published (stub page without script)"
      }`,
    );
    console.log(
      `  Errors: consoleErrors=${consoleErrors.length}  uncaughtExceptions=${uncaughtExceptions.length}`,
    );

    if (report.topHotEvents.length > 0) {
      console.log("\n  Top 10 Hottest Main-Thread Events (by self time):");
      for (const [idx, item] of report.topHotEvents.entries()) {
        console.log(
          `    ${String(idx + 1).padStart(2, " ")}. ${item.name}  self=${item.selfMs}ms  total=${item.totalMs}ms  calls=${item.calls}`,
        );
      }
    }

    console.log(`\nTrace written to ${tracePath}`);
    console.log(`Report written to ${reportPath}`);

    if (!passed) {
      if (consoleErrors.length > 0) {
        console.error("Console errors:", consoleErrors);
      }
      if (uncaughtExceptions.length > 0) {
        console.error("Uncaught exceptions:", uncaughtExceptions);
      }
      if (report.longTasks.count > 0) {
        console.error(`Long tasks (> ${report.longTasks.thresholdMs}ms):`, report.longTasks.entries);
      }
      if (cls > 0) {
        console.error(`CLS violation: ${cls} > 0`);
      }
      process.exitCode = 1;
    } else {
      console.log("\nFlame graph gate PASSED (0 long tasks, CLS 0, 0 console/runtime errors).");
    }

    try {
      await send("Browser.close", {}, undefined, 5_000);
    } catch {
      // ignore close errors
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
