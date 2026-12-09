"use client";

import type { ComponentType, CSSProperties } from "react";
import { motion } from "framer-motion";
import { SoftwareFigure, UiFigure, WebFigure } from "./ServiceFigures";

type Service = {
  num: string;
  title: string;
  desc: string;
  // Interactive line figure: answers the pointer, plays on its own otherwise
  Figure: ComponentType<{ className?: string; label: string }>;
  figureLabel: string;
};

// Figure palette for this dark section. The plate must match the background:
// it hides what is drawn behind each block.
const FIGURE_THEME = {
  "--fig-plate": "#111111",
  "--fig-hi": "#eeeeeb",
  "--fig-edge": "#8a8a85",
  "--fig-mid": "#55554f",
  "--fig-lo": "#2c2c29",
  "--fig-accent": "#1677ff",
} as CSSProperties;

const services: Service[] = [
  {
    num: "01",
    title: "Web Development",
    desc: "Building performant web applications with React, Next.js and Node.js, from idea to production.",
    Figure: WebFigure,
    figureLabel: "A line-drawn globe wrapped in turning orbit rings, with a satellite riding one of them",
  },
  {
    num: "02",
    title: "Software Engineering",
    desc: "Architecting clean, structured software with C#, C++, Java and .NET using OOP and MVVM patterns.",
    Figure: SoftwareFigure,
    figureLabel: "A field of columns, tallest at the centre, rising under the pointer",
  },
  {
    num: "03",
    title: "UI / UX Design",
    desc: "Designing intuitive interfaces and seamless user experiences that look great and convert.",
    Figure: UiFigure,
    figureLabel: "A cube of 27 blocks that turns and opens into its separate blocks as the pointer moves",
  },
];

const introEase = [0.16, 1, 0.3, 1] as const;

export default function Services() {
  return (
    <section id="services" className="relative min-h-screen overflow-hidden border-t border-[#eeeeeb]/15 bg-[#111111] text-[#eeeeeb]">
      <div className="pointer-events-none absolute inset-0 hidden grid-cols-[minmax(54px,0.55fr)_repeat(3,minmax(0,1.47fr))_minmax(112px,0.78fr)] grid-rows-[0.72fr_0.9fr_1.55fr_0.8fr] sm:grid">
        {Array.from({ length: 20 }).map((_, index) => (
          <span key={index} className="border-b border-r border-[#eeeeeb]/12 last:border-r-0" />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 grid grid-cols-[28px_1fr_28px] grid-rows-[0.56fr_1fr_1fr_0.45fr] sm:hidden">
        {Array.from({ length: 12 }).map((_, index) => (
          <span key={index} className="border-b border-r border-[#eeeeeb]/12 last:border-r-0" />
        ))}
      </div>

      <div className="relative grid min-h-screen grid-cols-1 grid-rows-[auto_1fr] px-8 py-24 sm:grid-cols-[minmax(54px,0.55fr)_repeat(3,minmax(0,1.47fr))_minmax(112px,0.78fr)] sm:grid-rows-[0.72fr_0.9fr_1.55fr_0.8fr] sm:px-0 sm:py-0">
        <motion.div
          className="sm:col-start-2 sm:col-end-5 sm:row-start-2 sm:flex sm:flex-col sm:justify-center sm:px-10 lg:px-16"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: introEase }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#1677ff]">
            Services
          </span>
          <h2 className="mt-4 max-w-[960px] text-[clamp(40px,10vw,118px)] font-medium leading-[0.92] tracking-[-0.05em] sm:text-[clamp(42px,7vw,118px)] sm:font-black sm:tracking-normal">
            I can help you with<span className="text-[#1677ff]">.</span>
          </h2>
        </motion.div>

        <div className="mt-12 grid gap-0 sm:col-start-2 sm:col-end-5 sm:row-start-3 sm:mt-0 sm:grid-cols-3 sm:gap-0">
          {services.map((service, index) => (
            <motion.article
              key={service.num}
              className="relative flex min-h-[300px] flex-col border-t border-[#eeeeeb]/15 py-8 first:border-t-0 sm:min-h-0 sm:border-0 sm:border-r sm:border-[#eeeeeb]/12 sm:bg-transparent sm:px-10 sm:py-10 lg:px-16"
              initial={{ opacity: 0, y: 34 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.65, delay: index * 0.12, ease: introEase }}
            >
              <div>
                <span className="block text-[clamp(56px,7vw,118px)] font-medium leading-none text-[#eeeeeb]/12 sm:text-[clamp(64px,7vw,118px)] sm:font-black">
                  {service.num}
                </span>

                {/* Same box in every column, flush with the text, so the
                    three drawings and the titles below them line up */}
                <div className="mt-6 w-full max-w-[420px] sm:mt-8" style={FIGURE_THEME}>
                  <service.Figure label={service.figureLabel} className="w-full" />
                </div>
              </div>

              {/* Fixed gap under the drawing: titles share a baseline whatever the description length */}
              <div className="mt-8 sm:mt-10">
                <h3 className="text-[clamp(24px,7vw,34px)] font-medium leading-none tracking-[-0.04em] sm:text-[clamp(22px,2.1vw,34px)] sm:font-semibold sm:tracking-normal">
                  {service.title}
                </h3>
                <p className="mt-4 max-w-[310px] text-[13px] leading-[1.65] text-[#eeeeeb]/55 sm:mt-5 sm:leading-[1.7]">
                  {service.desc}
                </p>
              </div>
            </motion.article>
          ))}
        </div>

        <motion.p
          className="mt-10 border-t border-[#eeeeeb]/15 pt-6 text-[10px] leading-[1.55] text-[#eeeeeb]/45 sm:col-start-2 sm:col-end-5 sm:row-start-4 sm:mt-0 sm:border-0 sm:pt-8 sm:self-start sm:px-10 lg:px-16"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.45 }}
        >
          * Clean systems, expressive interfaces, and production-ready implementation.
        </motion.p>
      </div>
    </section>
  );
}
