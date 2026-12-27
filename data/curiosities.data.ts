export namespace CuriositiesData {
  export type Category = "all" | "books" | "aesthetics" | "principles" | "outdoors";

  export interface Curiosity {
    readonly id: string;
    readonly category: Exclude<Category, "all">;
    readonly title: string;
    readonly subtitle: string;
    readonly note: string;
    readonly tag: string;
  }

  export const CATEGORIES: readonly { readonly id: Category; readonly label: string }[] =
    Object.freeze([
      { id: "all", label: "All" },
      { id: "books", label: "Books" },
      { id: "aesthetics", label: "Aesthetics" },
      { id: "principles", label: "Principles" },
      { id: "outdoors", label: "Outside the screen" },
    ]);

  export const ITEMS: readonly Curiosity[] = Object.freeze([
    {
      id: "alice",
      category: "books",
      title: "Alice in Wonderland",
      subtitle: "Lewis Carroll",
      note: "Curiosity as a doorway. Follow a strange question far enough and the ordinary room opens into a spiral hallway of mirrors.",
      tag: "Rabbit hole",
    },
    {
      id: "dante",
      category: "books",
      title: "The Divine Comedy",
      subtitle: "Dante Alighieri",
      note: "The only honest road upward begins by going straight through what you would rather avoid, with a sober guide walking beside you.",
      tag: "Pilgrimage",
    },
    {
      id: "dostoevsky",
      category: "books",
      title: "The Brothers Karamazov & The Idiot",
      subtitle: "Fyodor Dostoevsky",
      note: "Unflinching psychology paired with the stubborn conviction that genuine beauty and character can mend what cynicism breaks.",
      tag: "Depth",
    },
    {
      id: "john-of-the-cross",
      category: "books",
      title: "Dark Night of the Soul",
      subtitle: "St. John of the Cross",
      note: "Silence, stripping away false props, and learning to walk steadily when the lamps go out.",
      tag: "Contemplation",
    },
    {
      id: "chesterton",
      category: "books",
      title: "Orthodoxy",
      subtitle: "G. K. Chesterton",
      note: "Joyful paradox: treating the ordinary world not as a dead machine, but as a strange gift worth noticing again.",
      tag: "Wonder",
    },
    {
      id: "jung",
      category: "books",
      title: "Depth Psychology & Symbol",
      subtitle: "Carl Jung · Classic Fairy Tales",
      note: "Why the same symbols return across centuries: the narrow gate, the dragon, the mirror, the mountain, the deep.",
      tag: "Archetypes",
    },
    {
      id: "chiaroscuro",
      category: "aesthetics",
      title: "Chiaroscuro & Slow Cinema",
      subtitle: "Rembrandt · Tarkovsky · Malick · Studio Ghibli",
      note: "Unhurried camera motion, warm gold rising out of deep shadow, and space for an image to breathe before the next cut.",
      tag: "Stillness",
    },
    {
      id: "dreamcore",
      category: "aesthetics",
      title: "Nocturnal Dreamcore & Tarot-Zine",
      subtitle: "Original grammar inspired by experimental digital zines",
      note: "Cobalt twilight, stepped pixel sparkles over smooth shaders, iridescent prisms, and radical negative space colliding with raw honesty.",
      tag: "Looking-glass",
    },
    {
      id: "donnie-darko",
      category: "aesthetics",
      title: "Nocturnal Liminality",
      subtitle: "Donnie Darko · Midnight Timestamps",
      note: "The strange clarity of 02:22, liminal corridors, and asking what happens when time bends just enough to wake you up.",
      tag: "Threshold",
    },
    {
      id: "practice",
      category: "principles",
      title: "Practice over consumption",
      subtitle: "Close the tab and live it",
      note: "Reading endless commentary is easy. Putting one quiet conviction into action today is where real transformation happens.",
      tag: "Discipline",
    },
    {
      id: "omarchy",
      category: "principles",
      title: "Keyboard-First & Local Sovereignty",
      subtitle: "Arch / Omarchy Linux · Neovim · Local Compute",
      note: "Clean dotfiles, Vim modal reflexes, dual-GPU local inference, and tools that keep working when the Wi-Fi drops.",
      tag: "Craft",
    },
    {
      id: "alps-ride",
      category: "outdoors",
      title: "Berlin to the Swiss Alps",
      subtitle: "Road bike pilgrimage, 2022",
      note: "Trading noise for cadence, climbs, headwinds, and the quiet proof that small steady turns of the pedals cross entire countries.",
      tag: "Endurance",
    },
    {
      id: "water-trails",
      category: "outdoors",
      title: "Open Water & Forest Miles",
      subtitle: "Cycling · Running · Stand-Up Paddling",
      note: "Living close enough to lakes and pines around Berlin that there are no excuses left when it is time to step outside.",
      tag: "Presence",
    },
  ]);
}
