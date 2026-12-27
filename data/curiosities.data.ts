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
      { id: "books", label: "Books & Reading" },
      { id: "aesthetics", label: "Art & Symbol" },
      { id: "principles", label: "Discipline & Craft" },
      { id: "outdoors", label: "Outside the screen" },
    ]);

  export const ITEMS: readonly Curiosity[] = Object.freeze([
    {
      id: "bible",
      category: "books",
      title: "The Bible",
      subtitle: "The core compass",
      note: "I am a Christian, simply a follower of Christ without boxing myself into a label. Scripture is the living ground underneath everything else I read or build.",
      tag: "Follower of Christ",
    },
    {
      id: "alchemist",
      category: "books",
      title: "The Alchemist & Symbolic Alchemy",
      subtitle: "Paulo Coelho · Symbolic World lens",
      note: "A deeply important book for me. Seen through Jonathan Pageau's symbolic lens, true alchemy is not fantasy gold: it is gathering the scattered, heavy lead of ordinary life upward until heaven and earth meet in meaning.",
      tag: "Alchemy",
    },
    {
      id: "alice",
      category: "books",
      title: "Alice in Wonderland",
      subtitle: "Lewis Carroll",
      note: "Curiosity as a doorway. Following a strange question far enough turns an ordinary room into a spiral hallway of mirrors.",
      tag: "Rabbit hole",
    },
    {
      id: "paradise-lost",
      category: "books",
      title: "Paradise Lost & Crime and Punishment",
      subtitle: "John Milton · Fyodor Dostoevsky",
      note: "Cosmic scale alongside ruthless human psychology: pride, conscience, shadow, confession, and the narrow road back to grace.",
      tag: "Shadow & Grace",
    },
    {
      id: "wrestle-with-god",
      category: "books",
      title: "We Who Wrestle with God",
      subtitle: "Jordan B. Peterson · Depth Psychology",
      note: "Wrestling honestly with biblical stories, human psychology, and personal responsibility instead of settling for shallow answers.",
      tag: "Psychology",
    },
    {
      id: "vergessene-kinder",
      category: "books",
      title: "Vergessene Kinder",
      subtitle: "Luna Darko (honorary mention)",
      note: "Raw nocturnal honesty, handmade collage pages, and keeping childlike wonder alive right beside melancholy without smoothing the edges.",
      tag: "Honorary mention",
    },
    {
      id: "zarathustra-aurelius",
      category: "books",
      title: "Zarathustra & Meditations",
      subtitle: "Friedrich Nietzsche (currently reading) · Marcus Aurelius",
      note: "Reading Nietzsche's challenge and Marcus Aurelius's quiet Stoic contemplations side by side: testing discipline, solitude, and inner clarity.",
      tag: "On the nightstand",
    },
    {
      id: "wonder-craft-books",
      category: "books",
      title: "The Discarded Image, Living in Wonder & The Creative Act",
      subtitle: "C. S. Lewis · Rod Dreher · Rick Rubin · Atomic Habits",
      note: "Recovering a living, enchanted cosmos instead of a dead machine, pairing attentive wonder with tiny repeatable habits and creative patience.",
      tag: "Enchantment",
    },
    {
      id: "window-of-art",
      category: "aesthetics",
      title: "Widening the Horizon Through Art",
      subtitle: "Beauty · Chiaroscuro · Living Cinema",
      note: "I actively invite beauty into my life. Art is a window that stretches how you see: Rembrandt gold, raw pencil lines, slow cinema, and pixel sparkles standing unashamed beside deep shadow.",
      tag: "Beauty",
    },
    {
      id: "symbolic-alchemy",
      category: "aesthetics",
      title: "Symbol, Pattern & Story",
      subtitle: "Jonathan Pageau · Carl Jung · Fairy Tales",
      note: "Why the same living patterns recur across Scripture, fairy tales, and psychology: the garden, the serpent, the narrow gate, the wilderness, and the ladder.",
      tag: "Symbolic world",
    },
    {
      id: "side-projects",
      category: "principles",
      title: "Hands-On Side Projects & Lifelong Learning",
      subtitle: "Exploring · Building · Curiosity",
      note: "I love building side projects from scratch, chasing hard technical questions, and learning new disciplines by getting my hands dirty until something real works.",
      tag: "Exploration",
    },
    {
      id: "discipline-passion",
      category: "principles",
      title: "Discipline, Passion & Simplicity",
      subtitle: "Built to be closed",
      note: "Passion starts the fire; daily discipline keeps it steady. I want to build clean, simple software that serves real life and knows when to get out of the way.",
      tag: "Discipline",
    },
    {
      id: "calisthenics-running",
      category: "outdoors",
      title: "Running, Hiking & Calisthenics",
      subtitle: "Strength · Endurance · Forest Miles",
      note: "Body and mind sharpen each other. Quiet forest runs, steep mountain hikes, and bodyweight calisthenics keep thought grounded and clear.",
      tag: "Training",
    },
    {
      id: "cycling-water",
      category: "outdoors",
      title: "Long Roads & Open Water",
      subtitle: "Solo Road Cycling · Stand-Up Paddling",
      note: "In 2022 I cycled solo all the way across Germany to the Swiss Alps. Long miles on a bike, trails through the pines, and calm open water on a paddleboard keep me awake to the real world.",
      tag: "Presence",
    },
  ]);
}
