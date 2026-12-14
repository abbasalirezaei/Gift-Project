import type { NextConfig } from 'next';

const config: NextConfig = {
  async headers() {
    return ['/share/:token', '/receive'].map(source => ({ source, headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store' },
    ] }));
  },
  redirects() {
    const redirects = [{ source: '/c/:slug', destination: '/celebrations/:slug', permanent: false }];
    if (process.env.NODE_ENV === 'development') {
      const origin = new URL(process.env.WEB_ORIGIN ?? 'http://127.0.0.1:3000');
      if (['localhost', '127.0.0.1'].includes(origin.hostname)) {
        const alternate = origin.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
        return [{
          source: '/:path*',
          has: [{ type: 'host' as const, value: alternate.replaceAll('.', '\\.') }],
          destination: origin.origin + '/:path*',
          permanent: false,
        }, ...redirects];
      }
    }
    return redirects;
  },
  experimental: {
    // Keep static page generation within the workspace's memory budget.
    cpus: 2,
  },
};

export default config;
