export namespace LadderData {
  export type TileKind = "deep" | "shore" | "station" | "snake" | "ladder" | "summit";

  export interface Tile {
    readonly index: number;
    readonly elevation: number;
    readonly code: string;
    readonly title: string;
    readonly kind: TileKind;
    readonly targetIndex?: number;
    readonly message: string;
  }

  /**
   * 10-tile pilgrimage from The Deep (-3) through The Shore (0) up Jacob's Ladder to The Summit (+6).
   * Snakes name honest missteps (complexity, distraction); Ladders lift by simplicity, honesty, and grace.
   */
  export const TILES: readonly Tile[] = Object.freeze([
    {
      index: 0,
      elevation: -3,
      code: "-03",
      title: "The Deep",
      kind: "deep",
      message: "Even at the bottom of the abyss, you are not erased. Begin again with one honest step.",
    },
    {
      index: 1,
      elevation: -2,
      code: "-02",
      title: "The Mirror Hall",
      kind: "station",
      message: "Down the rabbit hole, every mirror asks what you are still pretending not to see.",
    },
    {
      index: 2,
      elevation: -1,
      code: "-01",
      title: "Ladder of Honesty",
      kind: "ladder",
      targetIndex: 4,
      message: "You named the detour cleanly without excuses. Grace lifts you straight past the shoals onto the path.",
    },
    {
      index: 3,
      elevation: 0,
      code: "00",
      title: "The Shore",
      kind: "shore",
      message: "Dry ground. Clear air. Every week begins here, with zero debt carried over from yesterday.",
    },
    {
      index: 4,
      elevation: 1,
      code: "+01",
      title: "Narrow Gate",
      kind: "station",
      message: "Leave unnecessary weight at the door. Choose one thing worth building well.",
    },
    {
      index: 5,
      elevation: 2,
      code: "+02",
      title: "Snake of Complexity",
      kind: "snake",
      targetIndex: 3,
      message: "Overengineering dressed itself up as wisdom. Slide back to the Shore and cut half the moving parts.",
    },
    {
      index: 6,
      elevation: 3,
      code: "+03",
      title: "Jacob's Ladder",
      kind: "ladder",
      targetIndex: 8,
      message: "A quiet kept promise opens a golden rung in the dark. Ascend straight toward the ridge.",
    },
    {
      index: 7,
      elevation: 4,
      code: "+04",
      title: "Snake of Noise",
      kind: "snake",
      targetIndex: 4,
      message: "Traded silence for spectacle. The razor trims the vanity and sets you back at the Narrow Gate.",
    },
    {
      index: 8,
      elevation: 5,
      code: "+05",
      title: "The Threshold",
      kind: "station",
      message: "Thin air, wide horizon. Hold wonder and sobriety in the same hand.",
    },
    {
      index: 9,
      elevation: 6,
      code: "+06",
      title: "The Summit",
      kind: "summit",
      message: "Sabbath stillness. You played snakes and ladders without losing heart. Close the screen and live the day.",
    },
  ]);

  export const INITIAL_TILE_INDEX = 3; // The Shore (00)
  export const SUMMIT_TILE_INDEX = TILES.length - 1;
}
