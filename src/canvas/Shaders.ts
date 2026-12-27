import { Mesh, MeshGeometry, Shader, Texture, UniformGroup } from "pixi.js";
import type { TextureSource } from "pixi.js";
import type { Atmosphere } from "../domain/Atmosphere";

export namespace Shaders {
  export interface ValidationResult {
    readonly valid: boolean;
    readonly errors: readonly string[];
  }

  export interface AtmosphereUpdateParams {
    readonly time: number;
    readonly scroll: number;
    readonly pointerX: number;
    readonly pointerY: number;
    readonly dreamMix: number;
    readonly breath: number;
    readonly pulse: number;
    readonly hasArt?: number;
    readonly artMix?: number;
    readonly aspA?: number;
    readonly aspB?: number;
    readonly bg: readonly [number, number, number];
    readonly mid: readonly [number, number, number];
    readonly accent: readonly [number, number, number];
    readonly prism: readonly [number, number, number];
  }

  export interface AtmosphereUniformSpec {
    [key: string]: { value: number | Float32Array; type: "f32" | "vec2<f32>" | "vec3<f32>" };
    uTime: { value: number; type: "f32" };
    uRes: { value: Float32Array; type: "vec2<f32>" };
    uScroll: { value: number; type: "f32" };
    uPointer: { value: Float32Array; type: "vec2<f32>" };
    uDreamMix: { value: number; type: "f32" };
    uBreath: { value: number; type: "f32" };
    uPulse: { value: number; type: "f32" };
    uHasArt: { value: number; type: "f32" };
    uArtMix: { value: number; type: "f32" };
    uAspA: { value: number; type: "f32" };
    uAspB: { value: number; type: "f32" };
    uBg: { value: Float32Array; type: "vec3<f32>" };
    uMid: { value: Float32Array; type: "vec3<f32>" };
    uAccent: { value: Float32Array; type: "vec3<f32>" };
    uPrism: { value: Float32Array; type: "vec3<f32>" };
  }

  export interface AtmosphereQuad {
    readonly mesh: Mesh<MeshGeometry, Shader>;
    readonly uniformGroup: UniformGroup<AtmosphereUniformSpec>;
    resize(width: number, height: number): void;
    setArtTextures(texA: Texture | null, texB: Texture | null): void;
    update(params: AtmosphereUpdateParams): void;
    destroy(): void;
  }

  /**
   * PixiJS v8 compatible GLSL ES 3.00 vertex shader for the full-viewport living canvas.
   */
  export const VERTEX_SOURCE = /* glsl */ `#version 300 es
precision highp float;

in vec2 aPosition;
in vec2 aUV;

out vec2 vUV;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`;

  /**
   * Conscious living, breathing painting shader (GLSL ES 3.00):
   * - Samples and crossfades curated benchmark watercolor backdrops (uArtTexA -> uArtTexB)
   *   with luminance-derived 2.5D vertical chest respiration, subtle mirrored double-exposure
   *   echo on inhale, warm rim luminescence, and 120s Picardy-third twilight warmth shift.
   * - Layered optical mist, golden Jacob's Ladder vertical pulse shaft, soft pointer moonlight,
   *   and branchless 4x4 ordered Bayer pixel-dither aura in Dreamcore lens.
   * - Strictly zero synthetic camera shake (weave = 0 invariant).
   */
  export const FRAGMENT_SOURCE = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uArtTexA;
uniform sampler2D uArtTexB;

uniform float uTime;
uniform vec2 uRes;
uniform float uScroll;
uniform vec2 uPointer;
uniform float uDreamMix;
uniform float uBreath;
uniform float uPulse;
uniform float uHasArt;
uniform float uArtMix;
uniform float uAspA;
uniform float uAspB;
uniform vec3 uBg;
uniform vec3 uMid;
uniform vec3 uAccent;
uniform vec3 uPrism;

#define PI 3.14159265359
#define TAU 6.28318530718

// Safe math primitives: guard pow against negative bases and atan against (0, 0).
float spow(float x, float e) {
  return pow(max(x, 0.0) + 1e-6, e);
}

float satan(float y, float x) {
  return atan(y, abs(x) + abs(y) < 1e-6 ? 1e-6 : x);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
}

float fbm2(vec2 p) {
  float value = 0.62 * vnoise(p);
  mat2 rotMat = mat2(0.8, 0.6, -0.6, 0.8);
  value += 0.38 * vnoise(rotMat * p * 2.04 + vec2(11.3, 7.9));
  return value;
}

mat2 rot2(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Cover UV mapping so paintings never stretch regardless of portrait/landscape viewport.
vec2 coverUv(vec2 uv, float screenAsp, float texAsp) {
  float safeTex = max(texAsp, 0.1);
  vec2 scale = screenAsp > safeTex
    ? vec2(1.0, safeTex / screenAsp)
    : vec2(screenAsp / safeTex, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

// Branchless 4x4 ordered Bayer threshold matrix for Dreamcore halftone aura.
float bayer4(vec2 fragCoord) {
  vec2 p = mod(floor(fragCoord / 3.0), 4.0);
  vec2 lo = mod(p, 2.0);
  vec2 hi = floor(p * 0.5);
  float b0 = mod(lo.x * 2.0 + lo.y * 3.0, 4.0);
  float b1 = mod(hi.x * 2.0 + hi.y * 0.0 + hi.y * 3.0, 4.0);
  return (b0 * 4.0 + b1) / 16.0;
}

void main() {
  vec2 uv = vUV;
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = vec2((uv.x * 2.0 - 1.0) * aspect, 1.0 - uv.y * 2.0);
  vec2 ptr = clamp(uPointer, -1.0, 1.0);
  float scroll = clamp(uScroll, 0.0, 1.0);
  float dream = clamp(uDreamMix, 0.0, 1.0);
  float breath = clamp(uBreath, 0.0, 1.0);
  float pulse = clamp(uPulse, 0.0, 1.0);
  float isLight = smoothstep(0.45, 0.65, luma(uBg));

  // Long-arc Picardy Third warmth cycle (~120s minor-to-major twilight glow).
  float picardy = 0.5 + 0.5 * sin(uTime * 0.052 - 0.8);

  // Layered counter-drifting nocturnal mist & atmospheric vapor responding to scroll depth.
  vec2 mistCoord = p * vec2(0.74, 0.92) + vec2(uTime * 0.014 - ptr.x * 0.028, scroll * 0.56 - uTime * 0.02);
  vec2 mistCoordB = p * vec2(1.18, 0.72) + vec2(-uTime * 0.011 + ptr.x * 0.02, -scroll * 0.34 - uTime * 0.015);
  float mist = clamp(0.5 + 0.5 * fbm2(mistCoord), 0.0, 1.0);
  float mistB = clamp(0.5 + 0.5 * fbm2(mistCoordB + vec2(4.2, 2.7)), 0.0, 1.0);
  float veilMist = smoothstep(0.32, 0.92, mist * 0.62 + mistB * 0.38);

  // Subtle twinkling atmospheric starlight glints embedded softly into dark sky regions.
  vec2 starCell = floor(uv * vec2(54.0, 34.0) + vec2(0.0, scroll * 3.5));
  vec2 starLocal = fract(uv * vec2(54.0, 34.0) + vec2(0.0, scroll * 3.5)) - 0.5;
  float starSeed = hash21(starCell);
  float starMask = step(0.955, starSeed);
  float starTwinkle = 0.5 + 0.5 * sin(uTime * (1.4 + starSeed * 3.2) + starSeed * TAU);
  float starSpark = starMask * exp(-dot(starLocal, starLocal) * 42.0) * starTwinkle;

  float edgeX = abs(uv.x - 0.5) * 2.0;
  float edgeY = abs(uv.y - 0.5) * 2.0;
  float edgeMask = smoothstep(0.24, 0.96, max(edgeX, edgeY * 0.88));

  vec3 canvasCol = mix(uBg, uMid, 0.35 + 0.3 * mist);
  float canvasAlpha = 0.0;

  // --- Living Breathing Painting Layer (when benchmark textures are bound) ---
  if (uHasArt > 0.5) {
    vec2 baseA = coverUv(uv, aspect, uAspA);
    float mixAB = smoothstep(0.0, 1.0, clamp(uArtMix, 0.0, 1.0));
    bool blendB = mixAB > 0.002;

    // Sample luminance once for organic 2.5D depth-relief respiration (skip uArtTexB when resting on plate A).
    vec3 rawMix = texture(uArtTexA, clamp(baseA, 0.002, 0.998)).rgb;
    vec2 baseB = baseA;
    if (blendB) {
      baseB = coverUv(uv, aspect, uAspB);
      vec3 rawB = texture(uArtTexB, clamp(baseB, 0.002, 0.998)).rgb;
      rawMix = mix(rawMix, rawB, mixAB);
    }
    float depth = clamp(0.28 + 0.72 * luma(rawMix), 0.0, 1.0);

    // Calm vertical ribcage inhalation + flowing vertical breath wave (zero lateral camera shake).
    float verticalWave = sin(uv.y * 5.2 - uTime * 0.88 + mist * 1.45) * 0.0046 * (0.45 + 0.55 * breath);
    float chestExpand = (uv.y - 0.54) * -0.016 * breath;
    vec2 ptrParallax = vec2(ptr.x * 0.008, ptr.y * 0.006) * depth;
    vec2 offset = vec2(0.0, verticalWave + chestExpand) * depth - ptrParallax;

    vec2 uvA = clamp(baseA + offset, 0.002, 0.998);
    // Subtle analog RGB chromatic breathing fringe (expands slightly on inhale for gritty void-vision depth).
    float chroma = (0.0014 + 0.0018 * breath + 0.0024 * dream) * (0.4 + 0.6 * edgeMask);
    vec3 colA = vec3(
      texture(uArtTexA, clamp(uvA + vec2(chroma, 0.0), 0.002, 0.998)).r,
      texture(uArtTexA, uvA).g,
      texture(uArtTexA, clamp(uvA - vec2(chroma, 0.0), 0.002, 0.998)).b
    );
    vec3 artCol = colA;
    if (blendB) {
      vec2 uvB = clamp(baseB + offset, 0.002, 0.998);
      vec3 colB = vec3(
        texture(uArtTexB, clamp(uvB + vec2(chroma, 0.0), 0.002, 0.998)).r,
        texture(uArtTexB, uvB).g,
        texture(uArtTexB, clamp(uvB - vec2(chroma, 0.0), 0.002, 0.998)).b
      );
      artCol = mix(colA, colB, mixAB);
    }

    // Ethereal mirrored double-exposure ghost echo gently breathing on inhale.
    vec2 echoUv = clamp(vec2(0.98 - uvA.x * 0.94, uvA.y + 0.008 * breath), 0.002, 0.998);
    vec3 echoCol = texture(uArtTexA, echoUv).rgb;
    float echoMask = (0.06 + 0.08 * breath) * smoothstep(0.12, 0.88, mist);
    artCol = mix(artCol, max(artCol, echoCol), echoMask);

    // Subtle persistent CRT raster + ordered 4x4 halftone tooth so the painting feels raw, tactile, never sterile.
    float bayerTooth = bayer4(gl_FragCoord.xy);
    float scanline = 0.965 + 0.035 * cos(gl_FragCoord.y * PI * 0.65);
    artCol *= scanline;
    artCol = mix(artCol, artCol * (0.86 + 0.24 * step(bayerTooth, luma(artCol))), 0.14 + 0.18 * dream);

    // Soft internal bioluminescent pulse + Picardy Third candle warmth.
    float lum = luma(artCol);
    vec3 warmTint = mix(uAccent, vec3(0.98, 0.68, 0.78), picardy * 0.45);
    artCol += warmTint * spow(lum, 2.0) * (0.11 + 0.15 * breath + 0.09 * pulse);

    // In Parchment / Angelcore light mode, wash the painting strongly toward pale vellum
    // so dark foreground ink and accents always preserve WCAG AA readability.
    vec3 lightWash = mix(uBg, artCol * 0.42 + vec3(0.58, 0.56, 0.62), 0.24);
    canvasCol = mix(artCol * 0.86 + uBg * 0.14, lightWash, isLight);
    canvasAlpha = 0.96;
  }

  // --- Vertical Jacob's Ladder Light Pulse & Pointer Moonlight Halo ---
  float columnX = 0.52 - 0.04 * ptr.x + 0.12 * sin(scroll * PI);
  float dx = (uv.x - columnX) * aspect;
  float shaft = exp(-(dx * dx) / 0.095) * smoothstep(1.06, 0.06, uv.y);
  float rungs = 0.76 + 0.24 * sin((uv.y * 14.0 - uTime * 0.34 - scroll * 4.5) * PI);
  float ladderGlow = shaft * rungs * (0.16 + 0.16 * breath + 0.12 * pulse);

  // Screen-aligned pointer moonlight bloom (normalized [-1, 1] with +Y downward matching UV +Y).
  vec2 ptrUv = vec2(0.5 + ptr.x * 0.46, 0.5 + ptr.y * 0.46);
  float halo = exp(-dot(uv - ptrUv, uv - ptrUv) * 6.0) * (0.14 + 0.08 * pulse);

  vec3 auraColor = mix(uAccent, uPrism, 0.42 + 0.35 * picardy);
  vec3 vaporColor = mix(vec3(0.38, 0.28, 0.62), vec3(0.78, 0.72, 0.92), mistB * 0.65 + 0.2 * picardy);
  float mistGlow = veilMist * (0.065 + 0.045 * breath + 0.03 * sin(scroll * TAU));
  canvasCol += auraColor * (ladderGlow * 0.36 + halo * 0.45) * mix(1.0, 0.42, isLight);
  canvasCol += vaporColor * mistGlow * mix(1.0, 0.25, isLight);
  canvasCol += vec3(0.92, 0.90, 0.98) * starSpark * (0.28 + 0.18 * breath) * mix(1.0, 0.2, isLight);

  // --- Twilight Veil Pole: Luminous Amethyst Starlight Mist + Subtle 6fps 4x4 Pixel Glint (Zero Rainbow) ---
  if (dream > 0.005) {
    vec2 q = p - vec2(0.05 * ptr.x, -0.05 * ptr.y);
    float r = length(q);
    vec2 swirled = rot2(0.18 * sin(uTime * 0.12) + r * 0.16) * q;
    float n = clamp(0.5 + 0.5 * fbm2(swirled * 1.45 + vec2(uTime * 0.035, -uTime * 0.045)), 0.0, 1.0);

    float stepTime = floor(uTime * 6.0) / 6.0;
    float bayer = bayer4(gl_FragCoord.xy + vec2(stepTime * 8.0, 0.0));
    float ditherGlint = step(bayer, edgeMask * (0.28 + 0.16 * breath));

    vec3 violetVeil = mix(vec3(0.28, 0.18, 0.54), vec3(0.76, 0.68, 0.98), n * 0.68 + 0.18 * breath);
    float lift = (0.055 + 0.045 * breath) * (0.45 + 0.55 * n);
    vec3 veiledCol = canvasCol + violetVeil * (0.14 + 0.11 * ditherGlint) + vec3(lift * 0.92, lift * 0.84, lift * 1.16);

    canvasCol = mix(canvasCol, clamp(veiledCol, 0.0, 1.0), dream);
    canvasAlpha = max(canvasAlpha, dream * (0.18 + 0.14 * ditherGlint));
  }

  // Soft poetic vignette framing so inner artwork glows from within.
  float vig = smoothstep(1.38, 0.35, length(p * vec2(0.62, 0.78)));
  canvasCol *= mix(0.76 + 0.24 * vig, 0.92 + 0.08 * vig, isLight);

  // Subtle organic paper/film micro-grain.
  float grain = (hash21(floor(uv * uRes)) - 0.5) * 0.015;
  canvasCol = clamp(canvasCol + grain, 0.0, 1.0);

  float finalAlpha = uHasArt > 0.5
    ? canvasAlpha
    : clamp(mist * 0.22 * edgeMask + ladderGlow * 0.34 + halo * 0.58 + dream * 0.26, 0.0, 0.55);

  fragColor = vec4(canvasCol * finalAlpha, finalAlpha);
}
`;

  function stripGlslComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  }

  function extractFirstArgument(text: string, openParenIndex: number): string {
    let depth = 0;
    let arg = "";
    for (let i = openParenIndex + 1; i < text.length; i++) {
      const ch = text[i];
      if (ch === "(") {
        depth += 1;
        arg += ch;
      } else if (ch === ")") {
        if (depth === 0) break;
        depth -= 1;
        arg += ch;
      } else if (ch === "," && depth === 0) {
        break;
      } else if (ch !== undefined) {
        arg += ch;
      }
    }
    return arg.trim();
  }

  function isSafePowBase(baseExpr: string): boolean {
    if (baseExpr.length === 0) return false;
    if (/^(?:max|abs|clamp|smoothstep)\s*\(/.test(baseExpr)) return true;
    if (/^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(baseExpr)) {
      return Number(baseExpr) > 0;
    }
    return false;
  }

  /**
   * Validates GLSL shader source for balanced syntax, presence of main(),
   * absence of camera-shake weave uniforms, and safe pow() base usage.
   */
  export function validateGlslSource(source: string): ValidationResult {
    const errors: string[] = [];
    if (!source || source.trim().length === 0) {
      return { valid: false, errors: ["Shader source is empty."] };
    }

    const cleaned = stripGlslComments(source);

    let braceBalance = 0;
    let parenBalance = 0;
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (ch === "{") braceBalance += 1;
      else if (ch === "}") braceBalance -= 1;
      else if (ch === "(") parenBalance += 1;
      else if (ch === ")") parenBalance -= 1;

      if (braceBalance < 0) {
        errors.push("Unbalanced closing brace '}' in GLSL source.");
        break;
      }
      if (parenBalance < 0) {
        errors.push("Unbalanced closing parenthesis ')' in GLSL source.");
        break;
      }
    }
    if (braceBalance > 0) errors.push("Unbalanced opening brace '{' in GLSL source.");
    if (parenBalance > 0) errors.push("Unbalanced opening parenthesis '(' in GLSL source.");

    if (!/\bvoid\s+main\s*\(\s*(?:void)?\s*\)/.test(cleaned)) {
      errors.push("Missing 'void main()' entry point in GLSL source.");
    }

    if (/\buWeave\b/i.test(cleaned) || /\buniform\s+\w+\s+u?weave\b/i.test(cleaned)) {
      errors.push("Forbidden camera-shake uniform (uWeave) detected; weave must remain strictly 0.");
    }

    const powPattern = /\bpow\s*\(/g;
    let match: RegExpExecArray | null = powPattern.exec(cleaned);
    while (match !== null) {
      const openIdx = cleaned.indexOf("(", match.index);
      const firstArg = extractFirstArgument(cleaned, openIdx);
      if (!isSafePowBase(firstArg)) {
        errors.push(
          `Potentially unsafe negative-base pow() argument: "${firstArg}". Use spow() or guard with max/abs/clamp.`,
        );
      }
      match = powPattern.exec(cleaned);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Computes Dennis's non-locking polymetric breathing envelope [0, 1] and subtle heartbeat pulse [0, 1]:
   * - 0.07 Hz Macro Oceanic Tide (asymmetric 40% inhale / 60% cathedral exhale)
   * - 0.158 Hz Primary Resting Respiration (Tsukushi 76 BPM 2-bar breath)
   * - 0.246 Hz Counterpoint Breath (Donnie Darko 118 BPM 2-bar breath)
   * - 0.633 Hz Gentle Heartbeat Luminescence (never strobing)
   */
  export function computeLivingPulse(timeSec: number): {
    readonly breath: number;
    readonly pulse: number;
  } {
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const tidePhase = t * 0.44; // ~0.07 Hz
    const tide = 0.5 + 0.5 * Math.sin(tidePhase - 0.35 * Math.cos(tidePhase));
    const rest = 0.5 + 0.5 * Math.sin(t * 0.993 - 0.28 * Math.cos(t * 0.993)); // 0.158 Hz
    const counter = 0.5 + 0.5 * Math.sin(t * 1.546); // 0.246 Hz
    const breath = Math.max(0, Math.min(1, tide * 0.45 + rest * 0.4 + counter * 0.15));

    const beatCos = Math.max(0, Math.cos(Math.PI * t * 0.633));
    const pulse = beatCos * beatCos * beatCos * beatCos * beatCos * beatCos;
    return { breath, pulse };
  }

  /**
   * Creates a PixiJS v8 full-viewport living painting shader Mesh backed by pre-allocated
   * Float32Array uniforms for zero per-frame heap allocations.
   */
  export function createAtmosphereQuad(
    width: number,
    height: number,
    initialPalette: Atmosphere.ShaderPalette,
  ): AtmosphereQuad {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);

    const geometry = new MeshGeometry({
      positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });

    const uRes = new Float32Array([safeWidth, safeHeight]);
    const uPointer = new Float32Array([0, 0]);
    const uBg = new Float32Array([initialPalette.bg[0], initialPalette.bg[1], initialPalette.bg[2]]);
    const uMid = new Float32Array([initialPalette.mid[0], initialPalette.mid[1], initialPalette.mid[2]]);
    const uAccent = new Float32Array([
      initialPalette.accent[0],
      initialPalette.accent[1],
      initialPalette.accent[2],
    ]);
    const uPrism = new Float32Array([
      initialPalette.prism[0],
      initialPalette.prism[1],
      initialPalette.prism[2],
    ]);

    const uniformGroup = new UniformGroup<AtmosphereUniformSpec>({
      uTime: { value: 0, type: "f32" },
      uRes: { value: uRes, type: "vec2<f32>" },
      uScroll: { value: 0, type: "f32" },
      uPointer: { value: uPointer, type: "vec2<f32>" },
      uDreamMix: { value: initialPalette.dreamcoreMix, type: "f32" },
      uBreath: { value: 0.5, type: "f32" },
      uPulse: { value: 0, type: "f32" },
      uHasArt: { value: 0, type: "f32" },
      uArtMix: { value: 0, type: "f32" },
      uAspA: { value: 1.6, type: "f32" },
      uAspB: { value: 1.6, type: "f32" },
      uBg: { value: uBg, type: "vec3<f32>" },
      uMid: { value: uMid, type: "vec3<f32>" },
      uAccent: { value: uAccent, type: "vec3<f32>" },
      uPrism: { value: uPrism, type: "vec3<f32>" },
    });

    const shader = Shader.from({
      gl: {
        vertex: VERTEX_SOURCE,
        fragment: FRAGMENT_SOURCE,
        name: "loska-living-organism",
      },
      resources: {
        atmosphereUniforms: uniformGroup,
        uArtTexA: Texture.WHITE.source,
        uArtTexB: Texture.WHITE.source,
      },
    });

    const mesh = new Mesh<MeshGeometry, Shader>({
      geometry,
      shader,
      texture: Texture.WHITE,
      label: "atmosphere-quad",
    });
    mesh.scale.set(safeWidth, safeHeight);

    let boundSrcA: TextureSource = Texture.WHITE.source;
    let boundSrcB: TextureSource = Texture.WHITE.source;

    return {
      mesh,
      uniformGroup,
      resize(nextWidth: number, nextHeight: number) {
        const w = Math.max(1, nextWidth);
        const h = Math.max(1, nextHeight);
        mesh.scale.set(w, h);
        uRes[0] = w;
        uRes[1] = h;
      },
      setArtTextures(texA: Texture | null, texB: Texture | null) {
        const nextA = texA ? texA.source : Texture.WHITE.source;
        const nextB = texB ? texB.source : nextA;
        const res = shader.resources as Record<string, unknown>;
        if (nextA !== boundSrcA) {
          res.uArtTexA = nextA;
          boundSrcA = nextA;
        }
        if (nextB !== boundSrcB) {
          res.uArtTexB = nextB;
          boundSrcB = nextB;
        }
      },
      update(params: AtmosphereUpdateParams) {
        uniformGroup.uniforms.uTime = params.time;
        uniformGroup.uniforms.uScroll = params.scroll;
        uniformGroup.uniforms.uDreamMix = params.dreamMix;
        uniformGroup.uniforms.uBreath = params.breath;
        uniformGroup.uniforms.uPulse = params.pulse;
        if (typeof params.hasArt === "number") uniformGroup.uniforms.uHasArt = params.hasArt;
        if (typeof params.artMix === "number") uniformGroup.uniforms.uArtMix = params.artMix;
        if (typeof params.aspA === "number") uniformGroup.uniforms.uAspA = params.aspA;
        if (typeof params.aspB === "number") uniformGroup.uniforms.uAspB = params.aspB;
        uPointer[0] = params.pointerX;
        uPointer[1] = params.pointerY;
        uBg[0] = params.bg[0];
        uBg[1] = params.bg[1];
        uBg[2] = params.bg[2];
        uMid[0] = params.mid[0];
        uMid[1] = params.mid[1];
        uMid[2] = params.mid[2];
        uAccent[0] = params.accent[0];
        uAccent[1] = params.accent[1];
        uAccent[2] = params.accent[2];
        uPrism[0] = params.prism[0];
        uPrism[1] = params.prism[1];
        uPrism[2] = params.prism[2];
      },
      destroy() {
        mesh.destroy({ texture: false, textureSource: false });
        shader.destroy(true);
        geometry.destroy(true);
      },
    };
  }
}
