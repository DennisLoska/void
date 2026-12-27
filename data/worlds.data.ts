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
        "TypeScript kits, Vim-first terminal tools, and local dashboards designed for speed, clarity, and strict architectural boundaries: @pelen/kit, losql, basho, and Linux dotfiles.",
      href: "https://github.com/DennisLoska",
      linkLabel: "Explore on GitHub",
    },
    {
      id: "lothendil",
      index: "02",
      name: "Lothendil",
      domain: "Formation & Practice",
      summary:
        "An offline-first bilingual companion built around daily Scripture, honest reflection, and a weekly snakes-and-ladders ascent between Grace and the Razor. No accounts, no tracking, no streaks.",
    },
    {
      id: "living-cinema",
      index: "03",
      name: "Living Cinema & Shaders",
      domain: "WebGL2 · PixiJS · Local AI",
      summary:
        "Procedural visual poetry engines blending chiaroscuro painting physics, GLSL ES 3.0 shaders, nocturnal dreamcore zine grammar, and local sovereign models into deterministic motion.",
    },
    {
      id: "community",
      index: "04",
      name: "Character & Conversation",
      domain: "Berlin · Community",
      summary:
        "Gathering small circles in Berlin for honest dialogue across faith, literature, psychology, and everyday responsibility. Built offline, face to face.",
    },
  ]);
}
