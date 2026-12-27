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
      id: "macdonald-wall",
      text: "I had been looking at rather than into the mirror, when suddenly I became aware that it reflected neither the chamber nor my own person. I have an impression of having seen the wall melt away.",
      source: "George MacDonald, Lilith",
    },
    {
      id: "chesterton-daisy",
      text: "It is possible that God says every morning, 'Do it again' to the sun; and every evening, 'Do it again' to the moon. It may be that God makes every daisy separately, but has never got tired of making them.",
      source: "G. K. Chesterton, Orthodoxy",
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
  ]);

  export const MARGIN_WHISPERS: readonly MarginWhisper[] = Object.freeze([
    { text: "einfach nur echt, nicht glatt", tone: "hand" },
    { text: "wach bleiben im freien Fall", tone: "hand" },
    { text: "narrator, calm down.", tone: "mono" },
    { text: "kill the car radio. sit with the rattle.", tone: "hand" },
    { text: "ordo ab chao // lux in tenebris", tone: "mono" },
    { text: "where you tend a rose, a thistle cannot grow", tone: "hand" },
    { text: "Fruechte, nicht Wuensche.", tone: "crimson" },
    { text: "E minor -> E major // half light // 76 bpm", tone: "mono" },
    { text: "das Kind malt neben dem Schatten", tone: "hand" },
    { text: "own nothing. build like it matters anyway.", tone: "hand" },
    { text: "hjkl still remembers the way", tone: "pixel" },
    { text: "perhaps the fire burns in another color", tone: "crimson" },
  ]);

  export const ABC_MARGINALIA = "M:4/4  Q:1/4=76  K:Em  |  \"Em\" z32 | \"C\" z32 | \"E\" [Picardy]";

  export const HEX_CONSOLE_WHISPER =
    "68 65 6c 6c 20 77 6f 72 6c 64 3f 20 62 61 63 6b 20 74 6f 20 6c 69 67 68 74 2e 20 64 6f 20 6e 6f 74 20 66 61 6c 6c 20 69 6e 20 6c 6f 76 65 20 77 69 74 68 20 74 68 65 20 68 61 72 70 2e";
}
