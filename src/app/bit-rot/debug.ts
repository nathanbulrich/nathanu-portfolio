// A debug box that edits the app's adaptive colour system live: each colour is a mix of the paper toward
// a contrast colour, and these are the mix amounts. Values are written as CSS variables,
// remembered in this browser, and copied as CSS to paste back into bit-rot.css.
// Shown with ?debug or #debug in the address, or toggled with the ` key.

type Ctl =
  | { k: string; label: string; v: string; min: number; max: number; step: number; unit: string }
  | { k: string; label: string; v: string; options: [string, string][] }
  | { k: string; label: string; v: string; color: true };

type Group = { id: string; title: string; target: string; controls: Ctl[] };

// Each control is how far a token sits from the paper toward the contrast colour (0% = the paper)
const k = (key: string, label: string, v: string): Ctl => ({ k: key, label, v, min: 0, max: 100, step: 0.1, unit: "%" });

export const GROUPS: Group[] = [
  {
    id: "colors", title: "Colors · % toward contrast", target: ".br", controls: [
      { k: "--k-ink", label: "Ink tint", v: "0", min: 0, max: 60, step: 1, unit: "%" },
      k("--k-bg", "Background", "0"),
      k("--k-panel", "Panel", "0"),
      k("--k-field", "Field", "0"),
      k("--k-field-hover", "Field hover", "9"),
      k("--k-float", "Toolbar", "6"),
      k("--k-press", "Button hover", "8.6"),
      k("--k-pick", "List highlight", "11"),
      k("--k-line", "Line", "10.2"),
      k("--k-line-2", "Field border, ticks", "11"),
      k("--k-line-3", "Field border hover", "12.9"),
      k("--k-grid", "Pixel grid", "7.1"),
      k("--k-head", "Headings", "94.9"),
      k("--k-hi", "Bright", "94.9"),
      k("--k-mid", "Mid", "49"),
      k("--k-dim", "Dim", "27.1"),
      k("--k-off", "Off", "24.3"),
      k("--k-disabled", "Disabled", "29"),
    ],
  },
  {
    id: "rot", title: "Rot", target: ".br", controls: [
      { k: "--rot-on", label: "Rot", v: "on", options: [["on", "On"], ["off", "Off"]] },
      { k: "--rot-grace", label: "Grace before rot", v: "5", min: 0, max: 60, step: 0.5, unit: "s" },
      { k: "--rot-rate", label: "Starting rate", v: "8", min: 0.5, max: 200, step: 0.5, unit: "px/s" },
      { k: "--rot-double", label: "Rate doubles every", v: "4", min: 0.5, max: 60, step: 0.5, unit: "s" },
      { k: "--rot-shake", label: "Shake before falling", v: "300", min: 0, max: 2000, step: 10, unit: "ms" },
      { k: "--rot-gravity", label: "Gravity", v: "2400", min: 100, max: 8000, step: 50, unit: "px/s²" },
      { k: "--rot-scatter", label: "Scatter", v: "60", min: 0, max: 600, step: 5, unit: "px/s" },
      { k: "--rot-spin", label: "Spin", v: "0", min: 0, max: 1440, step: 10, unit: "°/s" },
      { k: "--rot-order", label: "What goes first", v: "loose", options: [["loose", "Loose pixels (erode)"], ["random", "Random"], ["bottom", "Bottom up"]] },
      { k: "--rot-bar", label: "Timer line", v: "on", options: [["on", "Show"], ["off", "Hide"]] },
    ],
  },
];

const cssValue = (c: Ctl, v: string) => ("unit" in c ? v + c.unit : v);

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
    target.dispatchEvent(new Event("br:tokens"));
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
      const hex = document.createElement("code");
      hex.textContent = i.value;
      i.addEventListener("input", () => { vals[c.k] = i.value; hex.textContent = i.value; apply(); });
      l.append(hex, i);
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
