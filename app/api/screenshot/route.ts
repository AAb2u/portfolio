import { NextRequest, NextResponse } from "next/server";

// Only the sites the Work section still previews live. Open to any URL, this
// route would let anyone use it as a proxy.
const ALLOWED = new Set(["https://pv-solution.com"]);

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  if (!url) return NextResponse.json({ error: "Missing url" }, { status: 400 });
  if (!ALLOWED.has(url)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  // JPEG at 1x: the preview is under 600px wide, a 2x PNG is several times heavier
  const params = new URLSearchParams({
    url,
    screenshot: "true",
    meta: "false",
    embed: "screenshot.url",
    waitForTimeout: "2500",
    "screenshot.type": "jpeg",
    "viewport.width": "1280",
    "viewport.height": "800",
    "viewport.deviceScaleFactor": "1",
  });
  const res = await fetch(`https://api.microlink.io/?${params}`, { next: { revalidate: 86400 } });

  if (!res.ok) return NextResponse.json({ error: "Screenshot failed" }, { status: 500 });

  const imageBuffer = await res.arrayBuffer();
  return new NextResponse(imageBuffer, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "image/jpeg",
      // s-maxage lets the CDN answer, so visitors don't wait for a fresh capture
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
