import { Mesh, MeshGeometry, Shader, Texture, UniformGroup } from "pixi.js";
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
    uBg: { value: Float32Array; type: "vec3<f32>" };
    uMid: { value: Float32Array; type: "vec3<f32>" };
    uAccent: { value: Float32Array; type: "vec3<f32>" };
    uPrism: { value: Float32Array; type: "vec3<f32>" };
  }

  export interface AtmosphereQuad {
    readonly mesh: Mesh<MeshGeometry, Shader>;
    readonly uniformGroup: UniformGroup<AtmosphereUniformSpec>;
    resize(width: number, height: number): void;
    update(params: AtmosphereUpdateParams): void;
    destroy(): void;
  }

  /**
   * PixiJS v8 compatible GLSL ES 3.00 vertex shader for the full-viewport atmosphere quad.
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
   * Original dual-pole GLSL ES 3.00 fragment shader:
   * - Pole A (uDreamMix = 0): Sacred Chiaroscuro void with fbm mist, vignette, and Jacob's Ladder light column.
   * - Pole B (uDreamMix = 1): Looking-Glass Dreamcore cobalt/indigo portal swirl, iridescent prism caustics,
   *   and subtle stepped scan-shimmer with strict center reading-corridor calm.
   * Zero synthetic camera shake (strict weave = 0 invariant).
   */
  export const FRAGMENT_SOURCE = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUV;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uRes;
uniform float uScroll;
uniform vec2 uPointer;
uniform float uDreamMix;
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

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 ga = hash22(i) * 2.0 - 1.0;
  vec2 gb = hash22(i + vec2(1.0, 0.0)) * 2.0 - 1.0;
  vec2 gc = hash22(i + vec2(0.0, 1.0)) * 2.0 - 1.0;
  vec2 gd = hash22(i + vec2(1.0, 1.0)) * 2.0 - 1.0;
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  return va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd);
}

float fbm4(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rotMat = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * gnoise(p);
    p = rotMat * p * 2.02 + vec2(13.7, 9.2);
    amp *= 0.5;
  }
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

void main() {
  vec2 uv = vUV;
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = vec2((uv.x * 2.0 - 1.0) * aspect, 1.0 - uv.y * 2.0);
  vec2 ptr = clamp(uPointer, -1.0, 1.0);
  float scroll = clamp(uScroll, 0.0, 1.0);
  float dream = clamp(uDreamMix, 0.0, 1.0);

  // Detect light vs dark ground from uBg so both Night and Parchment preserve >= 7:1 text contrast.
  float isLight = smoothstep(0.45, 0.65, luma(uBg));

  // Center reading corridor mask: 0 in the sanctuary column, 1 toward outer margins.
  float edgeX = abs(uv.x - 0.5) * 2.0;
  float marginWeight = smoothstep(0.22, 0.84, edgeX);
  float centerCalm = 1.0 - marginWeight;

  // --- Pole A: Sacred Chiaroscuro ---
  vec2 mistCoord = p * vec2(0.85, 1.1) + vec2(uTime * 0.018 - ptr.x * 0.04, scroll * 0.65 - uTime * 0.012);
  float mistA = fbm4(mistCoord);
  float mistB = fbm4(mistCoord * 1.7 - vec2(uTime * 0.014, scroll * 0.35));
  float mistField = clamp(0.5 + 0.5 * (mistA * 0.65 + mistB * 0.35), 0.0, 1.0);

  // Subtle vertical atmospheric gradient from ground to midtone.
  float verticalTone = smoothstep(1.05, -0.05, uv.y) * (0.28 + 0.24 * scroll);
  vec3 chiaroscuro = mix(uBg, uMid, clamp(verticalTone * 0.45 + mistField * (0.14 + 0.22 * marginWeight), 0.0, 0.55));

  // Luminous vertical Jacob's Ladder column near center-right horizon, warming with ascent.
  float columnX = 0.74 - 0.025 * ptr.x;
  float dx = (uv.x - columnX) * aspect;
  float columnWidth = mix(0.22, 0.36, smoothstep(0.0, 1.0, 1.0 - uv.y));
  float columnCore = exp(-(dx * dx) / max(columnWidth * columnWidth * 0.14, 1e-4));
  float columnHalo = exp(-(dx * dx) / max(columnWidth * columnWidth * 0.95, 1e-4));
  float horizonRise = smoothstep(1.02, 0.18 - 0.15 * scroll, uv.y);
  float ascentWarmth = 0.36 + 0.64 * scroll;
  float rungs = 0.84 + 0.16 * sin((uv.y * 18.0 - scroll * 6.0 - uTime * 0.18) * PI);
  float breath = 0.92 + 0.08 * sin(uTime * 0.55 + scroll * 3.0);
  float ladderEnergy = (columnCore * 0.52 + columnHalo * 0.28) * horizonRise * ascentWarmth * rungs * breath;
  // Keep ladder glow graceful inside the center corridor.
  ladderEnergy *= mix(0.28, 1.0, marginWeight);

  vec3 ladderTint = mix(uAccent, mix(uAccent, vec3(1.0, 0.96, 0.86), 0.35), scroll);
  if (isLight < 0.5) {
    chiaroscuro += ladderTint * ladderEnergy * 0.42;
  } else {
    chiaroscuro = mix(chiaroscuro, mix(uBg, ladderTint, 0.32), clamp(ladderEnergy * 0.55, 0.0, 0.34));
  }

  // Quiet outer vignette framing the typography without encroaching on center contrast.
  float vigDist = length(vec2((uv.x - 0.5) * 1.35, (uv.y - 0.5) * 1.15));
  float vignette = smoothstep(0.45, 1.28, vigDist);
  vec3 vigTarget = mix(uBg * 0.52, uMid * 0.92, isLight);
  chiaroscuro = mix(chiaroscuro, vigTarget, vignette * mix(0.42, 0.24, isLight));

  // --- Pole B: Looking-Glass Dreamcore ---
  // Double-exposure cobalt/indigo portal swirl confined primarily to outer margins.
  vec2 portalCenter = vec2(0.06 * ptr.x, -0.05 * ptr.y + (scroll - 0.5) * 0.14);
  vec2 q = p - portalCenter;
  float r = length(q);
  float ang = satan(q.y, q.x);
  float swirlAngle = ang + 0.42 * r - uTime * 0.09 + scroll * 0.8;
  vec2 swirled = rot2(0.32 * sin(uTime * 0.12) + r * 0.24) * q;
  float portalNoise = fbm4(swirled * 1.85 + vec2(uTime * 0.04, -uTime * 0.03));
  float echoNoise = fbm4(rot2(-0.55) * swirled * 1.45 + vec2(-uTime * 0.035, scroll * 0.5));
  float portalRing = exp(-spow(abs(r - (0.92 + 0.08 * sin(uTime * 0.35))), 1.7) * 5.2);

  // Delicate iridescent prism caustics orbiting the outer margins.
  float causticPhase = portalNoise * 1.4 + echoNoise * 0.9 + swirlAngle * 0.32 - uTime * 0.06;
  vec3 prismSpectrum = 0.5 + 0.5 * cos(TAU * (causticPhase + vec3(0.0, 0.33, 0.67)));
  vec3 iridescent = mix(uPrism, mix(uAccent, prismSpectrum, 0.45), 0.55);
  float causticRibbon = smoothstep(0.08, 0.68, abs(sin(causticPhase * PI))) * (0.45 + 0.55 * portalRing);

  vec3 dreamCol = mix(uBg, uMid, clamp(0.18 + 0.44 * (0.5 + 0.5 * portalNoise) * marginWeight, 0.0, 0.62));
  float doubleExposure = smoothstep(-0.22, 0.46, echoNoise) * marginWeight;
  dreamCol = mix(dreamCol, mix(uMid, uAccent, 0.42), doubleExposure * mix(0.28, 0.18, isLight));

  float causticStrength = causticRibbon * marginWeight * mix(0.26, 0.16, isLight);
  if (isLight < 0.5) {
    dreamCol += iridescent * causticStrength;
    dreamCol += uPrism * portalRing * marginWeight * 0.14;
  } else {
    dreamCol = mix(dreamCol, mix(uBg, iridescent, 0.48), clamp(causticStrength * 1.25, 0.0, 0.28));
  }

  // Faint stepped 6fps scan-shimmer in outer margins only so foreground copy remains crisp.
  float stepTime = floor(uTime * 6.0) / 6.0;
  float scanWave = 0.986 + 0.014 * cos(uv.y * uRes.y * 0.95 + stepTime * 3.14159);
  dreamCol *= mix(1.0, scanWave, marginWeight * 0.85);

  // Calm sanctuary clamp in the central reading corridor.
  vec3 sanctuaryTarget = mix(uBg, mix(uBg, uMid, 0.16), 0.35);
  dreamCol = mix(dreamCol, sanctuaryTarget, centerCalm * mix(0.76, 0.84, isLight));

  // Blend Sacred Chiaroscuro and Looking-Glass Dreamcore smoothly.
  vec3 color = mix(chiaroscuro, dreamCol, dream);

  // Subtle filmic micro-grain to eliminate 8-bit gradient banding.
  float grain = (hash21(floor(uv * uRes)) - 0.5) * 0.012;
  color = clamp(color + grain, 0.0, 1.0);

  fragColor = vec4(color, 1.0);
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
    if (braceBalance > 0) {
      errors.push("Unbalanced opening brace '{' in GLSL source.");
    }
    if (parenBalance > 0) {
      errors.push("Unbalanced opening parenthesis '(' in GLSL source.");
    }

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
        errors.push(`Potentially unsafe negative-base pow() argument: "${firstArg}". Use spow() or guard with max/abs/clamp.`);
      }
      match = powPattern.exec(cleaned);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Creates a PixiJS v8 full-viewport shader Mesh backed by pre-allocated Float32Array uniforms
   * for zero per-frame heap allocations.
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
      uBg: { value: uBg, type: "vec3<f32>" },
      uMid: { value: uMid, type: "vec3<f32>" },
      uAccent: { value: uAccent, type: "vec3<f32>" },
      uPrism: { value: uPrism, type: "vec3<f32>" },
    });

    const shader = Shader.from({
      gl: {
        vertex: VERTEX_SOURCE,
        fragment: FRAGMENT_SOURCE,
        name: "loska-atmosphere",
      },
      resources: {
        atmosphereUniforms: uniformGroup,
      },
    });

    const mesh = new Mesh<MeshGeometry, Shader>({
      geometry,
      shader,
      texture: Texture.WHITE,
      label: "atmosphere-quad",
    });
    mesh.scale.set(safeWidth, safeHeight);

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
      update(params: AtmosphereUpdateParams) {
        uniformGroup.uniforms.uTime = params.time;
        uniformGroup.uniforms.uScroll = params.scroll;
        uniformGroup.uniforms.uDreamMix = params.dreamMix;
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
