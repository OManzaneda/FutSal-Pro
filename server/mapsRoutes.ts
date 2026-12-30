import type { Express } from 'express';
import type { GoogleGenAI } from '@google/genai';

const geocodeCache = new Map<string, any>();

export function createMapsService(genAI: GoogleGenAI | null) {
  async function fetchNominatimSearch(searchQuery: string) {
    const cacheKey = `nom:${searchQuery}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=1&addressdetails=1&accept-language=es,ca`,
        {
          headers: {
            'User-Agent': 'FutsalApp-MapsResolver/1.0 (https://ais-dev.run.app)'
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const item = data[0];
          const addr = item.address || {};
          const result = {
            latitude: parseFloat(item.lat),
            longitude: parseFloat(item.lon),
            venue: addr.sports_centre || addr.leisure || addr.amenity || addr.building || '',
            streetAddress: [addr.road || addr.pedestrian || addr.footway, addr.house_number].filter(Boolean).join(' '),
            city: addr.town || addr.city || addr.village || addr.municipality || addr.suburb || '',
            postalCode: addr.postcode || '',
            province: addr.province || addr.state || addr.county || ''
          };

          // Validate coordinates are in Spain
          const isSpain = result.latitude >= 35 && result.latitude <= 45 && result.longitude >= -10 && result.longitude <= 5;
          if (!isSpain) return null;

          geocodeCache.set(cacheKey, result);
          return result;
        }
      }
    } catch (err) {
      console.warn('Nominatim search error:', err);
    }
    return null;
  }

  async function fetchPhotonSearch(searchQuery: string) {
    if (!searchQuery || !searchQuery.trim()) return null;
    const cacheKey = `photon:${searchQuery.trim().toLowerCase()}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    try {
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(searchQuery)}&limit=1`,
        { headers: { 'User-Agent': 'FutsalApp-MapsResolver/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.features && data.features.length > 0) {
          const feat = data.features[0];
          const props = feat.properties || {};
          const coords = feat.geometry?.coordinates;
          if (coords && coords.length >= 2) {
            const lon = coords[0];
            const lat = coords[1];
            const isSpain = lat >= 35 && lat <= 45 && lon >= -10 && lon <= 5;
            if (!isSpain) return null;

            const result = {
              latitude: lat,
              longitude: lon,
              venue: props.name || '',
              streetAddress: [props.street, props.housenumber].filter(Boolean).join(' '),
              city: props.city || props.town || props.village || props.municipality || '',
              postalCode: props.postcode || '',
              province: props.state || props.county || ''
            };
            geocodeCache.set(cacheKey, result);
            return result;
          }
        }
      }
    } catch (err) {
      console.warn('Photon search error:', err);
    }
    return null;
  }

  async function geocodeWithGemini(query: string) {
    if (!genAI) return null;
    const cacheKey = `gemini:${query}`;
    if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

    try {
      const prompt = `Eres un experto en geografía y cartografía de España. Geocodifica la siguiente consulta de ubicación (que puede ser el nombre de un club de fútbol sala, un pabellón deportivo o una dirección) y devuelve un objeto JSON con las coordenadas exactas y detalles del lugar.
  Consulta: "${query}"
  Devuelve estrictamente este formato JSON:
  {
    "latitude": 42.24682,
    "longitude": 2.91551,
    "venue": "Nombre del Pabellón o Sede",
    "streetAddress": "Calle y número",
    "city": "Ciudad",
    "postalCode": "Código Postal",
    "province": "Provincia"
  }
  Si no conoces las coordenadas exactas pero conoces la ciudad, usa las de la ciudad. Responde SOLO el objeto JSON.`;

      const response = await genAI.models.generateContent({
        model: "gemini-flash-latest",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const text = response.text || (response.candidates?.[0]?.content?.parts?.[0]?.text) || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const data = JSON.parse(jsonMatch[0]);
          if (data.latitude && data.longitude) {
            // Strict validation: Must be in Spain or near-Spain areas
            const isSpain = data.latitude >= 35 && data.latitude <= 45 && data.longitude >= -10 && data.longitude <= 5;
            const isLondon = Math.abs(data.latitude - 51.489) < 0.2 && Math.abs(data.longitude + 0.088) < 0.2;

            if (!isSpain || isLondon) {
              console.warn('Gemini returned coordinates outside Spain or near London:', data.latitude, data.longitude);
              return null;
            }

            geocodeCache.set(cacheKey, data);
            return data;
          }
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Gemini geocoding error:', err);
    }
    return null;
  }

  async function geocodeAddressOrQuery(query: string) {
    if (!query || !query.trim()) return null;

    // Try the full query with Nominatim first
    let resolved = await fetchNominatimSearch(query);
    if (resolved) return resolved;

    // If there are commas, try stripping the first segment
    const parts = query.split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      const strippedQuery = parts.slice(1).join(', ');
      resolved = await fetchNominatimSearch(strippedQuery);
      if (resolved) {
        resolved.venue = parts[0];
        return resolved;
      }
    }

    // If still not found and there are multiple commas, try keeping only the last two (City, Province)
    if (parts.length > 2) {
      const cityProvince = parts.slice(-2).join(', ');
      resolved = await fetchNominatimSearch(cityProvince);
      if (resolved) {
        resolved.venue = parts[0];
        return resolved;
      }
    }

    // Fallback to Gemini for smarter geocoding
    resolved = await geocodeWithGemini(query);
    if (resolved) return resolved;

    // Fallback to Photon Komoot (resilient open-source European geocoder)
    resolved = await fetchPhotonSearch(query);
    if (resolved) return resolved;

    if (parts.length > 1) {
      resolved = await fetchPhotonSearch(parts.slice(1).join(', '));
      if (resolved) {
        resolved.venue = parts[0];
        return resolved;
      }
    }

    if (parts.length > 2) {
      resolved = await fetchPhotonSearch(parts.slice(-2).join(', '));
      if (resolved) {
        resolved.venue = parts[0];
        return resolved;
      }
    }

    return null;
  }

  // Helper to extract clean place details from HTML/URLs/Nominatim/Gemini
  async function resolveGoogleMapsUrlOrQuery(inputUrlOrQuery: string) {
    if (!inputUrlOrQuery || !inputUrlOrQuery.trim()) {
      throw new Error('No input provided');
    }

    const raw = inputUrlOrQuery.trim();
    let targetUrl = raw;

    // Extract URL if surrounded by text (e.g. "Pavelló Municipal - https://maps.app.goo.gl/xxx")
    const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
    let textPrefix = '';
    if (urlMatch) {
      targetUrl = urlMatch[0];
      textPrefix = raw.replace(targetUrl, '').replace(/[·\-|–—]+/g, ' ').trim();
    }

    let finalUrl = targetUrl;
    let htmlContent = '';

    // 1. Unshorten & expand URL using manual redirect tracking
    if (/^https?:\/\//i.test(targetUrl)) {
      let currentUrl = targetUrl;

      for (let hop = 0; hop < 10; hop++) {
        // Decode consent continue URL if present
        if (currentUrl.includes('consent.google.com') || currentUrl.includes('continue=') || currentUrl.includes('google.com/url?')) {
          const match = currentUrl.match(/(?:continue|url|q)=([^&#]+)/);
          if (match) {
            try {
              const decoded = decodeURIComponent(decodeURIComponent(match[1]));
              if (/^https?:\/\//i.test(decoded)) {
                currentUrl = decoded;
                continue;
              }
            } catch (e) {}
          }
        }

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000);

          const res = await fetch(currentUrl, {
            method: 'GET',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'es-ES,es;q=0.9,ca;q=0.8,en;q=0.7',
              'Cookie': 'SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzEaAmVuIAEaBgiA_LmpBg; CONSENT=YES+ES.es+20230101-00-0'
            },
            redirect: 'manual',
            signal: controller.signal
          });
          clearTimeout(timeoutId);

          const locationHeader = res.headers.get('location');
          if (locationHeader && [301, 302, 303, 307, 308].includes(res.status)) {
            let nextUrl = locationHeader;
            if (nextUrl.startsWith('/')) {
              try {
                const origin = new URL(currentUrl).origin;
                nextUrl = `${origin}${nextUrl}`;
              } catch (e) {}
            }
            currentUrl = nextUrl;
          } else {
            if (res.ok) {
              htmlContent = await res.text();
            }
            break;
          }
        } catch (err) {
          console.warn('Redirect step warning:', err);
          break;
        }
      }

      // Final check for consent continue URL
      if (currentUrl.includes('consent.google.com') || currentUrl.includes('continue=') || currentUrl.includes('google.com/url?')) {
        const match = currentUrl.match(/(?:continue|url|q)=([^&#]+)/);
        if (match) {
          try {
            const decoded = decodeURIComponent(decodeURIComponent(match[1]));
            if (/^https?:\/\//i.test(decoded)) {
              currentUrl = decoded;
            }
          } catch (e) {}
        }
      }

      finalUrl = currentUrl;
    }

    // 2. Extract Lat / Lng & Place Name from URL & HTML
    let latitude: number | null = null;
    let longitude: number | null = null;
    let extractedVenue = textPrefix || '';
    let extractedStreet = '';
    let extractedCity = '';
    let extractedPostalCode = '';
    let extractedProvince = '';

    // Extract coordinates from more patterns
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/, // Pattern A: /@42.1059902,2.7763013,17z
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // Pattern B: !3d42.1059902!4d2.7763013
      /[?&](?:q|query|ll|center|saddr|daddr)=(-?\d+\.\d+)[,+](-?\d+\.\d+)/i, // Pattern C: ?q=42.1059902,2.7763013
      /center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/i,
      /ll=(-?\d+\.\d+),(-?\d+\.\d+)/i,
      /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/ // Pattern in window.APP_INITIALIZATION_STATE
    ];

    for (const pattern of patterns) {
      const match = finalUrl.match(pattern);
      if (match) {
        const lat = parseFloat(match[1]);
        const lng = parseFloat(match[2]);
        // Avoid London default coordinates (51.489, -0.088) or clearly invalid ones
        const isSpain = lat >= 35 && lat <= 45 && lng >= -10 && lng <= 5;
        const isLondon = Math.abs(lat - 51.489) < 0.1 && Math.abs(lng + 0.088) < 0.1;

        if (isSpain && !isLondon && lat !== 0 && lng !== 0) {
          latitude = lat;
          longitude = lng;
          break;
        }
      }
    }

    // If still not found, check HTML content more thoroughly
    if ((latitude == null || longitude == null) && htmlContent) {
      for (const pattern of patterns) {
        const match = htmlContent.match(pattern);
        if (match) {
          const lat = parseFloat(match[1]);
          const lng = parseFloat(match[2]);
          const isSpain = lat >= 35 && lat <= 45 && lng >= -10 && lng <= 5;
          const isLondon = Math.abs(lat - 51.489) < 0.1 && Math.abs(lng + 0.088) < 0.1;

          if (isSpain && !isLondon && lat !== 0 && lng !== 0) {
            latitude = lat;
            longitude = lng;
            break;
          }
        }
      }
    }

    // Extract search query text if coordinates not yet resolved via URL
    let searchQuery = '';
    if (latitude == null || longitude == null) {
      try {
        const urlObj = new URL(finalUrl);
        const qParam = urlObj.searchParams.get('q') || urlObj.searchParams.get('query');
        if (qParam && qParam.trim()) {
          searchQuery = qParam.trim();
        }
      } catch (e) {}

      if (!searchQuery) {
        const placeMatch = finalUrl.match(/(?:maps\/place|maps\/search)\/([^/@?#]+)/i);
        if (placeMatch && placeMatch[1]) {
          try {
            searchQuery = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
          } catch (e) {}
        }
      }

      if (!searchQuery && !/^https?:\/\//i.test(finalUrl)) {
        searchQuery = finalUrl;
      }
    }

    // Forward geocode search query if coordinates not yet resolved
    if ((latitude == null || longitude == null) && (searchQuery || textPrefix || raw)) {
      const combinedQuery = [textPrefix, searchQuery].filter(Boolean).join(', ') || raw;
      const geocoded = await geocodeAddressOrQuery(combinedQuery);
      if (geocoded) {
        latitude = geocoded.latitude;
        longitude = geocoded.longitude;
        if (geocoded.venue) extractedVenue = geocoded.venue;
        if (geocoded.streetAddress) extractedStreet = geocoded.streetAddress;
        if (geocoded.city) extractedCity = geocoded.city;
        if (geocoded.postalCode) extractedPostalCode = geocoded.postalCode;
        if (geocoded.province) extractedProvince = geocoded.province;
      }
    }

    // Extract from HTML content more aggressively
    if ((latitude == null || longitude == null) && htmlContent) {
      // 1. Try canonical URL extraction (often has the @lat,lng part)
      const canonicalMatch = htmlContent.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
      if (canonicalMatch && canonicalMatch[1]) {
        const canonicalUrl = canonicalMatch[1];
        const atMatch = canonicalUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (atMatch) {
          latitude = parseFloat(atMatch[1]);
          longitude = parseFloat(atMatch[2]);
        }
      }

      // 2. Look for coordinates in JSON-like blobs inside scripts
      if (latitude == null || longitude == null) {
        const coordPatterns = [
          /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/,
          /(-?\d+\.\d+),(-?\d+\.\d+),\d+z/,
          /center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/i,
          /ll=(-?\d+\.\d+),(-?\d+\.\d+)/i
        ];

        for (const pattern of coordPatterns) {
          const match = htmlContent.match(pattern);
          if (match) {
            const latCandidate = parseFloat(match[1]);
            const lngCandidate = parseFloat(match[2]);
            // Basic Spain/Europe validation
            if (Math.abs(latCandidate) < 90 && Math.abs(lngCandidate) < 180) {
              latitude = latCandidate;
              longitude = lngCandidate;
              break;
            }
          }
        }
      }
    }

    // Pattern D: HTML staticmap fallback
    if ((latitude == null || longitude == null) && htmlContent) {
      const htmlCoordMatch = htmlContent.match(/\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/);
      if (htmlCoordMatch) {
        latitude = parseFloat(htmlCoordMatch[1]);
        longitude = parseFloat(htmlCoordMatch[2]);
      } else {
        const metaCoordMatch = htmlContent.match(/staticmap\?center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/i);
        if (metaCoordMatch) {
          latitude = parseFloat(metaCoordMatch[1]);
          longitude = parseFloat(metaCoordMatch[2]);
        }
      }
    }

    // Extract Place Name from URL path: /maps/place/Pavell%C3%B3+Municipal+de+Porqueres/...
    const placeMatch = finalUrl.match(/(?:maps\/place|maps\/search)\/([^/@?#]+)/i);
    if (placeMatch && placeMatch[1]) {
      try {
        const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded && (!extractedVenue || extractedVenue.length < 3)) {
          extractedVenue = decoded;
        }
      } catch (e) {}
    }

    // Extract Place Name from HTML title or og:title
    if (htmlContent) {
      const ogTitleMatch = htmlContent.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) || htmlContent.match(/<meta\s+content="([^"]+)"\s+property="og:title"/i);
      if (ogTitleMatch && ogTitleMatch[1]) {
        const titleText = ogTitleMatch[1].replace(/\s*-\s*Google Maps$/i, '').replace(/·\s*Google Maps$/i, '').trim();
        if (titleText && titleText !== 'Google Maps' && (!extractedVenue || extractedVenue.length < titleText.length)) {
          extractedVenue = titleText;
        }
      }

      const ogDescMatch = htmlContent.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i) || htmlContent.match(/<meta\s+content="([^"]+)"\s+property="og:description"/i);
      if (ogDescMatch && ogDescMatch[1]) {
        const descText = ogDescMatch[1].trim();
        if (descText && descText !== 'Google Maps' && !descText.includes('Find local businesses')) {
          const descParts = descText.split(',').map(s => s.trim());
          if (descParts.length >= 2) {
            extractedStreet = descParts[0];
            const cityPart = descParts[1];
            const pcMatch = cityPart.match(/(\d{5})\s+(.+)/);
            if (pcMatch) {
              extractedPostalCode = pcMatch[1];
              extractedCity = pcMatch[2];
            } else {
              extractedCity = cityPart;
            }
            if (descParts.length >= 3) {
              extractedProvince = descParts[2];
            }
          }
        }
      }
    }

    // 3. OpenStreetMap Nominatim reverse-geocode if lat/lng available
    if (latitude != null && longitude != null && (!extractedStreet || !extractedCity || !extractedPostalCode)) {
      try {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1&accept-language=es,ca`,
          {
            headers: {
              'User-Agent': 'FutsalApp-MapsResolver/1.0 (https://ais-dev.run.app)'
            }
          }
        );
        if (nomRes.ok) {
          const nomData = await nomRes.json();
          if (nomData && nomData.address) {
            const addr = nomData.address;
            if (!extractedVenue && (addr.sports_centre || addr.leisure || addr.amenity || addr.building)) {
              extractedVenue = addr.sports_centre || addr.leisure || addr.amenity || addr.building;
            }
            if (!extractedStreet) {
              extractedStreet = [addr.road || addr.pedestrian || addr.footway, addr.house_number].filter(Boolean).join(' ');
            }
            if (!extractedCity) {
              extractedCity = addr.town || addr.city || addr.village || addr.municipality || addr.suburb || '';
            }
            if (!extractedPostalCode && addr.postcode) {
              extractedPostalCode = addr.postcode;
            }
            if (!extractedProvince && (addr.province || addr.state || addr.county)) {
              extractedProvince = addr.province || addr.state || addr.county || '';
            }
          }
        }
      } catch (nomErr) {
        console.warn('Nominatim reverse geocode error:', nomErr);
      }
    }

    // Fallback defaults if still empty
    if (!extractedVenue) {
      extractedVenue = extractedCity ? `Pabellón Municipal de ${extractedCity}` : 'Pabellón Deportivo';
    }

    const coordinates = latitude != null && longitude != null ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` : '';
    const mapsUrl = latitude != null && longitude != null
      ? `https://www.google.com/maps?q=${latitude},${longitude}`
      : finalUrl;

    return {
      success: (latitude != null && longitude != null),
      venue: extractedVenue,
      streetAddress: extractedStreet,
      city: extractedCity,
      postalCode: extractedPostalCode,
      province: extractedProvince,
      latitude,
      longitude,
      coordinates,
      googleMapsUrl: mapsUrl,
      resolvedUrl: finalUrl
    };
  }

  // Helper to format duration seconds to human readable (e.g. 42 min or 1 h 15 min)
  function formatDurationSeconds(seconds: number): string {
    if (seconds < 60) return 'Menos de 1 min';
    const mins = Math.round(seconds / 60);
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return remainingMins > 0 ? `${hours} h ${remainingMins} min` : `${hours} h`;
  }

  // Fallback Haversine distance in meters
  function computeHaversineDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function registerMapsRoutes(app: Express) {
    // API endpoint: Search Sports Venues using free FCF official directory and OpenStreetMap Nominatim
    app.post('/api/maps/places-search', async (req, res) => {
      try {
        const { query, cityHint } = req.body || {};
        const rawSearch = (query || cityHint || '').trim();
        if (!rawSearch) {
          return res.json({ success: true, places: [] });
        }

        const allPlacesMap = new Map<string, any>();

        // 1. Search FCF official camps directory
        try {
          const fcfRes = await fetch(`https://www.fcf.cat/api/search?q=${encodeURIComponent(rawSearch)}`, {
            headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.fcf.cat' }
          });
          if (fcfRes.ok) {
            const fcfData = await fcfRes.json();
            const fcfCamps = fcfData.camps || [];
            for (const c of fcfCamps) {
              if (c.id) {
                try {
                  const campDetailRes = await fetch(`https://www.fcf.cat/api/camps/${c.id}`, {
                    headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.fcf.cat' }
                  });
                  if (campDetailRes.ok) {
                    const campJson = await campDetailRes.json();
                    const camp = campJson.data?.[0];
                    if (camp && camp.latitud && camp.longitud) {
                      const lat = parseFloat(camp.latitud);
                      const lng = parseFloat(camp.longitud);
                      const vName = camp.nombre || c.name;
                      const cleanNameKey = vName.toLowerCase().replace(/[^a-z0-9]/g, '');
                      const key = `${cleanNameKey}|${lat.toFixed(4)},${lng.toFixed(4)}`;

                      if (!allPlacesMap.has(key)) {
                        const fullAddr = [camp.direccion, camp.codigo_postal, camp.localidad, camp.provincia].filter(Boolean).join(', ');
                        allPlacesMap.set(key, {
                          venue: vName,
                          streetAddress: camp.direccion || '',
                          city: camp.localidad || rawSearch,
                          postalCode: camp.codigo_postal || undefined,
                          province: camp.provincia || undefined,
                          latitude: lat,
                          longitude: lng,
                          coordinates: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                          fullAddress: fullAddr,
                          googleMapsUrl: `https://www.google.com/maps?q=${lat},${lng}`,
                          source: 'Pabellón Oficial FCF'
                        });
                      }
                    }
                  }
                } catch (cdErr) {
                  console.warn('Error fetching FCF camp detail:', c.id, cdErr);
                }
              }
            }
          }
        } catch (fcfErr) {
          console.warn('FCF search error:', fcfErr);
        }

        // 2. Search OpenStreetMap Nominatim (free, no API key required)
        const lower = rawSearch.toLowerCase();
        const isGenericSportsQuery = lower.includes('pavell') || lower.includes('pabell') || lower.includes('poliesportiu') || lower.includes('polideportivo') || lower.includes('pista') || lower.includes('complex esportiu') || lower.includes('futsal');
        const nomQuery = isGenericSportsQuery ? rawSearch : `pavelló poliesportiu ${rawSearch}`;

        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(nomQuery)}&format=json&addressdetails=1&countrycodes=es&limit=8`,
            { headers: { 'User-Agent': 'FutSalAppPro/1.0' } }
          );
          if (nomRes.ok) {
            const nomData = await nomRes.json();
            if (Array.isArray(nomData)) {
              for (const item of nomData) {
                const lat = parseFloat(item.lat);
                const lng = parseFloat(item.lon);
                if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
                const addr = item.address || {};
                const vName = item.name || addr.sports_centre || addr.stadium || addr.building || (item.display_name || '').split(',')[0] || rawSearch;
                const cleanNameKey = vName.toLowerCase().replace(/[^a-z0-9]/g, '');
                const key = `${cleanNameKey}|${lat.toFixed(4)},${lng.toFixed(4)}`;
                if (!allPlacesMap.has(key)) {
                  const streetAddress = [addr.road || addr.pedestrian, addr.house_number].filter(Boolean).join(', ');
                  const city = addr.city || addr.town || addr.village || addr.municipality || rawSearch;
                  allPlacesMap.set(key, {
                    venue: vName,
                    streetAddress,
                    city,
                    postalCode: addr.postcode || undefined,
                    province: addr.province || addr.state || undefined,
                    latitude: lat,
                    longitude: lng,
                    coordinates: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                    fullAddress: item.display_name || '',
                    googleMapsUrl: `https://www.google.com/maps?q=${lat},${lng}`,
                    source: 'OpenStreetMap'
                  });
                }
              }
            }
          }
        } catch (nomErr) {
          console.warn('Nominatim places search error:', nomErr);
        }

        const mapped = Array.from(allPlacesMap.values());
        return res.json({ success: true, places: mapped });
      } catch (err: any) {
        console.error('Error in /api/maps/places-search:', err);
        return res.status(500).json({ success: false, error: err.message, places: [] });
      }
    });

    // API endpoint: Estimate Travel Time (ETA) and Distance using Haversine formula (no external paid API)
    app.post('/api/maps/travel-time', async (req, res) => {
      try {
        const { origin, destination } = req.body || {};
        if (!origin?.latitude || !origin?.longitude || !destination?.latitude || !destination?.longitude) {
          return res.status(400).json({ success: false, error: 'Faltan coordenadas de origen o destino' });
        }

        const originLat = parseFloat(origin.latitude);
        const originLng = parseFloat(origin.longitude);
        const destLat = parseFloat(destination.latitude);
        const destLng = parseFloat(destination.longitude);

        const navUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=driving`;

        const directMeters = computeHaversineDistanceMeters(originLat, originLng, destLat, destLng);
        const roadMeters = Math.round(directMeters * 1.28); // Standard driving curve factor
        const roadKm = roadMeters / 1000;
        // Average driving speed 60 km/h in urban/intercity mix
        const durationSeconds = Math.round((roadKm / 60) * 3600);

        return res.json({
          success: true,
          durationSeconds,
          durationText: formatDurationSeconds(durationSeconds),
          distanceMeters: roadMeters,
          distanceKm: roadKm.toFixed(1) + ' km',
          routeDescription: 'Ruta estimada en coche',
          navigationUrl: navUrl,
          source: 'Estimación'
        });
      } catch (err: any) {
        console.error('Error in /api/maps/travel-time:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    });

    // API endpoint route
    app.all('/api/resolve-maps-url', async (req, res) => {
      try {
        const input = (req.query.url as string) || (req.query.q as string) || req.body?.url || req.body?.input || req.body?.q;
        if (!input) {
          return res.status(400).json({ success: false, error: 'Falta la URL o consulta' });
        }

        const data = await resolveGoogleMapsUrlOrQuery(input);
        return res.json(data);
      } catch (err: any) {
        console.error('Error resolving maps URL:', err);
        return res.status(500).json({
          success: false,
          error: err?.message || 'Error al resolver la ubicación de Google Maps'
        });
      }
    });
  }

  return { geocodeAddressOrQuery, registerMapsRoutes };
}
