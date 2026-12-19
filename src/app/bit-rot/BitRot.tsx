"use client";

import { useEffect, useRef } from "react";
import { GOOGLE_FONTS_HREF, TREATMENTS, mount, shortcutList } from "./engine";
import { mountDebug } from "./debug";
import "./bit-rot.css";

// Tiny pixel drawings: each string row is one line of pixels ("#" = on).
const ICONS: Record<string, string[]> = {
  pencil: ["......##", ".....###", "....###.", "...###..", "..###...", ".###....", "###.....", "##......"],
  eraser: ["....##..", "...#..#.", "..#....#", ".##...#.", "#.##.#..", "#..##...", ".#..#...", "..##...."],
  select: ["##.##.##", "#......#", "........", "#......#", "#......#", "........", "#......#", "##.##.##"],
};

function PixelIcon({ rows, size = 16 }: { rows: string[]; size?: number }) {
  const n = rows.length;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" /> : null)))}
    </svg>
  );
}

// A small sample of each treatment on a 6×6 grid: square, stitch and dot fill it; the rest show a ramp
function TreatmentIcon({ kind }: { kind: string }) {
  const cells = Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) }));
  const ramp = (x: number, y: number) => (x + y) / 10; // coverage rises toward the corner
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" shapeRendering={kind === "square" || kind === "dither" ? "crispEdges" : undefined}>
      {cells.map(({ x, y }) => {
        const k = `${x}-${y}`, X = x * 4, Y = y * 4, v = ramp(x, y);
        if (kind === "square") return <rect key={k} x={X + 0.5} y={Y + 0.5} width={3} height={3} fill="currentColor" />;
        if (kind === "stitch") return <path key={k} d={`M${X + 0.8} ${Y + 0.8}l2.4 2.4M${X + 3.2} ${Y + 0.8}l-2.4 2.4`} stroke="currentColor" strokeWidth={0.9} />;
        if (kind === "dot") return <circle key={k} cx={X + 2} cy={Y + 2} r={1.6} fill="currentColor" />;
        if (kind === "halftone") return <circle key={k} cx={X + 2} cy={Y + 2} r={0.3 + 1.7 * Math.min(1, v)} fill="currentColor" />;
        if (kind === "dither") return v > [0, 0.5, 0.75, 0.25][(x & 1) * 2 + (y & 1)] ? <rect key={k} x={X} y={Y} width={4} height={4} fill="currentColor" /> : null;
        const h = 3.4 * Math.min(1, v);
        return h > 0.3 ? <rect key={k} x={X} y={Y + (4 - h) / 2} width={4} height={h} fill="currentColor" /> : null;
      })}
    </svg>
  );
}

// Type controls: drag a field or its label left/right to change it, click to type; ↑↓ step, ⇧ ×10
const NUMS = [
  { k: "size", l: "Size", u: "px", min: 4, max: 1200, step: 1 },
  { k: "weight", l: "Weight", u: "", min: 100, max: 900, step: 100 },
  { k: "lh", l: "Line height", u: "%", min: 50, max: 400, step: 1, auto: true },
  { k: "track", l: "Letter spacing", u: "%", min: -50, max: 200, step: 0.5 },
  { k: "box", l: "Width", u: "px", min: 10, max: 4000, step: 1, auto: true },
];
const ALIGN = [["left", "Align left", "M1 2h12M1 6h8M1 10h12"], ["center", "Align centre", "M1 2h12M3 6h8M1 10h12"], ["right", "Align right", "M1 2h12M5 6h8M1 10h12"]];
const CASES = [["as", "Off", "As typed"], ["upper", "ABC", "Uppercase"], ["lower", "abc", "Lowercase"], ["title", "Abc", "Title case"]];
function Num({ k, l, u, min, max, step, auto }: { k: string; l: string; u: string; min: number; max: number; step: number; auto?: boolean }) {
  return (
    <div className="br-f">
      <span className="br-l br-scrub" data-scrub={k}>{l}</span>
      <span className="br-c br-num" data-scrub={k}>
        <input data-num={k} type="number" min={min} max={max} step={step} inputMode="decimal" placeholder={auto ? "Auto" : undefined} />
        {u && <i>{u}</i>}
      </span>
    </div>
  );
}

const LABEL: Record<string, string> = { square: "Square", stitch: "Stitch", dot: "Dot", halftone: "Halftone", dither: "Dither", scan: "Scan" };

export default function BitRot() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current) return;
    const stop = mount(root.current);
    const stopDebug = mountDebug(root.current);
    return () => { stop(); stopDebug(); };
  }, []);

  return (
    <div className="br" ref={root}>
      <link rel="stylesheet" href={GOOGLE_FONTS_HREF} precedence="default" />

      <main className="br-view">

        <div className="br-stage" data-br="stage">
          <canvas data-br="cv" aria-label="Pixel rendering of the word" />
          <i className="br-hov" data-br="hov" />
          <i className="br-sel" data-br="sel" />
          <div className="br-tip" data-br="tip" />
        </div>

        <div className="br-toolbar" role="toolbar" aria-label="Canvas tools">
          <button className="br-btn br-switch" data-br="bitSwitch" role="switch" aria-checked="true" title="Bit on/off (↵)">
            <span>Bit</span><i className="br-track"><i className="br-knob" /></i>
          </button>
          <i className="br-div" />
          <button className="br-btn br-tool" data-tool="b" aria-pressed="false" title="Pencil (B)"><PixelIcon rows={ICONS.pencil} /><span>Pencil</span><kbd>B</kbd></button>
          <button className="br-btn br-tool" data-tool="e" aria-pressed="false" title="Eraser (E)"><PixelIcon rows={ICONS.eraser} /><span>Eraser</span><kbd>E</kbd></button>
          <button className="br-btn br-tool" data-tool="v" aria-pressed="false" title="Select (V)"><PixelIcon rows={ICONS.select} /><span>Select</span><kbd>V</kbd></button>
          <div className="br-editbar">
            <i className="br-div" />
            <button className="br-btn" data-br="undo">Undo</button>
            <button className="br-btn" data-br="redo">Redo</button>
            <button className="br-btn" data-br="clear">Clear</button>
            <button className="br-btn br-done" data-br="done">Done</button>
          </div>
        </div>
        {[["panel", "Panel tokens"]].map(([id, title]) => (
          <div className="br-debug" data-br-debug={id} key={id}>
            <header><span>{title}</span><button data-close="" aria-label={`Hide ${title}`}>✕</button></header>
            <div data-list="" style={{ display: "grid", gap: 10 }} />
            <pre />
            <div className="br-dbtns"><button data-copy="">Copy CSS</button><button data-reset="">Reset</button></div>
          </div>
        ))}
      </main>

      <aside className="br-panel" aria-label="Controls">
        {/* One system: every control is a 36px box (--h); multi-part controls are a single
            bordered group split by hairlines; labels sit above in small caps. */}
        <section className="br-sec">
          <h2>source</h2>
          <label className="br-f">
            <span className="br-l">Text</span>
            <input className="br-c" data-br="word" type="text" maxLength={40} autoComplete="off" spellCheck={false} />
          </label>
          <div className="br-f br-pick">
            <label className="br-l" htmlFor="br-font">Typeface</label>
            <div className="br-row">
              <input className="br-c br-search" id="br-font" data-br="font" type="text" role="combobox" aria-expanded="false" aria-controls="br-font-list" aria-autocomplete="list" placeholder="Search typefaces" autoComplete="off" spellCheck={false} />
              <label className="br-c br-add" title="Add a font file">
                <svg viewBox="0 0 11 11" width={11} height={11} aria-hidden="true"><path d="M5.5 0v11M0 5.5h11" stroke="currentColor" /></svg>
                <input data-br="upload" type="file" accept=".ttf,.otf,.woff,.woff2,font/*" aria-label="Add a font file" />
              </label>
            </div>
            <ul className="br-list" id="br-font-list" data-br="fontList" role="listbox" hidden />
            <p className="br-msg" data-br="fmsg" role="status" />
          </div>
        </section>

        <section className="br-sec">
          <h2>type</h2>
          <div className="br-pair">
            <Num {...NUMS[0]} />
            <Num {...NUMS[1]} />
          </div>
          <div className="br-pair">
            <Num {...NUMS[2]} />
            <Num {...NUMS[3]} />
          </div>
          <div className="br-pair">
            <Num {...NUMS[4]} />
            <div className="br-f">
              <span className="br-l">Kerning</span>
              <div className="br-g br-seg">
                <button data-kern="1" aria-pressed="false">On</button>
                <button data-kern="0" aria-pressed="false">Off</button>
              </div>
            </div>
          </div>
          <div className="br-f">
            <span className="br-l">Align</span>
            <div className="br-g br-seg">
              {ALIGN.map(([k, t, d]) => (
                <button key={k} data-align={k} aria-pressed="false" title={t} aria-label={t}>
                  <svg viewBox="0 0 14 12" width={14} height={12} aria-hidden="true"><path d={d} stroke="currentColor" strokeWidth={1.5} /></svg>
                </button>
              ))}
            </div>
          </div>
          <div className="br-f">
            <span className="br-l">Case</span>
            <div className="br-g br-seg">
              {CASES.map(([k, l, t]) => <button key={k} data-case={k} aria-pressed="false" title={t}>{l}</button>)}
            </div>
          </div>
        </section>

        <section className="br-sec">
          <h2>raster</h2>
          <div className="br-f">
            <span className="br-l">Pixel size <b><span data-br="cellv">04</span> px</b></span>
            <input data-br="cell" type="range" min={1} max={32} step={1} aria-label="Pixel size" className="br-ruler" />
          </div>
          <div className="br-f">
            <span className="br-l">Treatment <b data-br="stylev">Square</b></span>
            <div className="br-g br-treat">
              {TREATMENTS.map((k) => (
                <button key={k} data-style={k} aria-pressed="false" title={LABEL[k]} aria-label={LABEL[k]}>
                  <TreatmentIcon kind={k} />
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="br-sec">
          <h2>ink</h2>
          <div className="br-pair">
            <label className="br-f">
              <span className="br-l">Ink</span>
              <span className="br-c br-swatch"><input data-br="ink" type="color" /><span data-br="inkv" /></span>
            </label>
            <label className="br-f">
              <span className="br-l">Paper</span>
              <span className="br-c br-swatch"><input data-br="paper" type="color" /><span data-br="paperv" /></span>
            </label>
          </div>
        </section>

        <section className="br-sec">
          <h2>output</h2>
          <div className="br-f">
            <div className="br-g br-out">
              <button data-br="savePng">PNG</button>
              <button data-br="saveSvg">SVG</button>
              <button data-br="copySvg">Copy SVG</button>
            </div>
            <p className="br-msg" data-br="msg" role="status" />
          </div>
        </section>

        <section className="br-sec">
          <h2>keys</h2>
          <dl className="br-keys">
            {shortcutList().map(([k, v]) => (
              <div key={k}>
                <dt><kbd>{k}</kbd></dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </div>
  );
}
