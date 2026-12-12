"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { lockScroll } from "../lib/smoothScroll";

export default function Loader() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const unlock = lockScroll();

    // Short on purpose: long enough to read as an intro, and to cover the font
    // swap. It never waits on images, so a slow connection can't hold it up.
    const duration = 1200;
    const start = performance.now();
    let rafId: number;

    const timerDone = new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const elapsed = now - start;
        const p = Math.min(Math.round((elapsed / duration) * 100), 100);
        setProgress(p);
        if (elapsed < duration) {
          rafId = requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      rafId = requestAnimationFrame(tick);
    });

    const fontsDone = Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);

    Promise.all([timerDone, fontsDone]).then(() => {
      setTimeout(() => {
        setVisible(false);
        unlock();
      }, 150);
    });

    return () => {
      cancelAnimationFrame(rafId);
      unlock();
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[9999] bg-foreground text-background flex flex-col"
          exit={{ y: "-100%" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          {/* Top label */}
          <div className="flex justify-between items-center px-24 pt-10">
            <span className="text-xs tracking-widest uppercase text-background/50">
              Portfolio
            </span>
            <span className="text-xs tracking-widest uppercase text-background/50">
              Loading
            </span>
          </div>

          {/* Large counter */}
          <div className="flex-1 flex items-end px-24 pb-10">
            <span className="text-[clamp(80px,14vw,200px)] font-light leading-none tabular-nums">
              {progress}%
            </span>
          </div>

          {/* Progress bar */}
          <div className="mx-24 mb-12 h-px bg-background/20 relative overflow-hidden">
            <div
              className="absolute inset-0 origin-left bg-background"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
