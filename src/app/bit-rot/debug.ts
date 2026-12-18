// A debug box that edits the panel's design tokens live (field height, gaps, label type). Values are written as CSS
// variables, remembered in this browser, and copied as CSS to paste back into bit-rot.css.
// Shown with ?debug or #debug in the address, or toggled with the ` key.

type Ctl =
  | { k: string; label: string; v: string; min: number; max: number; step: number; unit: string }
  | { k: string; label: string; v: string; options: [string, string][] }
  | { k: string; label: string; v: string; color: true }; // colour pickers, for future token groups

type Group = { id: string; title: string; target: string; controls: Ctl[] };

const LABEL_FONTS: Record<string, string> = { mono: '"Berkeley Mono", ui-monospace, monospace', frak: '"UnifrakturMaguntia", serif' };

export const GROUPS: Group[] = [
  {
    id: "panel", title: "Panel tokens", target: ".br", controls: [
      { k: "--ppad", label: "Panel padding", v: "16", min: 0, max: 48, step: 1, unit: "px" },
      { k: "--h", label: "Field height", v: "48", min: 24, max: 56, step: 1, unit: "px" },
      { k: "--fgap", label: "Gap between fields", v: "20", min: 0, max: 40, step: 1, unit: "px" },
      { k: "--lgap", label: "Label to field", v: "10", min: 0, max: 20, step: 1, unit: "px" },
      { k: "--lsize", label: "Label size", v: "13", min: 6, max: 24, step: 0.5, unit: "px" },
      { k: "--ltrack", label: "Label tracking", v: "0", min: -0.02, max: 0.2, step: 0.01, unit: "em" },
      { k: "--lcase", label: "Label case", v: "none", options: [["uppercase", "Uppercase"], ["none", "As written"], ["lowercase", "Lowercase"]] },
      { k: "--lfont", label: "Label face", v: "mono", options: [["mono", "Berkeley Mono"], ["frak", "UnifrakturMaguntia"]] },
      { k: "--lweight", label: "Label weight", v: "400", options: [["400", "Regular"], ["700", "Bold"]] },
      { k: "--lstyle", label: "Label style", v: "normal", options: [["normal", "Upright"], ["italic", "Oblique"]] },
      { k: "--hsize", label: "Section heading size", v: "26", min: 12, max: 60, step: 1, unit: "px" },
      { k: "--lcolor", label: "Label colour", v: "dim", options: [["dim", "Dim #6a6a6a"], ["mid", "Mid #9b9b9b"], ["hi", "Bright #e6e6e6"]] },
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
      const num = document.createElement("input");
      num.type = "number"; num.className = "br-num"; num.step = String(c.step); num.value = val(c);
      num.setAttribute("aria-label", `${c.label} (${c.unit || "count"})`);
      const r = document.createElement("input");
      r.type = "range"; r.min = String(c.min); r.max = String(c.max); r.step = String(c.step); r.value = val(c);
      r.addEventListener("input", () => { vals[c.k] = r.value; num.value = r.value; apply(); });
      num.addEventListener("input", () => { if (num.value === "" || isNaN(+num.value)) return; vals[c.k] = num.value; r.value = num.value; apply(); });
      name.textContent = `${c.label}${c.unit ? ` (${c.unit})` : ""}`;
      l.append(num, r);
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
