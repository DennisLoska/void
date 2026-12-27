import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build as viteBuild } from "vite";
import { LOSKA_LIVING_FILM } from "../src/movie/loskaFilmSpec";

const ROOT = path.resolve(import.meta.dirname, "..");
const MOVIE_DIST = path.join(ROOT, "dist-movie");
const ARTIFACTS_DIR = path.join(ROOT, "artifacts");

const CHROMIUM_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
] as const;

interface CdpMessage {
  id?: number;
  method?: string;
  sessionId?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
}

function resolveChromium(): string {
  const fromEnv = process.env.LOSKA_CHROMIUM?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  for (const bin of ["chromium", "google-chrome", "chromium-browser"]) {
    const found = Bun.which(bin);
    if (found) return found;
  }
  throw new Error("No Chromium binary found.");
}

async function buildMovieBundle(): Promise<void> {
  mkdirSync(MOVIE_DIST, { recursive: true });
  await viteBuild({
    root: ROOT,
    logLevel: "warn",
    build: {
      outDir: MOVIE_DIST,
      emptyOutDir: true,
      target: "es2022",
      rollupOptions: {
        input: path.join(ROOT, "src/movie/movieEntry.ts"),
        output: {
          entryFileNames: "assets/movie-[hash].js",
          chunkFileNames: "assets/[name]-[hash].js",
        },
      },
    },
  });

  // Copy self-hosted fonts, paintings, stickers, and animated Vortex sprites
  for (const dir of ["fonts", "paintings", "stickers", "gifs"]) {
    const src = path.join(ROOT, "assets", dir);
    if (existsSync(src)) {
      cpSync(src, path.join(MOVIE_DIST, dir), { recursive: true });
    }
  }

  const assetsDir = path.join(MOVIE_DIST, "assets");
  const entryFile = Array.from(new Bun.Glob("movie-*.js").scanSync(assetsDir))[0];
  if (!entryFile) throw new Error("Failed to locate built movie entry bundle");

  const tokensCss = readFileSync(path.join(ROOT, "assets/styles/tokens.css"), "utf8");
  const movieCss = readFileSync(path.join(ROOT, "assets/styles/movie.css"), "utf8");

  const html = `<!DOCTYPE html>
<html lang="en" data-theme="night" data-lens="chiaroscuro">
<head>
  <meta charset="UTF-8">
  <title>${LOSKA_LIVING_FILM.title}</title>
  <style>${tokensCss}\n${movieCss}</style>
  <script type="module" src="/assets/${entryFile}"></script>
</head>
<body>
  <div id="movie-stage"></div>
</body>
</html>`;
  writeFileSync(path.join(MOVIE_DIST, "movie.html"), html, "utf8");
}

function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".js") return "application/javascript; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".woff2") return "font/woff2";
  if (ext === ".png") return "image/png";
  return "application/octet-stream";
}

function startMovieServer(): { url: string; stop: () => void } {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const u = new URL(req.url);
      const rel = u.pathname === "/" ? "movie.html" : u.pathname.replace(/^\/+/, "");
      const abs = path.resolve(MOVIE_DIST, rel);
      if (!abs.startsWith(MOVIE_DIST + path.sep) || !existsSync(abs)) {
        return new Response("Not Found", { status: 404 });
      }
      return new Response(Bun.file(abs), {
        headers: { "Content-Type": contentTypeFor(abs) },
      });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    stop: () => server.stop(true),
  };
}

/**
 * Synthesizes an original, warm nocturnal ambient cathedral score (78s stereo 48kHz WAV):
 * E minor pads across Acts I-V resolving on Act VI into an E major Picardy third,
 * gentle shimmer bells on Act crossfades, and faint coastal rain air bed.
 */
async function synthesizeAmbientScore(outWavPath: string, durationS: number): Promise<void> {
  const py = `
import math, wave, struct
import numpy as np

sr = 48000
dur = ${durationS}
n = int(sr * dur)
t = np.linspace(0.0, dur, n, endpoint=False, dtype=np.float64)

# 6-Act harmonic progression (E minor -> Cmaj7 -> Am9 -> Em9 -> Bm7 -> E major Picardy third!)
chords = [
    (0.0,  13.0, [82.41, 123.47, 164.81, 196.00, 246.94]),  # Act I: Em (E2, B2, E3, G3, B3)
    (13.0, 26.0, [65.41, 130.81, 164.81, 196.00, 246.94]),  # Act II: Cmaj7
    (26.0, 39.0, [110.0, 164.81, 196.00, 246.94, 261.63]),  # Act III: Am9
    (39.0, 52.0, [82.41, 123.47, 146.83, 196.00, 246.94]),  # Act IV: Em7
    (52.0, 65.0, [73.42, 110.00, 146.83, 196.00, 220.00]),  # Act V: Dsus4/Gadd9 twilight desert
    (65.0, 78.0, [82.41, 123.47, 164.81, 207.65, 246.94]),  # Act VI: E major Picardy third! (G#3 = 207.65)
]

left = np.zeros(n, dtype=np.float64)
right = np.zeros(n, dtype=np.float64)

def smoothstep(a, b, x):
    u = np.clip((x - a) / max(b - a, 1e-6), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)

# Polymetric breath modulation (14.3s macro tide + 6.32s resting breath)
breath = 0.72 + 0.28 * np.sin(2.0 * math.pi * t / 14.3 - 0.6)
pulse = 0.88 + 0.12 * np.sin(2.0 * math.pi * t / 6.32)

for start, end, freqs in chords:
    env = smoothstep(start - 2.0, start + 2.6, t) * (1.0 - smoothstep(end - 2.6, end + 2.0, t))
    for i, f in enumerate(freqs):
        amp = 0.14 / (1.0 + 0.35 * i)
        detune = 1.0 + (0.0022 if i % 2 == 0 else -0.0022)
        ph = i * 1.17
        # Warm felt pad: fundamental + gentle 2nd harmonic
        wL = np.sin(2.0 * math.pi * f * t + ph) + 0.22 * np.sin(4.0 * math.pi * f * t + ph * 0.5)
        wR = np.sin(2.0 * math.pi * f * detune * t + ph + 0.4) + 0.22 * np.sin(4.0 * math.pi * f * detune * t + ph)
        left += env * amp * wL * breath * pulse
        right += env * amp * wR * breath * pulse

# Soft celestial shimmer bells at Act boundaries (13s, 26s, 39s, 52s, 65s)
bell_notes = [(12.8, 659.25), (25.8, 587.33), (38.8, 493.88), (51.8, 587.33), (64.8, 830.61)]
for bt, bf in bell_notes:
    dt = np.maximum(0.0, t - bt)
    mask = (t >= bt) & (t < bt + 6.5)
    benv = np.where(mask, np.exp(-dt * 0.78) * np.minimum(1.0, dt * 18.0), 0.0)
    left += benv * 0.065 * np.sin(2.0 * math.pi * bf * dt)
    right += benv * 0.065 * np.sin(2.0 * math.pi * (bf * 1.003) * dt + 0.3)

# Subtle low-passed nocturnal air/rain bed
rng = np.random.default_rng(105077)
noise = rng.standard_normal(n)
# Simple smooth moving-average lowpass for warm coastal air
kernel = np.ones(48, dtype=np.float64) / 48.0
air = np.convolve(noise, kernel, mode="same") * 0.042
left += air
right += np.roll(air, 320)

# Master fade-in (2.2s) and fade-out (3.5s)
master = smoothstep(0.0, 2.2, t) * (1.0 - smoothstep(dur - 3.5, dur, t))
left = np.tanh(left * master * 0.95) * 0.52
right = np.tanh(right * master * 0.95) * 0.52

pcm = np.empty((n, 2), dtype=np.int16)
pcm[:, 0] = np.clip(left * 32767.0, -32767, 32767).astype(np.int16)
pcm[:, 1] = np.clip(right * 32767.0, -32767, 32767).astype(np.int16)

with wave.open(${JSON.stringify(outWavPath)}, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    wf.writeframes(pcm.tobytes())
print("Synthesized ambient score:", ${JSON.stringify(outWavPath)})
`;
  const proc = Bun.spawn(["python3", "-c", py], { stdout: "inherit", stderr: "inherit" });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`Ambient score synthesis failed (exit ${code})`);
}

async function terminateSubprocess(
  proc: {
    readonly exitCode: number | null;
    readonly exited: Promise<number>;
    kill(signal?: number | NodeJS.Signals): void;
  } | null,
  timeoutMs = 4000,
): Promise<void> {
  if (!proc || proc.exitCode !== null) return;
  try {
    proc.kill("SIGTERM");
  } catch {
    // ignore
  }
  const exitedInTime = await Promise.race([
    proc.exited.then(
      () => true,
      () => true,
    ),
    new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs)),
  ]);
  if (!exitedInTime && proc.exitCode === null) {
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
    await Promise.race([
      proc.exited.then(
        () => undefined,
        () => undefined,
      ),
      new Promise<void>((r) => setTimeout(r, 1500)),
    ]);
  }
}

async function main(): Promise<void> {
  const durationArg = process.argv.find((a) => a.startsWith("--seconds="));
  const targetSeconds = durationArg
    ? Math.min(LOSKA_LIVING_FILM.durationS, Math.max(1, Number(durationArg.split("=")[1])))
    : LOSKA_LIVING_FILM.durationS;
  const silent = process.argv.includes("--silent");

  mkdirSync(ARTIFACTS_DIR, { recursive: true });
  await buildMovieBundle();

  const scoreWav = path.join(ARTIFACTS_DIR, "loska-ambient-score.wav");
  if (!silent) {
    await synthesizeAmbientScore(scoreWav, targetSeconds);
  }

  const executable = resolveChromium();
  const outMp4 = path.join(ARTIFACTS_DIR, "loska-living-film.mp4");
  const contactSheet = path.join(ARTIFACTS_DIR, "movie-contact-sheet.jpg");

  const width = LOSKA_LIVING_FILM.width;
  const height = LOSKA_LIVING_FILM.height;
  const fps = LOSKA_LIVING_FILM.fps;
  const totalFrames = Math.round(targetSeconds * fps);

  console.log(
    `\nRendering ${LOSKA_LIVING_FILM.title} (${width}x${height} @ ${fps}fps, ${targetSeconds}s = ${totalFrames} frames)...`,
  );

  let server: { url: string; stop: () => void } | null = null;
  let profileDir: string | null = null;
  let chrome: Bun.Subprocess<"ignore", "ignore", "pipe"> | null = null;
  let ffmpeg: Bun.Subprocess<"pipe", "ignore", "pipe"> | null = null;
  let ffmpegStdinEnded = false;
  let ffmpegStderrPromise: Promise<string> | null = null;
  let ws: WebSocket | null = null;
  const startWall = performance.now();

  try {
    server = startMovieServer();
    profileDir = mkdtempSync(path.join(tmpdir(), "loska-movie-"));

    chrome = Bun.spawn(
      [
        executable,
        "--headless=new",
        "--remote-debugging-port=0",
        `--user-data-dir=${profileDir}`,
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--hide-scrollbars",
        "--mute-audio",
        "--use-gl=angle",
        "--use-angle=gl-egl",
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
        `--window-size=${width},${height}`,
        "about:blank",
      ],
      { stdin: "ignore", stdout: "ignore", stderr: "pipe" },
    );

    const chromeProc = chrome;
    const endpoint = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Chromium DevTools timeout")), 30_000);
      let buf = "";
      let found = false;
      (async () => {
        const dec = new TextDecoder();
        const reader = chromeProc.stderr.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (found) continue;
          buf += dec.decode(value, { stream: true });
          const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
          if (m?.[1]) {
            found = true;
            clearTimeout(timeout);
            resolve(m[1]);
          }
        }
        if (!found) {
          clearTimeout(timeout);
          reject(new Error(`Chromium exited early:\n${buf}`));
        }
      })().catch(reject);
    });

    ws = new WebSocket(endpoint);
    const sock = ws;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP WS open timeout")), 15_000);
      sock.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      sock.onerror = () => {
        clearTimeout(timer);
        reject(new Error("CDP WS error"));
      };
    });

    let nextId = 1;
    const pending = new Map<
      number,
      { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }
    >();
    let pageSessionId = "";
    let onLoad: (() => void) | null = null;
    const consoleErrors: string[] = [];

    sock.onclose = () => {
      for (const [, waiter] of pending) {
        waiter.reject(new Error("CDP WebSocket closed unexpectedly"));
      }
      pending.clear();
    };

    sock.onmessage = (event) => {
      const msg = JSON.parse(String(event.data)) as CdpMessage;
      if (msg.id !== undefined) {
        const waiter = pending.get(msg.id);
        if (!waiter) return;
        pending.delete(msg.id);
        if (msg.error) waiter.reject(new Error(msg.error.message));
        else waiter.resolve(msg.result ?? {});
        return;
      }
      if (msg.sessionId !== pageSessionId) return;
      if (msg.method === "Page.loadEventFired") onLoad?.();
      if (msg.method === "Runtime.exceptionThrown") {
        consoleErrors.push(JSON.stringify(msg.params ?? {}));
      }
      if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        const args = (msg.params.args as Array<{ value?: unknown; description?: string }> | undefined) ?? [];
        consoleErrors.push(args.map((a) => String(a.value ?? a.description ?? "")).join(" "));
      }
    };

    const send = (
      method: string,
      params: Record<string, unknown> = {},
      sessionId?: string,
      timeoutMs = 30_000,
    ): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} timed out`));
        }, timeoutMs);
        pending.set(id, {
          resolve: (v) => {
            clearTimeout(timer);
            resolve(v);
          },
          reject: (e) => {
            clearTimeout(timer);
            reject(e);
          },
        });
        sock.send(JSON.stringify({ id, method, params, sessionId }));
      });

    const targets = (await send("Target.getTargets")) as {
      targetInfos: Array<{ targetId: string; type: string }>;
    };
    const targetId =
      targets.targetInfos.find((t) => t.type === "page")?.targetId ??
      ((await send("Target.createTarget", { url: "about:blank" })).targetId as string);
    pageSessionId = (
      (await send("Target.attachToTarget", { targetId, flatten: true })) as { sessionId: string }
    ).sessionId;

    await send("Page.enable", {}, pageSessionId);
    await send("Runtime.enable", {}, pageSessionId);
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width, height, deviceScaleFactor: 1, mobile: false },
      pageSessionId,
    );

    const loaded = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Movie page load timeout")), 30_000);
      onLoad = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    await send("Page.navigate", { url: `${server.url}/?render=1` }, pageSessionId);
    await loaded;

    // Wait for fonts, WebGL2 textures, images, and animated WebP decoders
    const initResult = (await send(
      "Runtime.evaluate",
      {
        expression: `(async () => {
          const movie = window.__LOSKA_MOVIE__;
          if (!movie) throw new Error("Movie handle missing on window");
          await movie.ready;
          if (movie.isContextLost()) {
            throw new Error("WebGL2 context lost at init");
          }
          const canvas = document.querySelector(".mv-gl-host canvas");
          const gl = canvas ? canvas.getContext("webgl2") : null;
          if (!gl || gl.isContextLost()) {
            throw new Error("WebGL2 context unavailable at init");
          }
          const dbg = gl.getExtension("WEBGL_debug_renderer_info");
          return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "webgl2";
        })()`,
        awaitPromise: true,
        returnByValue: true,
      },
      pageSessionId,
      60_000,
    )) as { result?: { value?: string }; exceptionDetails?: unknown };

    if (initResult.exceptionDetails) {
      throw new Error(`Movie init failed: ${JSON.stringify(initResult.exceptionDetails)}`);
    }
    if (consoleErrors.length > 0) {
      throw new Error(`Movie runtime errors detected during init: ${consoleErrors.join("; ")}`);
    }
    console.log(`  GPU renderer: ${initResult.result?.value ?? "webgl2"}`);

    const ffmpegArgs = [
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      "mjpeg",
      "-framerate",
      String(fps),
      "-i",
      "-",
      ...(!silent ? ["-i", scoreWav] : []),
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      ...(!silent ? ["-c:a", "aac", "-b:a", "192k", "-shortest"] : ["-an"]),
      "-movflags",
      "+faststart",
      outMp4,
    ];

    ffmpeg = Bun.spawn(["ffmpeg", ...ffmpegArgs], {
      stdin: "pipe",
      stdout: "ignore",
      stderr: "pipe",
    });
    ffmpegStderrPromise = new Response(ffmpeg.stderr).text();

    const sink = ffmpeg.stdin;
    for (let f = 0; f < totalFrames; f++) {
      if (consoleErrors.length > 0) {
        throw new Error(`Movie runtime errors detected before frame ${f}: ${consoleErrors.join("; ")}`);
      }
      const seekResult = (await send(
        "Runtime.evaluate",
        {
          expression: `(() => {
            window.__LOSKA_MOVIE__.seek(${f} / ${fps});
            return !window.__LOSKA_MOVIE__.isContextLost();
          })()`,
          returnByValue: true,
        },
        pageSessionId,
      )) as { result?: { value?: boolean }; exceptionDetails?: unknown };

      if (seekResult.exceptionDetails) {
        throw new Error(
          `Frame ${f} evaluation failed: ${JSON.stringify(seekResult.exceptionDetails)}`,
        );
      }
      if (seekResult.result?.value !== true) {
        throw new Error(`WebGL2 context lost on frame ${f}`);
      }
      if (consoleErrors.length > 0) {
        throw new Error(`Movie runtime errors detected on frame ${f}: ${consoleErrors.join("; ")}`);
      }

      const shot = (await send(
        "Page.captureScreenshot",
        { format: "jpeg", quality: 95, fromSurface: true },
        pageSessionId,
      )) as { data: string };
      if (consoleErrors.length > 0) {
        throw new Error(`Movie runtime errors detected after capturing frame ${f}: ${consoleErrors.join("; ")}`);
      }
      sink.write(Buffer.from(shot.data, "base64"));

      if ((f + 1) % 120 === 0 || f === totalFrames - 1) {
        const timeS = f / fps;
        const elapsed = ((performance.now() - startWall) / 1000).toFixed(1);
        const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
        console.log(`  [${pct.padStart(3)}%] frame ${f + 1}/${totalFrames} (t=${timeS.toFixed(1)}s, wall=${elapsed}s)`);
      }
    }
    ffmpegStdinEnded = true;
    await sink.end();

    const ffCode = await ffmpeg.exited;
    const errText = await ffmpegStderrPromise;
    if (ffCode !== 0) {
      throw new Error(`FFmpeg failed (${ffCode}):\n${errText}`);
    }

    if (consoleErrors.length > 0) {
      throw new Error(`Movie runtime errors detected: ${consoleErrors.join("; ")}`);
    }

    // Generate 6x4 (24-frame) visual audit contact sheet spanning the full film
    const stepFps = (24 / Math.max(1, targetSeconds)).toFixed(4);
    const sheetProc = Bun.spawn(
      [
        "ffmpeg",
        "-y",
        "-i",
        outMp4,
        "-vf",
        `fps=${stepFps},scale=480:270,tile=4x6`,
        "-frames:v",
        "1",
        "-q:v",
        "3",
        contactSheet,
      ],
      { stdin: "ignore", stdout: "ignore", stderr: "pipe" },
    );
    const sheetStderrPromise = new Response(sheetProc.stderr).text();
    const sheetCode = await sheetProc.exited;
    const sheetErr = await sheetStderrPromise;
    if (sheetCode !== 0) {
      throw new Error(`Contact sheet generation failed (${sheetCode}):\n${sheetErr}`);
    }

    const totalWall = ((performance.now() - startWall) / 1000).toFixed(1);
    const statSize = (Bun.file(outMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`\nMovie rendered cleanly -> ${outMp4} (${statSize} MB, ${totalWall}s wall)`);
    console.log(`Contact sheet -> ${contactSheet}`);
  } finally {
    if (ffmpeg && !ffmpegStdinEnded) {
      ffmpegStdinEnded = true;
      const ff = ffmpeg;
      let endTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const endFlush = Promise.resolve()
          .then(() => ff.stdin.end())
          .catch(() => undefined);
        await Promise.race([
          endFlush,
          new Promise<void>((resolve) => {
            endTimer = setTimeout(resolve, 1500);
          }),
        ]);
      } catch {
        // ignore
      } finally {
        if (endTimer !== undefined) {
          clearTimeout(endTimer);
        }
      }
    }
    await terminateSubprocess(ffmpeg);
    void ffmpegStderrPromise?.catch(() => undefined);
    try {
      ws?.close();
    } catch {
      // ignore
    }
    await terminateSubprocess(chrome);
    if (profileDir) {
      const root = path.resolve(tmpdir()) + path.sep;
      if (path.resolve(profileDir).startsWith(`${root}loska-movie-`)) {
        rmSync(profileDir, { recursive: true, force: true });
      }
    }
    try {
      server?.stop();
    } catch {
      // ignore
    }
  }
}

await main();
