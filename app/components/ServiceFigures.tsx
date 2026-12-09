"use client";

import { useEffect, useRef } from "react";

// Solid line sculptures for the Services section, in 3D on a canvas: thin
// strokes over opaque faces, so they read as objects. Each answers the
// pointer in its own way. Colours come from --fig-* custom properties so the
// section decides the palette.

const W = 400;
const H = 320;
const TAU = Math.PI * 2;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

type Palette = { plate: string; hi: string; edge: string; mid: string; lo: string; accent: string };
type Pointer = { x: number; y: number; vx: number; vy: number; active: boolean };
type Tick = { ctx: CanvasRenderingContext2D; p: Pointer; t: number; dt: number; c: Palette; still: boolean };

/* ---------------------------------------------------------------- loop --- */

// Owns the canvas: sizing for the screen's pixel density, the pointer (in the
// figure's 400×320 space, with velocity), pausing off screen, and the frame
// loop. `area` is a selector for an ancestor that listens for the pointer, for
// a bigger hit area.
//
// Touch screens have no hover, so there the pointer comes from two gestures
// instead: scrolling sweeps it across the figure, and a tap holds it on the
// spot for a moment, a burst that the physics then settles.
function useCanvasFigure<S>(create: () => S, draw: (state: S, tick: Tick) => void, area?: string) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  const createRef = useRef(create);
  useEffect(() => {
    drawRef.current = draw;
  });

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const css = getComputedStyle(canvas);
    const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    const c: Palette = {
      plate: v("--fig-plate", "#111111"),
      hi: v("--fig-hi", "#eeeeeb"),
      edge: v("--fig-edge", "#8a8a85"),
      mid: v("--fig-mid", "#55554f"),
      lo: v("--fig-lo", "#2c2c29"),
      accent: v("--fig-accent", "#1677ff"),
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = createRef.current();
    const target: HTMLElement = (area && canvas.closest<HTMLElement>(area)) || canvas;
    const p: Pointer = { x: W / 2, y: H / 2, vx: 0, vy: 0, active: false };
    let raw = { x: W / 2, y: H / 2 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const touch = window.matchMedia("(hover: none)").matches;
    let holdUntil = 0;
    const place = (x: number, y: number, ms: number) => {
      raw = { x, y };
      if (!p.active) {
        p.x = x;
        p.y = y;
      }
      p.active = true;
      holdUntil = Math.max(holdUntil, performance.now() + ms);
    };
    // Scroll position through the viewport drives a sweep, left to right in a wave
    const onScroll = () => {
      const r = canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const progress = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height));
      place(W * (0.08 + 0.84 * progress), H * (0.5 + 0.3 * Math.sin(progress * TAU * 1.25)), 160);
    };
    const onTap = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      p.active = false;
      place(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, 450);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      raw = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
      if (!p.active) {
        p.x = raw.x;
        p.y = raw.y;
      }
      p.active = true;
    };
    const onLeave = () => {
      p.active = false;
      p.vx = 0;
      p.vy = 0;
    };

    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    const frame = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, 1 / 30);
      last = now;
      if (touch && p.active && now > holdUntil) {
        p.active = false;
        p.vx = 0;
        p.vy = 0;
      }
      if (p.active && dt > 0) {
        p.vx = (raw.x - p.x) / dt;
        p.vy = (raw.y - p.y) / dt;
        p.x = raw.x;
        p.y = raw.y;
      }
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawRef.current(state, { ctx, p, t: (now - t0) / 1000, dt, c, still });
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);
    if (touch) {
      window.addEventListener("scroll", onScroll, { passive: true });
      target.addEventListener("pointerdown", onTap);
    } else {
      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      target.removeEventListener("pointerdown", onTap);
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerleave", onLeave);
    };
  }, [area]);

  return ref;
}

function Canvas({ figRef, label, className }: { figRef: React.Ref<HTMLCanvasElement>; label: string; className?: string }) {
  return (
    <canvas
      ref={figRef}
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}`, touchAction: "pan-y" }}
    />
  );
}

/* ----------------------------------------------------------- 3D kit --- */
// Just enough 3D for solid line sculptures: points are rotated by a camera
// (yaw around the vertical, then pitch), faces turned away are dropped, and
// the rest are painted back to front with an opaque fill, so nearer solids
// hide what is behind them. y points up.

type V3 = [number, number, number];
type Cam = { yaw: number; pitch: number; scale: number; cx: number; cy: number };
// `edges`, when given, says which sides of the polygon get a line (side i runs
// from point i to the next); curved parts use it to hide their seams
type Face = { pts: V3[]; normal: V3; stroke: string; width?: number; edges?: boolean[] };

function viewOf(cam: Cam) {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const rotate = ([x, y, z]: V3): V3 => {
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  return { rotate, cam };
}

function paint(ctx: CanvasRenderingContext2D, faces: Face[], cam: Cam, fill: string) {
  const { rotate } = viewOf(cam);
  const drawn = [];
  for (const f of faces) {
    // Facing the viewer when the rotated normal points toward +z
    if (rotate(f.normal)[2] <= 0.001) continue;
    const r = f.pts.map(rotate);
    const depth = r.reduce((sum, p) => sum + p[2], 0) / r.length;
    drawn.push({ f, r, depth });
  }
  drawn.sort((a, b) => a.depth - b.depth);
  ctx.lineJoin = "round";
  for (const { f, r } of drawn) {
    const pts = r.map(([x, y]) => [cam.cx + x * cam.scale, cam.cy - y * cam.scale]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // A hair of the fill colour seals seams between neighbouring faces
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = f.width ?? 1;
    if (!f.edges) {
      ctx.stroke();
      continue;
    }
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (!f.edges?.[i]) return;
      const [nx, ny] = pts[(i + 1) % pts.length];
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
    });
    ctx.stroke();
  }
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
// Rotations about the x and z axes, for building tilted parts
const rx = (a: number) => ([x, y, z]: V3): V3 => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const rz = (a: number) => ([x, y, z]: V3): V3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

// Axis-aligned block from a corner (x, y, z) and its size
function block(x: number, y: number, z: number, w: number, h: number, d: number, stroke: string): Face[] {
  const X = x + w;
  const Y = y + h;
  const Z = z + d;
  return [
    { pts: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], normal: [0, 1, 0], stroke },
    { pts: [[x, y, z], [x, y, Z], [X, y, Z], [X, y, z]], normal: [0, -1, 0], stroke },
    { pts: [[x, y, Z], [x, Y, Z], [X, Y, Z], [X, y, Z]], normal: [0, 0, 1], stroke },
    { pts: [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], normal: [0, 0, -1], stroke },
    { pts: [[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], normal: [1, 0, 0], stroke },
    { pts: [[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]], normal: [-1, 0, 0], stroke },
  ];
}

// Latitude/longitude sphere: its grid reads as a globe
function sphere(center: V3, r: number, stroke: string, lat = 10, lon = 18, width = 1): Face[] {
  const faces: Face[] = [];
  const at = (i: number, j: number): V3 => {
    const th = (i / lat) * Math.PI;
    const ph = (j / lon) * TAU;
    return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
  };
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const n = at(i + 0.5, j + 0.5);
      const pts = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)].map((p) => add(center, [p[0] * r, p[1] * r, p[2] * r]));
      faces.push({ pts, normal: n, stroke, width });
    }
  }
  return faces;
}

// A flat ring with some thickness, spun about its own axis, then tilted
function ring(rIn: number, rOut: number, thick: number, spin: number, tilt: (v: V3) => V3, stroke: string, segments = 40): Face[] {
  const faces: Face[] = [];
  const pt = (r: number, a: number, y: number): V3 => tilt([Math.cos(a + spin) * r, y, Math.sin(a + spin) * r]);
  const h = thick / 2;
  for (let k = 0; k < segments; k++) {
    const a0 = (k / segments) * TAU;
    const a1 = ((k + 1) / segments) * TAU;
    const am = (a0 + a1) / 2;
    const outward: V3 = tilt([Math.cos(am + spin), 0, Math.sin(am + spin)]);
    const inward: V3 = [-outward[0], -outward[1], -outward[2]];
    // Only the circular edges are drawn, so the ring reads smooth
    faces.push(
      { pts: [pt(rIn, a0, h), pt(rOut, a0, h), pt(rOut, a1, h), pt(rIn, a1, h)], normal: tilt([0, 1, 0]), stroke, edges: [false, true, false, true] },
      { pts: [pt(rIn, a0, -h), pt(rIn, a1, -h), pt(rOut, a1, -h), pt(rOut, a0, -h)], normal: tilt([0, -1, 0]), stroke, edges: [true, false, true, false] },
      { pts: [pt(rOut, a0, -h), pt(rOut, a1, -h), pt(rOut, a1, h), pt(rOut, a0, h)], normal: outward, stroke, edges: [true, false, true, false] },
      { pts: [pt(rIn, a0, -h), pt(rIn, a0, h), pt(rIn, a1, h), pt(rIn, a1, -h)], normal: inward, stroke, edges: [false, true, false, true] },
    );
  }
  return faces;
}

/* ------------------------------------------------- 01 · Web development --- */
// A connected planet: a globe wrapped in two tilted orbit rings that turn,
// with a small satellite riding one of them. The pointer turns the whole
// sculpture round and tips it toward you.

type Orbit = { yaw: number; pitch: number; spin: number };

export function WebFigure({ className, label }: { className?: string; label: string }) {
  const ref = useCanvasFigure<Orbit>(
    () => ({ yaw: 0.6, pitch: 0.32, spin: 0 }),
    (s, { ctx, p, dt, c, still }) => {
      const k = 1 - Math.exp(-dt * 4);
      if (p.active) {
        // Ease the short way round: the idle spin keeps adding whole turns
        let d = 0.6 + (p.x / W - 0.5) * 2.4 - s.yaw;
        d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        s.yaw += d * k;
      } else if (!still) {
        s.yaw += dt * 0.25;
      }
      const pitchGoal = p.active ? 0.1 + clamp(p.y / H) * 0.6 : 0.32;
      s.pitch += (pitchGoal - s.pitch) * k;
      if (!still) s.spin += dt * 0.7;

      const cam: Cam = { yaw: s.yaw, pitch: s.pitch, scale: 66, cx: 200, cy: 160 };
      const tiltA = (v: V3) => rz(0.42)(rx(0.18)(v));
      const tiltB = (v: V3) => rz(-0.55)(rx(-0.3)(v));
      const satAngle = s.spin * 1.6;
      const sat = tiltA([Math.cos(satAngle) * 1.72, 0.09, Math.sin(satAngle) * 1.72]);
      const faces = [
        ...sphere([0, 0, 0], 1, c.edge, 10, 20, 0.8),
        ...ring(1.45, 1.95, 0.1, s.spin, tiltA, c.hi),
        ...ring(2.2, 2.32, 0.06, -s.spin * 0.6, tiltB, c.edge, 48),
        ...sphere(sat, 0.14, c.hi, 6, 8),
      ];
      paint(ctx, faces, cam, c.plate);
    },
  );
  return <Canvas figRef={ref} label={label} className={className} />;
}

/* -------------------------------------------- 02 · Software engineering --- */
// A field of columns, tallest at the centre like a skyline of services. The
// columns under the pointer rise; left alone, a slow wave runs through them.

const GRID = 5;
const COLS: { i: number; j: number; base: number }[] = [];
for (let i = 0; i < GRID; i++) {
  for (let j = 0; j < GRID; j++) {
    const band = Math.abs(i - 2) + Math.abs(j - 2);
    if (band > 3) continue;
    COLS.push({ i, j, base: 0.9 + (3 - band) * 0.75 + ((i * 7 + j * 3) % 4) * 0.12 });
  }
}

type Skyline = { lift: number[] };

export function SoftwareFigure({ className, label }: { className?: string; label: string }) {
  const ref = useCanvasFigure<Skyline>(
    () => ({ lift: COLS.map(() => 0) }),
    (s, { ctx, p, t, dt, c, still }) => {
      const cam: Cam = { yaw: 0.785, pitch: 0.55, scale: 40, cx: 200, cy: 250 };
      const { rotate } = viewOf(cam);
      const k = 1 - Math.exp(-dt * 7);
      const faces: Face[] = [];
      COLS.forEach((col, n) => {
        const x = (col.i - 2) * 1.15 - 0.4;
        const z = (col.j - 2) * 1.15 - 0.4;
        let goal = 0;
        if (p.active) {
          // Distance on screen between the pointer and the column's foot
          const [bx, by] = rotate([x + 0.4, 0, z + 0.4]);
          const d = Math.hypot(cam.cx + bx * cam.scale - p.x, cam.cy - by * cam.scale - p.y);
          goal = clamp(1 - d / 110) * 2.2;
        } else if (!still) {
          goal = 0.45 + 0.45 * Math.sin(t * 1.4 - (col.i + col.j) * 0.75);
        }
        s.lift[n] += (goal - s.lift[n]) * k;
        const lit = s.lift[n] > 1.1;
        faces.push(...block(x, 0, z, 0.8, col.base + s.lift[n], 0.8, lit ? c.hi : c.edge));
      });
      paint(ctx, faces, cam, c.plate);
    },
  );
  return <Canvas figRef={ref} label={label} className={className} />;
}

/* ------------------------------------------------------ 03 · UI / UX --- */
// A cube made of 27 blocks, like components in a design system. Across, the
// pointer turns it; down, it opens the cube into its separate blocks, the
// corner block lifting out first. Nothing moves on its own: without the
// pointer the cube stays as it was left.

type Modular = { yaw: number; open: number };

export function UiFigure({ className, label }: { className?: string; label: string }) {
  const ref = useCanvasFigure<Modular>(
    () => ({ yaw: 0.785, open: 0.12 }),
    (s, { ctx, p, dt, c }) => {
      if (p.active) {
        const k = 1 - Math.exp(-dt * 6);
        s.yaw += (0.785 + (p.x / W - 0.5) * 1.8 - s.yaw) * k;
        s.open += (clamp((p.y / H - 0.15) / 0.7) - s.open) * k;
      }
      const cam: Cam = { yaw: s.yaw, pitch: 0.55, scale: 46, cx: 200, cy: 165 };
      const size = 0.92;
      const step = 1 + s.open * 0.55;
      const faces: Face[] = [];
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          for (let k = -1; k <= 1; k++) {
            const corner = i === 1 && j === 1 && k === 1;
            // The corner block leads: it lifts out ahead of the others
            const lift = corner ? s.open * 1.1 : 0;
            const x = i * step + (corner ? lift * 0.6 : 0) - size / 2;
            const y = j * step + lift - size / 2;
            const z = k * step + (corner ? lift * 0.6 : 0) - size / 2;
            faces.push(...block(x, y, z, size, size, size, corner ? c.hi : c.edge));
          }
        }
      }
      paint(ctx, faces, cam, c.plate);
    },
    "article",
  );
  return <Canvas figRef={ref} label={label} className={className} />;
}
