export namespace SiteConfig {
  export interface AuthorProfile {
    readonly name: string;
    readonly handle: string;
    readonly role: string;
    readonly location: string;
    readonly timezone: string;
    readonly email: string;
    readonly github: string;
    readonly linkedin: string;
    readonly instagram: string;
  }

  export interface PerformanceBudgets {
    readonly maxInitialJsBrotliBytes: number;
    readonly maxInitialCssBrotliBytes: number;
    readonly maxTotalFontsBytes: number;
    readonly maxHtmlBytes: number;
    readonly maxLongTaskMs: number;
    readonly minLighthouseScore: number;
    readonly minMobilePerformanceScore: number;
  }

  export interface DomainConfig {
    readonly primary: string;
    readonly alternate: readonly string[];
  }

  export const DOMAINS: DomainConfig = Object.freeze({
    primary: "dennisloska.com",
    alternate: Object.freeze(["loska.dev"]),
  });

  export const CANONICAL_ORIGIN = `https://${DOMAINS.primary}`;

  export const SITE_NAME = "Dennis Loska";
  export const DEFAULT_TITLE = "Dennis Loska - Software Engineer in Berlin";
  export const DEFAULT_DESCRIPTION =
    "Software engineer in Berlin building local-first systems, generative cinema, and quiet software. Curious enough for the rabbit hole; grounded enough to climb the ladder.";

  export const AUTHOR: AuthorProfile = Object.freeze({
    name: "Dennis Loska",
    handle: "DennisLoska",
    role: "Software Engineer",
    location: "Berlin, Germany",
    timezone: "Europe/Berlin",
    email: "d.loska@proton.me",
    github: "https://github.com/DennisLoska",
    linkedin: "https://www.linkedin.com/in/dennisloska/",
    instagram: "https://www.instagram.com/dennis.loska",
  });

  export const ROUTES = Object.freeze(["/", "/privacy"] as const);
  export type RoutePath = (typeof ROUTES)[number];

  export const BUDGETS: PerformanceBudgets = Object.freeze({
    maxInitialJsBrotliBytes: 18_000,
    maxInitialCssBrotliBytes: 14_000,
    maxTotalFontsBytes: 150_000,
    maxHtmlBytes: 108_000,
    maxLongTaskMs: 50,
    minLighthouseScore: 100,
    minMobilePerformanceScore: 95,
  });

  export const DEFAULT_THEME = "night" as const;
  export const DEFAULT_LENS = "chiaroscuro" as const;

  export function normalizeOrigin(raw: string | undefined): string {
    const candidate = (raw ?? CANONICAL_ORIGIN).trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^\s/]+$/i.test(candidate)) {
      return CANONICAL_ORIGIN;
    }
    return candidate;
  }

  export function allOrigins(): readonly string[] {
    return Object.freeze([
      `https://${DOMAINS.primary}`,
      ...DOMAINS.alternate.map((domain) => `https://${domain}`),
    ]);
  }
}
