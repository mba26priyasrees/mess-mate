import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mess Mate', short_name: 'Mess Mate', description: 'Away, RSVP and calorie log for the mess',
    start_url: '/', display: 'standalone', background_color: '#FFF8EC', theme_color: '#1F6F54',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
