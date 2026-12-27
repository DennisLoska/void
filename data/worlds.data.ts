export namespace WorldsData {
  export interface WorldDoorway {
    readonly id: string;
    readonly index: string;
    readonly name: string;
    readonly domain: string;
    readonly summary: string;
    readonly href?: string;
    readonly linkLabel?: string;
  }

  export const DOORWAYS: readonly WorldDoorway[] = Object.freeze([
    {
      id: "craft-tooling",
      index: "01",
      name: "Quiet Open Tooling",
      domain: "Systems & Developer Craft",
      summary:
        "Local-first tools, personal utilities, and quiet experiments built for clarity and restraint: software that stays simple so it gets out of your way.",
      href: "https://github.com/DennisLoska",
      linkLabel: "Explore on GitHub",
    },
    {
      id: "symbolic-notes",
      index: "02",
      name: "Notes, Poetry & Symbol",
      domain: "Writing · Depth Psychology · Faith",
      summary:
        "Bilingual nocturnal poems, raw notebooks, and essays tracing Scripture, fairy tales, symbolic alchemy, and personal responsibility without smoothing the edges.",
    },
    {
      id: "living-cinema",
      index: "03",
      name: "Living Cinema & Shaders",
      domain: "Visual Art · Shaders · Local Models",
      summary:
        "Living visual poetry blending chiaroscuro painting, nocturnal dreamcore zine layers, and sovereign local models into calm breathing motion.",
    },
    {
      id: "community",
      index: "04",
      name: "Character & Conversation",
      domain: "Faith · Community",
      summary:
        "Gathering small circles for honest dialogue across Christian faith, literature, psychology, and everyday responsibility. Built offline, face to face.",
    },
  ]);
}
