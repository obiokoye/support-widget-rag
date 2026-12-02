import type { NextConfig } from "next";

/**
 * Which sites may show the widget's iframe. Space-separated origins, e.g.
 * "https://example.com https://www.example.com". Default: any site.
 */
const frameAncestors = process.env.WIDGET_ALLOWED_ORIGINS?.trim() || "*";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The help docs are read from disk at runtime, so ship them with the functions.
  outputFileTracingIncludes: {
    "/api/chat": ["./knowledge/**/*"],
    "/embed": ["./knowledge/**/*"],
  },
  async headers() {
    return [
      {
        source: "/embed",
        headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${frameAncestors}` }],
      },
      {
        source: "/widget.js",
        headers: [{ key: "Cache-Control", value: "public, max-age=300" }],
      },
    ];
  },
};

export default nextConfig;
