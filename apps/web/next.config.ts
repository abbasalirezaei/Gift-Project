import type { NextConfig } from 'next';

const config: NextConfig = {
  redirects() {
    return [{ source: '/c/:slug', destination: '/celebrations/:slug', permanent: false }];
  },
  experimental: {
    // Keep static page generation within the workspace's memory budget.
    cpus: 2,
  },
};

export default config;
