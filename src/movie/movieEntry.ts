import { LOSKA_LIVING_FILM } from "./loskaFilmSpec";
import { MovieEngine } from "./MovieEngine";

declare global {
  interface Window {
    __LOSKA_MOVIE__?: MovieEngine.Handle;
  }
}

const root = document.getElementById("movie-stage");
if (root) {
  const params = new URLSearchParams(window.location.search);
  const isRenderMode = params.get("render") === "1";
  const handle = MovieEngine.mount(root, LOSKA_LIVING_FILM);
  window.__LOSKA_MOVIE__ = handle;

  if (!isRenderMode) {
    // Interactive preview mode: scale 1920x1080 cleanly into viewport and play in real time
    const fitToViewport = (): void => {
      const scale = Math.min(
        window.innerWidth / LOSKA_LIVING_FILM.width,
        window.innerHeight / LOSKA_LIVING_FILM.height,
      );
      root.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
    };
    fitToViewport();
    window.addEventListener("resize", fitToViewport);

    void handle.ready.then(() => {
      let playing = true;
      let cursorS = 0;
      let lastTs = performance.now();

      window.addEventListener("keydown", (e) => {
        if (e.code === "Space") {
          e.preventDefault();
          playing = !playing;
          lastTs = performance.now();
        }
      });

      const tick = (now: number): void => {
        const dt = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;
        if (playing) {
          cursorS = (cursorS + dt) % LOSKA_LIVING_FILM.durationS;
          handle.seek(cursorS);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
}
