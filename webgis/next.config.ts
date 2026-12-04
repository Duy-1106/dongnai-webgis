import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const rawGsUrl =
      process.env.GEOSERVER_INTERNAL_URL || "http://localhost:8080/geoserver";
    const gsUrl = rawGsUrl.replace(/\/+$/, "");
    return [
      {
        source: "/geoserver/:path*",
        destination: `${gsUrl}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/geoserver/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
