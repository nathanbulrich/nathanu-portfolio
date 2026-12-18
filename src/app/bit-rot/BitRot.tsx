"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GOOGLE_FONTS_HREF, TREATMENTS, mount, shortcutList } from "./engine";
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

// A small sample of each treatment, drawn on a 6×6 grid
function TreatmentIcon({ kind }: { kind: string }) {
  const cells = Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) }));
  const ramp = (x: number, y: number) => (x + y) / 10; // coverage rises toward the corner
  return (
    <svg viewBox="0 0 24 24" width={28} height={28} aria-hidden="true" shapeRendering={kind === "square" || kind === "dither" ? "crispEdges" : undefined}>
      {cells.map(({ x, y }) => {
        const k = `${x}-${y}`, X = x * 4, Y = y * 4, v = ramp(x, y);
        if (kind === "square") return v > 0.45 ? <rect key={k} x={X + 0.5} y={Y + 0.5} width={3} height={3} fill="currentColor" /> : null;
        if (kind === "stitch") return v > 0.45 ? <path key={k} d={`M${X + 0.8} ${Y + 0.8}l2.4 2.4M${X + 3.2} ${Y + 0.8}l-2.4 2.4`} stroke="currentColor" strokeWidth={0.9} /> : null;
        if (kind === "dot") return v > 0.45 ? <circle key={k} cx={X + 2} cy={Y + 2} r={1.6} fill="currentColor" /> : null;
        if (kind === "halftone") return <circle key={k} cx={X + 2} cy={Y + 2} r={0.3 + 1.7 * Math.min(1, v)} fill="currentColor" />;
        if (kind === "dither") return v > [0, 0.5, 0.75, 0.25][(x & 1) * 2 + (y & 1)] ? <rect key={k} x={X} y={Y} width={4} height={4} fill="currentColor" /> : null;
        const h = 3.4 * Math.min(1, v);
        return h > 0.3 ? <rect key={k} x={X} y={Y + (4 - h) / 2} width={4} height={h} fill="currentColor" /> : null;
      })}
    </svg>
  );
}

function Reg({ className }: { className: string }) {
  return (
    <svg className={`br-reg ${className}`} viewBox="0 0 22 22" width={22} height={22} aria-hidden="true">
      <circle cx="11" cy="11" r="5.5" fill="none" stroke="currentColor" />
      <path d="M11 0v22M0 11h22" stroke="currentColor" />
    </svg>
  );
}

const LABEL: Record<string, string> = { square: "Square", stitch: "Stitch", dot: "Dot", halftone: "Halftone", dither: "Dither", scan: "Scan" };

export default function BitRot() {
  const root = useRef<HTMLDivElement>(null);
  const [keys, setKeys] = useState<readonly (readonly [string, string])[]>([]);

  useEffect(() => {
    // Platform-specific labels (⌘ vs Ctrl) are only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKeys(shortcutList());
    if (!root.current) return;
    return mount(root.current);
  }, []);

  return (
    <div className="br" ref={root}>
      <link rel="stylesheet" href={GOOGLE_FONTS_HREF} precedence="default" />

      <main className="br-view">
        <header className="br-strip br-top">
          <div className="br-cell"><b>BIT ROT</b></div>
          <div className="br-cell"><small>Proof</small><span data-br="mRef">P-004</span></div>
          <div className="br-cell br-grow"><small>Typeface</small><span data-br="mFont">—</span></div>
          <Link className="br-cell br-link" href="/">← nathanu.com</Link>
        </header>

        <div className="br-stage" data-br="stage">
          <canvas data-br="cv" aria-label="Pixel rendering of the word" />
          <i className="br-hov" data-br="hov" />
          <i className="br-sel" data-br="sel" />
          <Reg className="tl" /><Reg className="tr" /><Reg className="bl" /><Reg className="br-r" />
          <div className="br-tip" data-br="tip" />
        </div>

        <footer className="br-strip br-bottom">
          <div className="br-cell"><small>Grid</small><span data-br="mGrid">—</span></div>
          <div className="br-cell"><small>Pixels lit</small><span data-br="mLit">—</span></div>
          <div className="br-cell br-wide"><small>Cursor</small><span data-br="mCur">—</span></div>
          <div className="br-cell br-grow"><small>State</small><span data-br="mState">Bitmap</span></div>
        </footer>
      </main>

      <aside className="br-panel" aria-label="Controls">
        <div className="br-dock">
          <button className="br-btn br-resolve" data-br="toggle" aria-pressed="false">
            <span>Resolve</span><kbd>↵</kbd>
          </button>
          <div className="br-tools" role="toolbar" aria-label="Pixel tools">
            <button className="br-btn br-tool" data-tool="b" aria-pressed="false" title="Pencil (B)"><PixelIcon rows={ICONS.pencil} /><span>Pencil</span><kbd>B</kbd></button>
            <button className="br-btn br-tool" data-tool="e" aria-pressed="false" title="Eraser (E)"><PixelIcon rows={ICONS.eraser} /><span>Eraser</span><kbd>E</kbd></button>
            <button className="br-btn br-tool" data-tool="v" aria-pressed="false" title="Select (V)"><PixelIcon rows={ICONS.select} /><span>Select</span><kbd>V</kbd></button>
          </div>
          <div className="br-editbar">
            <button className="br-btn" data-br="undo">Undo</button>
            <button className="br-btn" data-br="redo">Redo</button>
            <button className="br-btn" data-br="clear">Clear</button>
            <button className="br-btn" data-br="done">Done</button>
            <p className="br-note"><span data-br="edn">No edits</span></p>
          </div>
        </div>

        <section className="br-sec">
          <h2><span>01</span>Source</h2>
          <div className="br-table">
            <label className="br-row br-row-stack">
              <small>Text</small>
              <input data-br="word" type="text" maxLength={40} autoComplete="off" spellCheck={false} className="br-word" />
            </label>
            <label className="br-row br-row-stack">
              <small>Typeface</small>
              <select data-br="font" />
            </label>
            <div className="br-row br-row-stack">
              <small>Google Font</small>
              <div className="br-inline">
                <input data-br="gname" type="text" placeholder="Name, e.g. Tilt Warp" autoComplete="off" aria-label="Google Font name" />
                <button className="br-btn" data-br="gload">Load</button>
              </div>
            </div>
            <label className="br-row br-file">
              <small>Upload</small>
              <span>.ttf .otf .woff <em>+</em></span>
              <input data-br="upload" type="file" accept=".ttf,.otf,.woff,.woff2,font/*" />
            </label>
          </div>
        </section>

        <section className="br-sec">
          <h2><span>02</span>Raster</h2>
          <div className="br-table">
            <div className="br-row br-row-stack">
              <small>Pixel size</small>
              <div className="br-stepper">
                <button className="br-btn" data-br="cellDec" aria-label="Smaller pixels">−</button>
                <output data-br="cellv">04</output><span className="br-unit">px</span>
                <button className="br-btn" data-br="cellInc" aria-label="Larger pixels">+</button>
              </div>
              <input data-br="cell" type="range" min={1} max={40} step={1} aria-label="Pixel size" className="br-ruler" />
            </div>
            <div className="br-row br-row-stack">
              <small>Treatment</small>
              <div className="br-treat">
                {TREATMENTS.map((k) => (
                  <button key={k} className="br-btn" data-style={k} aria-pressed="false">
                    <TreatmentIcon kind={k} />
                    <span>{LABEL[k]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="br-sec">
          <h2><span>03</span>Ink</h2>
          <div className="br-table">
            <label className="br-row br-swatch">
              <small>Ink</small>
              <input data-br="ink" type="color" />
              <span data-br="inkv" />
            </label>
            <label className="br-row br-swatch">
              <small>Paper</small>
              <input data-br="paper" type="color" />
              <span data-br="paperv" />
            </label>
            <div className="br-row br-pair">
              <button className="br-btn" data-br="swap">Swap</button>
              <button className="br-btn" data-br="reset">Reset</button>
            </div>
          </div>
        </section>

        <section className="br-sec">
          <h2><span>04</span>Output</h2>
          <div className="br-table">
            <div className="br-row br-triple">
              <button className="br-btn" data-br="savePng">PNG</button>
              <button className="br-btn" data-br="saveSvg">SVG</button>
              <button className="br-btn" data-br="copySvg">Copy SVG</button>
            </div>
            <p className="br-row br-msg" data-br="msg" role="status" />
          </div>
        </section>

        <section className="br-sec">
          <h2><span>05</span>Keys</h2>
          <dl className="br-table br-keys">
            {keys.map(([k, v]) => (
              <div className="br-row" key={k}>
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
