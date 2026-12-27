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
    eyebrow: "BERLIN · SOFTWARE ENGINEER · BUILDER OF QUIET SYSTEMS",
    headlineTop: "Curious enough for the rabbit hole.",
    headlineBottom: "Grounded enough to climb the ladder.",
    subhead:
      "I am Dennis Loska, a software engineer in Berlin crafting local-first tools, generative visual worlds, and quiet software built to be closed so life can be lived.",
    primaryCta: "Begin the descent",
    secondaryCta: "Say hello",
    rabbitHint: "Follow the white rabbit",
  });

  export const ORIGINS: OriginsContent = Object.freeze({
    eyebrow: "01 · ORIGINS",
    heading: "Between the void and the workshop.",
    paragraphs: Object.freeze([
      "I grew up fascinated by how systems work underneath the surface. University pulled me through algorithms, data structures, and machine learning; an internship in Portugal taught me how real products ship under pressure; Berlin became the place where engineering, art, and quiet discipline met.",
      "Most days I build in TypeScript, Bun, Rust, Python, and WebGL on a sovereign Linux workstation I maintain myself. I like software that stays on your own machine, respects your silence, and refuses to overcomplicate what can be clean and clear.",
      "Outside the terminal, I move toward open water and long roads. In 2022 I rode my road bike from Berlin to the Swiss Alps. I still chase quiet miles by bike, on foot, or on a paddleboard, because clarity of body and clarity of thought tend to travel together.",
      "Beneath all of it is a simple compass: trying to live by the example of Jesus Christ, taking responsibility for my own shadow, and reducing unnecessary suffering where I can. I love old books, depth psychology, fairy tales that tell the truth sideways, and art that lets innocence stand right beside the abyss without flinching.",
    ]),
    quietFacts: Object.freeze([
      { label: "Home base", value: "Berlin, Germany" },
      { label: "Primary craft", value: "TypeScript, local-first systems, WebGL2 / PixiJS, Linux" },
      { label: "Endurance", value: "Road cycling (Berlin to the Swiss Alps), running, SUP" },
      { label: "Domains", value: "dennisloska.com & loska.dev" },
    ]),
  });

  export const PILLARS: readonly Pillar[] = Object.freeze([
    {
      id: "simplicity",
      index: "I",
      title: "Simplicity over spectacle",
      motto: "An idiot admires complexity; a genius admires simplicity.",
      body: "Complexity is easy to accumulate and expensive to carry. I favor small, explicit architectures: clean TypeScript namespaces, static delivery over needless backends, honest types, and zero bloat.",
    },
    {
      id: "grace-and-razor",
      index: "II",
      title: "Grace and the razor",
      motto: "Honesty without mercy turns bitter; mercy without honesty drifts asleep.",
      body: "Life looks a lot like snakes and ladders. You fall when you lie to yourself or trade truth for comfort; you rise when you name the fall cleanly and take the next honest step up Jacob's ladder.",
    },
    {
      id: "innocence-and-abyss",
      index: "III",
      title: "Wonder beside the void",
      motto: "Starlight looks sharper when the room is actually dark.",
      body: "I am drawn to two poles at once: classical chiaroscuro stillness and nocturnal dreamcore playfulness. A pixel sparkle or a white rabbit belongs right next to Rembrandt gold when neither pretends the dark is not real.",
    },
    {
      id: "sovereign-craft",
      index: "IV",
      title: "Sovereignty and presence",
      motto: "The best tools know when to get out of the way.",
      body: "No surveillance, no dark patterns, no engagement traps. Whether it is a terminal SQL client, an offline film engine, or a daily reflection companion, software should serve the human and then let them step back into the world.",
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
    body: "If you care about honest software, local-first tools, generative visual art, old books, or long cycling routes out of Berlin, my inbox is open.",
  });

  export const COLOPHON = Object.freeze({
    note: "Static by design. Zero backend, zero cookies, zero tracking pixels, self-hosted SIL OFL fonts, ready for Cloudflare Pages across dennisloska.com and loska.dev.",
  });
}
