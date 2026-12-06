import type { NextConfig } from 'next';

const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3', 'unpdf'],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    if (!backendUrl) {
      return [];
    }
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
