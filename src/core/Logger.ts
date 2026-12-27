import type { Config } from "./Config";

export namespace Logger {
  export type Level = Config.LogLevel;

  export interface LogEntry {
    readonly timestamp: string;
    readonly level: Exclude<Level, "silent">;
    readonly scope: string;
    readonly message: string;
    readonly context?: Readonly<Record<string, unknown>>;
  }

  export type LogSink = (entry: LogEntry) => void;

  export interface ScopedLogger {
    debug(message: string, context?: Record<string, unknown>): void;
    info(message: string, context?: Record<string, unknown>): void;
    warn(message: string, context?: Record<string, unknown>): void;
    error(message: string, context?: Record<string, unknown>): void;
  }

  const WEIGHT: Record<Level, number> = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
    silent: 100,
  };

  const SECRET_PATTERN =
    /(?:sk-[a-z0-9_-]{8,}|gh[pousr]_[a-z0-9]{10,}|github_pat_[a-z0-9_]{10,}|bearer\s+[a-z0-9._-]+|AIza[a-z0-9_-]{12,})/gi;

  const MAX_HISTORY = 120;

  let currentLevel: Level = "info";
  let customSink: LogSink | null = null;
  const ring: LogEntry[] = [];

  export function redactString(input: string): string {
    return input.replace(SECRET_PATTERN, "[REDACTED]");
  }

  function sanitizeContext(
    context: Record<string, unknown> | undefined,
  ): Readonly<Record<string, unknown>> | undefined {
    if (!context) return undefined;
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(context)) {
      if (/secret|token|password|apikey|api_key|credential/i.test(key)) {
        clean[key] = "[REDACTED]";
      } else if (typeof value === "string") {
        clean[key] = redactString(value);
      } else {
        clean[key] = value;
      }
    }
    return Object.freeze(clean);
  }

  function defaultSink(entry: LogEntry): void {
    const prefix = `[loska:${entry.scope}]`;
    const args: unknown[] = entry.context ? [prefix, entry.message, entry.context] : [prefix, entry.message];
    switch (entry.level) {
      case "debug":
        console.debug(...args);
        break;
      case "info":
        console.info(...args);
        break;
      case "warn":
        console.warn(...args);
        break;
      case "error":
        console.error(...args);
        break;
    }
  }

  export function configure(options: { level?: Level; sink?: LogSink | null }): void {
    if (options.level !== undefined) {
      currentLevel = options.level;
    }
    if (options.sink !== undefined) {
      customSink = options.sink;
    }
  }

  export function getLevel(): Level {
    return currentLevel;
  }

  export function emit(
    level: Exclude<Level, "silent">,
    scope: string,
    message: string,
    context?: Record<string, unknown>,
  ): void {
    if (WEIGHT[level] < WEIGHT[currentLevel]) {
      return;
    }
    const entry: LogEntry = Object.freeze({
      timestamp: new Date().toISOString(),
      level,
      scope,
      message: redactString(message),
      context: sanitizeContext(context),
    });

    ring.push(entry);
    if (ring.length > MAX_HISTORY) {
      ring.shift();
    }

    const sink = customSink ?? defaultSink;
    try {
      sink(entry);
    } catch {
      // Never allow a failing log sink to disrupt page rendering.
    }
  }

  export function scope(name: string): ScopedLogger {
    return Object.freeze({
      debug: (message: string, context?: Record<string, unknown>) =>
        emit("debug", name, message, context),
      info: (message: string, context?: Record<string, unknown>) =>
        emit("info", name, message, context),
      warn: (message: string, context?: Record<string, unknown>) =>
        emit("warn", name, message, context),
      error: (message: string, context?: Record<string, unknown>) =>
        emit("error", name, message, context),
    });
  }

  export function history(): readonly LogEntry[] {
    return Object.freeze([...ring]);
  }

  export function clear(): void {
    ring.length = 0;
  }
}
