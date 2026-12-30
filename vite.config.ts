import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, Plugin} from 'vite';
import url from 'url';

function mapsResolverPlugin(): Plugin {
  return {
    name: 'maps-resolver-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/resolve-maps-url')) {
          return next();
        }

        try {
          const reqUrl = new URL(req.url, 'http://localhost:3000');
          const targetUrlParam = reqUrl.searchParams.get('url');

          if (!targetUrlParam) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Missing url parameter' }));
          }

          let currentUrl = targetUrlParam;
          let redirectCount = 0;

          while (redirectCount < 6) {
            try {
              const fetchRes = await fetch(currentUrl, {
                method: 'GET',
                redirect: 'manual',
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                  'Accept-Language': 'es-ES,es;q=0.9,ca;q=0.8,en;q=0.7'
                }
              });

              const loc = fetchRes.headers.get('location');
              if (loc && (fetchRes.status === 301 || fetchRes.status === 302 || fetchRes.status === 303 || fetchRes.status === 307 || fetchRes.status === 308)) {
                currentUrl = loc.startsWith('http') ? loc : new URL(loc, currentUrl).toString();
                redirectCount++;
              } else {
                break;
              }
            } catch (err) {
              break;
            }
          }

          let placeName = '';
          let streetAddress = '';
          let city = '';
          let postalCode = '';
          let province = '';
          let lat: number | null = null;
          let lng: number | null = null;

          try {
            const urlObj = new URL(currentUrl);
            const qParam = urlObj.searchParams.get('q') || urlObj.searchParams.get('query');
            if (qParam) {
              const parts = qParam.split(',').map((p) => p.trim());
              if (parts.length >= 1) placeName = parts[0];
              if (parts.length >= 2) streetAddress = parts[1];
              if (parts.length >= 3) {
                const p3 = parts[2];
                const pcMatch = p3.match(/(\d{5})\s*(.*)/);
                if (pcMatch) {
                  postalCode = pcMatch[1];
                  city = pcMatch[2] || p3;
                } else {
                  city = p3;
                }
              }
              if (parts.length >= 4) province = parts[3];
            }
          } catch (e) {}

          // Check coordinates in URL path or parameters
          const atMatch = currentUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
          if (atMatch) {
            lat = parseFloat(atMatch[1]);
            lng = parseFloat(atMatch[2]);
          }
          if (lat == null) {
            const protoMatch = currentUrl.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
            if (protoMatch) {
              lat = parseFloat(protoMatch[1]);
              lng = parseFloat(protoMatch[2]);
            }
          }

          // Geocode address if coordinates not yet resolved
          if (lat == null && (streetAddress || city || placeName)) {
            const searchQueries = [
              [streetAddress, postalCode, city, province].filter(Boolean).join(', '),
              [streetAddress, city, province].filter(Boolean).join(', '),
              [placeName, city, province].filter(Boolean).join(', '),
              [placeName, province].filter(Boolean).join(', ')
            ];

            for (const sq of searchQueries) {
              if (!sq) continue;
              try {
                const geoRes = await fetch(
                  'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(sq) + '&format=json&addressdetails=1&limit=1',
                  { headers: { 'User-Agent': 'FutsalAppAssistant/1.0' } }
                );
                const geoData = await geoRes.json();
                if (geoData && geoData[0]) {
                  lat = parseFloat(geoData[0].lat);
                  lng = parseFloat(geoData[0].lon);
                  const addr = geoData[0].address || {};
                  if (!city) city = addr.village || addr.town || addr.city || addr.municipality || '';
                  if (!province) province = addr.province || addr.state || '';
                  if (!postalCode) postalCode = addr.postcode || '';
                  break;
                }
              } catch (e) {}
            }
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          return res.end(
            JSON.stringify({
              success: true,
              venue: placeName || 'Pabellón Deportivo',
              streetAddress: streetAddress || '',
              city: city ? (postalCode && !city.includes(postalCode) ? `${city} (${postalCode})` : city) : (province || ''),
              province: province || '',
              postalCode: postalCode || '',
              latitude: lat,
              longitude: lng,
              coordinates: lat != null && lng != null ? `${lat}, ${lng}` : '',
              resolvedUrl: currentUrl
            })
          );
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ error: error?.message || 'Error resolving Maps URL' }));
        }
      });
    }
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss(), mapsResolverPlugin()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'html2canvas': path.resolve(__dirname, 'src/lib/emptyStub.ts'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              if (id.includes('fcfCompetitionsDirectory') || id.includes('fcfLookup')) {
                return 'fcf-directory';
              }
              return undefined;
            }
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('recharts') || id.includes('d3-')) return 'vendor-recharts';
            if (id.includes('jspdf') || id.includes('fflate') || id.includes('html-to-image')) return 'vendor-pdf';
            if (id.includes('leaflet')) return 'vendor-leaflet';
            if (id.includes('motion') || id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('lucide-react')) return 'vendor-icons';
            return undefined;
          },
        },
      },
    },
  };
});
