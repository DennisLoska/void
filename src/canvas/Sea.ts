import { Logger } from "../core/Logger";

/**
 * Rolling water for the painted storm sea: a small raw WebGL canvas laid over
 * the painting that displaces only the pixels below the horizon. The sky stays
 * perfectly still. Pauses off-screen and when the tab is hidden.
 */
export namespace Sea {
  const log = Logger.scope("canvas:sea");

  /** Horizon of the painting, as a fraction of its height. */
  const HORIZON = 0.578;
  /** Matches `object-position: center 46%` of the painted plate. */
  const FOCUS_Y = 0.46;
  const FRAME_MS = 1000 / 30;

  const VERTEX = `
attribute vec2 aPos;
varying vec2 vScreen;
void main() {
  vScreen = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const FRAGMENT = `
precision highp float;
varying vec2 vScreen;
uniform sampler2D uArt;
uniform vec2 uScale;
uniform float uTime;
void main() {
  vec2 uv = vScreen * uScale + (1.0 - uScale) * vec2(0.5, ${FOCUS_Y.toFixed(2)});
  float water = smoothstep(${HORIZON.toFixed(3)}, ${(HORIZON + 0.05).toFixed(3)}, uv.y);
  float depth = clamp((uv.y - ${HORIZON.toFixed(3)}) / ${(1 - HORIZON).toFixed(3)}, 0.0, 1.0);
  float roll = pow(depth, 0.6);
  float swell = sin(roll * 22.0 - uTime * 1.7 + uv.x * 7.0);
  float chop = sin(roll * 47.0 - uTime * 2.9 - uv.x * 23.0);
  float sway = sin(depth * 14.0 + uv.x * 5.0 - uTime * 1.1);
  vec2 offset = vec2(
    sway * 0.009,
    swell * 0.011 + chop * 0.0035
  ) * water * (0.18 + 0.82 * depth);
  vec3 color = texture2D(uArt, clamp(uv + offset, 0.001, 0.999)).rgb;
  float lum = dot(color, vec3(0.299, 0.587, 0.114));
  color *= 1.0 + water * swell * (0.05 + 0.22 * lum);
  gl_FragColor = vec4(color, 1.0);
}`;

  /** A CPU-emulated GPU would redraw the sea on the main thread and stutter the page. */
  function isSoftwareRenderer(gl: WebGLRenderingContext): boolean {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(String(name));
  }

  function compile(gl: WebGLRenderingContext): WebGLProgram | null {
    const program = gl.createProgram();
    if (!program) return null;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  }

  export async function mount(plate: HTMLElement): Promise<void> {
    const img = plate.querySelector("img");
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.className = "chamber-bg sea-canvas";
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl || isSoftwareRenderer(gl)) {
      log.debug("No GPU rendering, the sea stays still");
      return;
    }
    img.loading = "eager";
    await img.decode();
    const program = compile(gl);
    if (!program) {
      log.warn("Sea shader failed to build, the sea stays still");
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    ] as const) {
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    const uScale = gl.getUniformLocation(program, "uScale");
    const uTime = gl.getUniformLocation(program, "uTime");
    plate.after(canvas);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let raf = 0;
    let lastFrame = 0;

    const draw = (now: number): void => {
      raf = window.requestAnimationFrame(draw);
      if (now - lastFrame < FRAME_MS - 1) return;
      lastFrame = now;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      const boxAspect = width / Math.max(1, height);
      const artAspect = img.naturalWidth / img.naturalHeight;
      gl.uniform2f(uScale, Math.min(1, boxAspect / artAspect), Math.min(1, artAspect / boxAspect));
      gl.uniform1f(uTime, now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      plate.style.visibility = "hidden";
    };

    const sync = (): void => {
      const run = visible && !document.hidden && !motion.matches;
      canvas.hidden = motion.matches;
      if (motion.matches) plate.style.visibility = "";
      if (run && raf === 0) {
        raf = window.requestAnimationFrame(draw);
      } else if (!run && raf !== 0) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      sync();
    }).observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    canvas.addEventListener("webglcontextlost", () => {
      window.cancelAnimationFrame(raf);
      canvas.remove();
      plate.style.visibility = "";
    });
  }
}
