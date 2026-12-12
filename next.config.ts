import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "media.licdn.com" },
    ],
  },
  // Files in /public are otherwise re-checked on every visit. They keep their
  // names when replaced, hence a day of cache and not forever.
  async headers() {
    return [
      {
        source: "/:dir(projects|socials|sounds|brands)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
