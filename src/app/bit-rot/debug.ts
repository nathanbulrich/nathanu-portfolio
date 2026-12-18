// Debug boxes that edit design tokens live: "Panel tokens" (field height, gaps, label type)
// and "Pixel slider" (every part of the pixel-size ruler). Values are written as CSS
// variables, remembered in this browser, and copied as CSS to paste back into bit-rot.css.
// Shown with ?debug or #debug in the address, or toggled with the ` key.

type Ctl =
  | { k: string; label: string; v: string; min: number; max: number; step: number; unit: string }
  | { k: string; label: string; v: string; options: [string, string][] }
  | { k: string; label: string; v: string; color: true };

type Group = { id: string; title: string; target: string; controls: Ctl[] };

const LABEL_FONTS: Record<string, string> = { mono: '"Berkeley Mono", ui-monospace, monospace', frak: '"UnifrakturMaguntia", serif' };

export const GROUPS: Group[] = [
  {
    id: "panel", title: "Panel tokens", target: ".br", controls: [
      { k: "--h", label: "Field height", v: "44", min: 24, max: 56, step: 1, unit: "px" },
      { k: "--fgap", label: "Gap between fields", v: "20", min: 0, max: 40, step: 1, unit: "px" },
      { k: "--lgap", label: "Label to field", v: "8", min: 0, max: 20, step: 1, unit: "px" },
      { k: "--lsize", label: "Label size", v: "12", min: 8, max: 18, step: 0.5, unit: "px" },
      { k: "--ltrack", label: "Label tracking", v: "0", min: -0.02, max: 0.2, step: 0.01, unit: "em" },
      { k: "--lcase", label: "Label case", v: "none", options: [["uppercase", "Uppercase"], ["none", "As written"], ["lowercase", "Lowercase"]] },
      { k: "--lfont", label: "Label face", v: "mono", options: [["mono", "Berkeley Mono"], ["frak", "UnifrakturMaguntia"]] },
      { k: "--lweight", label: "Label weight", v: "400", options: [["400", "Regular"], ["700", "Bold"]] },
      { k: "--lstyle", label: "Label style", v: "normal", options: [["normal", "Upright"], ["italic", "Oblique"]] },
      { k: "--lcolor", label: "Label colour", v: "dim", options: [["dim", "Dim #6a6a6a"], ["mid", "Mid #9b9b9b"], ["hi", "Bright #e6e6e6"]] },
    ],
  },
  {
    id: "slider", title: "Pixel slider", target: ".br-ruler", controls: [
      { k: "--r-h", label: "Height", v: "44", min: 8, max: 72, step: 1, unit: "px" },
      { k: "--r-bg", label: "Background", v: "transparent", options: [["transparent", "None"], ["var(--field)", "Field #111"], ["var(--panel)", "Panel #0c0c0c"]] },
      { k: "--r-border", label: "Border", v: "0px solid transparent", options: [["0px solid transparent", "None"], ["1px solid var(--line-2)", "Hairline"], ["1px solid var(--dim)", "Dim line"]] },
      { k: "--r-n", label: "Pixel steps (max px, one tick each)", v: "36", min: 2, max: 60, step: 1, unit: "" },
      { k: "--r-minor", label: "Minor tick colour", v: "#2f2f2f", color: true },
      { k: "--r-minor-w", label: "Minor tick width", v: "1", min: 1, max: 6, step: 1, unit: "px" },
      { k: "--r-minor-h", label: "Minor tick length", v: "100", min: 0, max: 100, step: 1, unit: "%" },
      { k: "--r-every", label: "Major tick every", v: "5", options: [["2", "2 px"], ["4", "4 px"], ["5", "5 px"], ["8", "8 px"], ["10", "10 px"], ["40", "Never"]] },
      { k: "--r-major", label: "Major tick colour", v: "#6a6a6a", color: true },
      { k: "--r-major-w", label: "Major tick width", v: "1", min: 1, max: 6, step: 1, unit: "px" },
      { k: "--r-major-h", label: "Major tick length", v: "100", min: 0, max: 100, step: 1, unit: "%" },
      { k: "--r-thumb", label: "Thumb colour", v: "#e6e6e6", color: true },
      { k: "--r-thumb-w", label: "Thumb width", v: "3", min: 1, max: 24, step: 1, unit: "px" },
      { k: "--r-thumb-h", label: "Thumb height", v: "44", min: 2, max: 72, step: 1, unit: "px" },
      { k: "--r-fill", label: "Fill colour (left of thumb)", v: "#e6e6e6", color: true },
      { k: "--r-fill-a", label: "Fill opacity", v: "0", min: 0, max: 100, step: 1, unit: "%" },
    ],
  },
];

const cssValue = (c: Ctl, v: string) => {
  if ("unit" in c) return v + c.unit;
  if (c.k === "--lfont") return LABEL_FONTS[v] || LABEL_FONTS.mono;
  if (c.k === "--lcolor") return `var(--${v})`;
  return v;
};

function mountGroup(root: HTMLElement, g: Group): () => void {
  const box = root.querySelector<HTMLElement>(`[data-br-debug="${g.id}"]`);
  const target = g.target === ".br" ? root : root.querySelector<HTMLElement>(g.target);
  if (!box || !target) return () => {};
  const key = `bitrot:debug:${g.id}`;
  let vals: Record<string, string> = {};
  try { vals = JSON.parse(localStorage.getItem(key) || "{}"); } catch {}
  const val = (c: Ctl) => vals[c.k] ?? c.v;
  const pre = box.querySelector("pre")!;
  const apply = () => {
    for (const c of g.controls) target.style.setProperty(c.k, cssValue(c, val(c)));
    if (g.id === "slider" && target instanceof HTMLInputElement) {
      const n = val(g.controls.find((c) => c.k === "--r-n")!);
      if (target.max !== n) { target.max = n; target.dispatchEvent(new Event("input", { bubbles: true })); }
    }
    try { localStorage.setItem(key, JSON.stringify(vals)); } catch {}
    pre.textContent = g.controls.map((c) => `${c.k}: ${cssValue(c, val(c))};`).join("\n");
  };
  const list = box.querySelector<HTMLElement>("[data-list]")!;
  const render = () => list.replaceChildren(...g.controls.map((c) => {
    const l = document.createElement("label");
    const name = document.createElement("span");
    name.textContent = c.label;
    l.append(name);
    if ("options" in c) {
      const s = document.createElement("select");
      for (const [v, t] of c.options) { const o = document.createElement("option"); o.value = v; o.textContent = t; s.append(o); }
      s.value = val(c);
      s.addEventListener("change", () => { vals[c.k] = s.value; apply(); });
      l.append(document.createElement("i"), s);
    } else if ("color" in c) {
      const i = document.createElement("input");
      i.type = "color"; i.value = val(c);
      i.addEventListener("input", () => { vals[c.k] = i.value; apply(); });
      l.append(i);
    } else {
      const out = document.createElement("output");
      const r = document.createElement("input");
      r.type = "range"; r.min = String(c.min); r.max = String(c.max); r.step = String(c.step); r.value = val(c);
      out.textContent = r.value + c.unit;
      r.addEventListener("input", () => { vals[c.k] = r.value; out.textContent = r.value + c.unit; apply(); });
      l.append(out, r);
    }
    return l;
  }));
  render();
  const reset = () => { vals = {}; apply(); render(); };
  const copy = async (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(pre.textContent || ""); b.textContent = "Copied"; } catch { b.textContent = "Blocked"; }
    setTimeout(() => { b.textContent = "Copy CSS"; }, 1500);
  };
  const close = () => box.hidden = true;
  box.querySelector("[data-reset]")!.addEventListener("click", reset);
  box.querySelector("[data-copy]")!.addEventListener("click", copy);
  box.querySelector("[data-close]")!.addEventListener("click", close);
  apply();
  return () => {
    box.querySelector("[data-reset]")!.removeEventListener("click", reset);
    box.querySelector("[data-copy]")!.removeEventListener("click", copy);
    box.querySelector("[data-close]")!.removeEventListener("click", close);
  };
}

export function mountDebug(root: HTMLElement): () => void {
  const stops = GROUPS.map((g) => mountGroup(root, g));
  const boxes = () => Array.from(root.querySelectorAll<HTMLElement>("[data-br-debug]"));
  const show = (v: boolean) => { root.classList.toggle("show-debug", v); if (v) boxes().forEach((b) => (b.hidden = false)); };
  if (/(^|[?&#])debug\b/.test(location.search + location.hash) || root.dataset.debug === "on") show(true);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "`" || (e.target as HTMLElement).closest?.("input,select,textarea")) return;
    show(!root.classList.contains("show-debug"));
  };
  window.addEventListener("keydown", onKey);
  return () => { window.removeEventListener("keydown", onKey); stops.forEach((s) => s()); };
}
