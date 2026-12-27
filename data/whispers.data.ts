export namespace WhispersData {
  export interface PaintingWhisper {
    readonly id: string;
    readonly sticker: string;
    readonly label: string;
    readonly caption: string;
    readonly body: string;
    readonly tag: string;
    readonly zone: "portal" | "garden" | "ascent" | "curtain";
  }

  export const WHISPERS: readonly PaintingWhisper[] = Object.freeze([
    {
      id: "portal-bunny",
      sticker: "/stickers/starry-bunny.svg",
      label: "Whisper from the white rabbit",
      caption: "down the rabbit hole",
      body: "Alice never waited for a roadmap. Stay curious when the hallway bends sideways, and remember which door leads back to dry ground.",
      tag: "wonder // 22:22",
      zone: "portal",
    },
    {
      id: "prism-truth",
      sticker: "/stickers/hologram-prism.svg",
      label: "Whisper from the rainbow prism",
      caption: "create more, consume less",
      body: "Kill the car radio and sit with the rattle. Build quiet tools on your own Linux machine, keep your mind uncrowded, and step back into real air.",
      tag: "clarity // local-first",
      zone: "portal",
    },
    {
      id: "looking-glass",
      sticker: "/stickers/looking-glass-mirror.svg",
      label: "Whisper from the looking glass",
      caption: "mirrors without shadows lie",
      body: "An algorithmic mirror flatters without ever casting a shadow. Look through the silver mist until the wall melts away.",
      tag: "lilith // carroll",
      zone: "portal",
    },
    {
      id: "constellation-hjkl",
      sticker: "/stickers/constellation-grid.svg",
      label: "Whisper from the 3x3 constellation",
      caption: "hjkl remembers the way",
      body: "An idiot admires complexity; a genius admires simplicity. Clean TypeScript namespaces, static delivery, zero bloat, and knowing your instrument by touch.",
      tag: "craft // berlin",
      zone: "portal",
    },
    {
      id: "myko-mushroom",
      sticker: "/stickers/myko-mushroom.svg",
      label: "Whisper from Myko the forest mushroom",
      caption: "forgive the lonely tree",
      body: "Please do not eat me. Forgive thee. So be free, lonely tree. Quiet forest mercy tucked beside the dark roots.",
      tag: "myko // 03:22",
      zone: "garden",
    },
    {
      id: "clever-crow",
      sticker: "/stickers/clever-crow.svg",
      label: "Whisper from the clever crow",
      caption: "offer cake instead",
      body: "Narrator, calm down. Too much intelligence pays the price; sometimes the forest council only wants to immobilize the sleepless bard with frosted cake.",
      tag: "fable // humor",
      zone: "garden",
    },
    {
      id: "paint-lamb",
      sticker: "/stickers/paint-lamb.svg",
      label: "Whisper from the paint-splattered lamb",
      caption: "the lost sheep",
      body: "Innocence that has survived the storm, not innocence that ignores the dark. Tiny splashes of bright pigment on quiet wool.",
      tag: "grace // wonder",
      zone: "garden",
    },
    {
      id: "crying-sun",
      sticker: "/stickers/crying-sun.svg",
      label: "Whisper from the weeping sun",
      caption: "beauty beside the abyss",
      body: "Dostoevsky understood: genuine beauty never pretends the night is not dark. A pixel sparkle belongs right next to Rembrandt shadow.",
      tag: "chiaroscuro // truth",
      zone: "garden",
    },
    {
      id: "alps-bike",
      sticker: "/stickers/pixel-bike.svg",
      label: "Whisper from the road bicycle",
      caption: "berlin -> swiss alps",
      body: "In 2022 I rode a road bike from Berlin to the Swiss Alps. Headwinds, Heidelberg mist, quiet passes, and proof that steady turns cross whole countries.",
      tag: "endurance // irl",
      zone: "garden",
    },
    {
      id: "hermit-crab",
      sticker: "/stickers/hermit-crab.svg",
      label: "Whisper from the hermit crab",
      caption: "cast off borrowed masks",
      body: "Stop bolting borrowed shells onto your back. Einfach nur echt, nicht glatt: unedited craft outlives every polished persona.",
      tag: "shadow // jung",
      zone: "garden",
    },
    {
      id: "fez-dragon",
      sticker: "/stickers/fez-dragon.svg",
      label: "Whisper from the fez dragon",
      caption: "hold the bright thread",
      body: "Monsters sit at the border so mercy can sit at the center. Keep a small warm lantern lit beside the dragon instead of pretending it is not there.",
      tag: "margin // icon",
      zone: "ascent",
    },
    {
      id: "golden-harp",
      sticker: "/stickers/golden-harp.svg",
      label: "Whisper from the golden harp",
      caption: "do not worship the harp",
      body: "Ordo ab Chao et lux in Tenebris. Never fall in love with your own artistry; lay the golden harp down in the dark and let real life speak.",
      tag: "razor // altar",
      zone: "ascent",
    },
    {
      id: "great-fish",
      sticker: "/stickers/great-fish.svg",
      label: "Whisper from the Great Fish",
      caption: "call from the deep",
      body: "You do not have to climb out before you call. Out of the deep, one honest step without excuses finds dry shore again.",
      tag: "jonah // -06",
      zone: "ascent",
    },
    {
      id: "narrow-gate",
      sticker: "/stickers/narrow-gate.svg",
      label: "Whisper from the Narrow Gate",
      caption: "step through small",
      body: "Every week begins at the shore with zero carried debt. The gate is small because only what is whole and unpretentious fits through.",
      tag: "lothendil // 00",
      zone: "ascent",
    },
    {
      id: "tree-of-life",
      sticker: "/stickers/tree-of-life.svg",
      label: "Whisper from the 7-fruit Tree of Life",
      caption: "sabbath stillness",
      body: "There is nothing to mark at the summit. Rest receives what effort cannot make. Close the screen and live the day.",
      tag: "sabbath // +06",
      zone: "ascent",
    },
    {
      id: "pixel-snail",
      sticker: "/stickers/pixel-snail.svg",
      label: "Whisper from the pixel snail",
      caption: "hard house, soft pilgrim",
      body: "Slow yet stubborn. Where you tend a rose, a thistle cannot grow; ship real fruit instead of chasing eight-hour lore streams.",
      tag: "patience // fruit",
      zone: "curtain",
    },
    {
      id: "cassette-picardy",
      sticker: "/stickers/cassette-charm.svg",
      label: "Whisper from the twilight cassette",
      caption: "E minor -> E major",
      body: "A Picardy third at the final bar: smoky felt piano, rain on glass, Donnie Darko ribbons, and sorrow opening quietly into warm major light.",
      tag: "musy // 76 bpm",
      zone: "curtain",
    },
    {
      id: "cobalt-bear",
      sticker: "/stickers/cobalt-bear.svg",
      label: "Whisper from the starry bear",
      caption: "offline is the new peace",
      body: "Zero backend, zero cookies, zero tracking pixels. Own nothing, build like it matters anyway, and step outside when the light turns gold.",
      tag: "/afk // 04:44",
      zone: "curtain",
    },
  ]);

  export function findById(id: string | undefined): PaintingWhisper | undefined {
    if (!id) return undefined;
    return WHISPERS.find((item) => item.id === id);
  }
}
