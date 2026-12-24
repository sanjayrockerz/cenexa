import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Ensure dynamically read PDF fonts and logos are bundled into Vercel serverless functions.
  outputFileTracingIncludes: {
    "/api/admin/invoices/preview": [
      "./public/fonts/**/*",
      "./public/images/cenexa-symbol-original.png",
      "./public/images/cenexa-horizontal.png",
    ],
    "/api/admin/invoices/[id]/pdf": [
      "./public/fonts/**/*",
      "./public/images/cenexa-symbol-original.png",
      "./public/images/cenexa-horizontal.png",
    ],
    "/api/admin/advances/[id]/pdf": [
      "./public/fonts/**/*",
      "./public/images/cenexa-symbol-original.png",
    ],
    "/api/public/invoices/[invoiceNumber]/pdf": [
      "./public/fonts/**/*",
      "./public/images/cenexa-symbol-original.png",
      "./public/images/cenexa-horizontal.png",
    ],
    "/api/admin/payments/[id]/receipt": [
      "./public/fonts/**/*",
      "./public/images/cenexa-horizontal.png",
    ],
  },
  // Keep Turbopack development artifacts isolated from production builds.
  // Sharing `.next` lets `next build` replace manifests while `next dev` is serving.
  distDir: process.env.VERCEL ? ".next" : process.env.NODE_ENV === "production" ? ".next-build" : ".next",
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
      };
    }
    return config;
  },
};

export default nextConfig;

