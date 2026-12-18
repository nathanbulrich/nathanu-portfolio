// Debug controls for the panel's field tokens (height, gaps, label type). They write CSS
// variables on the root, remember them in this browser, and copy as CSS to paste back
// into bit-rot.css. Shown with ?debug or #debug in the address, or toggled with the ` key.

type Ctl =
  | { k: string; label: string; v: string; min: number; max: number; step: number; unit: string }
  | { k: string; label: string; v: string; options: [string, string][] };

export const CONTROLS: Ctl[] = [
  { k: "--h", label: "Field height", v: "36", min: 24, max: 56, step: 1, unit: "px" },
  { k: "--fgap", label: "Gap between fields", v: "14", min: 0, max: 40, step: 1, unit: "px" },
  { k: "--lgap", label: "Label to field", v: "6", min: 0, max: 20, step: 1, unit: "px" },
  { k: "--lsize", label: "Label size", v: "10", min: 8, max: 18, step: 0.5, unit: "px" },
  { k: "--ltrack", label: "Label tracking", v: "0.08", min: -0.02, max: 0.2, step: 0.01, unit: "em" },
  { k: "--lcase", label: "Label case", v: "uppercase", options: [["uppercase", "Uppercase"], ["none", "As written"], ["lowercase", "Lowercase"]] },
  { k: "--lfont", label: "Label face", v: "mono", options: [["mono", "Berkeley Mono"], ["frak", "UnifrakturMaguntia"]] },
  { k: "--lweight", label: "Label weight", v: "400", options: [["400", "Regular"], ["700", "Bold"]] },
  { k: "--lstyle", label: "Label style", v: "normal", options: [["normal", "Upright"], ["italic", "Oblique"]] },
  { k: "--lcolor", label: "Label colour", v: "dim", options: [["dim", "Dim #6a6a6a"], ["mid", "Mid #9b9b9b"], ["hi", "Bright #e6e6e6"]] },
];

const LABEL_FONTS: Record<string, string> = { mono: '"Berkeley Mono", ui-monospace, monospace', frak: '"UnifrakturMaguntia", serif' };
const DEBUG_KEY = "bitrot:debug";

const cssValue = (c: Ctl, v: string) => {
  if ("unit" in c) return v + c.unit;
  if (c.k === "--lfont") return LABEL_FONTS[v] || LABEL_FONTS.mono;
  if (c.k === "--lcolor") return `var(--${v})`;
  return v;
};

export function mountDebug(root: HTMLElement): () => void {
  const box = root.querySelector<HTMLElement>("[data-br-debug]");
  if (!box) return () => {};
  let vals: Record<string, string> = {};
  try { vals = JSON.parse(localStorage.getItem(DEBUG_KEY) || "{}"); } catch {}
  const val = (c: Ctl) => vals[c.k] ?? c.v;
  const apply = () => {
    for (const c of CONTROLS) root.style.setProperty(c.k, cssValue(c, val(c)));
    try { localStorage.setItem(DEBUG_KEY, JSON.stringify(vals)); } catch {}
    box.querySelector("pre")!.textContent = CONTROLS.map((c) => `${c.k}: ${cssValue(c, val(c))};`).join("\n");
  };

  const list = box.querySelector<HTMLElement>("[data-list]")!;
  list.replaceChildren(...CONTROLS.map((c) => {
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

  const show = (v: boolean) => root.classList.toggle("show-debug", v);
  if (/(^|[?&#])debug\b/.test(location.search + location.hash) || root.dataset.debug === "on") show(true);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "`" || (e.target as HTMLElement).closest?.("input,select,textarea")) return;
    show(!root.classList.contains("show-debug"));
  };
  window.addEventListener("keydown", onKey);
  box.querySelector("[data-reset]")!.addEventListener("click", () => { vals = {}; apply(); list.replaceChildren(); mountDebug(root); });
  box.querySelector("[data-copy]")!.addEventListener("click", async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(box.querySelector("pre")!.textContent || ""); b.textContent = "Copied"; } catch { b.textContent = "Blocked"; }
    setTimeout(() => { b.textContent = "Copy CSS"; }, 1500);
  });
  box.querySelector("[data-close]")!.addEventListener("click", () => show(false));
  apply();
  return () => window.removeEventListener("keydown", onKey);
}
