import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "pdfkit"],
  // Railway sets PORT automatically
  ...(process.env.PORT ? { env: { PORT: process.env.PORT } } : {}),
};

export default nextConfig;
