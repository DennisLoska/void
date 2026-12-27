export namespace ProfileData {
  export interface Pillar {
    readonly id: string;
    readonly index: string;
    readonly title: string;
    readonly motto: string;
    readonly body: string;
  }

  export interface SocialLink {
    readonly label: string;
    readonly href: string;
    readonly handle: string;
    readonly external: boolean;
  }

  export interface HeroContent {
    readonly eyebrow: string;
    readonly headlineTop: string;
    readonly headlineBottom: string;
    readonly subhead: string;
    readonly primaryCta: string;
    readonly secondaryCta: string;
    readonly rabbitHint: string;
  }

  export interface OriginsContent {
    readonly eyebrow: string;
    readonly heading: string;
    readonly paragraphs: readonly string[];
    readonly quietFacts: readonly { readonly label: string; readonly value: string }[];
  }

  export const HERO: HeroContent = Object.freeze({
    eyebrow: "SOFTWARE ENGINEER · BUILDER OF QUIET SYSTEMS",
    headlineTop: "Curious enough for the rabbit hole.",
    headlineBottom: "Grounded enough to climb the ladder.",
    subhead:
      "I am Dennis Loska, a software engineer crafting local-first tools, visual worlds, and quiet software built to be closed so life can be lived.",
    primaryCta: "Begin the descent",
    secondaryCta: "Say hello",
    rabbitHint: "Follow the white rabbit",
  });

  export const ORIGINS: OriginsContent = Object.freeze({
    eyebrow: "01 · ORIGINS",
    heading: "Between the void and the workshop.",
    paragraphs: Object.freeze([
      "I grew up fascinated by how systems work underneath the surface. University pulled me through algorithms, data structures, and machine learning; an internship in Portugal taught me how real products ship under pressure; ever since, engineering, art, and quiet discipline have belonged to the same workshop.",
      "Most days I explore hands-on side projects, read old books, write, and learn whatever craft pulls at my curiosity. I care deeply about simplicity and refusing to overcomplicate what can stay clear - except in my artistic expressions, where the layers are allowed to run wild.",
      "Outside the screen, I move toward open water, pine trails, and long climbs. I run, hike, train calisthenics, paddleboard on calm lakes, and in 2022 I cycled solo all the way across Germany to the Swiss Alps. Discipline of body and clarity of mind tend to travel together.",
      "Beneath all of it is a simple compass: I am a Christian, trying to live as a follower of Christ without boxing myself into a label. I read books, write, study psychology and symbolic alchemy, and widen my horizon through the window of art, inviting beauty, passion, and quiet wonder into everyday life.",
    ]),
    quietFacts: Object.freeze([
      { label: "Faith", value: "Christian, follower of Christ" },
      { label: "Craft", value: "Local-first tools, side projects, writing, visual worlds" },
      { label: "Movement", value: "Running, hiking, calisthenics, open-water SUP, solo cycling to Switzerland" },
      { label: "Domains", value: "dennisloska.com & loska.dev" },
    ]),
  });

  export const PILLARS: readonly Pillar[] = Object.freeze([
    {
      id: "simplicity",
      index: "I",
      title: "Intention into reality",
      motto: "I used to use Neovim, by the way. Now I orchestrate agents like a general.",
      body: "Complexity is easy to accumulate and expensive to carry. Today the craft is clarity of vision: turning voice, taste, and sharp intention into tangible, meaningful, beautiful outcomes without bloat.",
    },
    {
      id: "snakes-and-ladders",
      index: "II",
      title: "Snakes and ladders",
      motto: "Sacrifice is a contract with your future self.",
      body: "Life looks a lot like snakes and ladders. I slip whenever I lie to myself or trade truth for cheap comfort; things straighten out the moment I name the fall cleanly and take the next honest step.",
    },
    {
      id: "thorny-forest",
      index: "III",
      title: "Through the thorny forest",
      motto: "The knight only conquers the abyss by stepping straight into the thorns.",
      body: "Every old fairy tale hides the same law: tangled briars guard whatever is worth waking. Art widens the horizon when it refuses to hide the dark and still paints wild roses along the bramble.",
    },
    {
      id: "sovereign-craft",
      index: "IV",
      title: "Discipline, passion & presence",
      motto: "The best tools know when to get out of the way.",
      body: "No surveillance, no dark patterns, no engagement traps. Whether it is a side project, a visual engine, or a daily Scripture companion, software should serve the human and then let them step outside.",
    },
  ]);

  export const SOCIALS: readonly SocialLink[] = Object.freeze([
    {
      label: "Email",
      href: "mailto:d.loska@proton.me",
      handle: "d.loska@proton.me",
      external: false,
    },
    {
      label: "GitHub",
      href: "https://github.com/DennisLoska",
      handle: "github.com/DennisLoska",
      external: true,
    },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/dennisloska/",
      handle: "linkedin.com/in/dennisloska",
      external: true,
    },
    {
      label: "Instagram",
      href: "https://www.instagram.com/dennis.loska",
      handle: "@dennis.loska",
      external: true,
    },
  ]);

  export const CONTACT = Object.freeze({
    eyebrow: "05 · THE SUMMIT",
    heading: "Write, build, or cross paths.",
    body: "If you care about honest software, visual art, old books, psychology, mountain trails, or faithful craft, my inbox is open.",
  });

  export const COLOPHON = Object.freeze({
    note: "",
  });
}
