export namespace LivingFilm {
  export type PlateBlend = "mist" | "mist-solid" | "xerox" | "screen" | "portrait";

  export type VoiceRegister =
    | "book-curtain"
    | "vertical-manifesto"
    | "scatter-letters"
    | "free-ink"
    | "epigraph"
    | "typewriter"
    | "edge-upside"
    | "colophon";

  export type InkTone = "white" | "black" | "silver" | "muted";
  export type FontVoice = "display" | "display-italic" | "hand" | "mono" | "pixel";

  export interface FilmPlate {
    readonly id: string;
    readonly stem: string;
    readonly blend: PlateBlend;
    readonly xPct: number;
    readonly yPct: number;
    readonly widthPct: number;
    readonly opacity: number;
    readonly enterS: number;
    readonly exitS: number;
    readonly fadeInS?: number;
    readonly fadeOutS?: number;
    readonly driftX?: number;
    readonly driftY?: number;
    readonly scaleStart?: number;
    readonly scaleEnd?: number;
    readonly zIndex?: number;
  }

  export interface FilmSprite {
    readonly id: string;
    readonly src: string;
    readonly kind: "gif" | "svg";
    readonly xPct: number;
    readonly yPct: number;
    readonly widthPx: number;
    readonly opacity: number;
    readonly tiltDeg?: number;
    readonly fps?: number;
    readonly bobPx?: number;
    readonly enterS: number;
    readonly exitS: number;
    readonly zIndex?: number;
  }

  export interface FilmVoice {
    readonly id: string;
    readonly register: VoiceRegister;
    readonly text: string;
    readonly cite?: string;
    readonly font: FontVoice;
    readonly tone: InkTone;
    readonly sizePx: number;
    readonly maxWidthCh?: number;
    readonly xPct: number;
    readonly yPct: number;
    readonly align?: "left" | "center" | "right";
    readonly rotateDeg?: number;
    readonly opacity: number;
    readonly enterS: number;
    readonly exitS: number;
    readonly typeStartS?: number;
    readonly typeEndS?: number;
    readonly driftY?: number;
    readonly zIndex?: number;
  }

  export interface PathStationCue {
    readonly label: string;
    readonly tone: "white" | "black";
    readonly shiftPx: number;
    readonly enterS: number;
    readonly exitS: number;
  }

  export interface ScatterGlyph {
    readonly glyph: string;
    readonly xPct: number;
    readonly yPct: number;
    readonly tone: "white" | "black";
    readonly inverted?: boolean;
    readonly sizePx?: number;
  }

  export interface FilmAct {
    readonly id: string;
    readonly index: number;
    readonly title: string;
    readonly backdropStem: string;
    readonly startS: number;
    readonly endS: number;
    readonly dreamMix?: number;
    readonly plates: readonly FilmPlate[];
    readonly sprites: readonly FilmSprite[];
    readonly voices: readonly FilmVoice[];
    readonly scatterGlyphs: readonly ScatterGlyph[];
    readonly showHeroSpiral?: boolean;
    readonly showAsciiCard?: boolean;
    readonly pathStations?: readonly PathStationCue[];
  }

  export interface LivingFilmSpec {
    readonly id: string;
    readonly title: string;
    readonly width: number;
    readonly height: number;
    readonly fps: number;
    readonly durationS: number;
    readonly crossfadeS: number;
    readonly acts: readonly FilmAct[];
  }

  export interface ActBlendSample {
    readonly actAIndex: number;
    readonly actBIndex: number;
    readonly mix: number;
    readonly dreamMix: number;
    readonly scrollProgress: number;
  }

  export interface ValidationReport {
    readonly valid: boolean;
    readonly errors: readonly string[];
  }

  export function clamp01(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  export function smoothstep(edge0: number, edge1: number, x: number): number {
    if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  /**
   * Computes smooth [0, 1] temporal visibility envelope and normalized lifetime progress [0, 1]
   * for any layer entering at `enterS` and exiting at `exitS`.
   */
  export function computeEnvelope(
    timeS: number,
    enterS: number,
    exitS: number,
    fadeInS = 1.6,
    fadeOutS = 1.8,
  ): { readonly alpha: number; readonly progress: number; readonly active: boolean } {
    if (!Number.isFinite(timeS) || exitS <= enterS || timeS <= enterS || timeS >= exitS) {
      return { alpha: 0, progress: timeS >= exitS ? 1 : 0, active: false };
    }
    const span = exitS - enterS;
    const fi = Math.min(Math.max(0.05, fadeInS), span * 0.45);
    const fo = Math.min(Math.max(0.05, fadeOutS), span * 0.45);
    const fadeIn = smoothstep(enterS, enterS + fi, timeS);
    const fadeOut = 1 - smoothstep(exitS - fo, exitS, timeS);
    return {
      alpha: clamp01(fadeIn * fadeOut),
      progress: clamp01((timeS - enterS) / span),
      active: true,
    };
  }

  /**
   * Resolves the GPU backdrop pair (actA -> actB) and smooth crossfade mix at cinema time `timeS`.
   */
  export function computeActBlend(spec: LivingFilmSpec, timeS: number): ActBlendSample {
    const acts = spec.acts;
    const count = acts.length;
    if (count === 0) {
      return { actAIndex: 0, actBIndex: 0, mix: 0, dreamMix: 0, scrollProgress: 0 };
    }
    const clampedT = Math.max(0, Math.min(spec.durationS, Number.isFinite(timeS) ? timeS : 0));
    const scrollProgress = spec.durationS > 0 ? clamp01(clampedT / spec.durationS) : 0;

    let actAIndex = count - 1;
    for (let i = 0; i < count; i++) {
      if (clampedT < acts[i]!.endS) {
        actAIndex = i;
        break;
      }
    }

    const actA = acts[actAIndex]!;
    const halfX = Math.max(0.2, spec.crossfadeS * 0.5);
    let actBIndex = actAIndex;
    let mix = 0;

    if (actAIndex < count - 1 && clampedT > actA.endS - halfX) {
      actBIndex = actAIndex + 1;
      mix = smoothstep(actA.endS - halfX, actA.endS + halfX, clampedT);
    } else if (actAIndex > 0 && clampedT < actA.startS + halfX) {
      actBIndex = actAIndex;
      actAIndex = actAIndex - 1;
      mix = smoothstep(actA.startS - halfX, actA.startS + halfX, clampedT);
    }

    const dreamA = acts[actAIndex]?.dreamMix ?? 0;
    const dreamB = acts[actBIndex]?.dreamMix ?? 0;
    const dreamMix = dreamA + (dreamB - dreamA) * mix;

    return { actAIndex, actBIndex, mix, dreamMix, scrollProgress };
  }

  /**
   * Returns deterministic character slice and cursor state for zero-CLS typewriter captions.
   */
  export function resolveTypewriterSlice(
    text: string,
    timeS: number,
    startS: number,
    endS: number,
  ): { readonly visible: string; readonly typing: boolean; readonly done: boolean } {
    if (timeS <= startS) return { visible: "", typing: false, done: false };
    if (timeS >= endS || endS <= startS) return { visible: text, typing: false, done: true };
    const ratio = clamp01((timeS - startS) / (endS - startS));
    const count = Math.max(1, Math.min(text.length, Math.floor(ratio * text.length)));
    return {
      visible: text.slice(0, count),
      typing: count < text.length,
      done: count >= text.length,
    };
  }

  /**
   * Enforces the Living Mural editorial invariants across the entire film:
   * - Zero duplicate paintings (backdrops + secondary plates)
   * - Zero duplicate decorative sprites/GIFs
   * - Zero duplicate book-curtain literary quotes
   * - Zero U+2014 em-dashes anywhere in film text
   * - Non-empty voice text and valid temporal intervals (`exitS > enterS`)
   */
  export function validateSpec(spec: LivingFilmSpec): ValidationReport {
    const errors: string[] = [];
    const seenPaintings = new Set<string>();
    const seenSprites = new Set<string>();
    const seenCurtains = new Set<string>();

    if (spec.acts.length === 0) errors.push("Film spec must contain at least one act");
    if (spec.durationS <= 0 || spec.fps <= 0) errors.push("Film duration and fps must be positive");
    if (spec.title.includes("\u2014")) {
      errors.push(`Em-dash found in spec title (${spec.id})`);
    }

    for (const act of spec.acts) {
      if (act.endS <= act.startS) {
        errors.push(`Act ${act.id} has invalid timing [${act.startS}, ${act.endS}]`);
      }
      if (act.title.includes("\u2014")) {
        errors.push(`Em-dash found in act ${act.id} title`);
      }
      if (seenPaintings.has(act.backdropStem)) {
        errors.push(`Duplicate backdrop painting: ${act.backdropStem}`);
      }
      seenPaintings.add(act.backdropStem);

      for (const plate of act.plates) {
        if (!Number.isFinite(plate.enterS) || !Number.isFinite(plate.exitS) || plate.exitS <= plate.enterS) {
          errors.push(`Plate ${plate.id} has invalid timing [${plate.enterS}, ${plate.exitS}]`);
        }
        if (seenPaintings.has(plate.stem)) {
          errors.push(`Duplicate painting plate: ${plate.stem}`);
        }
        seenPaintings.add(plate.stem);
      }

      for (const sprite of act.sprites) {
        if (!Number.isFinite(sprite.enterS) || !Number.isFinite(sprite.exitS) || sprite.exitS <= sprite.enterS) {
          errors.push(`Sprite ${sprite.id} has invalid timing [${sprite.enterS}, ${sprite.exitS}]`);
        }
        if (seenSprites.has(sprite.src)) {
          errors.push(`Duplicate decorative sprite: ${sprite.src}`);
        }
        seenSprites.add(sprite.src);
      }

      for (const voice of act.voices) {
        if (!Number.isFinite(voice.enterS) || !Number.isFinite(voice.exitS) || voice.exitS <= voice.enterS) {
          errors.push(`Voice ${voice.id} has invalid timing [${voice.enterS}, ${voice.exitS}]`);
        }
        const trimmedText = voice.text.trim();
        if (!trimmedText) {
          errors.push(`Voice ${voice.id} has empty text`);
        }
        if (voice.text.includes("\u2014") || (voice.cite?.includes("\u2014") ?? false)) {
          errors.push(`Em-dash found in voice ${voice.id}`);
        }
        if (voice.register === "book-curtain" && trimmedText) {
          if (seenCurtains.has(trimmedText)) {
            errors.push(`Duplicate book curtain text in voice ${voice.id}`);
          }
          seenCurtains.add(trimmedText);
        }
      }

      for (const station of act.pathStations ?? []) {
        if (!Number.isFinite(station.enterS) || !Number.isFinite(station.exitS) || station.exitS <= station.enterS) {
          errors.push(
            `Path station "${station.label}" in act ${act.id} has invalid timing [${station.enterS}, ${station.exitS}]`,
          );
        }
        if (station.label.includes("\u2014")) {
          errors.push(`Em-dash found in path station "${station.label}" of act ${act.id}`);
        }
      }

      for (const glyph of act.scatterGlyphs) {
        if (glyph.glyph.includes("\u2014")) {
          errors.push(`Em-dash found in scatter glyph of act ${act.id}`);
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }
}
