export interface AppIconOption {
  id: string;
  name: string;
  desc: string;
  src: string;
  isCustom?: boolean;
}

export const APP_ICON_OPTIONS: AppIconOption[] = [
  {
    id: 'option1',
    name: 'Balón RFEF Maximizado',
    desc: 'Balón oficial de futsal sobre parquet',
    src: '/futsal_icon_option1.jpg',
  },
  {
    id: 'option2',
    name: 'Logo Oficial FutSal App',
    desc: 'Logo 3D de bienvenida con estela dinámica',
    src: '/futsal_icon_option2.jpg',
  },
  {
    id: 'custom',
    name: 'Escudo de tu Equipo',
    desc: 'Sube o selecciona el escudo de tu club',
    src: '/futsal_icon_option3.jpg',
    isCustom: true,
  },
];

export function getAppIconSrc(
  iconId: string = 'option1', 
  customCrestUrl?: string | null, 
  fallbackCrestUrl?: string | null
): string {
  if (iconId === 'option2') {
    return '/futsal_icon_option2.jpg';
  }
  if (iconId === 'custom') {
    return customCrestUrl || fallbackCrestUrl || '/futsal_icon_option3.jpg';
  }
  return '/futsal_icon_option1.jpg';
}

let lastAppliedIconSrc: string | null = null;
let lastManifestObjectUrl: string | null = null;

/**
 * Updates DOM icon tags, dynamic Web App Manifest, and Service Worker Cache
 * so Android and iOS install the PWA with the user's selected icon/crest.
 */
export async function updatePWAIconCacheAndManifest(iconSrc: string): Promise<void> {
  if (typeof window === 'undefined' || !iconSrc) return;
  if (lastAppliedIconSrc === iconSrc) return;
  lastAppliedIconSrc = iconSrc;

  try {
    // 1. Update standard DOM link tags
    const iconPng = document.querySelector("link[rel='icon']") as HTMLLinkElement;
    if (iconPng) iconPng.href = iconSrc;

    const appleIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
    if (appleIcon) appleIcon.href = iconSrc;

    // 2. Build dynamic Web App Manifest
    const dynamicManifest = {
      id: "/",
      short_name: "FutSalApp Pro",
      name: "FutSalApp Pro",
      description: "Gestión integral de partidos de fútbol sala: equipos, historial y marcador en vivo.",
      icons: [
        {
          src: iconSrc,
          type: iconSrc.startsWith('data:image/jpeg') || iconSrc.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
          sizes: "512x512 192x192",
          purpose: "any"
        },
        {
          src: iconSrc,
          type: iconSrc.startsWith('data:image/jpeg') || iconSrc.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
          sizes: "512x512 192x192",
          purpose: "maskable"
        },
        {
          src: iconSrc,
          type: iconSrc.startsWith('data:image/jpeg') || iconSrc.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
          sizes: "180x180",
          purpose: "apple touch icon"
        }
      ],
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#09090b",
      background_color: "#09090b"
    };

    // Update <link rel="manifest"> in document head
    const manifestBlob = new Blob([JSON.stringify(dynamicManifest, null, 2)], { type: 'application/manifest+json' });
    const manifestUrl = URL.createObjectURL(manifestBlob);
    if (lastManifestObjectUrl) {
      try { URL.revokeObjectURL(lastManifestObjectUrl); } catch {}
    }
    lastManifestObjectUrl = manifestUrl;
    let manifestLink = document.querySelector("link[rel='manifest']") as HTMLLinkElement;
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = manifestUrl;

    // 3. Cache the manifest and icon in Cache API for Service Worker interception
    if ('caches' in window) {
      const cache = await caches.open('futsal-app-icon-v1');
      await cache.put(
        '/manifest.json',
        new Response(JSON.stringify(dynamicManifest), {
          headers: { 'Content-Type': 'application/manifest+json' }
        })
      );

      // Fetch or convert iconSrc to a Blob
      try {
        const response = await fetch(iconSrc);
        const blob = await response.blob();
        await cache.put(
          '/icon.png',
          new Response(blob, {
            headers: { 'Content-Type': blob.type || 'image/png' }
          })
        );
        await cache.put(
          '/apple-touch-icon.png',
          new Response(blob, {
            headers: { 'Content-Type': blob.type || 'image/png' }
          })
        );
      } catch (e) {
        console.warn('Could not cache icon blob in Service Worker cache:', e);
      }
    }
  } catch (err) {
    console.error('Error updating PWA icon cache & manifest:', err);
  }
}

/**
 * Downloads the current icon/crest as a true square PNG file (e.g. 512x512 for publishing / Google Cloud).
 * Falls back to raw image download if canvas export fails.
 */
export async function downloadAppIconImage(
  iconSrc: string,
  filename = 'FutSalApp-Logo-512x512.png',
  squareSize: number | null = 512
): Promise<boolean> {
  const triggerDownload = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  try {
    if (squareSize && typeof document !== 'undefined') {
      try {
        const res = await fetch(iconSrc);
        const srcBlob = await res.blob();
        const objectUrl = URL.createObjectURL(srcBlob);

        const pngBlob = await new Promise<Blob | null>((resolve) => {
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = squareSize;
              canvas.height = squareSize;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                URL.revokeObjectURL(objectUrl);
                resolve(null);
                return;
              }

              // Dark solid background for non-square logos (e.g. 16:9 FutSal App logo)
              ctx.fillStyle = '#09090b';
              ctx.fillRect(0, 0, squareSize, squareSize);

              // Fit inside square without cropping (contain)
              const scale = Math.min(squareSize / img.width, squareSize / img.height);
              const drawW = img.width * scale;
              const drawH = img.height * scale;
              const dx = (squareSize - drawW) / 2;
              const dy = (squareSize - drawH) / 2;
              ctx.drawImage(img, dx, dy, drawW, drawH);

              canvas.toBlob((blob) => {
                URL.revokeObjectURL(objectUrl);
                resolve(blob);
              }, 'image/png');
            } catch {
              URL.revokeObjectURL(objectUrl);
              resolve(null);
            }
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(null);
          };
          img.src = objectUrl;
        });

        if (pngBlob) {
          triggerDownload(pngBlob, filename);
          return true;
        }
      } catch (canvasErr) {
        console.warn('Canvas PNG export failed, falling back to raw download:', canvasErr);
      }
    }

    const res = await fetch(iconSrc);
    const blob = await res.blob();
    triggerDownload(blob, filename);
    return true;
  } catch (err) {
    console.error('Error downloading app icon image:', err);
    return false;
  }
}
