"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDialKit, type TransitionConfig } from "dialkit";
import { slugForUrl, type Site } from "./sites-data";
import { useIsCoarsePointer } from "../lib/useIsCoarsePointer";
import { useMomentumTilt } from "./useMomentumTilt";

const WIDTH = 320;
const HEIGHT = 200;
const OFFSET = 24;
const EDGE_PAD = 16;

/** Turns a Dialkit spring (simple or advanced mode) into stiffness/damping/mass. */
function springPhysics(spring: TransitionConfig) {
  if (spring.type !== "spring") return { stiffness: 300, damping: 14, mass: 1 };
  if (spring.stiffness != null || spring.damping != null) {
    return {
      stiffness: spring.stiffness ?? 300,
      damping: spring.damping ?? 14,
      mass: spring.mass ?? 1,
    };
  }
  // Same mapping Motion uses for visualDuration + bounce.
  const duration = Math.max(spring.visualDuration ?? 0.4, 0.05);
  const bounce = Math.min(Math.max(spring.bounce ?? 0.4, 0), 0.95);
  const root = (2 * Math.PI) / (duration * 1.2);
  const stiffness = root * root;
  const damping = 2 * Math.min(Math.max(1 - bounce, 0.05), 1) * Math.sqrt(stiffness);
  return { stiffness, damping, mass: 1 };
}

interface Props {
  site: Site | null;
}

export function SitePreview({ site }: Props) {
  const coarse = useIsCoarsePointer();
  const ref = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const liveAngle = useRef(0);
  const [errored, setErrored] = useState(false);

  const motion = useDialKit(
    "Preview motion",
    {
      enabled: true,
      swing: {
        amount: [5, 0, 30, 0.5],
        max: [14, 0, 45, 1],
        invert: false,
      },
      depth: {
        amount: [3, 0, 20, 0.5],
        max: [10, 0, 45, 1],
        perspective: [800, 200, 2400, 50],
        _collapsed: true,
      },
      momentum: {
        smoothing: [0.6, 0, 0.95, 0.05],
        decay: [70, 10, 400, 5],
      },
      spring: { type: "spring", visualDuration: 0.45, bounce: 0.55 },
      travel: {
        x: [10, 0, 60, 1],
        y: [10, 0, 60, 1],
        max: [40, 0, 160, 2],
        trail: false,
        spring: { type: "spring", visualDuration: 0.5, bounce: 0.3 },
      },
      pivot: { type: "anchor", default: "center" },
      angle: { type: "monitor", read: () => liveAngle.current, min: -30, max: 30, unit: "°" },
    },
    { id: "site-preview-motion", persist: true },
  );

  useMomentumTilt(
    tiltRef,
    {
      enabled: motion.enabled,
      swing: motion.swing.amount,
      maxSwing: motion.swing.max,
      invert: motion.swing.invert,
      tilt3d: motion.depth.amount,
      maxTilt3d: motion.depth.max,
      perspective: motion.depth.perspective,
      smoothing: motion.momentum.smoothing,
      decay: motion.momentum.decay,
      ...springPhysics(motion.spring),
      pivot: motion.pivot,
      travelX: motion.travel.x,
      travelY: motion.travel.y,
      maxTravel: motion.travel.max,
      trail: motion.travel.trail,
      ...(({ stiffness, damping, mass }) => ({
        travelStiffness: stiffness,
        travelDamping: damping,
        travelMass: mass,
      }))(springPhysics(motion.travel.spring)),
    },
    !coarse,
    liveAngle,
  );

  useEffect(() => {
    setErrored(false);
  }, [site?.url]);

  useEffect(() => {
    if (!site || coarse) return;
    const handler = (e: MouseEvent) => {
      if (rafRef.current != null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const el = ref.current;
        if (!el) return;
        const vw = window.innerWidth;
        let x = e.clientX + OFFSET;
        // Sits above the cursor by default; flips below when there's no room at the top.
        let y = e.clientY - HEIGHT - OFFSET;
        if (x + WIDTH > vw - EDGE_PAD) x = e.clientX - WIDTH - OFFSET;
        if (y < EDGE_PAD) y = e.clientY + OFFSET;
        el.style.setProperty("--preview-x", `${x}px`);
        el.style.setProperty("--preview-y", `${y}px`);
      });
    };
    document.addEventListener("mousemove", handler);
    return () => {
      document.removeEventListener("mousemove", handler);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [site, coarse]);

  if (coarse) return null;

  const slug = site ? slugForUrl(site.url) : null;
  const visible = site != null;

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-50"
      style={{
        transform: "translate3d(var(--preview-x, -9999px), var(--preview-y, -9999px), 0)",
        opacity: visible ? 1 : 0,
        transition: visible ? "opacity 120ms ease-out" : "opacity 80ms ease-out",
        width: WIDTH,
        height: HEIGHT,
      }}
    >
      <div ref={tiltRef} style={{ width: WIDTH, height: HEIGHT, willChange: "transform" }}>
      <div
        className="rounded-lg overflow-hidden bg-[var(--theme-bg)]"
        style={{
          width: WIDTH,
          height: HEIGHT,
          border: "1px solid var(--theme-border)",
          boxShadow: "0 8px 24px -6px rgba(0,0,0,0.10), 0 2px 6px -2px rgba(0,0,0,0.05)",
        }}
      >
        {slug && !errored ? (
          <Image
            src={`/images/site-thumbnails/${slug}.webp`}
            alt=""
            width={640}
            height={400}
            sizes="320px"
            priority={false}
            className="w-full h-full object-cover object-top"
            onError={() => setErrored(true)}
          />
        ) : site ? (
          <div className="w-full h-full flex items-center justify-center px-4 text-center text-sm opacity-60">
            {site.name}
          </div>
        ) : null}
      </div>
      </div>
    </div>
  );
}
