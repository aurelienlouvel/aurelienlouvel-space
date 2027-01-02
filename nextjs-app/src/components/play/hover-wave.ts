/**
 * La vague de survol : une bande blanche et lumineuse, à peine irisée, qui traverse le
 * visuel du bas gauche vers le haut droit, suivie d'une traîne douce.
 *
 * Le mélange se fait en lumière linéaire, à partir de l'image elle-même : c'est ce qui la
 * fait briller au lieu de la voiler, et le CSS ne sait pas le faire. Un petit canvas WebGL
 * redessine donc le visuel survolé le temps du passage, puis disparaît. Quelques canvas
 * servent pour tout le plan : une vague entamée va au bout même si on survole déjà le voisin.
 */

export const HOVER_WAVE = {
  /** Durée de la traversée (s). */
  duration: 0.6,
  /** Intensité du voile blanc, et largeur de la bande (part du visuel). */
  amp: 0.75,
  width: 0.6,
  /** Éclat au cœur de la bande (0 = juste un voile). */
  glow: 1.2,
  /** Irisation (0 = blanc pur, 1 = arc-en-ciel). oré la veut discrète. */
  irid: 0.2,
} as const;

const POOL = 3;

const VERTEX = `#version 300 es
in vec2 p;
out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform sampler2D map;
uniform vec2 uCover;
uniform float uWave;
uniform float uTime;
const float AMP = ${HOVER_WAVE.amp.toFixed(3)};
const float WIDTH = ${HOVER_WAVE.width.toFixed(3)};
const float GLOW = ${HOVER_WAVE.glow.toFixed(3)};
const float IRID = ${HOVER_WAVE.irid.toFixed(3)};

vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec4 texel = texture(map, (vUv - 0.5) * uCover + 0.5);
  if (texel.a < 0.002) { color = vec4(0.0); return; }
  vec3 rgb = toLinear(texel.rgb / texel.a);

  float along = (vUv.x + vUv.y) * 0.5;
  float across = vUv.x - vUv.y;
  float crest = mix(-0.25, 1.3, uWave) + sin(across * 6.0 + uTime * 3.0) * 0.035;
  float d = along - crest;
  float band = exp(-(d * d) / (WIDTH * WIDTH));
  float tail = d < 0.0 ? exp(d / (WIDTH * 3.5)) * 0.35 : 0.0;
  float fade = 1.0 - smoothstep(0.82, 1.0, uWave);
  float milk = clamp((band + tail) * fade * AMP, 0.0, 1.0);
  float core = exp(-(d * d) / (WIDTH * WIDTH * 0.12)) * fade;
  float phase = d / WIDTH * 0.22 + across * 0.45 + uTime * 0.25;
  vec3 hue = 0.62 + 0.38 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));
  vec3 sheen = mix(vec3(1.0), hue, IRID);
  rgb = mix(rgb, sheen, milk * 0.6) + sheen * (core * AMP * GLOW * 0.5);

  color = vec4(toSrgb(rgb) * texel.a, texel.a);
}`;

type Media = HTMLImageElement | HTMLVideoElement;

/** Un média et son cadre ; `box` : leur calque incliné (`data-layer`), sinon le visuel entier. */
type Part = { media: Media; frame: HTMLImageElement; box: HTMLElement };

type Slot = {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  cover: WebGLUniformLocation | null;
  wave: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  host: HTMLElement | null;
  media: Media | null;
  /** Médias posés dans un objet : les écrans et leurs cadres, recomposés en une seule image. */
  scene: { ctx: CanvasRenderingContext2D; parts: Part[] } | null;
  /** Avancement 0..1. */
  t: number;
};

function createSlot(): Slot | null {
  const canvas = document.createElement("canvas");
  canvas.className = "play-wave";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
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
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  return {
    canvas,
    gl,
    cover: gl.getUniformLocation(program, "uCover"),
    wave: gl.getUniformLocation(program, "uWave"),
    time: gl.getUniformLocation(program, "uTime"),
    host: null,
    media: null,
    scene: null,
    t: 0,
  };
}

export class HoverWave {
  private slots: Slot[] = [];
  /** WebGL refusé par le navigateur : le visuel grossit au survol, sans vague. */
  private broken = false;

  /** Lance la vague sur ce visuel (elle repart de zéro si elle y passait déjà). `zoom` : celui du plan. */
  start(host: HTMLElement, zoom: number) {
    const media = host.querySelector<Media>("img, video");
    if (!media || this.broken) return;
    const isVideo = media instanceof HTMLVideoElement;
    if (isVideo ? media.readyState < 2 : !media.complete || !media.naturalWidth) return;

    const slot =
      this.slots.find((s) => s.host === host) ??
      this.slots.find((s) => s.host === null) ??
      this.grow() ??
      this.slots.reduce<Slot | null>((a, b) => (a && a.t >= b.t ? a : b), null);
    if (!slot) return;
    this.release(slot);

    const { canvas, gl } = slot;
    const w = host.offsetWidth;
    const h = host.offsetHeight;
    const scale = Math.min(zoom * Math.min(2, window.devicePixelRatio || 1), 1600 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Même cadrage que l'image (`object-fit: cover`).
    slot.scene = this.compose(host, canvas);
    const mw = isVideo ? media.videoWidth : media.naturalWidth;
    const mh = isVideo ? media.videoHeight : media.naturalHeight;
    const k = slot.scene ? 1 : w / h / (mw / mh);
    gl.uniform2f(slot.cover, Math.min(1, k), Math.min(1, 1 / k));
    slot.host = host;
    slot.media = media;
    slot.t = 0;
    if (!this.upload(slot) || !this.draw(slot)) {
      this.release(slot);
      return;
    }
    canvas.style.borderRadius = slot.scene ? "" : media.style.borderRadius;
    host.append(canvas);
    // Un contour translucide dessiné deux fois s'épaissirait : l'image s'efface sous sa copie.
    if (!isVideo && !slot.scene) media.style.visibility = "hidden";
  }

  step(dt: number) {
    for (const slot of this.slots) {
      if (!slot.host) continue;
      slot.t += dt / HOVER_WAVE.duration;
      const video = slot.media instanceof HTMLVideoElement;
      if (slot.t >= 1 || (video && !this.upload(slot)) || !this.draw(slot)) this.release(slot);
    }
  }

  destroy() {
    for (const slot of this.slots) {
      this.release(slot);
      slot.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    this.slots = [];
  }

  private grow(): Slot | null {
    if (this.slots.length >= POOL) return null;
    const slot = createSlot();
    if (slot) this.slots.push(slot);
    else this.broken = this.slots.length === 0;
    return slot;
  }

  private compose(host: HTMLElement, { width, height }: HTMLCanvasElement): Slot["scene"] {
    const layers = [...host.querySelectorAll<HTMLElement>(":scope > [data-layer]")];
    const parts = (layers.length > 0 ? layers : [host]).flatMap((box) => {
      const media = box.querySelector<Media>("img, video");
      const frame = box.querySelector<HTMLImageElement>("img[data-frame]");
      return media && frame?.naturalWidth ? [{ media, frame, box }] : [];
    });
    if (parts.length === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    return ctx && { ctx, parts };
  }

  /** Redessine chaque média à sa place dans l'écran (`object-fit: cover`), puis son cadre par-dessus. */
  private paint({ ctx, parts }: NonNullable<Slot["scene"]>, host: HTMLElement) {
    const k = ctx.canvas.width / host.offsetWidth;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const part of parts) {
      const { box } = part;
      const [w, h] = [box.offsetWidth * k, box.offsetHeight * k];
      ctx.save();
      if (box !== host) {
        ctx.translate(box.offsetLeft * k + w / 2, box.offsetTop * k + h / 2);
        ctx.rotate((Number(box.dataset.layer) * Math.PI) / 180);
        ctx.translate(-w / 2, -h / 2);
      }
      this.paintPart(ctx, part, k, w, h);
      ctx.restore();
    }
  }

  private paintPart(ctx: CanvasRenderingContext2D, { media, frame }: Part, k: number, width: number, height: number) {
    const [x, y, w, h] = [media.offsetLeft, media.offsetTop, media.offsetWidth, media.offsetHeight].map((v) => v * k);
    const video = media instanceof HTMLVideoElement;
    const mw = video ? media.videoWidth : media.naturalWidth;
    const mh = video ? media.videoHeight : media.naturalHeight;
    const s = Math.max(w / mw, h / mh);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, (parseFloat(media.style.borderRadius) || 0) * k);
    ctx.clip();
    ctx.drawImage(media, x + (w - mw * s) / 2, y + (h - mh * s) / 2, mw * s, mh * s);
    ctx.restore();
    ctx.drawImage(frame, 0, 0, width, height);
  }

  private upload(slot: Slot): boolean {
    const { gl, media, scene, host } = slot;
    if (!media || !host) return false;
    try {
      if (scene) this.paint(scene, host);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene?.ctx.canvas ?? media);
      return true;
    } catch {
      return false;
    }
  }

  private draw(slot: Slot): boolean {
    const { gl } = slot;
    if (gl.isContextLost()) {
      this.slots = this.slots.filter((s) => s !== slot);
      return false;
    }
    gl.uniform1f(slot.wave, slot.t);
    gl.uniform1f(slot.time, (performance.now() / 1000) % 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  private release(slot: Slot) {
    if (slot.media) slot.media.style.visibility = "";
    slot.canvas.remove();
    slot.host = null;
    slot.media = null;
    slot.scene = null;
  }
}
