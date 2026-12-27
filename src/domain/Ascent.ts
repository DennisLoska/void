import { LadderData } from "../../data/ladder.data";

export namespace Ascent {
  export type OutcomeKind = "start" | "step" | "snake" | "ladder" | "summit" | "deep";

  export interface State {
    readonly tileIndex: number;
    readonly turns: number;
    readonly snakesSurvived: number;
    readonly laddersClimbed: number;
    readonly lastRoll: number | null;
    readonly lastOutcome: OutcomeKind;
    readonly landedTile: LadderData.Tile;
    readonly currentTile: LadderData.Tile;
    readonly reachedSummit: boolean;
  }

  export function getTile(index: number): LadderData.Tile {
    const clamped = Math.max(0, Math.min(LadderData.TILES.length - 1, Math.trunc(index)));
    const tile = LadderData.TILES[clamped];
    if (!tile) {
      throw new RangeError(`Invalid ladder tile index: ${index}`);
    }
    return tile;
  }

  export function createInitialState(startIndex: number = LadderData.INITIAL_TILE_INDEX): State {
    const tile = getTile(startIndex);
    return Object.freeze({
      tileIndex: tile.index,
      turns: 0,
      snakesSurvived: 0,
      laddersClimbed: 0,
      lastRoll: null,
      lastOutcome: "start",
      landedTile: tile,
      currentTile: tile,
      reachedSummit: tile.index === LadderData.SUMMIT_TILE_INDEX,
    });
  }

  export function rollStep(rng: () => number = Math.random): number {
    const raw = Math.floor(rng() * 3) + 1; // Calm 1..3 pace so the 10-tile pilgrimage feels deliberate
    return Math.max(1, Math.min(3, raw));
  }

  export function step(state: State, roll: number): State {
    if (state.reachedSummit) {
      return state;
    }
    const safeRoll = Math.max(1, Math.min(3, Math.trunc(roll)));
    const targetRaw = Math.min(LadderData.SUMMIT_TILE_INDEX, state.tileIndex + safeRoll);
    const landed = getTile(targetRaw);

    let finalIndex = landed.index;
    let outcome: OutcomeKind = landed.index === LadderData.SUMMIT_TILE_INDEX ? "summit" : "step";
    let snakesSurvived = state.snakesSurvived;
    let laddersClimbed = state.laddersClimbed;

    if (landed.kind === "snake" && typeof landed.targetIndex === "number") {
      finalIndex = landed.targetIndex;
      outcome = "snake";
      snakesSurvived += 1;
    } else if (landed.kind === "ladder" && typeof landed.targetIndex === "number") {
      finalIndex = landed.targetIndex;
      outcome = "ladder";
      laddersClimbed += 1;
    } else if (landed.kind === "deep") {
      outcome = "deep";
    }

    const current = getTile(finalIndex);
    return Object.freeze({
      tileIndex: current.index,
      turns: state.turns + 1,
      snakesSurvived,
      laddersClimbed,
      lastRoll: safeRoll,
      lastOutcome: outcome,
      landedTile: landed,
      currentTile: current,
      reachedSummit: current.index === LadderData.SUMMIT_TILE_INDEX,
    });
  }

  export function descendIntoDeep(state: State): State {
    const deep = getTile(0);
    return Object.freeze({
      tileIndex: deep.index,
      turns: state.turns + 1,
      snakesSurvived: state.snakesSurvived,
      laddersClimbed: state.laddersClimbed,
      lastRoll: null,
      lastOutcome: "deep",
      landedTile: deep,
      currentTile: deep,
      reachedSummit: false,
    });
  }

  export function elevationLabel(scrollRatio: number): { readonly code: string; readonly label: string } {
    const clamped = Math.max(0, Math.min(1, scrollRatio));
    if (clamped < 0.14) return { code: "00", label: "THE SHORE" };
    if (clamped < 0.34) return { code: "-02", label: "RABBIT HOLE" };
    if (clamped < 0.56) return { code: "+02", label: "GRACE & RAZOR" };
    if (clamped < 0.78) return { code: "+04", label: "JACOB'S LADDER" };
    return { code: "+06", label: "THE SUMMIT" };
  }
}
