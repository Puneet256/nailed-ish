import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Allow a separate build directory so `next build` can run while `next dev`
  // is using `.next`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // basePath: "/projects/nailed-ish",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
