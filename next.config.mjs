import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export default {
  reactStrictMode: true,
  webpack: (config) => { config.resolve.alias['@'] = path.join(here, 'src'); return config; },
  headers: async () => [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }],
};
