import type { NextConfig } from 'next';

const config: NextConfig = {
  async headers() {
    return ['/share/:token', '/receive'].map(source => ({ source, headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store' },
    ] }));
  },
  redirects() {
    return [{ source: '/c/:slug', destination: '/celebrations/:slug', permanent: false }];
  },
  experimental: {
    // Keep static page generation within the workspace's memory budget.
    cpus: 2,
  },
};

export default config;
