// Bit Rot engine: rasterises a word into a pixel grid on a canvas, lets you edit the
// pixels, and resolves the grid back into the real letterforms. It is imperative on
// purpose: everything here runs per pixel or per frame, so it talks to the DOM directly
// and React only renders the markup it binds to (elements marked data-br="...").

export type Font = { l: string; fam: string; w: number; s: string };
type Cov = { gw: number; gh: number; a: Float32Array };
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Cell = { x: number; y: number; i: number };
type Tool = "b" | "e" | "v";
// keep = what was under the selection left in place (duplicate), cut = the selection cleared (move)
// Edits are drawn into the type itself, in units of the type's size around its centre, so they hold at
// every pixel size, treatment and window size, and show in the rendered type too.
type Op = { t: "p"; v: number; x: number; y: number; w: number; h: number } | { t: "m"; x: number; y: number; w: number; h: number; dx: number; dy: number; c: boolean };
type Float = { base: Op[]; r: Rect; copy: boolean; x: number; y: number; w: number; h: number };
type Drag = { mode: "marquee"; sx: number; sy: number; moved?: boolean } | { mode: "move"; sx: number; sy: number; ox: number; oy: number; lifted: boolean };

export const FONTS: Font[] = [
  { l: "UnifrakturMaguntia", fam: "UnifrakturMaguntia", w: 400, s: "normal" },
  { l: "UnifrakturCook", fam: "UnifrakturCook", w: 700, s: "normal" },
  { l: "Grenze Gotisch", fam: "Grenze Gotisch", w: 700, s: "normal" },
  { l: "Pirata One", fam: "Pirata One", w: 400, s: "normal" },
  { l: "Jacquarda Bastarda 9", fam: "Jacquarda Bastarda 9", w: 400, s: "normal" },
  { l: "Jacquard 24", fam: "Jacquard 24", w: 400, s: "normal" },
  { l: "Bodoni Moda Italic", fam: "Bodoni Moda", w: 800, s: "italic" },
  { l: "Bodoni Moda", fam: "Bodoni Moda", w: 800, s: "normal" },
  { l: "Abril Fatface", fam: "Abril Fatface", w: 400, s: "normal" },
  { l: "Instrument Serif Italic", fam: "Instrument Serif", w: 400, s: "italic" },
  { l: "Fraunces Black", fam: "Fraunces", w: 900, s: "normal" },
  { l: "Playfair Black Italic", fam: "Playfair Display", w: 900, s: "italic" },
  { l: "Big Shoulders Black", fam: "Big Shoulders Display", w: 900, s: "normal" },
  { l: "Archivo Black", fam: "Archivo Black", w: 400, s: "normal" },
  { l: "Anton", fam: "Anton", w: 400, s: "normal" },
  { l: "Syne ExtraBold", fam: "Syne", w: 800, s: "normal" },
  { l: "Monoton", fam: "Monoton", w: 400, s: "normal" },
  { l: "Bungee Shade", fam: "Bungee Shade", w: 400, s: "normal" },
  { l: "Cinzel Decorative", fam: "Cinzel Decorative", w: 900, s: "normal" },
  { l: "Space Mono Bold", fam: "Space Mono", w: 700, s: "normal" },
  { l: "Pinyon Script", fam: "Pinyon Script", w: 400, s: "normal" },
  { l: "Rubik Mono One", fam: "Rubik Mono One", w: 400, s: "normal" },
  { l: "Silkscreen", fam: "Silkscreen", w: 400, s: "normal" },
  { l: "Pixelify Sans Bold", fam: "Pixelify Sans", w: 700, s: "normal" },
];

export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=UnifrakturCook:wght@700&family=Grenze+Gotisch:wght@700&family=Pirata+One&family=Jacquarda+Bastarda+9&family=Jacquard+24&family=Bodoni+Moda:ital,wght@0,800;1,800&family=Abril+Fatface&family=Instrument+Serif:ital@1&family=Fraunces:wght@900&family=Playfair+Display:ital,wght@1,900&family=Big+Shoulders+Display:wght@900&family=Archivo+Black&family=Anton&family=Syne:wght@800&family=Monoton&family=Bungee+Shade&family=Cinzel+Decorative:wght@900&family=Space+Mono:wght@700&family=Pinyon+Script&family=Rubik+Mono+One&family=Silkscreen&family=Pixelify+Sans:wght@700&display=swap";

// Google families offered in the typeface search; the full catalogue replaces this when it can be fetched
const GOOGLE: string[] = ["Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Raleway", "Oswald", "Merriweather", "Nunito", "Work Sans", "Rubik", "DM Sans", "DM Serif Display", "Space Grotesk", "IBM Plex Sans", "IBM Plex Mono", "IBM Plex Serif", "JetBrains Mono", "Fira Code", "Source Serif 4", "Libre Baskerville", "Libre Caslon Text", "EB Garamond", "Cormorant Garamond", "Crimson Pro", "Lora", "Spectral", "Newsreader", "Young Serif", "Gloock", "Bebas Neue", "Archivo", "Archivo Narrow", "Barlow Condensed", "Familjen Grotesk", "Schibsted Grotesk", "Manrope", "Sora", "Outfit", "Lexend", "Unbounded", "Krona One", "Michroma", "Orbitron", "Audiowide", "Major Mono Display", "VT323", "Press Start 2P", "Tiny5", "Micro 5", "Jersey 10", "Jersey 25", "Sixtyfour", "Workbench", "Doto", "Handjet", "DotGothic16", "Kode Mono", "Sometype Mono", "Jacquard 12", "Bungee", "Bungee Hairline", "Bungee Outline", "Rubik Glitch", "Rubik Wet Paint", "Rubik Burned", "Nabla", "Climate Crisis", "Zen Dots", "Righteous", "Black Ops One", "Staatliches", "Alfa Slab One", "Ultra", "Chivo", "Chivo Mono", "Syne Mono", "Martian Mono", "Red Hat Mono", "Azeret Mono", "Xanh Mono", "Cutive Mono", "Courier Prime", "Special Elite", "Old Standard TT", "Cinzel", "Italiana", "Rozha One", "Yeseva One", "Lobster", "Pacifico", "Great Vibes", "Dancing Script", "Caveat", "Permanent Marker", "Rock Salt", "Shadows Into Light", "Homemade Apple", "Mrs Saint Delafield", "Monsieur La Doulaise", "Italianno", "MedievalSharp", "Almendra", "Metamorphous", "New Rocker", "Fruktur", "Eagle Lake", "Germania One", "Texturina", "Grenze", "Macondo", "Creepster", "Nosifer", "Butcherman", "Eater", "Frijole", "Fascinate", "Faster One", "Train One", "Rampart One", "Dela Gothic One", "Reggae One", "Hachi Maru Pop", "Kaisei Decol", "Shippori Mincho", "Zen Old Mincho", "Noto Serif JP", "Noto Sans", "Noto Serif Display", "Instrument Sans", "Geist", "Geist Mono", "Funnel Display", "Bricolage Grotesque", "Hanken Grotesk", "Host Grotesk", "Onest", "Figtree", "Plus Jakarta Sans", "Epilogue", "Stardos Stencil", "Saira Stencil One", "Allerta Stencil", "Gruppo", "Monofett", "Libre Barcode 39", "Libre Barcode 128 Text", "Kablammo", "Sedan"];

export const TREATMENTS = ["square", "stitch", "dot", "halftone", "dither", "scan"] as const;
type Treatment = (typeof TREATMENTS)[number];

// The resolve animation is tuned here for now; it is not part of the interface.
const MOTION = { dur: 1400, step: 1, floor: 1, hold: 0, fade: 0.12 };
const THR = 0.5;
const GAP = 8; // % of a pixel left between squares
const GRID = "#2a2a2a"; // fallback for the --grid token: neutral grey lines, whatever the ink or paper

const WEIGHT_NAMES: Record<number, string> = { 100: "Thin", 200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black" };
const DEFAULTS = { text: "bit rot", font: "UnifrakturMaguntia", size: 200, lh: 0, track: 0, mode: "w", box: 0, bh: 0, align: "center", weight: 400, italic: false, faceOf: "UnifrakturMaguntia", cell: 4, style: "square" as Treatment, ink: "#ff3b1f", paper: "#000000", g: [] as string[] };
type State = typeof DEFAULTS;
type NumKey = "size" | "lh" | "track" | "box" | "bh";
// Fields that read "Auto" when empty (stored as 0)
const AUTO: NumKey[] = ["lh", "box"];
const KEY = "bitrot:v3"; // v3: Figma-style type values (size in px, letter spacing in %)
const EDIT_KEY = "bitrot:v3:edits";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const TIP: Record<Tool, string> = {
  b: "Click a pixel to flip it, drag to paint",
  e: "Drag to erase pixels",
  v: "Drag to select · drag inside to move · ⌥ drag copies",
};

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2);
const mk = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const ctx = (c: HTMLCanvasElement, opts?: CanvasRenderingContext2DSettings) => c.getContext("2d", opts) as CanvasRenderingContext2D;
const fontStr = (f: Font, px: number) => `${f.s} ${f.w} ${px}px "${f.fam}"`;
const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const pad = (n: number) => String(n).padStart(3, "0");

export function shortcutList() {
  return [
    ["B", "Pencil"],
    ["E", "Eraser"],
    ["V / M", "Select + move"],
    ["⌥ Drag", "Duplicate selection"],
    ["← ↑ → ↓", "Nudge 1 px · ⇧ 10 px"],
    ["⌫", "Clear selection"],
    ["⌘A", "Select all"],
    ["⌘D", "Deselect"],
    ["⌘Z", "Undo"],
    ["⇧⌘Z", "Redo"],
    ["Esc", "Deselect · exit edit"],
    ["↵", "Resolve"],
    ["⌘R", "Reset everything"],
  ] as const;
}

export function mount(root: HTMLElement): () => void {
  const q = <T extends HTMLElement = HTMLElement>(k: string) => root.querySelector<T>(`[data-br="${k}"]`) as T;
  const setT = (k: string, v: string) => { const el = root.querySelector<HTMLElement>(`[data-br="${k}"]`); if (el) el.textContent = v; };
  const qa = (sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
  const offs: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, ev: K | string, fn: (e: HTMLElementEventMap[K]) => void, opts?: boolean | AddEventListenerOptions) => {
    el.addEventListener(ev, fn as EventListener, opts);
    offs.push(() => el.removeEventListener(ev, fn as EventListener, opts));
  };

  // ---------- state
  const S: State = { ...DEFAULTS, g: [] };
  try {
    Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {}
  S.style = "square"; // square bitmap only; the other treatments are no longer offered
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  };
  const fonts: Font[] = FONTS.slice();
  let fontIdx = Math.max(0, fonts.findIndex((f) => f.l === S.font));

  const cv = q<HTMLCanvasElement>("cv");
  const cx = ctx(cv);
  const stage = q("stage");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let W = 1, H = 1, dpr = 1, src: HTMLCanvasElement | null = null;
  const cache = new Map<number, HTMLCanvasElement>(), lit = new Map<number, number>(), covs = new Map<number, Cov>();
  let t = 0, target = 0, last = 0, raf = 0, buildN = 0, curPx = 0, shown = -1, alive = true;

  const bc = () => Math.max(1, Math.round(S.cell * dpr));
  const gdim = () => { const b = bc(); return { gw: Math.ceil(W / b), gh: Math.ceil(H / b) }; };

  // ---------- rendering
  // The face as set in the Type section: weight overrides the face (synthesised where missing); italic follows the face
  const face = (f: Font): Font => ({ ...f, w: S.weight || f.w, s: S.italic ? "italic" : f.s });
  const cased = (txt: string) => txt;
  // Width scales horizontally, tracking adds space between glyphs (in thousandths of an em),
  // size scales the fit-to-canvas size. Glyphs are placed one by one only when tracked, so
  // ligatures and kerning stay intact otherwise.
  // Set like Figma: size in px, letter spacing in % of the size, line height Auto (the face's own)
  // or %, kerning on or off, and a text box that is Auto width or a fixed width the lines wrap to,
  // aligned left, centre or right inside it. The block is centred on the canvas.
  // Resizing, as in Figma: Auto width keeps each paragraph on one line; Auto height wraps to a
  // fixed width and grows downward; a typed height fixes the box (mode "fixed"), lines set from its top.
  let blockW = 0, blockH = 0;
  function textPlate(c: CanvasRenderingContext2D, w: number, h: number, f0: Font, raw: string, ink: string) {
    const f = face(f0), txt = cased(raw), px = Math.max(1, S.size * dpr), tr = (S.track / 100) * px;
    c.font = fontStr(f, px);
    try { (c as CanvasRenderingContext2D & { fontKerning: string }).fontKerning = "normal"; } catch {}
    const meas = (str: string) => { const n = Array.from(str).length; return c.measureText(str).width + tr * Math.max(0, n - 1); };
    const maxW = S.mode !== "w" && S.box ? S.box * dpr : Infinity, lines: string[] = [];
    for (const para of txt.split("\n")) {
      let cur = "";
      for (const word of para.split(" ")) {
        const next = cur ? cur + " " + word : word;
        if (cur && meas(next) > maxW) { lines.push(cur); cur = word; } else cur = next;
      }
      lines.push(cur);
    }
    const fm = c.measureText("Hg"), fa = fm.fontBoundingBoxAscent || px * 0.8, fd = fm.fontBoundingBoxDescent || px * 0.2;
    const lh = S.lh ? (S.lh / 100) * px : fa + fd;
    const widths = lines.map(meas), bw = maxW < Infinity ? maxW : Math.max(1, ...widths);
    const bh = S.mode === "fixed" && S.bh ? S.bh * dpr : lh * lines.length;
    blockW = bw; blockH = bh;
    const bx = (w - bw) / 2, by = (h - bh) / 2;
    c.fillStyle = ink;
    lines.forEach((ln, i) => {
      const lw = widths[i], x = S.align === "left" ? bx : S.align === "right" ? bx + bw - lw : bx + (bw - lw) / 2;
      const y = by + i * lh + (lh - (fa + fd)) / 2 + fa;
      if (!tr) { c.fillText(ln, x, y); return; }
      let pre = "";
      Array.from(ln).forEach((ch, k) => { c.fillText(ch, x + c.measureText(pre).width + tr * k, y); pre += ch; });
    });
    pk = px / 100;
    showDims();
  }
  // W and H always show the text box, measured or set
  function showDims() {
    const set = (k: string, v: number) => { const el = root.querySelector<HTMLInputElement>(`[data-num="${k}"]`); if (el && document.activeElement !== el) el.value = String(Math.round(v)); };
    set("box", S.mode === "w" ? blockW / dpr : S.box);
    set("bh", S.mode === "fixed" ? S.bh : blockH / dpr);
  }
  // Weights each family really has, found by asking Google Fonts for each one; uploads have their own
  const wcache = new Map<string, number[]>(), wpend = new Set<string>();
  const wkey = (f: Font) => f.fam + "|" + f.s;
  function weights(f: Font): number[] { return wcache.get(wkey(f)) || [f.w]; }
  async function probeWeights(f: Font) {
    const key = wkey(f);
    if (wcache.has(key) || wpend.has(key) || f.fam.startsWith("Uploaded ")) return;
    wpend.add(key);
    const fam = encodeURIComponent(f.fam).replace(/%20/g, "+"), it = f.s === "italic";
    const ws = [100, 200, 300, 400, 500, 600, 700, 800, 900];
    const ok = await Promise.all(ws.map((w) => fetch(`https://fonts.googleapis.com/css2?family=${fam}:${it ? `ital,wght@1,${w}` : `wght@${w}`}`).then((r) => r.ok, () => false)));
    const have = ws.filter((_, i) => ok[i]);
    wpend.delete(key);
    if (!have.length) return; // offline or not a Google family: keep the face's own weight
    wcache.set(key, have);
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = `https://fonts.googleapis.com/css2?family=${fam}:${it ? "ital,wght@" + have.map((w) => "1," + w).join(";") : "wght@" + have.join(";")}&display=swap`;
    document.head.appendChild(l);
    if (!alive) return;
    if (wkey(fonts[fontIdx] || fonts[0]) === key) { fillWeights(); build(); }
  }
  function fillWeights() {
    const el = root.querySelector<HTMLSelectElement>('[data-br="weight"]');
    const f = fonts[fontIdx] || fonts[0];
    if (!el || !f) return;
    const ws = weights(f);
    if (!ws.includes(S.weight)) { S.weight = ws.reduce((a, b) => (Math.abs(b - S.weight) < Math.abs(a - S.weight) ? b : a)); save(); }
    el.innerHTML = "";
    for (const w of ws) el.add(new Option(WEIGHT_NAMES[w] || String(w), String(w), false, w === S.weight));
    el.disabled = ws.length < 2;
  }
  // Plate units: the type's size / 100, measured from the canvas centre
  let pk = 1;
  const toU = (X: number, Y: number): [number, number] => [(X - W / 2) / pk, (Y - H / 2) / pk];
  const toX = (u: number) => W / 2 + u * pk, toY = (u: number) => H / 2 + u * pk;
  function apply(c: CanvasRenderingContext2D, o: Op) {
    const x = toX(o.x), y = toY(o.y), w = o.w * pk, h = o.h * pk;
    c.save();
    if (o.t === "p") {
      c.globalCompositeOperation = o.v ? "source-over" : "destination-out";
      c.fillStyle = S.ink;
      c.fillRect(x, y, w, h);
    } else {
      const sx = Math.round(x), sy = Math.round(y), sw = Math.max(1, Math.round(w)), sh = Math.max(1, Math.round(h));
      const tmp = mk(sw, sh);
      ctx(tmp).drawImage(c.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
      if (!o.c) c.clearRect(sx, sy, sw, sh);
      c.drawImage(tmp, Math.round(sx + o.dx * pk), Math.round(sy + o.dy * pk));
    }
    c.restore();
  }
  function plate() {
    const f = fonts[fontIdx] || fonts[0];
    src = mk(W, H);
    const c = ctx(src);
    textPlate(c, W, H, f, S.text.trim() || " ", S.ink);
    for (const o of ops) apply(c, o);
  }

  async function build() {
    const n = ++buildN, f = fonts[fontIdx] || fonts[0], txt = S.text.trim() || " ";
    // A newly picked face brings its own weight and style into the Type controls
    if (S.faceOf !== f.l) { S.faceOf = f.l; S.weight = f.w; S.italic = f.s === "italic"; save(); syncUI(); }
    fillWeights(); probeWeights(f);
    try { await document.fonts.load(fontStr(face(f), 100), cased(txt)); } catch {}
    if (n !== buildN || !alive) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(cv.clientWidth * dpr);
    H = Math.round(cv.clientHeight * dpr);
    cv.width = W;
    cv.height = H;
    syncEdits();
    plate();
    refresh();
  }

  function refresh() {
    cache.clear(); covs.clear(); lit.clear();
    bitmap(bc());
    meta();
    shown = -1;
    draw();
    warm();
  }

  // Measure every size the resolve passes through while idle, so the first run is smooth
  let warmN = 0;
  function warm() {
    const n = ++warmN;
    let z = S.cell;
    const next = () => {
      if (n !== warmN || z < 1 || !alive) return;
      cover(Math.max(1, Math.round(z * dpr)));
      z--;
      setTimeout(next, 0);
    };
    setTimeout(next, 60);
  }

  function meta() {
    const { gw, gh } = gdim();
    setT("mGrid", `${S.cell} px · ${gw}×${gh}`);
    setT("mLit", (lit.get(bc()) || 0).toLocaleString());
  }

  function cover(cell: number): Cov {
    const hit = covs.get(cell);
    if (hit) return hit;
    const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
    let c0 = mk(gw * cell, gh * cell);
    if (src) ctx(c0).drawImage(src, 0, 0);
    let w = c0.width, h = c0.height;
    while (w / 2 > gw) {
      const nw = Math.max(gw, Math.ceil(w / 2)), nh = Math.max(gh, Math.ceil(h / 2));
      const n = mk(nw, nh), x = ctx(n);
      x.imageSmoothingQuality = "high";
      x.drawImage(c0, 0, 0, nw, nh);
      c0 = n; w = nw; h = nh;
    }
    const s = mk(gw, gh), c = ctx(s, { willReadFrequently: true });
    c.imageSmoothingQuality = "high";
    c.drawImage(c0, 0, 0, gw, gh);
    const d = c.getImageData(0, 0, gw, gh).data, a = new Float32Array(gw * gh);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    const r = { gw, gh, a };
    covs.set(cell, r);
    return r;
  }

  // Edits: an ordered list of paint and move operations replayed onto the type (see Op)
  let ops: Op[] = [], hist: Op[][] = [], redo: Op[][] = [];
  let stroke: Set<number> | null = null, paintVal = 1, editing = false, edSig = "", tool: Tool = "b";
  let selR: Rect | null = null, float: Float | null = null, drag: Drag | null = null;
  const eff = cover;

  // One shape per lit cell: r = rect, c = circle, x = cross-stitch
  function cells(cell: number, emit: (k: "r" | "c" | "x", a: number, b: number, w: number, h: number) => void) {
    const { gw, gh, a } = eff(cell), g = (cell * GAP) / 200, r0 = cell / 2, st = S.style;
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const v = a[y * gw + x];
        if (v < 0.03) continue;
        const px = x * cell, py = y * cell;
        if (st === "square") { if (v >= THR) emit("r", px + g, py + g, cell - 2 * g, cell - 2 * g); }
        else if (st === "stitch") { if (v >= THR) emit("x", px + g, py + g, cell - 2 * g, cell - 2 * g); }
        else if (st === "dot") { if (v >= THR) emit("c", px + r0, py + r0, r0 - g, 0); }
        else if (st === "halftone") { const r = (r0 - g) * Math.sqrt(clamp(v)) * 1.1; if (r > 0.35) emit("c", px + r0, py + r0, r, 0); }
        else if (st === "dither") { if (clamp(v) > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) emit("r", px + g, py + g, cell - 2 * g, cell - 2 * g); }
        else { const h = (cell - 2 * g) * Math.min(1, clamp(v) * 1.15); if (h > 0.35) emit("r", px, py + (cell - h) / 2, cell, h); }
      }
  }

  // Fine grids: one texel per cell, scaled up with no smoothing
  function blit(cell: number): [HTMLCanvasElement, number] {
    const { gw, gh, a } = eff(cell), g = mk(gw, gh), gc = ctx(g), id = gc.createImageData(gw, gh), [r, gr, b] = rgb(S.ink), st = S.style;
    let n = 0;
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x, v = a[i];
        const lit = st === "dither" ? clamp(v) > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 : v >= THR;
        if (lit) { n++; const j = i * 4; id.data[j] = r; id.data[j + 1] = gr; id.data[j + 2] = b; id.data[j + 3] = 255; }
      }
    gc.putImageData(id, 0, 0);
    const L = mk(W, H), c = ctx(L);
    c.imageSmoothingEnabled = false;
    c.drawImage(g, 0, 0, gw * cell, gh * cell);
    return [L, n];
  }
  function keep(cell: number, L: HTMLCanvasElement, n: number) {
    cache.set(cell, L); lit.set(cell, n);
    const b = bc();
    for (const k of cache.keys()) { if (cache.size <= 12) break; if (k !== b) cache.delete(k); }
    return L;
  }
  function bitmap(cell: number): HTMLCanvasElement {
    const hit = cache.get(cell);
    if (hit) { cache.delete(cell); cache.set(cell, hit); return hit; }
    if (cell < 5) { const [L, n] = blit(cell); return keep(cell, L, n); }
    const L = mk(W, H), c = ctx(L);
    let n = 0;
    c.fillStyle = c.strokeStyle = S.ink;
    c.lineCap = "round";
    c.beginPath();
    cells(cell, (k, a, b, w, h) => {
      n++;
      if (k === "r") c.rect(a, b, w, h);
      else if (k === "x") { c.moveTo(a, b); c.lineTo(a + w, b + h); c.moveTo(a + w, b); c.lineTo(a, b + h); }
      else { c.moveTo(a + w, b); c.arc(a, b, w, 0, Math.PI * 2); }
    });
    if (S.style === "stitch") { c.lineWidth = Math.max(1, cell * 0.2); c.stroke(); } else c.fill();
    return keep(cell, L, n);
  }

  // The grid behind the pixels: neutral, one square per pixel, refining and fading with the resolve
  function lines(cell: number, alpha: number) {
    if (!(S.style === "square" || editing) || alpha <= 0 || cell / dpr < 2) return; // at 1px the lines just tint the surface grey
    cx.save();
    cx.globalAlpha = alpha;
    cx.strokeStyle = grid();
    cx.lineWidth = 1;
    cx.beginPath();
    // No lines on the canvas edges: they would double the 1px panel border
    for (let x = cell; x < W; x += cell) { const p = Math.round(x) + 0.5; cx.moveTo(p, 0); cx.lineTo(p, H); }
    for (let y = cell; y < H; y += cell) { const p = Math.round(y) + 0.5; cx.moveTo(0, p); cx.lineTo(W, p); }
    cx.stroke();
    cx.restore();
  }

  // Resolve = the pixel-size slider dragged down one size at a time, then the real type
  function sizeAt(p: number) {
    const a = S.cell, b = Math.min(MOTION.floor, S.cell);
    const z = Math.round((a + (b - a) * p) / MOTION.step) * MOTION.step;
    return Math.min(a, Math.max(b, z));
  }
  function frame(e: number) {
    cx.clearRect(0, 0, W, H);
    if (!src) return;
    const base = bc();
    if (e <= 0) { lines(base, 1); cx.drawImage(bitmap(base), 0, 0); return; }
    if (e >= 1) { cx.drawImage(src, 0, 0); return; }
    const h = MOTION.hold, f = MOTION.fade, run = Math.max(0.001, 1 - h - f);
    const px = sizeAt(clamp((e - h) / run)), cell = Math.max(1, Math.round(px * dpr));
    curPx = px;
    lines(cell, clamp(1 - e * 1.25));
    cx.drawImage(bitmap(cell), 0, 0);
    const k = f > 0 ? clamp((e - (1 - f)) / f) : 0;
    if (k > 0) { cx.globalAlpha = k; cx.drawImage(src, 0, 0); cx.globalAlpha = 1; }
  }
  function draw() {
    const tq = clamp(t);
    if (raf && tq === shown) return;
    shown = tq;
    frame(ease(tq));
    setT("mState", tq <= 0 ? "Bitmap" : tq >= 1 ? "Vector" : `${target ? "Resolving" : "Rasterising"} · ${curPx} px`);
  }
  function tick(now: number) {
    if (!alive) return;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    const step = reduce ? 1 : dt / MOTION.dur;
    t = target > t ? Math.min(target, t + step) : Math.max(target, t - step);
    draw();
    if (t !== target) raf = requestAnimationFrame(tick);
    else { raf = 0; last = 0; draw(); }
  }
  function go(v: number) {
    target = v;
    q("bitSwitch").setAttribute("aria-checked", String(!v)); // Bit on = the pixel grid
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }

  // ---------- edits, stored per word and face in this browser
  const sig = () => [S.text, fonts[fontIdx]?.l].join("|");
  type Store = Record<string, { o: Op[]; at: number }>;
  const readStore = (): Store => { try { const o = JSON.parse(localStorage.getItem(EDIT_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
  function syncEdits() {
    const g = sig();
    if (g === edSig) return;
    edSig = g; ops = []; hist = []; redo = []; selR = null; float = null;
    const hit = readStore()[g];
    if (hit && Array.isArray(hit.o)) ops = hit.o;
    edCount();
  }
  function saveEdits() {
    const st = readStore();
    if (ops.length) st[edSig] = { o: ops, at: Date.now() }; else delete st[edSig];
    const keys = Object.keys(st).sort((a, b) => st[b].at - st[a].at);
    for (const k of keys.slice(24)) delete st[k];
    try { localStorage.setItem(EDIT_KEY, JSON.stringify(st)); } catch {}
  }
  function edCount() {
    const n = ops.length;
    const status = selR ? `${selR.x1 - selR.x0 + 1}×${selR.y1 - selR.y0 + 1} selected` : n ? "Edited" : "";
    q("tip").textContent = (status ? status + " · " : "") + TIP[tool];
    (q("undo") as HTMLButtonElement).disabled = !hist.length;
    (q("redo") as HTMLButtonElement).disabled = !redo.length;
    (q("clear") as HTMLButtonElement).disabled = !n;
  }

  function cellAt(e: PointerEvent): Cell | null {
    const r = cv.getBoundingClientRect(), b = bc(), { gw, gh } = gdim();
    const x = Math.floor(((e.clientX - r.left) * dpr) / b), y = Math.floor(((e.clientY - r.top) * dpr) / b);
    return x < 0 || y < 0 || x >= gw || y >= gh ? null : { x, y, i: y * gw + x };
  }
  const isOn = (i: number) => (cover(bc()).a[i] || 0) >= THR;
  // A rectangle of base-grid cells, in plate units
  function cellsOp(r: Rect): { x: number; y: number; w: number; h: number } {
    const b = bc(), [x, y] = toU(r.x0 * b, r.y0 * b);
    return { x, y, w: ((r.x1 - r.x0 + 1) * b) / pk, h: ((r.y1 - r.y0 + 1) * b) / pk };
  }
  // Replay everything onto a fresh plate (moves, undo); paint strokes draw in place instead
  function rebuild() { if (!W) return; plate(); covs.clear(); repaint(); }

  let pend = 0;
  function repaint() {
    if (pend) return;
    pend = requestAnimationFrame(() => {
      pend = 0; cache.clear(); lit.clear(); shown = -1; warm();
      bitmap(bc()); draw(); meta(); edCount(); showSel();
    });
  }
  // History keeps whole snapshots, so paint, erase, move and delete all undo the same way
  function snap() { hist.push(ops.slice()); if (hist.length > 200) hist.shift(); redo = []; }
  function restore(from: Op[][], to: Op[][]) {
    const m = from.pop();
    if (!m) return;
    to.push(ops.slice()); ops = m; float = null; selR = null; saveEdits(); rebuild();
  }
  const undo = () => { commit(); restore(hist, redo); };
  const redoIt = () => { commit(); restore(redo, hist); };

  function paint(c: Cell | null) {
    if (!c || !stroke || stroke.has(c.i) || !src) return;
    stroke.add(c.i);
    const o: Op = { t: "p", v: paintVal, ...cellsOp({ x0: c.x, y0: c.y, x1: c.x, y1: c.y }) };
    ops = [...ops, o];
    apply(ctx(src), o);
    const b = bc(), base = cover(b);
    base.a[c.i] = paintVal;
    for (const k of [...covs.keys()]) if (k !== b) covs.delete(k);
    repaint();
  }
  function endStroke() {
    if (stroke) { if (!stroke.size) hist.pop(); stroke = null; saveEdits(); edCount(); }
    if (drag) { if (drag.mode === "marquee" && !drag.moved) selR = null; drag = null; saveEdits(); showSel(); edCount(); }
  }

  // Selection lifts its lit pixels into a floating layer; it is stamped down on deselect,
  // a tool change or a new selection.
  const inSel = (c: Cell | null) => !!(selR && c && c.x >= selR.x0 && c.x <= selR.x1 && c.y >= selR.y0 && c.y <= selR.y1);
  function showSel() {
    const el = q("sel");
    if (!selR || !editing) { el.style.display = "none"; return; }
    const b = bc() / dpr;
    Object.assign(el.style, {
      display: "block",
      width: (selR.x1 - selR.x0 + 1) * b + "px",
      height: (selR.y1 - selR.y0 + 1) * b + "px",
      transform: `translate(${selR.x0 * b}px,${selR.y0 * b}px)`,
    });
  }
  // Lifting keeps the edits from before it; while it floats, the move is one op on top of them
  function lift(copy: boolean) {
    if (float || !selR) return;
    snap();
    float = { base: ops.slice(), r: { ...selR }, copy, x: selR.x0, y: selR.y0, w: selR.x1 - selR.x0, h: selR.y1 - selR.y0 };
  }
  function place(x: number, y: number) {
    if (!float) return;
    float.x = x; float.y = y;
    const b = bc(), r = float.r, dx = ((x - r.x0) * b) / pk, dy = ((y - r.y0) * b) / pk;
    ops = dx || dy || float.copy ? [...float.base, { t: "m", ...cellsOp(r), dx, dy, c: float.copy }] : float.base.slice();
    selR = { x0: x, y0: y, x1: x + float.w, y1: y + float.h };
    rebuild();
  }
  function commit() { if (float) { float = null; saveEdits(); } }
  function deselect() { commit(); selR = null; showSel(); edCount(); }
  function nudge(dx: number, dy: number) {
    if (!selR) return;
    lift(false);
    if (float) place(float.x + dx, float.y + dy);
    saveEdits();
  }
  function delSel() {
    if (!selR) return;
    if (float) { ops = float.copy ? float.base.slice() : [...float.base, { t: "p", v: 0, ...cellsOp(float.r) }]; float = null; }
    else { snap(); ops = [...ops, { t: "p", v: 0, ...cellsOp(selR) }]; }
    selR = null; saveEdits(); rebuild();
  }
  function selectAll() {
    commit();
    const { gw, gh } = gdim();
    selR = { x0: 0, y0: 0, x1: gw - 1, y1: gh - 1 };
    showSel(); edCount();
  }

  function hover(e: PointerEvent) {
    const c = cellAt(e), h = q("hov");
    stage.classList.toggle("is-over", tool === "v" && inSel(c));
    const r = cv.getBoundingClientRect(), b = bc() / dpr;
    setT("mCur", `x ${pad(Math.floor((e.clientX - r.left) / b))}  y ${pad(Math.floor((e.clientY - r.top) / b))}`);
    if (!editing || !c || tool === "v") { h.style.display = "none"; return; }
    Object.assign(h.style, { display: "block", width: b + "px", height: b + "px", transform: `translate(${c.x * b}px,${c.y * b}px)` });
  }

  // Pressing on the canvas takes the keyboard back from any panel field, so B / E / V switch tools
  const release = () => { const a = document.activeElement as HTMLElement | null; if (a && a !== document.body && root.contains(a)) a.blur(); };
  on(stage, "pointerdown", release, true);
  on(stage, "pointerdown", (e: PointerEvent) => {
    if (!editing || e.button > 0) return;
    e.preventDefault();
    const c = cellAt(e);
    if (!c) return;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    if (tool === "v") {
      if (inSel(c)) {
        // What's floating stays a layer over the canvas until you deselect, so moving it never grabs
        // what's underneath. ⌥ stamps it down and lifts a fresh copy, as Figma does.
        if (e.altKey) commit();
        const lifted = !float;
        lift(e.altKey);
        if (float) drag = { mode: "move", sx: c.x, sy: c.y, ox: float.x, oy: float.y, lifted };
      } else {
        commit();
        selR = { x0: c.x, y0: c.y, x1: c.x, y1: c.y };
        drag = { mode: "marquee", sx: c.x, sy: c.y };
        showSel();
      }
      edCount();
      return;
    }
    snap();
    stroke = new Set();
    paintVal = tool === "e" ? 0 : isOn(c.i) ? 0 : 1;
    paint(c);
  });
  on(stage, "pointermove", (e: PointerEvent) => {
    hover(e);
    if (!editing) return;
    const c = cellAt(e);
    if (stroke) { paint(c); return; }
    if (!drag) return;
    const r = cv.getBoundingClientRect(), b = bc(), { gw, gh } = gdim();
    const x = Math.floor(((e.clientX - r.left) * dpr) / b), y = Math.floor(((e.clientY - r.top) * dpr) / b);
    if (drag.mode === "marquee") {
      const cxp = Math.max(0, Math.min(gw - 1, x)), cyp = Math.max(0, Math.min(gh - 1, y));
      if (cxp !== drag.sx || cyp !== drag.sy) drag.moved = true;
      selR = { x0: Math.min(drag.sx, cxp), y0: Math.min(drag.sy, cyp), x1: Math.max(drag.sx, cxp), y1: Math.max(drag.sy, cyp) };
      showSel(); edCount();
    } else if (float) {
      const nx = drag.ox + x - drag.sx, ny = drag.oy + y - drag.sy;
      const copy = drag.lifted ? e.altKey : float.copy; // ⌥ only decides copy-or-move for the drag that lifted
      if (nx !== float.x || ny !== float.y || float.copy !== copy) { float.copy = copy; place(nx, ny); }
    }
  });
  on(stage, "pointerup", () => { if (editing) endStroke(); });
  on(stage, "pointercancel", endStroke);
  on(stage, "pointerleave", () => { setT("mCur", "—"); q("hov").style.display = "none"; });

  function setTool(k: Tool) {
    if (k !== "v") deselect();
    tool = k;
    root.classList.toggle("tool-v", k === "v");
    qa("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(editing && b.dataset.tool === k)));
    edCount();
  }
  function setEditing(v: boolean, k?: Tool) {
    if (!v) deselect();
    editing = v;
    root.classList.toggle("is-editing", v);
    if (v && (t > 0 || target > 0)) { t = 0; target = 0; go(0); }
    setTool(k || tool);
    shown = -1; draw(); showSel();
  }
  qa("[data-tool]").forEach((b) => on(b, "click", () => {
    const k = b.dataset.tool as Tool;
    if (editing && tool === k) setEditing(false); else setEditing(true, k);
  }));
  on(q("undo"), "click", undo);
  on(q("redo"), "click", redoIt);
  on(q("done"), "click", () => setEditing(false));
  on(q("clear"), "click", () => { if (!ops.length) return; commit(); snap(); ops = []; selR = null; saveEdits(); rebuild(); });
  const resolveTo = (v: number) => { if (editing) setEditing(false); go(v); };
  on(q("bitSwitch"), "click", () => resolveTo(target ? 0 : 1));

  // Shortcuts follow Photoshop, Aseprite and Figma: B pencil, E eraser, V/M select, ⌥ drag copies
  const altState = (e: KeyboardEvent) => {
    root.classList.toggle("is-alt", e.altKey);
    if (drag && drag.mode === "move" && drag.lifted && float && float.copy !== e.altKey) { float.copy = e.altKey; place(float.x, float.y); }
  };
  on(window, "keyup", (e: KeyboardEvent) => { if (e.key === "Alt") altState(e); }, true);
  on(window, "blur", () => root.classList.remove("is-alt"));
  on(root, "br:tokens", () => { gridColor = ""; shown = -1; draw(); }); // the colours box changed a token the canvas uses
  on(window, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Alt") { altState(e); e.preventDefault(); return; }
    const el = e.target as HTMLElement;
    const own = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    // ⌘R resets from anywhere, fields included (⇧⌘R still reloads the page)
    if (e.metaKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "r") { own(); (el as HTMLElement).blur?.(); resetAll(); return; }
    if (el.closest?.("input,select,textarea")) { if (e.key === "Escape" && root.contains(el)) el.blur(); return; } // Esc leaves a field
    if (el.closest?.("button") && (e.key === "Enter" || e.key === " ")) return;
    const k = e.key.toLowerCase(), mod = e.metaKey;
    if (mod && k === "z") { own(); if (e.shiftKey) redoIt(); else undo(); return; }
    if (mod && k === "a" && editing) { own(); if (tool !== "v") setTool("v"); selectAll(); return; }
    if (mod && k === "d" && editing) { own(); deselect(); return; }
    if (mod || e.altKey) return;
    if (k === "b" || k === "e" || k === "v" || k === "m") { own(); setEditing(true, k === "m" ? "v" : (k as Tool)); return; }
    if (!editing) { if (k === "enter") { own(); resolveTo(target ? 0 : 1); } return; }
    if (k === "escape") { own(); if (selR) deselect(); else setEditing(false); return; }
    if (k === "enter") { own(); deselect(); return; }
    if ((k === "backspace" || k === "delete") && selR) { own(); delSel(); return; }
    const A = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] } as Record<string, number[]>)[k];
    if (A && selR) { own(); const n = e.shiftKey ? 10 : 1; nudge(A[0] * n, A[1] * n); }
  }, true);

  // ---------- controls
  const sel = q<HTMLInputElement>("font"), flist = q("fontList");
  const msg = (s: string, k = "msg") => {
    const m = q(k);
    m.textContent = s;
    window.clearTimeout(Number(m.dataset.t || 0));
    m.dataset.t = String(window.setTimeout(() => { m.textContent = ""; }, 3500));
  };
  function fillFonts() {
    sel.value = fonts[fontIdx]?.l || "";
  }
  function syncUI() {
    q<HTMLInputElement>("word").value = S.text;
    fillFonts();
    q<HTMLInputElement>("cell").value = String(S.cell);
    q("cellv").textContent = String(S.cell).padStart(2, "0");
    // fill runs to the thumb: value v sits on tick v of N, at v / (N + 1) of the width
    q("cell").style.setProperty("--p", `${(S.cell / (maxCell() + 1)) * 100}%`);
    q<HTMLInputElement>("ink").value = S.ink;
    q<HTMLInputElement>("paper").value = S.paper;
    q("inkv").textContent = S.ink.toUpperCase();
    q("paperv").textContent = S.paper.toUpperCase();
    qa("[data-style]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === S.style)));
    setT("stylev", S.style[0].toUpperCase() + S.style.slice(1));
    qa("[data-num]").forEach((el) => { const k = el.dataset.num as NumKey; if (document.activeElement !== el) (el as HTMLInputElement).value = AUTO.includes(k) && !S[k] ? "" : String(S[k]); });
    qa("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode)));
    qa("[data-align]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.align === S.align)));
    theme();
  }
  // The paper themes the whole tool: CSS mixes every UI colour from it toward a contrast colour,
  // white on dark paper and black on light (by relative luminance, the crossover near mid grey)
  function theme() {
    const n = parseInt(S.paper.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const lum = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    root.style.setProperty("--paper", S.paper);
    root.style.setProperty("--ink", S.ink);
    root.style.setProperty("--fg-base", lum > 0.18 ? "#000000" : "#ffffff");
    root.classList.toggle("is-light", lum > 0.18);
    gridColor = "";
  }
  // The grid's colour, resolved from the --grid token for the canvas
  let gridColor = "";
  const probe = document.createElement("i");
  function grid() {
    if (gridColor) return gridColor;
    probe.style.cssText = "position:absolute;width:0;height:0;color:var(--grid)";
    root.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    const t = ctx(mk(1, 1));
    t.fillStyle = GRID; t.fillStyle = c; // normalise; unparseable stays the fallback
    return (gridColor = String(t.fillStyle));
  }
  // The slider's max is the number of pixel steps, one tick each (--r-n in bit-rot.css)
  const maxCell = () => Math.max(2, +q<HTMLInputElement>("cell").max || 32);
  function setCell(v: number) {
    S.cell = Math.max(1, Math.min(maxCell(), Math.round(v)));
    save(); syncUI(); refresh();
  }
  let tt0 = 0;
  on(q("word"), "input", (e: Event) => {
    S.text = (e.target as HTMLInputElement).value; save();
    clearTimeout(tt0); tt0 = window.setTimeout(build, 100);
  });
  // Typeface search: loaded faces first, then Google families, loaded on pick
  type Opt = { l: string; i?: number; g?: boolean };
  let gAll = GOOGLE.slice(), fq = false, fhi = 0, fitems: Opt[] = [];
  fetch("https://fonts.google.com/metadata/fonts").then((r) => r.text()).then((tx) => {
    const j = JSON.parse(tx.replace(/^\)\]\}'/, ""));
    const n: string[] = (j.familyMetadataList || []).map((f: { family?: string }) => f.family).filter(Boolean);
    if (n.length > 100) gAll = n;
  }).catch(() => {});
  function fopts(): Opt[] {
    const s = fq ? sel.value.trim().toLowerCase() : "";
    const have = new Set(fonts.map((f) => f.fam));
    let all: Opt[] = (fonts.map((f, i) => ({ l: f.l, i })) as Opt[]).concat(gAll.filter((n) => !have.has(n)).map((n) => ({ l: n, g: true })));
    if (s) {
      all = all.filter((o) => o.l.toLowerCase().includes(s));
      all.sort((a, b) => Number(b.l.toLowerCase().startsWith(s)) - Number(a.l.toLowerCase().startsWith(s)));
      if (!all.some((o) => o.l.toLowerCase() === s)) all.push({ l: sel.value.trim(), g: true });
    }
    return all.slice(0, 300);
  }
  function fmark() {
    [...flist.children].forEach((li, k) => li.setAttribute("aria-selected", String(k === fhi)));
    const li = flist.children[fhi] as HTMLElement | undefined;
    if (!li) return;
    sel.setAttribute("aria-activedescendant", li.id);
    if (li.offsetTop < flist.scrollTop) flist.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > flist.scrollTop + flist.clientHeight) flist.scrollTop = li.offsetTop + li.offsetHeight - flist.clientHeight;
  }
  function fopen() {
    fitems = fopts();
    fhi = fq ? 0 : Math.max(0, fitems.findIndex((o) => o.i === fontIdx));
    flist.replaceChildren(...fitems.map((o, k) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.id = "br-fo-" + k;
      li.textContent = o.l;
      if (o.g) { const tg = document.createElement("i"); tg.textContent = "Google"; li.append(tg); }
      li.addEventListener("pointerdown", (ev) => { ev.preventDefault(); fpick(o); });
      return li;
    }));
    flist.hidden = !fitems.length;
    sel.setAttribute("aria-expanded", String(!flist.hidden));
    fmark();
  }
  function fclose() {
    flist.hidden = true;
    sel.setAttribute("aria-expanded", "false");
    sel.removeAttribute("aria-activedescendant");
    fq = false;
  }
  function fpick(o: Opt) {
    fclose();
    sel.blur();
    if (o.i !== undefined) { fontIdx = o.i; S.font = fonts[o.i].l; save(); fillFonts(); build(); }
    else pickGoogle(o.l);
  }
  on(sel, "focus", () => { fq = false; sel.select(); fopen(); });
  on(sel, "input", () => { fq = true; fopen(); });
  on(sel, "blur", () => { fclose(); fillFonts(); });
  on(sel, "keydown", (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flist.hidden) return fopen();
      fhi = Math.max(0, Math.min(fitems.length - 1, fhi + (e.key === "ArrowDown" ? 1 : -1)));
      fmark();
    } else if (e.key === "Enter") { e.preventDefault(); if (fitems[fhi]) fpick(fitems[fhi]); }
    else if (e.key === "Escape") { e.preventDefault(); sel.blur(); }
  });
  on(q("cell"), "input", (e: Event) => setCell(+(e.target as HTMLInputElement).value));
  // Type controls
  let tt1 = 0;
  const retype = () => { save(); syncUI(); clearTimeout(tt1); tt1 = window.setTimeout(build, 30); };
  const lim = (el: HTMLInputElement, v: number) => {
    const st = +el.step || 1;
    return Math.min(+el.max, Math.max(+el.min, Math.round(v / st) * st));
  };
  // Where an Auto field starts when you nudge or drag it
  const base = (k: NumKey) => (k === "box" && S.mode === "w") || (k === "bh" && S.mode !== "fixed") ? Math.round((k === "box" ? blockW : blockH) / dpr) : S[k] || (k === "lh" ? 120 : 0);
  // Setting a width wraps the text (Auto height); setting a height fixes the box, as in Figma
  const setNum = (k: NumKey, v: number) => { S[k] = v; if (k === "box" && S.mode === "w") S.mode = "h"; if (k === "bh") S.mode = "fixed"; };
  qa("[data-num]").forEach((el) => {
    const inp = el as HTMLInputElement, k = inp.dataset.num as NumKey, auto = AUTO.includes(k);
    on(inp, "input", () => {
      if (inp.value === "" && auto) { S[k] = 0; retype(); return; }
      if (inp.value === "" || inp.value === "-") return;
      setNum(k, lim(inp, +inp.value)); retype();
    });
    on(inp, "change", () => { inp.value = auto && !S[k] ? "" : String(S[k]); showDims(); });
    on(inp, "keydown", (e: KeyboardEvent) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      setNum(k, lim(inp, base(k) + (e.key === "ArrowUp" ? 1 : -1) * (+inp.step || 1) * (e.shiftKey ? 10 : 1)));
      inp.value = String(S[k]); retype();
    });
  });
  qa("[data-mode]").forEach((b) => on(b, "click", () => {
    const m = b.dataset.mode!;
    if (m === "h" && S.mode === "w") S.box = Math.round(blockW / dpr);
    S.mode = m; retype();
  }));
  on(q("weight"), "change", (e: Event) => { S.weight = +(e.target as HTMLSelectElement).value; retype(); });
  qa("[data-align]").forEach((b) => on(b, "click", () => { S.align = b.dataset.align!; retype(); }));
  // Drag a field or its label left or right to change its value (⇧ ten times faster).
  // A press on the field that doesn't move puts the cursor in it for typing.
  qa("[data-scrub]").forEach((el) => {
    const k = el.dataset.scrub as NumKey, inp = root.querySelector<HTMLInputElement>(`[data-num="${k}"]`)!;
    on(el, "pointerdown", (e: PointerEvent) => {
      if (e.button > 0 || document.activeElement === inp) return; // already typing: leave the cursor alone
      e.preventDefault();
      const x0 = e.clientX, v0 = base(k), st = +inp.step || 1, per = st >= 100 ? 24 : 3;
      let moved = false;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add("is-scrub");
      const mv = (ev: PointerEvent) => {
        if (!moved && Math.abs(ev.clientX - x0) < 3) return;
        moved = true;
        const v = lim(inp, v0 + Math.round((ev.clientX - x0) / per) * st * (ev.shiftKey ? 10 : 1));
        if (v !== S[k] || (k === "box" && S.mode === "w") || (k === "bh" && S.mode !== "fixed")) { setNum(k, v); retype(); }
      };
      const up = () => {
        el.removeEventListener("pointermove", mv as EventListener);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        el.classList.remove("is-scrub");
        if (!moved && el.classList.contains("br-num")) { inp.focus(); inp.select(); }
      };
      el.addEventListener("pointermove", mv as EventListener);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });
  });
  qa("[data-style]").forEach((b) => on(b, "click", () => { S.style = b.dataset.style as Treatment; save(); syncUI(); refresh(); }));
  on(q("ink"), "input", (e: Event) => { S.ink = (e.target as HTMLInputElement).value; save(); syncUI(); build(); });
  on(q("paper"), "input", (e: Event) => { S.paper = (e.target as HTMLInputElement).value; save(); syncUI(); shown = -1; draw(); });

  function addGoogle(name: string) {
    return new Promise<boolean>((res) => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=" + encodeURIComponent(name).replace(/%20/g, "+") + "&display=swap";
      l.onload = async () => {
        try { await document.fonts.load(`400 40px "${name}"`); } catch {}
        res([...document.fonts].some((f) => f.family.replace(/"/g, "") === name && f.status === "loaded"));
      };
      l.onerror = () => res(false);
      document.head.appendChild(l);
    });
  }
  async function pickGoogle(name: string) {
    const had = fonts.findIndex((f) => f.fam === name);
    if (had >= 0) { fontIdx = had; S.font = fonts[had].l; save(); fillFonts(); build(); return; }
    msg(`Loading ${name}…`, "fmsg");
    sel.value = name;
    if (!(await addGoogle(name))) { msg(`No Google Font named “${name}”`, "fmsg"); fillFonts(); return; }
    if (!S.g.includes(name)) S.g.push(name);
    fonts.push({ l: name, fam: name, w: 400, s: "normal" });
    fontIdx = fonts.length - 1; S.font = name; save(); fillFonts(); build(); msg(`${name} loaded`, "fmsg");
  }
  let up = 0;
  on(q("upload"), "change", async (e: Event) => {
    const input = e.target as HTMLInputElement, file = input.files?.[0];
    if (!file) return;
    try {
      const fam = `Uploaded ${++up}`, ff = new FontFace(fam, await file.arrayBuffer());
      await ff.load();
      document.fonts.add(ff);
      fonts.push({ l: file.name.replace(/\.\w+$/, ""), fam, w: 400, s: "normal" });
      fontIdx = fonts.length - 1; fillFonts(); build(); msg(`Using ${file.name}`, "fmsg");
    } catch { msg("That file couldn’t be read as a font", "fmsg"); }
    input.value = "";
  });

  // ---------- export
  function svgText() {
    const cell = bc(), k = 1 / dpr, f = (n: number) => +(n * k).toFixed(2), parts: string[] = [];
    cells(cell, (t, a, b, w, h) => parts.push(
      t === "r" ? `M${f(a)} ${f(b)}h${f(w)}v${f(h)}h${f(-w)}z`
        : t === "x" ? `M${f(a)} ${f(b)}l${f(w)} ${f(h)}M${f(a + w)} ${f(b)}l${f(-w)} ${f(h)}`
          : `M${f(a - w)} ${f(b)}a${f(w)} ${f(w)} 0 1 0 ${f(2 * w)} 0a${f(w)} ${f(w)} 0 1 0 ${f(-2 * w)} 0z`));
    const paint = S.style === "stitch" ? `fill="none" stroke="${S.ink}" stroke-width="${f(Math.max(1, cell * 0.2))}" stroke-linecap="round"` : `fill="${S.ink}"`;
    return { n: parts.length, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(W)} ${f(H)}" width="${f(W)}" height="${f(H)}"><rect width="100%" height="100%" fill="${S.paper}"/><path ${paint} d="${parts.join("")}"/></svg>` };
  }
  const slug = () => (S.text.trim() || "bit-rot").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bit-rot";
  const download = (href: string, name: string) => {
    const a = document.createElement("a");
    a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };
  on(q("saveSvg"), "click", () => {
    const url = URL.createObjectURL(new Blob([svgText().svg], { type: "image/svg+xml" }));
    download(url, `${slug()}-${S.cell}px.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  on(q("savePng"), "click", () => {
    if (!src) return;
    const c = mk(W, H), x = ctx(c);
    x.fillStyle = S.paper; x.fillRect(0, 0, W, H); x.drawImage(bitmap(bc()), 0, 0);
    download(c.toDataURL("image/png"), `${slug()}-${S.cell}px.png`);
  });

  // Back to the first visit: default word, face, size, colours and treatment, no edits, then the intro
  async function resetAll() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(EDIT_KEY); } catch {}
    if (editing) setEditing(false);
    Object.assign(S, { ...DEFAULTS, g: [] });
    fontIdx = Math.max(0, fonts.findIndex((f) => f.l === S.font));
    ops = []; hist = []; redo = []; selR = null; float = null; edSig = "";
    const up = q<HTMLInputElement>("upload"); if (up) up.value = "";
    cancelAnimationFrame(raf); raf = 0;
    syncUI(); edCount();
    t = 1; target = 1;
    q("bitSwitch").setAttribute("aria-checked", "false");
    await build();
    if (!alive) return;
    window.setTimeout(() => { if (alive && !editing && target === 1 && t === 1) go(0); }, 600);
  }

  // ---------- start
  let ro: ResizeObserver | null = null, rz = 0;
  (async () => {
    for (const n of S.g) if (await addGoogle(n)) fonts.push({ l: n, fam: n, w: 400, s: "normal" });
    fontIdx = Math.max(0, fonts.findIndex((f) => f.l === S.font));
    if (!alive) return;
    S.cell = Math.max(1, Math.min(maxCell(), S.cell));
    syncUI();
    edCount();
    t = 1; target = 1;
    await build();
    if (!alive) return;
    window.setTimeout(() => { if (alive && !editing && target === 1 && t === 1) go(0); }, 600);
    ro = new ResizeObserver(() => {
      if (src && (Math.round(cv.clientWidth * dpr) !== W || Math.round(cv.clientHeight * dpr) !== H)) {
        clearTimeout(rz); rz = window.setTimeout(build, 80);
      }
    });
    ro.observe(cv);
  })();

  // ---------- rot
  // A design game: stop working and the design decays. After a grace period, pixels shake loose,
  // break off and fall off the bottom of the window, faster the longer you stay still. Any input
  // resets the clock. Fallen pixels are gone from the design (undo can't bring them back: rot is
  // time, not an edit). The feel is set by the --rot-* tokens in bit-rot.css and the Rot debug box.
  type Bit = { x: number; y: number; vx: number; vy: number; a: number; va: number; s: number; t: number };
  const rcv = q<HTMLCanvasElement>("rot"), rcx = ctx(rcv), rbar = q("rotbar");
  const rtok = (k: string) => getComputedStyle(root).getPropertyValue(`--rot-${k}`).trim();
  const rnum = (k: string, d: number) => { const v = parseFloat(rtok(k)); return isNaN(v) ? d : v; };
  const readRot = () => ({
    on: (rtok("on") || "on") === "on", bar: (rtok("bar") || "on") === "on", order: rtok("order") || "loose",
    grace: rnum("grace", 5), rate: rnum("rate", 8), double: rnum("double", 4), gravity: rnum("gravity", 2400),
    scatter: rnum("scatter", 60), spin: rnum("spin", 0), shake: rnum("shake", 300),
  });
  let R = readRot(), bits: Bit[] = [], lastIn = performance.now(), prev = lastIn, racc = 0, rdirty = false, rsaved = 0, rraf = 0;
  on(root, "br:tokens", () => { R = readRot(); });
  const poke = () => { lastIn = performance.now(); };
  for (const ev of ["pointermove", "pointerdown", "keydown", "wheel", "input"]) on(window, ev, poke, true);

  // Which pixels go: loose ones (fewest lit neighbours) erode first, or random, or from the bottom up
  function loosen(n: number, now: number) {
    if (!src) return;
    const b = bc(), a = cover(b).a, { gw, gh } = gdim(), lit0: number[] = [];
    for (let i = 0; i < a.length; i++) if (a[i] >= THR) lit0.push(i);
    if (!lit0.length) return;
    const on_ = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && a[y * gw + x] >= THR;
    const key = (i: number) => {
      const x = i % gw, y = (i / gw) | 0, r = Math.random();
      if (R.order === "random") return r;
      if (R.order === "bottom") return -y + r;
      return +on_(x - 1, y) + +on_(x + 1, y) + +on_(x, y - 1) + +on_(x, y + 1) + r;
    };
    const pick = lit0.map((i) => [key(i), i]).sort((p, q2) => p[0] - q2[0]).slice(0, n).map((p) => p[1]);
    const c = ctx(src), sc = R.scatter * dpr, sp = (R.spin * Math.PI) / 180;
    for (const i of pick) {
      const x = i % gw, y = (i / gw) | 0;
      const o: Op = { t: "p", v: 0, ...cellsOp({ x0: x, y0: y, x1: x, y1: y }) };
      ops.push(o);
      for (const h of hist) h.push(o);
      for (const h of redo) h.push(o);
      if (float) float.base.push(o);
      apply(c, o);
      a[i] = 0;
      bits.push({ x: x * b, y: y * b, vx: (Math.random() - 0.5) * 2 * sc, vy: -Math.random() * sc * 0.5, a: 0, va: (Math.random() - 0.5) * 2 * sp, s: b, t: now + R.shake * (0.5 + Math.random() * 0.5) });
    }
    for (const k of [...covs.keys()]) if (k !== b) covs.delete(k);
    rdirty = true;
    repaint();
  }

  function rtick(now: number) {
    rraf = requestAnimationFrame(rtick);
    const dt = Math.min(0.05, (now - prev) / 1000), idle = (now - lastIn) / 1000;
    prev = now;
    rbar.hidden = !(R.on && R.bar);
    rbar.style.setProperty("--left", String(R.on ? Math.max(0, 1 - idle / Math.max(0.1, R.grace)) : 1));
    if (R.on && idle > R.grace && W > 1) {
      racc += R.rate * Math.pow(2, (idle - R.grace) / Math.max(0.1, R.double)) * dt;
      const n = Math.min(400, Math.floor(racc));
      racc -= n;
      if (n > 0) loosen(n, now);
    } else racc = 0;
    if (rdirty && now - rsaved > 1000) { saveEdits(); edCount(); rsaved = now; rdirty = false; }
    if (rcv.width !== W || rcv.height !== H) { rcv.width = W; rcv.height = H; }
    if (!bits.length) return;
    rcx.clearRect(0, 0, W, H);
    rcx.fillStyle = S.ink;
    const g = R.gravity * dpr, j = dpr;
    bits = bits.filter((p) => {
      if (now < p.t) { rcx.fillRect(p.x + (Math.random() - 0.5) * 2 * j, p.y + (Math.random() - 0.5) * 2 * j, p.s, p.s); return true; }
      p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y > H + p.s * 2) return false;
      if (!p.a) { rcx.fillRect(p.x, p.y, p.s, p.s); return true; }
      rcx.save(); rcx.translate(p.x + p.s / 2, p.y + p.s / 2); rcx.rotate(p.a); rcx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); rcx.restore();
      return true;
    });
  }
  rraf = requestAnimationFrame(rtick);

  return () => {
    alive = false;
    cancelAnimationFrame(rraf);
    cancelAnimationFrame(raf);
    cancelAnimationFrame(pend);
    ro?.disconnect();
    offs.forEach((f) => f());
  };
}
