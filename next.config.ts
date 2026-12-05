import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  /*
   * Standalone output, for the container.
   *
   * Next traces the files the server actually needs and writes a self-contained bundle with
   * its own minimal node_modules. The runtime image is then ~150MB instead of carrying the
   * whole dependency tree, and the runner stage needs no npm install at all.
   */
  output: "standalone",

  /*
   * Behind Cloudflare and nginx.
   *
   * The proxy chain means the request Next sees arrives from 127.0.0.1; without this the
   * framework builds absolute URLs from the wrong host.
   */
  poweredByHeader: false,

  images: {
    minimumCacheTTL: 31536000,
  },

  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
