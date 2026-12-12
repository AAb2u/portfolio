"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import TextReveal from "./TextReveal";

const HOVER_BZ = "cubic-bezier(0.7, 0, 0.3, 1)";
const EXPAND_BZ = "cubic-bezier(0.34, 1, 0.64, 1)";
const COLLAPSE_BZ = "cubic-bezier(0.36, 0, 0.66, 0)";

const projects = [
  {
    name: "MB Food",
    desc: "Mexican street food restaurant with online ordering",
    tags: "Web Design, Next.js, Motion",
    year: "/26",
    href: "https://mb-food.vercel.app/",
    image: "/projects/MbFood.webp",
  },
  {
    name: "Kloop",
    desc: "ERP for brands and distributors",
    tags: "SaaS, Web Design, Web Development",
    year: "/26",
    href: "https://kloop-nu.vercel.app/",
    image: "/projects/Kloop.webp",
  },
  {
    name: "PC Pro Max",
    desc: "Gaming PC store with an interactive 3D showcase",
    tags: "E-commerce, Next.js, Three.js",
    year: "/26",
    href: "https://pc-pro-max.vercel.app/",
    image: "/projects/PcProMax.webp",
  },
  {
    name: "Alina",
    desc: "Digital agency — design, development & strategy",
    tags: "Web Design, Next.js, Vercel",
    year: "/25",
    href: "https://www.alinaagency.com",
    image: "/projects/Alina.webp",
  },
  {
    name: "PV Solution",
    desc: "Business solutions website",
    tags: "Web Design, Web Development",
    year: "/25",
    href: "https://pv-solution.com",
    // Live capture: the site is in maintenance, so a fixed image would freeze that
    image: "/api/screenshot?url=https://pv-solution.com",
  },
  {
    name: "MedDeck",
    desc: "Medical e-commerce platform",
    tags: "E-commerce, Web Development",
    year: "/26",
    href: "https://meddeck-ecom.vercel.app/",
    image: "/projects/MedDeck.webp",
  },
];

export default function Work() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [openMobileProject, setOpenMobileProject] = useState<number | null>(null);
  const imageWrapRef = useRef<HTMLDivElement>(null);
  const rawPos = useRef({ x: 0, y: 0 });
  const lerpPos = useRef({ x: 0, y: 0 });
  // Desktop preview: base = project above the cursor, overlay = project below,
  // revealed from the bottom as the cursor moves from one title to the next.
  const listRef = useRef<HTMLDivElement>(null);
  const baseImgRef = useRef<HTMLImageElement>(null);
  const overlayImgRef = useRef<HTMLImageElement>(null);
  // Previews load when the section gets close, not with the page
  const sectionRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const isAnyHovered = hoveredIndex !== null;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      setNear(true);
      // Phones show them one at a time in the accordion
      if (!window.matchMedia("(hover: hover)").matches) return;
      // Decoded ahead of time, so moving between titles never waits
      for (const { image } of projects) {
        const img = new Image();
        img.src = image;
        img.decode().catch(() => {});
      }
    }, { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Where the pointer is, and which title the page brings under it on scroll
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let raf = 0;
    let moved = false;
    let onScreen = false;

    const onMove = (e: MouseEvent) => {
      rawPos.current = { x: e.clientX, y: e.clientY };
      moved = true;
    };
    const detectHover = () => {
      raf = 0;
      const anchor = document
        .elementFromPoint(rawPos.current.x, rawPos.current.y)
        ?.closest<HTMLElement>("[data-project-index]");
      setHoveredIndex((prev) => {
        if (!anchor) return null;
        if (prev === null) lerpPos.current = { ...rawPos.current };
        return Number(anchor.dataset.projectIndex);
      });
    };
    // At most once per frame, and only while the list is on screen
    const onScroll = () => {
      if (onScreen && moved && !raf) raf = requestAnimationFrame(detectHover);
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (!onScreen) setHoveredIndex(null);
    });
    if (listRef.current) io.observe(listRef.current);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // The floating preview: runs only while a title is hovered
  useEffect(() => {
    if (!isAnyHovered) return;
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-project-index]") ?? []);
    let last = performance.now() - 1000 / 60;
    let raf = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const wrap = imageWrapRef.current;
      const base = baseImgRef.current;
      const overlay = overlayImgRef.current;
      if (!wrap || !base || !overlay || !rows.length) return;

      // Read everything first, write after: never both in turn in one frame
      const y = rawPos.current.y;
      const centers = rows.map((row) => {
        const b = row.getBoundingClientRect();
        return b.top + b.height / 2;
      });
      let lower = 0;
      while (lower < centers.length - 2 && y > centers[lower + 1]) lower++;
      const upper = Math.min(lower + 1, centers.length - 1);
      const t = upper === lower
        ? 0
        : Math.min(Math.max((y - centers[lower]) / (centers[upper] - centers[lower]), 0), 1);

      const k = 1 - Math.exp(-dt * 8);
      lerpPos.current.x += (rawPos.current.x - lerpPos.current.x) * k;
      lerpPos.current.y += (rawPos.current.y - lerpPos.current.y) * k;
      wrap.style.transform = `translate3d(${lerpPos.current.x}px, ${lerpPos.current.y}px, 0) translate(-50%, -52%)`;

      // Swap sources imperatively (not via state) so src and clip change in
      // the same frame — no flash when crossing a title centre. Image and name
      // are read from the rows themselves, so they always match what's on
      // screen (even if the project list changes during a hot reload).
      const show = (img: HTMLImageElement, row: HTMLElement) => {
        if (img.getAttribute("src") === row.dataset.projectImage) return;
        img.src = row.dataset.projectImage ?? "";
        img.alt = row.dataset.projectName ?? "";
      };
      show(base, rows[lower]);
      show(overlay, rows[upper]);
      // Halfway between two titles: top half = upper site, bottom half = lower site
      overlay.style.clipPath = `inset(${(1 - t) * 100}% 0% 0% 0%)`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isAnyHovered]);

  return (
    <section
      id="work"
      ref={sectionRef}
      className="relative flex flex-col gap-8 overflow-hidden border-t border-[#111111]/15 bg-[#eeeeeb] px-6 py-20 text-[#252525] sm:px-24 sm:py-28"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden sm:grid"
        style={{
          gridTemplateColumns: "minmax(54px,0.55fr) minmax(0,2.2fr) minmax(0,1.35fr) minmax(112px,0.78fr)",
          gridTemplateRows: `180px repeat(${projects.length}, minmax(118px, 1fr)) 120px`,
        }}
      >
        {Array.from({ length: (projects.length + 2) * 4 }).map((_, index) => (
          <span key={index} className="border-r border-[#111111]/12 last:border-r-0" />
        ))}
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden grid-cols-[28px_1fr_28px] sm:hidden"
        style={{
          gridTemplateRows: `140px repeat(${projects.length}, minmax(124px, 1fr)) 96px`,
        }}
      >
        {Array.from({ length: (projects.length + 2) * 3 }).map((_, index) => (
          <span key={index} className="border-r border-[#111111]/12 last:border-r-0" />
        ))}
      </div>

      <motion.div
        className="relative z-10 flex items-baseline justify-between"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] sm:text-2xl sm:normal-case sm:tracking-normal">
          Selected Work<sup className="text-xs ml-0.5">({projects.length})</sup>
        </h2>
        <span className="text-[11px] text-muted">Click to access ↗</span>
      </motion.div>

      {/* Project list — desktop (cursor-driven hover preview) */}
      <div ref={listRef} className="relative z-10 hidden sm:block">
        <div className="h-px w-full bg-[#111111]/15" />

        {projects.map((p, i) => (
          <div key={p.name}>
            {/* motion.div handles entrance; <a> handles hover opacity independently */}
            <motion.div
              initial={{ x: -30, opacity: 0 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.12, ease: [0.25, 0.1, 0.25, 1] }}
            >
            <a
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className="relative block min-h-[210px] px-0 py-10 sm:min-h-[180px] sm:px-16"
              data-cursor="view"
              data-project-index={i}
              data-project-image={p.image}
              data-project-name={p.name}
              data-sound="row"
              onMouseEnter={(e) => {
                // Opens at the pointer, then keeps gliding from title to title
                if (!isAnyHovered) lerpPos.current = { x: e.clientX, y: e.clientY };
                setHoveredIndex(i);
              }}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{
                opacity: isAnyHovered && hoveredIndex !== i ? 0.2 : 1,
                transition: `opacity 0.4s ${HOVER_BZ}`,
              }}
            >
              {/* Left accent bar */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: "50%",
                  height: "55%",
                  width: "2px",
                  background: "currentColor",
                  transform: `translateY(-50%) scaleY(${hoveredIndex === i ? 1 : 0})`,
                  transformOrigin: "center",
                  transition: `transform 0.45s ${HOVER_BZ}`,
                }}
              />

              {/* Left: name + desc */}
              <div className="absolute inset-0 flex min-w-0 flex-col items-center justify-center gap-1.5 px-4 text-center sm:px-40">
                <h3
                  className="max-w-full text-[clamp(48px,5.5vw,80px)] font-normal leading-none"
                  style={{
                    scale: hoveredIndex === i ? 1.09 : isAnyHovered ? 0.88 : 1,
                    transformOrigin: "center",
                    letterSpacing: "-0.02em",
                    transition: `scale 0.45s ${HOVER_BZ}`,
                  }}
                >
                  {p.name}
                </h3>
                <span
                  className="text-sm text-foreground/50"
                  style={{
                    opacity: hoveredIndex === i ? 1 : 0,
                    transform: `translateY(${hoveredIndex === i ? 0 : -8}px)`,
                    transition: `opacity 0.3s ease, transform 0.3s ease`,
                    pointerEvents: "none",
                  }}
                >
                  {p.desc}
                </span>
              </div>

              {/* Right: tags + year */}
              <div className="absolute bottom-6 left-0 right-0 flex min-w-0 flex-col items-center gap-1.5 px-4 text-center sm:bottom-auto sm:left-auto sm:right-16 sm:top-1/2 sm:max-w-[260px] sm:-translate-y-1/2 sm:items-end sm:text-right">
                <span
                  className="text-sm text-foreground/70 tracking-wide"
                  style={{
                    transform: `translateY(${hoveredIndex === i ? -4 : 0}px)`,
                    transition: `transform 0.35s ${HOVER_BZ}`,
                  }}
                >
                  {p.tags}
                </span>
                <span
                  className="text-[11px] text-foreground/35 tracking-[0.18em] uppercase"
                  style={{
                    opacity: hoveredIndex === i ? 1 : 0,
                    transform: `translateY(${hoveredIndex === i ? 0 : 6}px)`,
                    transition: `opacity 0.3s ease 0.06s, transform 0.3s ease 0.06s`,
                    pointerEvents: "none",
                  }}
                >
                  {p.year}
                </span>
              </div>
            </a>
            </motion.div>
            <div className="h-px w-full bg-[#111111]/15" />
          </div>
        ))}
      </div>

      {/* Project list — mobile accordion */}
      <div className="relative z-10 sm:hidden">
        <div className="h-px w-full bg-[#111111]/15" />
        {projects.map((p, i) => {
          const open = openMobileProject === i;
          return (
            <div key={p.name}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`project-preview-${i}`}
                onClick={() => setOpenMobileProject(open ? null : i)}
                className="flex w-full items-center justify-between gap-5 py-5 text-left"
              >
                <span className="text-[clamp(40px,11vw,54px)] font-semibold leading-[0.95] tracking-[-0.065em]">{p.name}</span>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center text-[32px] font-light leading-none text-[#252525]/55" aria-hidden>
                  {open ? "−" : "+"}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    id={`project-preview-${i}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="pb-6">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image} alt={`Preview of ${p.name}`} className="h-48 w-full rounded-md border border-[#111111]/10 object-cover object-top" />
                      <p className="mt-4 text-[13px] leading-[1.5] text-[#252525]/60">{p.desc}</p>
                      <div className="mt-4 flex items-center justify-between gap-4">
                        <span className="text-[10px] tracking-[0.12em] text-[#252525]/45">{p.tags}</span>
                        <a href={p.href} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-medium underline underline-offset-4">Open project ↗</a>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="h-px w-full bg-[#111111]/15" />
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <motion.div
        className="relative z-10 flex justify-center pt-2"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.4 }}
      >
        <a
          href="https://github.com/AAb2u"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-foreground text-background text-sm font-medium px-6 py-3 rounded-full hover:opacity-80 transition-opacity"
        >
          <TextReveal text="More Work" />
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 10L10 2M10 2H4M10 2v6" />
          </svg>
        </a>
      </motion.div>

      {/* Floating image preview — desktop only, follows cursor with inertia */}
      <div
        ref={imageWrapRef}
        className="fixed top-0 left-0 pointer-events-none z-50 overflow-hidden hidden sm:block"
        style={{
          width: "clamp(16em, 38vw, 36em)",
          height: "clamp(10em, 24vw, 22.5em)",
          // Opens from its centre line by clipping, which costs no layout
          clipPath: isAnyHovered ? "inset(0 0%)" : "inset(0 50%)",
          transition: `clip-path 0.4s ${isAnyHovered ? EXPAND_BZ : COLLAPSE_BZ}`,
          willChange: "transform, clip-path",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={baseImgRef}
          src={near ? projects[0].image : undefined}
          alt={projects[0].name}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top center",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={overlayImgRef}
          src={near ? projects[Math.min(1, projects.length - 1)].image : undefined}
          alt={projects[Math.min(1, projects.length - 1)].name}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top center",
            clipPath: "inset(100% 0% 0% 0%)",
          }}
        />
      </div>
    </section>
  );
}
