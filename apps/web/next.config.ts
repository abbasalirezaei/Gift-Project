import type { NextConfig } from 'next';

const config: NextConfig = {
  experimental: {
    // Keep static page generation within the workspace's memory budget.
    cpus: 2,
  },
};

export default config;
