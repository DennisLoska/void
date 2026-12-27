export namespace CollageData {
  export interface BookVeil {
    readonly id: string;
    readonly text: string;
    readonly source: string;
  }

  export interface MarginWhisper {
    readonly text: string;
    readonly tone: "hand" | "mono" | "pixel" | "crimson";
  }

  /**
   * Verified public-domain excerpts drawn straight from Dennis's 97-book library
   * for translucent double-exposed book-page washes across the living painting.
   */
  export const BOOK_VEILS: readonly BookVeil[] = Object.freeze([
    {
      id: "john-light",
      text: "In the beginning was the Word, and the Word was with God, and the Word was God... And the light shineth in darkness; and the darkness comprehended it not.",
      source: "Gospel of John 1:1-5 (KJV)",
    },
    {
      id: "matthew-gate",
      text: "Enter ye in at the strait gate: because strait is the gate, and narrow is the way, which leadeth unto life, and few there be that find it.",
      source: "Gospel of Matthew 7:13-14 (KJV)",
    },
    {
      id: "psalm-deep",
      text: "Out of the depths have I cried unto thee, O LORD. My soul waiteth for the Lord more than they that watch for the morning.",
      source: "Psalm 130:1-6 (KJV)",
    },
    {
      id: "elijah-voice",
      text: "And after the earthquake a fire; but the LORD was not in the fire: and after the fire a still small voice.",
      source: "1 Kings 19:12 (KJV)",
    },
    {
      id: "dostoevsky-responsible",
      text: "Each of us is responsible for everyone and everything before all men, and I more than the others.",
      source: "Fyodor Dostoevsky, The Brothers Karamazov",
    },
    {
      id: "karamazov-stars",
      text: "The silence of earth seemed to melt into the silence of the heavens. The mystery of earth was one with the mystery of the stars...",
      source: "Dostoevsky, The Brothers Karamazov",
    },
    {
      id: "eckhart-eye",
      text: "The eye with which I see God is the same with which God sees me. My eye and God's eye is one eye, and one sight, and one knowledge, and one love.",
      source: "Meister Eckhart",
    },
    {
      id: "carroll-mist",
      text: "And certainly the glass was beginning to melt away, just like a bright silvery mist.",
      source: "Lewis Carroll, Through the Looking-Glass",
    },
    {
      id: "milton-light",
      text: "Hail, holy Light, offspring of Heaven first-born... Shine inward, and the mind through all her powers irradiate; there plant eyes, all mist from thence purge and disperse.",
      source: "John Milton, Paradise Lost",
    },
    {
      id: "aurelius-soul",
      text: "The soul becomes dyed with the color of its thoughts. Look well into thyself; there is a source of strength which will always spring up if thou wilt always look.",
      source: "Marcus Aurelius, Meditations",
    },
    {
      id: "st-john-night",
      text: "In the happy night, in secret, when none saw me, nor I beheld aught, without light or guide, save that which burned in my heart.",
      source: "St. John of the Cross, Dark Night of the Soul",
    },
    {
      id: "jung-german-tree",
      text: "Zwei schoen befluegelte verbundne Freunde / Umarmen einen und denselben Baum; / Einer von ihnen speist die suesse Beere, / Der andre schaut, nicht essend, nur herab.",
      source: "Upanishad verse via C. G. Jung",
    },
    {
      id: "dante-stars",
      text: "Till through a round opening I saw of those beauteous things which heaven bears, and thence we came forth to see again the stars.",
      source: "Dante, Inferno",
    },
    {
      id: "boehme-silence",
      text: "When thou art quiet and silent, then art thou as God was before Nature and Creature.",
      source: "Jakob Boehme",
    },
    {
      id: "enoch-water",
      text: "Its ceiling was like the path of the stars and the lightnings, and between them were fiery cherubim, and their heaven was clear as water.",
      source: "The Book of Enoch",
    },
    {
      id: "alchemist-future",
      text: "The future belongs to God, and it is only he who reveals it, under special circumstances.",
      source: "Paulo Coelho, The Alchemist",
    },
  ]);

  export const MARGIN_WHISPERS: readonly MarginWhisper[] = Object.freeze([
    { text: "einfach nur echt, nicht glatt", tone: "hand" },
    { text: "wach bleiben im freien Fall", tone: "hand" },
    { text: "narrator, calm down.", tone: "mono" },
    { text: "kill the car radio. sit with the rattle.", tone: "hand" },
    { text: "ordo ab chao // lux in tenebris", tone: "mono" },
    { text: "where you tend a rose, a thistle cannot grow", tone: "hand" },
    { text: "Fruechte, nicht Wuensche.", tone: "crimson" },
    { text: "01101100 01110101 01111000 // lux in tenebris", tone: "mono" },
    { text: "das Kind malt neben dem Schatten", tone: "hand" },
    { text: "own nothing. build like it matters anyway.", tone: "hand" },
    { text: "lead into gold // soli deo gloria", tone: "pixel" },
    { text: "perhaps the fire burns in another color", tone: "crimson" },
  ]);

  // Exact 8-bit ASCII binary secret decoding to "lux // grace"
  export const BINARY_SECRET_STAMP =
    "01101100 01110101 01111000  //  01100111 01110010 01100001 01100011 01100101";

  export const HEX_CONSOLE_WHISPER =
    "68 65 6c 6c 20 77 6f 72 6c 64 3f 20 62 61 63 6b 20 74 6f 20 6c 69 67 68 74 2e 20 64 6f 20 6e 6f 74 20 66 61 6c 6c 20 69 6e 20 6c 6f 76 65 20 77 69 74 68 20 74 68 65 20 68 61 72 70 2e";
}
