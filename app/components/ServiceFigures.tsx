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
type Pointer = { x: number; y: number; active: boolean };
type Tick = { ctx: CanvasRenderingContext2D; p: Pointer; t: number; dt: number; c: Palette; still: boolean };

/* ---------------------------------------------------------------- loop --- */

// Owns the canvas: sizing for the screen's pixel density, the pointer (in the
// figure's 400×320 space), pausing off screen, and the frame
// loop. `draw` returns false once it has settled: the loop then sleeps until the
// pointer comes back, so a still figure costs nothing. `area` is a selector for an ancestor that listens for the pointer, for
// a bigger hit area.
//
// Touch screens have no hover, so there the pointer comes from two gestures
// instead: scrolling sweeps it across the figure, and a tap holds it on the
// spot for a moment, a burst that the physics then settles.
function useCanvasFigure<S>(create: (c: Palette) => S, draw: (state: S, tick: Tick) => boolean, area?: string) {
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
    const state = createRef.current(c);
    const target: HTMLElement = (area && canvas.closest<HTMLElement>(area)) || canvas;
    const p: Pointer = { x: W / 2, y: H / 2, active: false };

    let raf = 0;
    let visible = false;
    let last = performance.now();
    const wake = () => {
      if (raf || !visible) return;
      // Count the first frame after a pause as one normal step
      last = performance.now() - 1000 / 60;
      raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (w === canvas.width && h === canvas.height) return;
      // Resizing clears the canvas, so a sleeping figure has to be redrawn
      canvas.width = w;
      canvas.height = h;
      wake();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const touch = window.matchMedia("(hover: none)").matches;
    let holdUntil = 0;
    const place = (x: number, y: number, ms: number) => {
      p.x = x;
      p.y = y;
      p.active = true;
      holdUntil = Math.max(holdUntil, performance.now() + ms);
      wake();
    };
    // Scroll position through the viewport drives a sweep, left to right in a wave
    const onScroll = () => {
      if (!visible) return;
      const r = canvas.getBoundingClientRect();
      const progress = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height));
      place(W * (0.08 + 0.84 * progress), H * (0.5 + 0.3 * Math.sin(progress * TAU * 1.25)), 160);
    };
    const onTap = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      place(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, 450);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      p.x = ((e.clientX - r.left) / r.width) * W;
      p.y = ((e.clientY - r.top) / r.height) * H;
      p.active = true;
      wake();
    };
    const onLeave = () => {
      p.active = false;
      wake();
    };

    const t0 = performance.now();
    const frame = (now: number) => {
      raf = 0;
      const dt = clamp((now - last) / 1000, 0, 1 / 30);
      last = now;
      if (touch && now > holdUntil) p.active = false;
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const busy = drawRef.current(state, { ctx, p, t: (now - t0) / 1000, dt, c, still });
      // A held tap still has to time out, so keep going while the pointer is in
      if (busy || (touch && p.active)) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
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
//
// Work is done per solid, not per face: the visible faces of a convex solid
// never overlap, so each one is a single path, filled and stroked once.

type V3 = [number, number, number];
type Cam = { yaw: number; pitch: number; scale: number; cx: number; cy: number };
// `edges`, when given, says which sides of the polygon get a line (side i runs
// from point i to the next); curved parts use it to hide their seams
type Face = { pts: V3[]; normal: V3; edges?: boolean[] };
// A group of faces that never overlap on screen, placed at `at`
type Solid = { faces: Face[]; at: V3; stroke: string; width?: number };

// Screen x, screen y and depth (larger is nearer) of a point
type View = { x: (x: number, z: number) => number; y: (x: number, y: number, z: number) => number; depth: (x: number, y: number, z: number) => number };

function viewOf(cam: Cam): View {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  return {
    x: (x, z) => cam.cx + (x * cy - z * sy) * cam.scale,
    y: (x, y, z) => cam.cy - (y * cp - (x * sy + z * cy) * sp) * cam.scale,
    depth: (x, y, z) => y * sp + (x * sy + z * cy) * cp,
  };
}

function drawSolid(ctx: CanvasRenderingContext2D, { faces, at, stroke, width = 1 }: Solid, view: View, fill: string) {
  const [ox, oy, oz] = at;
  const body = new Path2D();
  const lines = new Path2D();
  let masked = false;
  for (const { pts, normal, edges } of faces) {
    // Facing the viewer when the rotated normal points toward us
    if (view.depth(...normal) <= 0.001) continue;
    if (edges) masked = true;
    let px = 0;
    let py = 0;
    let x0 = 0;
    let y0 = 0;
    for (let i = 0; i < pts.length; i++) {
      const wx = pts[i][0] + ox;
      const wz = pts[i][2] + oz;
      const x = view.x(wx, wz);
      const y = view.y(wx, pts[i][1] + oy, wz);
      if (i === 0) {
        body.moveTo(x, y);
        x0 = x;
        y0 = y;
      } else {
        body.lineTo(x, y);
        if (edges?.[i - 1]) {
          lines.moveTo(px, py);
          lines.lineTo(x, y);
        }
      }
      px = x;
      py = y;
    }
    body.closePath();
    if (edges?.[pts.length - 1]) {
      lines.moveTo(px, py);
      lines.lineTo(x0, y0);
    }
  }
  ctx.fillStyle = fill;
  ctx.fill(body);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke(masked ? lines : body);
}

// Back to front, by the depth of each solid's position
function paint(ctx: CanvasRenderingContext2D, solids: Solid[], cam: Cam, fill: string) {
  const view = viewOf(cam);
  ctx.lineJoin = "round";
  solids
    .map((solid) => ({ solid, depth: view.depth(...solid.at) }))
    .sort((a, b) => a.depth - b.depth)
    .forEach(({ solid }) => drawSolid(ctx, solid, view, fill));
}

// Rotations about the x and z axes, for building tilted parts
const rx = (a: number) => ([x, y, z]: V3): V3 => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const rz = (a: number) => ([x, y, z]: V3): V3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

// Block centred on the x/z origin with its base at y = 0
function block(w: number, h: number, d: number): Face[] {
  const x = -w / 2;
  const X = w / 2;
  const z = -d / 2;
  const Z = d / 2;
  return [
    { pts: [[x, h, z], [X, h, z], [X, h, Z], [x, h, Z]], normal: [0, 1, 0] },
    { pts: [[x, 0, Z], [x, h, Z], [X, h, Z], [X, 0, Z]], normal: [0, 0, 1] },
    { pts: [[x, 0, z], [X, 0, z], [X, h, z], [x, h, z]], normal: [0, 0, -1] },
    { pts: [[X, 0, z], [X, 0, Z], [X, h, Z], [X, h, z]], normal: [1, 0, 0] },
    { pts: [[x, 0, z], [x, h, z], [x, h, Z], [x, 0, Z]], normal: [-1, 0, 0] },
  ];
}

// Latitude/longitude sphere: its grid reads as a globe
function sphere(r: number, lat: number, lon: number): Face[] {
  const faces: Face[] = [];
  const at = (i: number, j: number, k = 1): V3 => {
    const th = (i / lat) * Math.PI;
    const ph = (j / lon) * TAU;
    return [Math.sin(th) * Math.cos(ph) * k, Math.cos(th) * k, Math.sin(th) * Math.sin(ph) * k];
  };
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      faces.push({ pts: [at(i, j, r), at(i, j + 1, r), at(i + 1, j + 1, r), at(i + 1, j, r)], normal: at(i + 0.5, j + 0.5) });
    }
  }
  return faces;
}

// A flat, tilted ring with some thickness, in segments: `mid` is where each one
// sits, to tell the half that passes behind from the half in front
type Segment = { faces: Face[]; mid: V3 };
function ring(rIn: number, rOut: number, thick: number, tilt: (v: V3) => V3, segments: number): Segment[] {
  const pt = (r: number, a: number, y: number): V3 => tilt([Math.cos(a) * r, y, Math.sin(a) * r]);
  const h = thick / 2;
  return Array.from({ length: segments }, (_, k) => {
    const a0 = (k / segments) * TAU;
    const a1 = ((k + 1) / segments) * TAU;
    const mid = pt(1, (a0 + a1) / 2, 0);
    // Only the circular edges are drawn, so the ring reads smooth
    const faces: Face[] = [
      { pts: [pt(rIn, a0, h), pt(rOut, a0, h), pt(rOut, a1, h), pt(rIn, a1, h)], normal: tilt([0, 1, 0]), edges: [false, true, false, true] },
      { pts: [pt(rIn, a0, -h), pt(rIn, a1, -h), pt(rOut, a1, -h), pt(rOut, a0, -h)], normal: tilt([0, -1, 0]), edges: [true, false, true, false] },
      { pts: [pt(rOut, a0, -h), pt(rOut, a1, -h), pt(rOut, a1, h), pt(rOut, a0, h)], normal: mid, edges: [true, false, true, false] },
      { pts: [pt(rIn, a0, -h), pt(rIn, a0, h), pt(rIn, a1, h), pt(rIn, a1, -h)], normal: [-mid[0], -mid[1], -mid[2]], edges: [false, true, false, true] },
    ];
    return { faces, mid };
  });
}

/* ------------------------------------------------- 01 · Web development --- */
// A connected planet: a globe wrapped in two tilted orbit rings, with a small
// satellite riding one of them. The pointer turns the whole sculpture round
// and tips it toward you.

type Orbit = { yaw: number; pitch: number; spin: number };

const tiltA = (v: V3) => rz(0.42)(rx(0.18)(v));
const tiltB = (v: V3) => rz(-0.55)(rx(-0.3)(v));
// Only the satellite moves relative to the rest, so the shapes are built once
const GLOBE = sphere(1, 10, 20);
const SATELLITE = sphere(0.14, 6, 8);
const RING_A = ring(1.45, 1.95, 0.1, tiltA, 40);
const RING_B = ring(2.2, 2.32, 0.06, tiltB, 48);
const RING_A_UP = tiltA([0, 1, 0]);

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
      if (!still) s.spin += dt * 1.12;

      const view = viewOf({ yaw: s.yaw, pitch: s.pitch, scale: 66, cx: 200, cy: 160 });
      const half = (segments: Segment[], front: boolean, stroke: string): Solid => ({
        faces: segments.filter(({ mid }) => view.depth(...mid) >= 0 === front).flatMap(({ faces }) => faces),
        at: [0, 0, 0],
        stroke,
      });
      const at = tiltA([Math.cos(s.spin) * 1.72, 0.09, Math.sin(s.spin) * 1.72]);
      const satellite: Solid = { faces: SATELLITE, at, stroke: c.hi };
      const satelliteFront = view.depth(...at) >= 0;
      // It rides on top of the ring: hidden by it when the ring is seen from below
      const satelliteOver = view.depth(...RING_A_UP) >= 0;
      const ringA = (front: boolean) => {
        const parts = [half(RING_A, front, c.hi)];
        if (satelliteFront === front) parts[satelliteOver ? "push" : "unshift"](satellite);
        return parts;
      };

      // Nested round one centre, the parts need no sorting: whatever is wider
      // is farther behind the globe and nearer in front of it
      ctx.lineJoin = "round";
      const order = [
        half(RING_B, false, c.edge),
        ...ringA(false),
        { faces: GLOBE, at: [0, 0, 0], stroke: c.edge, width: 0.8 } as Solid,
        ...ringA(true),
        half(RING_B, true, c.edge),
      ];
      for (const solid of order) drawSolid(ctx, solid, view, c.plate);
      return !still || p.active || Math.abs(pitchGoal - s.pitch) > 0.001;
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

type Skyline = { lift: number[]; solids: Solid[] };

const SKY_CAM: Cam = { yaw: 0.785, pitch: 0.55, scale: 40, cx: 200, cy: 250 };
const SKY_VIEW = viewOf(SKY_CAM);

export function SoftwareFigure({ className, label }: { className?: string; label: string }) {
  const ref = useCanvasFigure<Skyline>(
    (c) => ({
      lift: COLS.map(() => 0),
      // Standing on the same ground, the columns sort by their feet
      solids: COLS.map((col) => ({ faces: block(0.8, 1, 0.8), at: [(col.i - 2) * 1.15, 0, (col.j - 2) * 1.15], stroke: c.edge })),
    }),
    (s, { ctx, p, t, dt, c, still }) => {
      const k = 1 - Math.exp(-dt * 7);
      let moving = false;
      COLS.forEach((col, n) => {
        const [x, , z] = s.solids[n].at;
        let goal = 0;
        if (p.active) {
          // Distance on screen between the pointer and the column's foot
          const d = Math.hypot(SKY_VIEW.x(x, z) - p.x, SKY_VIEW.y(x, 0, z) - p.y);
          goal = clamp(1 - d / 110) * 2.2;
        } else if (!still) {
          goal = 0.45 + 0.45 * Math.sin(t * 1.4 - (col.i + col.j) * 0.75);
        }
        if (Math.abs(goal - s.lift[n]) > 0.002) moving = true;
        s.lift[n] += (goal - s.lift[n]) * k;
        // Only the top moves: set every upper corner to the new height
        const h = col.base + s.lift[n];
        for (const face of s.solids[n].faces) for (const pt of face.pts) if (pt[1] > 0) pt[1] = h;
        s.solids[n].stroke = s.lift[n] > 1.1 ? c.hi : c.edge;
      });
      paint(ctx, s.solids, SKY_CAM, c.plate);
      return moving || (!still && !p.active);
    },
  );
  return <Canvas figRef={ref} label={label} className={className} />;
}

/* ------------------------------------------------------ 03 · UI / UX --- */
// A cube made of 27 blocks, like components in a design system. Across, the
// pointer turns it; down, it opens the cube into its separate blocks, the
// corner block lifting out first. Nothing moves on its own: without the
// pointer the cube stays as it was left.

type Modular = { yaw: number; open: number; blocks: Solid[] };

const CUBE = [-1, 0, 1];
const CUBE_SIZE = 0.92;

export function UiFigure({ className, label }: { className?: string; label: string }) {
  const ref = useCanvasFigure<Modular>(
    (c) => {
      const faces = block(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
      const blocks = CUBE.flatMap((i) => CUBE.flatMap((j) => CUBE.map((k): Solid => ({ faces, at: [0, 0, 0], stroke: i + j + k === 3 ? c.hi : c.edge }))));
      return { yaw: 0.785, open: 0.12, blocks };
    },
    (s, { ctx, p, dt, c }) => {
      let moving = false;
      if (p.active) {
        const ease = 1 - Math.exp(-dt * 6);
        const dYaw = 0.785 + (p.x / W - 0.5) * 1.8 - s.yaw;
        const dOpen = clamp((p.y / H - 0.15) / 0.7) - s.open;
        s.yaw += dYaw * ease;
        s.open += dOpen * ease;
        moving = Math.abs(dYaw) > 0.001 || Math.abs(dOpen) > 0.001;
      }
      const step = 1 + s.open * 0.55;
      let n = 0;
      for (const i of CUBE) {
        for (const j of CUBE) {
          for (const k of CUBE) {
            // The corner block leads: it lifts out ahead of the others
            const lift = i + j + k === 3 ? s.open * 1.1 : 0;
            s.blocks[n++].at = [i * step + lift * 0.6, j * step + lift - CUBE_SIZE / 2, k * step + lift * 0.6];
          }
        }
      }
      paint(ctx, s.blocks, { yaw: s.yaw, pitch: 0.55, scale: 46, cx: 200, cy: 165 }, c.plate);
      return moving;
    },
    "article",
  );
  return <Canvas figRef={ref} label={label} className={className} />;
}
