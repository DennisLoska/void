import { SiteConfig } from "../config/site.config";

export namespace CvContent {
  export interface Entry {
    readonly title: string;
    readonly context?: string;
    readonly dates?: string;
    readonly description?: string;
    readonly highlights?: readonly string[];
    readonly details: readonly string[];
    readonly link?: { readonly label: string; readonly href?: string };
  }

  export interface Section {
    readonly title: string;
    readonly entries: readonly Entry[];
  }

  export const PATH = "/cv";
  export const FILE_STEM = "Dennis-Loska-CV";
  export const FORMATS = ["pdf", "docx"] as const;
  export const AUTHOR = SiteConfig.AUTHOR;
  export const URL = `${SiteConfig.CANONICAL_ORIGIN}${PATH}`;
  export const SUMMARY =
    "Berlin-based software engineer focused on agentic engineering, AI evaluation, and enterprise full-stack development.";

  export const SECTIONS: readonly Section[] = [
    {
      title: "Experience",
      entries: [
        {
          title: "Software Engineer",
          context: "Doctolib GmbH",
          dates: "MMM YYYY - Present",
          description: "Work on the AI Phone Assistant for healthcare practices.",
          highlights: [
            "Explore adversarial review loops as a way to validate AI-generated code in an agent-friendly development environment.",
          ],
          details: [],
        },
        {
          title: "Aaron GmbH",
          dates: "MMM YYYY - MMM YYYY",
          details: [],
        },
        {
          title: "Remote Internship",
          context: "Portugal",
          dates: "MMM YYYY - MMM YYYY",
          details: [],
        },
      ],
    },
    {
      title: "Education",
      entries: [
        {
          title: "HTW Berlin",
          context: "Bachelor of Science in International Media and Computing",
          dates: "MMM YYYY - MMM YYYY",
          details: ["Coursework in algorithms, data structures, and convolutional neural networks (CNNs)."],
        },
      ],
    },
    {
      title: "Selected Projects",
      entries: [
        {
          title: "pelen.dev",
          context: "Creator",
          details: [
            "Created pelen, an open-source TypeScript kit for AI apps with multi-provider model routing, automatic failover, streaming chat, and SolidJS components.",
          ],
          link: { label: "Visit pelen.dev", href: "https://pelen.dev/" },
        },
        {
          title: "losql.dev",
          context: "Creator",
          details: [
            "Created losql, an open-source, vim-first terminal SQL client for SQLite and PostgreSQL with modal editing, schema completion, and an integrated coding agent.",
          ],
          link: { label: "Visit losql.dev", href: "https://losql.dev/" },
        },
        {
          title: "Cybernetic Harness",
          details: [
            "A harness for coordinating coding agents across parallel workstreams, tracking workflow state, and enforcing review gates.",
          ],
          link: { label: "Project link forthcoming" },
        },
      ],
    },
    {
      title: "Speaking",
      entries: [
        {
          title: "Adversarial Review Loops in Practice at Doctolib",
          context: "Wolt x Doctolib AI Meetup, Berlin",
          dates: "September 2026",
          details: [],
          link: {
            label: "Event listing",
            href: "https://www.meetup.com/wolt-tech-talks-berlin/events/316381502/",
          },
        },
      ],
    },
    {
      title: "Skills",
      entries: [
        {
          title: "",
          details: [],
          highlights: [
            "Agentic engineering: Agent harness engineering, multi-agent orchestration, execution guardrails, and adversarial code review.",
            "AI evaluation: Evaluation frameworks, benchmark datasets, deterministic and LLM-based scoring, regression gates, and quality, latency, and cost trade-offs.",
            "Enterprise full-stack development: React, NestJS, TypeScript, and Ruby. Database normalization, schema and data migrations, and authorization framework redesign.",
            "Cross-functional delivery: Collaboration with design, product managers, and engineering teams across workstreams. CI, end-to-end testing, and release verification.",
          ],
        },
      ],
    },
  ];

  export function entryHeading(entry: Entry): string {
    return [entry.title, entry.context].filter(Boolean).join(" | ");
  }
}
