"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { cancelFrame, frame, type FrameData } from "framer-motion";
import { setLenis } from "../lib/smoothScroll";

export default function SmoothScroll() {
  useEffect(() => {
    // Respect users who ask the OS for reduced motion
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1,
    });
    // Driven by Framer's frame loop rather than its own, so the scroll position
    // and everything animated from it change in the same frame
    const update = ({ timestamp }: FrameData) => lenis.raf(timestamp);
    frame.update(update, true);
    setLenis(lenis);
    return () => {
      cancelFrame(update);
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  return null;
}
