import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import path from "node:path";
import { LivingFilm } from "../../src/movie/LivingFilmSpec";
import { LOSKA_LIVING_FILM } from "../../src/movie/loskaFilmSpec";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("LivingFilm 4D time-axis movie spec and math", () => {
  test("LOSKA_LIVING_FILM enforces zero duplicate paintings, sprites, book veils, and zero em-dashes", () => {
    const report = LivingFilm.validateSpec(LOSKA_LIVING_FILM);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
    expect(LOSKA_LIVING_FILM.acts).toHaveLength(6);
    expect(LOSKA_LIVING_FILM.durationS).toBe(78);

    // Every referenced painting and sprite must exist on disk
    for (const act of LOSKA_LIVING_FILM.acts) {
      expect(existsSync(path.join(ROOT, "assets/paintings", `${act.backdropStem}.webp`))).toBe(true);
      for (const plate of act.plates) {
        expect(existsSync(path.join(ROOT, "assets/paintings", `${plate.stem}.webp`))).toBe(true);
      }
      for (const sprite of act.sprites) {
        expect(existsSync(path.join(ROOT, "assets", sprite.src))).toBe(true);
      }
    }
  });

  test("computeEnvelope produces smooth bounded [0, 1] fade-in/fade-out curves", () => {
    expect(LivingFilm.computeEnvelope(0, 5, 15).active).toBe(false);
    expect(LivingFilm.computeEnvelope(20, 5, 15).active).toBe(false);

    const mid = LivingFilm.computeEnvelope(10, 5, 15, 2, 2);
    expect(mid.active).toBe(true);
    expect(mid.alpha).toBeCloseTo(1, 5);
    expect(mid.progress).toBeCloseTo(0.5, 5);

    const entering = LivingFilm.computeEnvelope(6, 5, 15, 2, 2);
    expect(entering.alpha).toBeCloseTo(0.5, 5);
  });

  test("computeActBlend smoothly transitions between consecutive acts across crossfade boundaries", () => {
    const start = LivingFilm.computeActBlend(LOSKA_LIVING_FILM, 4);
    expect(start.actAIndex).toBe(0);
    expect(start.actBIndex).toBe(0);
    expect(start.mix).toBe(0);

    const boundary = LivingFilm.computeActBlend(LOSKA_LIVING_FILM, 13);
    expect(boundary.actAIndex).toBe(0);
    expect(boundary.actBIndex).toBe(1);
    expect(boundary.mix).toBeCloseTo(0.5, 5);

    const end = LivingFilm.computeActBlend(LOSKA_LIVING_FILM, 76);
    expect(end.actAIndex).toBe(5);
    expect(end.scrollProgress).toBeGreaterThan(0.95);
  });

  test("resolveTypewriterSlice reveals text deterministically with active cursor only mid-typing", () => {
    expect(LivingFilm.resolveTypewriterSlice("hello world", 1, 2, 6)).toEqual({
      visible: "",
      typing: false,
      done: false,
    });

    const mid = LivingFilm.resolveTypewriterSlice("hello world", 4, 2, 6);
    expect(mid.visible).toBe("hello");
    expect(mid.typing).toBe(true);
    expect(mid.done).toBe(false);

    expect(LivingFilm.resolveTypewriterSlice("hello world", 7, 2, 6)).toEqual({
      visible: "hello world",
      typing: false,
      done: true,
    });
  });
});
