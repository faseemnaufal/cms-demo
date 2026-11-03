const API_URL = process.env.CMS_API_URL || 'http://localhost:1338';

/** @type {import('next').NextConfig} */
export default {
  // The browser talks to /cms-api/*; Next forwards it to the Fastify backend (no CORS needed)
  async rewrites() {
    return [{ source: '/cms-api/:path*', destination: `${API_URL}/:path*` }];
  },
};
