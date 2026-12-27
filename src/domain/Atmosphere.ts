export namespace Atmosphere {
  export type ThemeMode = "night" | "parchment";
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
      bg: [0.035, 0.051, 0.086] as const,
      mid: [0.067, 0.125, 0.165] as const,
      accent: [0.902, 0.769, 0.478] as const,
      prism: [0.486, 0.612, 0.961] as const,
      starColor: 0xe6c47a,
      prismColor: 0x8df4ff,
      dreamcoreMix: 0.0,
      weave: 0 as const,
    }),
    "night:dreamcore": Object.freeze({
      bg: [0.051, 0.039, 0.239] as const,
      mid: [0.239, 0.42, 0.961] as const,
      accent: [0.961, 0.722, 0.98] as const,
      prism: [0.557, 0.969, 1.0] as const,
      starColor: 0xf5b8fa,
      prismColor: 0x8ef7ff,
      dreamcoreMix: 1.0,
      weave: 0 as const,
    }),
    "parchment:chiaroscuro": Object.freeze({
      bg: [0.98, 0.965, 0.933] as const,
      mid: [0.922, 0.882, 0.808] as const,
      accent: [0.58, 0.388, 0.071] as const,
      prism: [0.188, 0.388, 0.486] as const,
      starColor: 0x946312,
      prismColor: 0x30637c,
      dreamcoreMix: 0.0,
      weave: 0 as const,
    }),
    "parchment:dreamcore": Object.freeze({
      bg: [0.953, 0.933, 0.976] as const,
      mid: [0.765, 0.729, 0.922] as const,
      accent: [0.898, 0.278, 0.596] as const,
      prism: [0.251, 0.686, 0.929] as const,
      starColor: 0xd63c8b,
      prismColor: 0x4b74eb,
      dreamcoreMix: 0.85,
      weave: 0 as const,
    }),
  });

  export function resolvePalette(state: State): ShaderPalette {
    const key: `${ThemeMode}:${LensMode}` = `${state.theme}:${state.lens}`;
    return PALETTES[key];
  }

  export function toggleTheme(current: ThemeMode): ThemeMode {
    return current === "night" ? "parchment" : "night";
  }

  export function toggleLens(current: LensMode): LensMode {
    return current === "chiaroscuro" ? "dreamcore" : "chiaroscuro";
  }
}
