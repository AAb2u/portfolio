"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type Mode = "default" | "hover" | "text" | "view" | "social" | "brand";
type Social = "linkedin" | "github" | "instagram";

// Previews shown in the bubble the cursor turns into over the hero socials
// Heights follow each capture's aspect ratio so nothing gets cropped
const SOCIALS: Record<Social, { image: string; height: number }> = {
  linkedin:  { image: "/socials/linkedin.webp",  height: 262 },
  github:    { image: "/socials/github.webp",    height: 244 },
  instagram: { image: "/socials/instagram.webp", height: 156 },
};

const BUBBLE_W = 420;

const TEXT_TAGS = new Set([
  "p","h1","h2","h3","h4","h5","h6","span","li","label","em","strong","blockquote",
]);

// The dot is one 88px circle scaled down, so growing it never touches layout
const BALL = 88;
// How fast the dot closes in on the pointer (per second): high enough not to
// feel late, low enough to stay soft
const FOLLOW = 18;

// Out of sight until the pointer first moves
const OFFSCREEN = "translate3d(-200px, -200px, 0)";

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";
const subscribeHover = (cb: () => void) => {
  const q = window.matchMedia(HOVER_QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};

// Touch screens have no pointer to follow: nothing is mounted there
export default function Cursor() {
  const canHover = useSyncExternalStore(subscribeHover, () => window.matchMedia(HOVER_QUERY).matches, () => false);
  return canHover ? <CursorDot /> : null;
}

function CursorDot() {
  const wrapRef       = useRef<HTMLDivElement>(null);
  const labelWrapRef  = useRef<HTMLDivElement>(null);
  const rawPos        = useRef({ x: -200, y: -200 });
  const lerpPos       = useRef({ x: -200, y: -200 });
  const bubbleWrapRef = useRef<HTMLDivElement>(null);
  const pillWrapRef   = useRef<HTMLDivElement>(null);
  const modeRef       = useRef<Mode>("default");
  const [mode, setMode] = useState<Mode>("default");
  // Last hovered social, kept while the bubble collapses so its content doesn't vanish mid-animation
  const [social, setSocial] = useState<Social>("linkedin");
  const [flip, setFlip] = useState(false);
  // Brand pill (Experience logos): kept after leaving so it can shrink away with its content
  const [brand, setBrand] = useState({ label: "", color: "#111111" });

  useEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let seen = false;

    // Runs only while the dot is catching up, then stops
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const k = 1 - Math.exp(-dt * FOLLOW);
      const p = lerpPos.current;
      const dx = rawPos.current.x - p.x;
      const dy = rawPos.current.y - p.y;
      const settled = Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1;
      p.x = settled ? rawPos.current.x : p.x + dx * k;
      p.y = settled ? rawPos.current.y : p.y + dy * k;

      const tf = `translate3d(${p.x}px, ${p.y}px, 0)`;
      for (const ref of [wrapRef, labelWrapRef, bubbleWrapRef, pillWrapRef]) {
        if (ref.current) ref.current.style.transform = tf;
      }
      raf = settled ? 0 : requestAnimationFrame(loop);
    };

    const move = (e: MouseEvent) => {
      rawPos.current = { x: e.clientX, y: e.clientY };
      if (!seen) {
        // First sighting: appear there instead of flying in from the corner
        seen = true;
        lerpPos.current = { ...rawPos.current };
      }
      if (raf) return;
      last = performance.now() - 1000 / 60;
      raf = requestAnimationFrame(loop);
    };

    const over = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const socialEl = t.closest<HTMLElement>("[data-cursor='social']");
      if (socialEl) {
        const key = socialEl.dataset.social as Social;
        if (key in SOCIALS) setSocial(key);
        // Decided once per hover so the bubble doesn't jump while the cursor moves inside the link
        if (modeRef.current !== "social") setFlip(rawPos.current.y < SOCIALS[key].height + 40);
        setMode("social");
      }
      else if (t.closest("[data-cursor='brand']")) {
        const el = t.closest<HTMLElement>("[data-cursor='brand']")!;
        setBrand({ label: el.dataset.cursorLabel ?? "", color: el.dataset.cursorColor ?? "#111111" });
        setMode("brand");
      }
      else if (t.closest("[data-cursor='view']"))       setMode("view");
      else if (t.closest("a, button"))                  setMode("hover");
      else if (TEXT_TAGS.has(t.tagName?.toLowerCase())) setMode("text");
      else                                              setMode("default");
    };

    // Only when the pointer leaves the page: moving between elements is
    // already covered by `over`
    const out = (e: MouseEvent) => {
      if (!e.relatedTarget) setMode("default");
    };

    window.addEventListener("mousemove", move);
    window.addEventListener("mouseover", over);
    window.addEventListener("mouseout",  out);

    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseover", over);
      window.removeEventListener("mouseout",  out);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Fetch the previews once the page has gone quiet, so the first hover is instant
  useEffect(() => {
    const id = window.setTimeout(() => {
      for (const { image } of Object.values(SOCIALS)) new Image().src = image;
    }, 4000);
    return () => window.clearTimeout(id);
  }, []);

  const size = mode === "social" || mode === "brand" ? 0 : mode === "view" ? 88 : mode === "hover" ? 40 : mode === "text" ? 60 : 12;
  const bubbleOpen = mode === "social";
  const pillOpen = mode === "brand";
  const preview = SOCIALS[social];

  return (
    <>
      <style>{`
        @keyframes cursor-pulse-view {
          0%   { transform: translate(-50%,-50%) scale(1);    opacity: 0.6; }
          100% { transform: translate(-50%,-50%) scale(1.55); opacity: 0;   }
        }
        @keyframes cursor-pulse-hover {
          0%   { transform: translate(-50%,-50%) scale(1);   opacity: 0.5; }
          100% { transform: translate(-50%,-50%) scale(2.2); opacity: 0;   }
        }
      `}</style>

      {/* Cursor with mix-blend-mode: difference — inverts everything beneath */}
      <div
        ref={wrapRef}
        className="fixed top-0 left-0 z-[9999] pointer-events-none"
        style={{ mixBlendMode: "difference", willChange: "transform", transform: OFFSCREEN }}
      >
        {/* Pulse ring — view */}
        <div
          style={{
            position:     "absolute",
            width:         88,
            height:        88,
            top:          "50%",
            left:         "50%",
            borderRadius: "50%",
            border:       "1.5px solid #ffffff",
            opacity:       mode === "view" ? 1 : 0,
            animation:     mode === "view" ? "cursor-pulse-view 1.2s ease-out infinite" : "none",
            transition:    "opacity 0.25s ease",
          }}
        />

        {/* Pulse ring — hover */}
        <div
          style={{
            position:     "absolute",
            width:         40,
            height:        40,
            top:          "50%",
            left:         "50%",
            borderRadius: "50%",
            border:       "1.5px solid #ffffff",
            opacity:       mode === "hover" ? 1 : 0,
            animation:     mode === "hover" ? "cursor-pulse-hover 0.9s ease-out infinite" : "none",
            transition:    "opacity 0.25s ease",
          }}
        />

        {/* Main ball — always white, difference blend inverts background */}
        <div
          style={{
            position:        "absolute",
            width:            BALL,
            height:           BALL,
            top:             -BALL / 2,
            left:            -BALL / 2,
            borderRadius:    "50%",
            backgroundColor: "#ffffff",
            transform:       `scale(${size / BALL})`,
            transition:      "transform 0.4s cubic-bezier(0.34,1,0.64,1)",
          }}
        />
      </div>

      {/* "View ↗" label — separate wrapper, no blend mode so text remains lisible */}
      <div
        ref={labelWrapRef}
        className="fixed top-0 left-0 z-[9999] pointer-events-none"
        style={{
          width:          88,
          height:         88,
          marginTop:     -44,
          marginLeft:    -44,
          transform:      OFFSCREEN,
          display:        "flex",
          alignItems:     "center",
          justifyContent: "center",
          opacity:        mode === "view" ? 1 : 0,
          transition:     "opacity 0.25s ease",
        }}
      >
        <span style={{
          fontSize:      "0.75rem",
          fontWeight:    600,
          letterSpacing: "0.08em",
          whiteSpace:    "nowrap",
          userSelect:    "none",
          color:         "#ffffff",
          mixBlendMode:  "difference",
        }}>
          View ↗
        </span>
      </div>
      {/* Preview bubble — the cursor dot grows into it from the corner sitting on the pointer */}
      <div
        ref={bubbleWrapRef}
        className="fixed top-0 left-0 z-[9999] pointer-events-none"
        style={{ width: 0, height: 0, transform: OFFSCREEN }}
      >
        <div
          style={{
            position:        "absolute",
            right:            0,
            width:            BUBBLE_W,
            height:           preview.height,
            ...(flip ? { top: 0 } : { bottom: 0 }),
            overflow:        "hidden",
            background:      "#ffffff",
            borderRadius:     bubbleOpen ? (flip ? "22px 4px 22px 22px" : "22px 22px 4px 22px") : "50%",
            boxShadow:       "0 24px 60px -12px rgba(0,0,0,0.35)",
            transformOrigin:  flip ? "100% 0" : "100% 100%",
            transform:        bubbleOpen ? "scale(1)" : "scale(0.03)",
            opacity:          bubbleOpen ? 1 : 0,
            transition: bubbleOpen
              ? "transform 0.55s cubic-bezier(0.34,1.2,0.64,1), border-radius 0.55s cubic-bezier(0.34,1,0.64,1), opacity 0.12s ease"
              : "transform 0.35s cubic-bezier(0.36,0,0.66,0), border-radius 0.35s ease, opacity 0.2s ease 0.15s",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top left", display: "block" }} />
        </div>
      </div>
      {/* Brand pill — over an Experience logo the dot swells into a pill in the brand's colour */}
      <div
        ref={pillWrapRef}
        className="fixed top-0 left-0 z-[9999] pointer-events-none"
        style={{ width: 0, height: 0, transform: OFFSCREEN }}
      >
        <div
          style={{
            position:        "absolute",
            left:             0,
            top:              0,
            translate:       "-50% -50%",
            padding:         "9px 16px",
            borderRadius:     999,
            background:       brand.color,
            color:           "#ffffff",
            fontSize:        "0.72rem",
            fontWeight:       600,
            letterSpacing:   "0.04em",
            whiteSpace:      "nowrap",
            userSelect:      "none",
            boxShadow:       "0 10px 30px -10px rgba(0,0,0,0.35)",
            transform:        pillOpen ? "scale(1)" : "scale(0.1)",
            opacity:          pillOpen ? 1 : 0,
            transition: pillOpen
              ? "transform 0.45s cubic-bezier(0.34,1.4,0.64,1), opacity 0.15s ease, background-color 0.3s ease"
              : "transform 0.25s cubic-bezier(0.36,0,0.66,0), opacity 0.2s ease",
          }}
        >
          {brand.label}
        </div>
      </div>
    </>
  );
}
