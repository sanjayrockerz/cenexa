import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Keep Turbopack development artifacts isolated from production builds.
  // Sharing `.next` lets `next build` replace manifests while `next dev` is serving.
  distDir: process.env.VERCEL ? ".next" : process.env.NODE_ENV === "production" ? ".next-build" : ".next",
};
export default nextConfig;
