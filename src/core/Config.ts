import { SiteConfig } from "../../config/site.config";

export namespace Config {
  export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";

  export interface RuntimeConfig {
    readonly canonicalOrigin: string;
    readonly alternateDomains: readonly string[];
    readonly logLevel: LogLevel;
    readonly buildVersion: string;
    readonly enableCanvas: boolean;
  }

  const VALID_LEVELS: readonly LogLevel[] = ["debug", "info", "warn", "error", "silent"];

  let cached: RuntimeConfig | null = null;

  export function parseLogLevel(raw: string | undefined, fallback: LogLevel = "info"): LogLevel {
    if (!raw) return fallback;
    const normalized = raw.trim().toLowerCase() as LogLevel;
    return VALID_LEVELS.includes(normalized) ? normalized : fallback;
  }

  export function create(overrides: Partial<RuntimeConfig> = {}): RuntimeConfig {
    const definedOrigin =
      typeof __LOSKA_CANONICAL_URL__ === "string" ? __LOSKA_CANONICAL_URL__ : undefined;
    const definedLevel =
      typeof __LOSKA_LOG_LEVEL__ === "string" ? __LOSKA_LOG_LEVEL__ : undefined;
    const definedVersion =
      typeof __LOSKA_BUILD_VERSION__ === "string" ? __LOSKA_BUILD_VERSION__ : "dev";

    return Object.freeze({
      canonicalOrigin: SiteConfig.normalizeOrigin(overrides.canonicalOrigin ?? definedOrigin),
      alternateDomains: Object.freeze(
        overrides.alternateDomains ?? [...SiteConfig.DOMAINS.alternate],
      ),
      logLevel: overrides.logLevel ?? parseLogLevel(definedLevel, "info"),
      buildVersion: overrides.buildVersion ?? definedVersion,
      enableCanvas: overrides.enableCanvas ?? true,
    });
  }

  export function get(): RuntimeConfig {
    if (!cached) {
      cached = create();
    }
    return cached;
  }

  export function configure(overrides: Partial<RuntimeConfig>): RuntimeConfig {
    cached = create(overrides);
    return cached;
  }

  export function reset(): void {
    cached = null;
  }

  export function isDebug(): boolean {
    return get().logLevel === "debug";
  }
}
