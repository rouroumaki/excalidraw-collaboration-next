import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  // 在构建时跳过 API 路由的静态生成
  // API 路由只在运行时执行，不需要在构建时收集数据
  experimental: {
    // 确保 API 路由不会在构建时执行
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
};

export default nextConfig;
