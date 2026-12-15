import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@rabbithole/db", "@rabbithole/shared"],
  serverExternalPackages: ["pg", "bullmq", "ioredis"],
};

export default nextConfig;
