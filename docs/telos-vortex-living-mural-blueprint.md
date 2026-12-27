# Living Mural Video-Essay Blueprint: Extrapolating `loska` v1 into Telos + Vortex

This document distills every architectural, optical, typographic, curatorial, and rendering lesson learned by transforming `loska` v1 (`83e1cda`) from a vertical scrolling painting into a deterministic 78-second, 6-Act, 1920x1080 24fps living film (`artifacts/loska-living-film.mp4`) in branch `feat/living-movie`.

---

## 1. First-Principles Architecture: Shape Telos After the Hybrid Engine (Not Vice Versa)

A key discovery from this prototype is that **fighting PixiJS to emulate HTML/CSS typography, multi-stop radial feathering, and blend modes is the wrong abstraction.** The entire `loska` movie engine (`LivingFilmSpec.ts` + `MovieEngine.ts` + `movie.css` + `render-movie.ts`) is ~1,500 lines, yet produces markedly stronger visual cohesion than a 15,000-line PixiJS-only layer stack because it lets **each half of the Chromium GPU compositor do what it does best**:

1. **WebGL2 / PixiJS (`Shaders.ts` + `Motifs.ts`)** owns ONLY continuous GPU physics: dual-texture backdrop crossfades (`uArtTexA -> uArtTexB`), 2.5D vertical chest respiration, chromatic breathing fringe, FBM mist vapor, twinkling micro-stars, `168` living particles, rain ripples, autonomous blinking eyes, and Act-transition shooting stars.
2. **Un-isolated HTML/CSS + `ImageDecoder` Canvas** stacked directly above the WebGL2 canvas (strictly NO `z-index` stacking-context isolation on the wrapper, so `mix-blend-mode: lighten` and `mix-blend-mode: screen` composite directly against the WebGL2 backdrop pixels on the GPU!) owns EVERY feathered secondary plate (`--mask-soft`: `ellipse 48% 48% ... transparent 88%` so `alpha` hits `0` well inside the 50% edge, making rectangular border clipping mathematically impossible), EVERY deterministic 6fps animated WebP sprite (`ImageDecoder`), EVERY SVG spline/spiral, and ALL 5 registers of crisp typography.

### Shifting Verticality (Y) -> 4D Time Axis (t)

A spatial webpage relies on reader scroll speed to reveal layers. A video essay replaces `scrollY` with continuous cinema time `t` inside a locked 16:9 viewport:

1. **Zero Hard Cuts Between Worlds:** Adjacent Acts overlap across a `2.6s-3.0s` dual-texture GPU shader crossfade (`uArtMix` sampling `uArtTexA -> uArtTexB`). Backdrops dissolve directly into each other (e.g., monolith portal -> Eden light shaft -> cathedral peaks -> thorny forest -> twilight desert -> storm ocean) while a single continuous atmosphere breathes underneath.
2. **Staggered Temporal Choreography (Wave In, Hold, Wave Out):** Never pop an entire collage onto the screen on frame 0 of an Act. Each Act breathes in three overlapping waves:
   - *Wave 1 (`+0.0s .. +1.2s`):* Backdrop crossfade + primary focal anchor plate + background book-curtain veil + vertical manifesto.
   - *Wave 2 (`+1.2s .. +4.5s`):* Secondary depth plates drifting along gentle parallax vectors (`driftX`, `driftY`, `scaleStart -> scaleEnd`) + animated 6fps sprites + foreground thesis typewriter reveal.
   - *Wave 3 (`+4.5s .. end`):* Supporting commentary, epigraphs, and subtle closing symbols emerging as earlier prose dissolves cleanly out so the frame stays rich without turning into unreadable clutter.
3. **Deterministic Frame-Stepped Time (`seek(t)`):** Every layer (WebGL2 uniforms, polymetric breath, particle positions, shooting stars, CSS/DOM plate transforms, typewriter character slices, and animated WebP sprite frames) is a pure function of `t` (with fixed `dt = 1 / fps`), guaranteeing bit-identical 24fps offline cinema renders with zero frame drops.

---

## 2. Concrete Gaps Between `loska` Movie Engine and Current Telos + Vortex

Audit of `/home/dennis/work/telos` (`app/src/shared/vortex/`, `app/src/vortex/`, `app/src/server/lib/vortex/`, `app/src/server/lib/ai/vortexDirection.ts`, `docs/vortex/visual-rubric.md`) against what `loska` needed to produce the living-mural aesthetic:

| Capability | Current Telos + Vortex State | What `loska` Proved Is Needed | Target Telos Files |
| --- | --- | --- | --- |
| **Multi-plate radial-mist compositing** | `Art.ts` (`ArtDeck`) renders one full-bleed slide at a time (`A -> B` Ken Burns). No secondary feathered painting layers. | A first-class `PlateLayer` supporting 4 to 8 simultaneous secondary plates per Act with 4 optical modes: `mist` (elliptical radial-alpha mask), `xerox` (high-contrast grayscale engraving screen blend), `screen` (additive luminescence), and `portrait` (soft central vignette), each with `(xPct, yPct, widthPct, opacity, zIndex, enterS, exitS, driftX, driftY, scaleStart, scaleEnd)`. | `app/src/shared/vortex/plan-contract.ts`, `app/src/vortex/engine/PlateLayer.ts`, `app/src/vortex/compiler.ts` |
| **5-register spatial typography** | `DialogueClip` enforces one centered subtitle lane; `CollageLayer` `ProseWashPlacement` supports only static single-font serif `Text`. | A `VoiceLayer` supporting 6 distinct simultaneous registers: `book-curtain` (translucent upright & 180-deg inverted literary washes in white/black ink), `vertical-manifesto` (90-deg vertical edge lines), `scatter-letters` (individual displaced glyphs), `free-ink` (tilted serif/hand/mono notes with zero card templates), `epigraph` (dashed-border cited quotes), and zero-CLS `typewriter` (live character-by-character thesis reveals synced to speech beats). | `app/src/shared/vortex/plan-contract.ts`, `app/src/vortex/engine/VoiceLayer.ts`, `app/src/vortex/engine/Typography.ts` |
| **Deterministic animated WebP sprites** | `GifLayer.ts` caps at `maxGifs = 2` on hardcoded anchors and loads only `.gif` (`GifSprite`). | Decode animated transparent `.webp` (and `.gif`) sprites via `window.ImageDecoder` into cached `ImageBitmap[]` frames, stepping deterministically via `Math.floor(t * stepFps) % frameCount` (6fps sprites divide 24fps cinema cleanly at 4 frames/step) at arbitrary asymmetric coordinates with subtle vertical bob and tilt. | `app/src/vortex/engine/CollageLayer.ts`, `app/src/vortex/engine/GifLayer.ts`, `app/public/vortex/` |
| **Living-organism shader + shooting stars** | Existing shaders focus on single-act themes (`cosmic-abyss`, `webcore-dither-dream`) without polymetric breath or Act-transition shooting stars. | Add a `living-mural-breath` shader archetype + motif layer: triple-period polymetric breath (`14.3s / 6.32s / 4.07s`), luminance-derived 2.5D vertical ribcage wave, mirrored inhale echo, counter-drifting mist vapor, twinkling micro-stars, autonomous gaze-drifting blinking eyes, and pooled shooting stars firing on Act handovers (preserving `weave: 0`). | `app/src/vortex/engine/archetypes/`, `app/src/vortex/engine/Particles.ts`, `app/src/shared/vortex/archetypes.ts` |
| **Headless Linux GPU WebGL2 reliability** | `chromium.ts` forces `--use-angle=vulkan --enable-features=Vulkan`. On dual-GPU Linux (`flux`), Vulkan triggered `WEBGL_CONTEXT_LOST` on custom GLSL ES 3.00 shaders, silently producing black backdrops! | Switch headless Linux ANGLE backend to `--use-gl=angle --use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist` (verified on `AMD Radeon 8060S`, 0 errors, ~13 fps for 1080p frames) with Vulkan fallback probe, AND hard-fail renders on any `gl.isContextLost()` or WebGL `console.error`. | `app/src/server/lib/vortex/chromium.ts`, `app/src/server/lib/media/vortexWorker.ts` |
| **Unified cohesive AI art style** | Built-in `void` generates general dark watercolor backdrops; secondary plates lacked one cohesive accent vocabulary. | Add a dedicated `void_galaxy_chalk` Image Style in Telos (`void_vision_v4_000003250@0.45`, `ghibli_z_image_turbo@0.28`, `Zimage_pencil_sketch@0.22` + white-graphite orbital arcs / midnight-indigo / bruised plum / warm smoky gold watercolor `hint`) paired alongside monochrome Art-Attack public-domain engravings (`xerox`) and dramatic full-bleed landscapes. | `app/src/server/db/imageStylesSeed.json` |
| **Whole-film editorial invariants** | `validateFilmPlan` checks schema bounds only; nothing prevents repeating paintings, sprites, or quotes across acts. | Enforce whole-film deduplication in `validateFilmPlan`: zero duplicate painting stems, zero duplicate decorative sprites/GIFs, zero duplicate book-curtain quotes, zero U+2014 em-dashes, and bounded concurrent foreground text density. | `app/src/shared/vortex/plan-contract.ts` |
| **LLM Director + VLM Judge Rubric** | `vortexDirection.ts` only offers `classical_editorial` and `luna_darko_dreamcore`; `visual-rubric.md` penalizes translucent ghost text and varied text layouts. | Add opt-in `artDirectionPreset: "living_mural_essay"` to `vortexDirection.ts` (mapping WhisperX script acts to 1 landscape backdrop + 4-7 mixed Art-Attack/`void_galaxy_chalk` radial-mist plates + 4-6 unique sprites + 5-register typography + thesis typewriters aligned to spoken cues) and a matching rubric section in `docs/vortex/visual-rubric.md` that distinguishes translucent atmospheric marginalia from legible foreground thesis voices. | `app/src/shared/vortex/artDirection.ts`, `app/src/server/lib/ai/vortexDirection.ts`, `docs/vortex/visual-rubric.md`, `app/src/server/lib/production/visualAudit.ts` |

---

## 3. Hard-Won Aesthetic Curation Rules (Bake into Director Prompts & Rubric)

These are the exact editorial decisions refined across the `loska` iterations that prevent visual soup:

1. **Three-Tier Visual Material Balance per Act:**
   - *Tier 1 (Ground):* 1 wide atmospheric landscape or classical painting (`100%` bleed, calm horizon, dark nocturnal grading) driven by GPU respiration.
   - *Tier 2 (Midground Plates):* 2-3 monochrome museum engravings (`xerox` blend, `0.30-0.44` opacity, e.g. Dore, Durer, Martin, Rembrandt via Art-Attack) + 3-4 unified `void_galaxy_chalk` custom AI paintings (`mist` / `screen` blend, `0.54-0.68` opacity). Never drop hard rectangular or circular cutouts onto the scene.
   - *Tier 3 (Living Accents):* 4-6 unique, non-repeating transparent animated sprites (6fps stepped) placed asymmetrically in negative space, never mirrored left-right.
2. **Typography Hierarchy Without Cards:**
   - Never repeat identical card layouts across Acts.
   - Separate **background atmosphere** (low-opacity `0.26-0.48` book curtains, upside-down whispers, vertical edge manifestos, scattered single letters) from **foreground essay voice** (`0.72-0.86` opacity, crisp dark halo for white ink or soft moonlight halo for black ink, 1-2 thesis typewriters per Act timed to spoken emphasis).
   - Keep central focal artwork (faces, knights, portals, galaxy eyes, hourglasses) unobstructed by dense prose blocks.
3. **Cohesion & Restraint Guardrails:**
   - Zero psychedelic rainbow overlays; keep twilight accents restrained to midnight indigo, amethyst/plum, tarnished silver, and warm smoky gold.
   - Match the author's tone: reflective, grounded, first-person or poetic observation rather than imperative lecturing.
   - Zero repeated assets, zero witch-hat/occult/drug cliches, zero anatomical AI artifacts.

---

## 4. Recommended Phased Telos Implementation Epic

When ready to bake this into `pelenloth/telos`, split cleanly into 4 vertical-slice GitHub issues:

1. **Issue 1 - Vortex GPU & Multi-Plate Compositor:** Fix Linux headless GPU WebGL2 (`gl-egl` + hard-fail on context loss) in `chromium.ts`/`vortexWorker.ts`; add `PlateLayer.ts` (`mist`/`xerox`/`screen`/`portrait` + temporal drift envelopes) and `ImageDecoder` stepped animated WebP support in `CollageLayer.ts`.
2. **Issue 2 - 5-Register Voice Layer, Living Breath Shader & Plan Guardrails:** Add `VoiceLayer.ts` (including zero-CLS `typewriter`, `book-curtain`, `vertical-manifesto`, `scatter-letters`, `free-ink`), add the `living-mural-breath` shader + shooting-star motif layer, and enforce whole-film zero-duplicate invariants in `plan-contract.ts`.
3. **Issue 3 - Telos `void_galaxy_chalk` Style, `living_mural_essay` Director & Rubric:** Seed `void_galaxy_chalk` in `imageStylesSeed.json`; add `artDirectionPreset: "living_mural_essay"` to `vortexDirection.ts` (integrating WhisperX act/beat timing + Art-Attack classic engravings + non-repeating sprite selection); add the `living_mural_essay` profile to `docs/vortex/visual-rubric.md` and Visual Audit / Film Review.
4. **Issue 4 - End-to-End Voice-to-Video Essay Production Proof:** Render a full spoken Telos video essay in `living_mural_essay` mode, inspect via `scripts/inspect-rendition.ts` + Film Review v3, and tune pacing/contrast thresholds from real footage.
