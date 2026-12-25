import type { NextConfig } from 'next';

const backend = process.env.AGENTSCOPE_API_ORIGIN || 'http://127.0.0.1:8000';

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: backend + '/api/:path*',
      },
    ];
  },
};

export default nextConfig;
