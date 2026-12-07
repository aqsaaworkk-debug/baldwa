// import type { NextConfig } from 'next';

// // The site's images and videos in public/ are cached by browsers for a day and then served from cache while being
// // revalidated for a week (Next serves public/ with max-age=0, so every visit re-downloaded every photo and film). First for
// // the featured film's files, then (performance, 2026-12-03) for all of them; the files themselves are unchanged. The names
// // aren't versioned, so a replaced file reaches returning visitors within a day.
// const FILM_CACHE = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];

// const nextConfig: NextConfig = {
//   reactStrictMode: true,
//   async headers() {
//     return ['/images/:path*', '/videos/:path*', '/video/:path*', '/brand/:path*'].map((source) => ({ source, headers: FILM_CACHE }));
//   },
// };



// export default nextConfig;









import type { NextConfig } from 'next';

// The site's images and videos in public/ are cached by browsers for a day and then served from cache while being
// revalidated for a week (Next serves public/ with max-age=0, so every visit re-downloaded every photo and film). First for
// the featured film's files, then (performance, 2026-12-03) for all of them; the files themselves are unchanged. The names
// aren't versioned, so a replaced file reaches returning visitors within a day.
const FILM_CACHE = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.1.12'],
  async headers() {
    return ['/images/:path*', '/videos/:path*', '/video/:path*', '/brand/:path*'].map((source) => ({ source, headers: FILM_CACHE }));
  },
};

export default nextConfig;
