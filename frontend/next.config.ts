import type { NextConfig } from "next";

// When API_PROXY_TARGET is set (Vercel, Docker), the browser calls /api/* on the same origin and
// Next forwards it to the FastAPI service. No CORS setup and no backend URL baked into the bundle.
const proxyTarget = process.env.API_PROXY_TARGET?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  poweredByHeader: false,
  env: proxyTarget ? { NEXT_PUBLIC_API_URL: "" } : {},
  async rewrites() {
    if (!proxyTarget) return [];
    return [
      { source: "/api/:path*", destination: `${proxyTarget}/api/:path*` },
      // Swagger UI of the backend, served on the same domain
      { source: "/docs", destination: `${proxyTarget}/docs` },
      { source: "/openapi.json", destination: `${proxyTarget}/openapi.json` },
    ];
  },
};

export default nextConfig;
