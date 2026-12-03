import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep dev's public-file manifest separate from the interrupted production build output.
  distDir:
    process.env.NODE_ENV === "development"
      ? ".next-cinematic-dev"
      : ".next-cinematic-scroll",
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
