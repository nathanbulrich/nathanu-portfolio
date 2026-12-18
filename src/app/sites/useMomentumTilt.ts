"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Settings for the momentum tilt. Velocities are measured in px/ms, so a
 * brisk flick of the mouse is roughly 2–4 px/ms.
 */
export interface MomentumTiltSettings {
  enabled: boolean;
  /** Flat rotation (rotateZ) in degrees per px/ms of horizontal velocity. */
  swing: number;
  /** Soft limit for the flat rotation, in degrees. */
  maxSwing: number;
  /** Flip which way the card leans relative to the cursor. */
  invert: boolean;
  /** 3D tilt (rotateY / rotateX) in degrees per px/ms. */
  tilt3d: number;
  /** Soft limit for the 3D tilt, in degrees. */
  maxTilt3d: number;
  perspective: number;
  /** How much of the previous velocity each new mouse sample keeps (0 = raw, 0.95 = very smooth). */
  smoothing: number;
  /** Half-life in ms for momentum to fade once the cursor stops. */
  decay: number;
  stiffness: number;
  damping: number;
  mass: number;
  /** CSS transform-origin. */
  pivot: string;
  /**
   * How much of the inertial drift to show on each axis (0 = locked to the
   * cursor, 1 = full physics). The card is a mass pulled toward the cursor by
   * the travel spring: it lags while the cursor moves, then coasts past and
   * springs back when the cursor stops.
   */
  travelX: number;
  travelY: number;
  /** Soft limit for how far the card can drift from the cursor, in px. */
  maxTravel: number;
  travelStiffness: number;
  travelDamping: number;
  travelMass: number;
}

interface Spring {
  stiffness: number;
  damping: number;
  mass: number;
}

interface Axis {
  angle: number;
  vel: number;
}

const MAX_STEP = 1 / 240; // seconds per physics substep
const REST = 0.01; // degrees / velocity considered at rest

/** Soft clamp: linear near zero, eases into ±max. */
function soft(value: number, max: number) {
  if (max <= 0) return 0;
  return max * Math.tanh(value / max);
}

function stepSpring(axis: Axis, target: number, dt: number, s: Spring) {
  const mass = Math.max(s.mass, 0.01);
  const accel = (s.stiffness * (target - axis.angle) - s.damping * axis.vel) / mass;
  axis.vel += accel * dt;
  axis.angle += axis.vel * dt;
}

/**
 * Tilts `targetRef` in the direction the cursor is moving. Cursor velocity is
 * smoothed into a momentum value that fades when the cursor stops; each angle
 * follows its momentum target through a damped spring, so moving back and
 * forth makes the card wiggle and it springs back to rest when you stop.
 *
 * Everything is written straight to the element's style in a rAF loop that
 * runs only while the cursor is moving or the spring is still settling.
 */
export function useMomentumTilt(
  targetRef: RefObject<HTMLElement | null>,
  settings: MomentumTiltSettings,
  active: boolean,
  /** Receives the current flat rotation, for a live readout. */
  angleRef?: RefObject<number>,
) {
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = targetRef.current;

    const z: Axis = { angle: 0, vel: 0 };
    const rx: Axis = { angle: 0, vel: 0 };
    const ry: Axis = { angle: 0, vel: 0 };
    // The card's own position in screen space (angle = px, vel = px/s).
    const px: Axis = { angle: 0, vel: 0 };
    const py: Axis = { angle: 0, vel: 0 };
    let cursorX = 0;
    let cursorY = 0;
    let momentumX = 0;
    let momentumY = 0;
    let lastX: number | null = null;
    let lastY = 0;
    let lastT = 0;
    let frame: number | null = null;
    let lastFrame = 0;

    const apply = () => {
      const el = targetRef.current;
      if (!el) return;
      const s = settingsRef.current;
      const on = s.enabled ? 1 : 0;
      const offsetX = on * soft((px.angle - cursorX) * s.travelX, s.maxTravel);
      const offsetY = on * soft((py.angle - cursorY) * s.travelY, s.maxTravel);
      el.style.transformOrigin = s.pivot;
      el.style.transform =
        `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) ` +
        `perspective(${s.perspective}px) rotateX(${rx.angle.toFixed(3)}deg) ` +
        `rotateY(${ry.angle.toFixed(3)}deg) rotateZ(${z.angle.toFixed(3)}deg)`;
      if (angleRef) angleRef.current = z.angle;
    };

    const tick = (now: number) => {
      const s = settingsRef.current;
      let elapsed = Math.min((now - lastFrame) / 1000, 1 / 20);
      lastFrame = now;

      // Momentum fades toward zero, so the card returns to rest when the cursor stops.
      const fade = Math.pow(0.5, (elapsed * 1000) / Math.max(s.decay, 1));
      momentumX *= fade;
      momentumY *= fade;

      const sign = s.invert ? -1 : 1;
      const on = s.enabled ? 1 : 0;
      const targetZ = on * soft(sign * momentumX * s.swing, s.maxSwing);
      const targetY = on * soft(sign * momentumX * s.tilt3d, s.maxTilt3d);
      const targetX = on * soft(-sign * momentumY * s.tilt3d, s.maxTilt3d);

      const travelSpring = {
        stiffness: s.travelStiffness,
        damping: s.travelDamping,
        mass: s.travelMass,
      };

      while (elapsed > 0) {
        const dt = Math.min(elapsed, MAX_STEP);
        stepSpring(z, targetZ, dt, s);
        stepSpring(ry, targetY, dt, s);
        stepSpring(rx, targetX, dt, s);
        stepSpring(px, cursorX, dt, travelSpring);
        stepSpring(py, cursorY, dt, travelSpring);
        elapsed -= dt;
      }
      apply();

      const settled =
        Math.abs(momentumX) < 0.001 &&
        Math.abs(momentumY) < 0.001 &&
        [z, rx, ry].every((a) => Math.abs(a.angle) < REST && Math.abs(a.vel) < REST) &&
        Math.abs(px.angle - cursorX) < 0.1 &&
        Math.abs(py.angle - cursorY) < 0.1 &&
        Math.abs(px.vel) < 1 &&
        Math.abs(py.vel) < 1;
      if (settled) {
        for (const a of [z, rx, ry]) a.angle = a.vel = 0;
        px.angle = cursorX;
        py.angle = cursorY;
        px.vel = py.vel = 0;
        momentumX = momentumY = 0;
        apply();
        frame = null;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (frame != null) return;
      lastFrame = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      const t = e.timeStamp;
      if (lastX != null) {
        const dt = t - lastT;
        // Ignore gaps (cursor left the window, tab switch) so they don't read as a jump.
        if (dt > 0 && dt < 100) {
          const keep = Math.min(Math.max(settingsRef.current.smoothing, 0), 0.99);
          momentumX = momentumX * keep + ((e.clientX - lastX) / dt) * (1 - keep);
          momentumY = momentumY * keep + ((e.clientY - lastY) / dt) * (1 - keep);
          kick();
        }
      }
      if (lastX == null) {
        // First sample: start the card where the cursor is.
        px.angle = e.clientX;
        py.angle = e.clientY;
      }
      cursorX = e.clientX;
      cursorY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = t;
    };

    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("mousemove", onMove);
      if (frame != null) cancelAnimationFrame(frame);
      if (node) node.style.transform = "";
      if (angleRef) angleRef.current = 0;
    };
  }, [active, targetRef, angleRef]);
}
