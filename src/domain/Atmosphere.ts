export namespace Atmosphere {
  export type ThemeMode = "night" | "day";
  export type LensMode = "chiaroscuro" | "dreamcore";

  export type RgbTuple = readonly [number, number, number];

  export interface State {
    readonly theme: ThemeMode;
    readonly lens: LensMode;
    readonly reducedMotion: boolean;
  }

  export interface ShaderPalette {
    readonly bg: RgbTuple;
    readonly mid: RgbTuple;
    readonly accent: RgbTuple;
    readonly prism: RgbTuple;
    readonly starColor: number;
    readonly prismColor: number;
    readonly dreamcoreMix: number;
    readonly weave: 0; // Invariant: strict zero synthetic camera shake
  }

  export interface StageStats {
    readonly loaded: boolean;
    readonly renderer: "webgl2" | "webgl" | "canvas-fallback";
    readonly fps: number;
    readonly avgFrameMs: number;
    readonly maxFrameMs: number;
    readonly paused: boolean;
  }

  export interface StageController {
    setAtmosphere(next: State): void;
    setScrollProgress(ratio: number): void;
    setPointer(normX: number, normY: number): void;
    getStats(): StageStats;
    dispose(): void;
  }

  const PALETTES: Record<`${ThemeMode}:${LensMode}`, ShaderPalette> = Object.freeze({
    "night:chiaroscuro": Object.freeze({
      bg: [0.043, 0.067, 0.11] as const,
      mid: [0.063, 0.157, 0.149] as const,
      accent: [0.929, 0.761, 0.498] as const,
      prism: [0.392, 0.812, 0.588] as const,
      starColor: 0xedc27f,
      prismColor: 0x64cf96,
      dreamcoreMix: 0.0,
      weave: 0 as const,
    }),
    "night:dreamcore": Object.freeze({
      bg: [0.063, 0.047, 0.149] as const,
      mid: [0.165, 0.118, 0.345] as const,
      accent: [0.929, 0.788, 0.612] as const,
      prism: [0.753, 0.635, 0.969] as const,
      starColor: 0xefe2ff,
      prismColor: 0xb994f5,
      dreamcoreMix: 1.0,
      weave: 0 as const,
    }),
    "day:chiaroscuro": Object.freeze({
      bg: [0.98, 0.965, 0.933] as const,
      mid: [0.922, 0.882, 0.808] as const,
      accent: [0.58, 0.388, 0.071] as const,
      prism: [0.188, 0.388, 0.486] as const,
      starColor: 0x946312,
      prismColor: 0x30637c,
      dreamcoreMix: 0.0,
      weave: 0 as const,
    }),
    "day:dreamcore": Object.freeze({
      bg: [0.953, 0.933, 0.976] as const,
      mid: [0.765, 0.729, 0.922] as const,
      accent: [0.64, 0.45, 0.78] as const,
      prism: [0.44, 0.42, 0.82] as const,
      starColor: 0x8659b8,
      prismColor: 0x6757c9,
      dreamcoreMix: 0.85,
      weave: 0 as const,
    }),
  });

  export function resolvePalette(state: State): ShaderPalette {
    const key: `${ThemeMode}:${LensMode}` = `${state.theme}:${state.lens}`;
    return PALETTES[key];
  }

  export function toggleTheme(current: ThemeMode): ThemeMode {
    return current === "night" ? "day" : "night";
  }

  export function toggleLens(current: LensMode): LensMode {
    return current === "chiaroscuro" ? "dreamcore" : "chiaroscuro";
  }
}
