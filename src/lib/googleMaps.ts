import { FCF_CATALAN_CLUBS_DIRECTORY, FCFTeamAddressInfo } from './fcfLookup.ts';

export interface SimulatedGPSConfig {
  enabled: boolean;
  latitude: number;
  longitude: number;
  locationName?: string;
}

export function getSimulatedGPS(): SimulatedGPSConfig {
  try {
    const enabled = localStorage.getItem('simulated_gps_enabled') === 'true';
    const lat = parseFloat(localStorage.getItem('simulated_gps_lat') || '39.4746');
    const lng = parseFloat(localStorage.getItem('simulated_gps_lng') || '-0.3582');
    const name = localStorage.getItem('simulated_gps_name') || 'Estadio Mestalla';
    return { enabled, latitude: lat, longitude: lng, locationName: name };
  } catch (e) {
    return { enabled: false, latitude: 39.4746, longitude: -0.3582 };
  }
}

export function setSimulatedGPS(config: Partial<SimulatedGPSConfig>) {
  try {
    if (config.enabled !== undefined) {
      localStorage.setItem('simulated_gps_enabled', config.enabled ? 'true' : 'false');
    }
    if (config.latitude !== undefined) {
      localStorage.setItem('simulated_gps_lat', config.latitude.toString());
    }
    if (config.longitude !== undefined) {
      localStorage.setItem('simulated_gps_lng', config.longitude.toString());
    }
    if (config.locationName !== undefined) {
      localStorage.setItem('simulated_gps_name', config.locationName);
    }
  } catch (e) {}
}

export const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || "";

let googleScriptLoadingPromise: Promise<void> | null = null;

export function loadGoogleMapsScript(apiKey: string = GOOGLE_MAPS_API_KEY): Promise<void> {
  return Promise.resolve();
}

export interface GoogleLocationResult {
  formattedAddress: string;
  buildingOrPointOfInterest?: string;
  streetAddress?: string;
  shortLocation: string;
  locality?: string;
  postalCode?: string;
  province?: string;
  country?: string;
  fullDetails?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Reverse geocodes coordinates to a clean venue name, street address, and locality.
 * Prioritizes Catalan directory, Nominatim, and BigDataCloud.
 */
export async function getGoogleLocationFromCoords(
  latitude: number,
  longitude: number
): Promise<GoogleLocationResult> {
  // Check 1: Match against known Catalan venues within ~400m
  for (const item of FCF_CATALAN_CLUBS_DIRECTORY) {
    if (item.latitude && item.longitude) {
      const dLat = Math.abs(item.latitude - latitude);
      const dLng = Math.abs(item.longitude - longitude);
      if (dLat < 0.004 && dLng < 0.004) {
        return {
          formattedAddress: `${item.venue}, ${item.streetAddress}, ${item.city}`,
          buildingOrPointOfInterest: item.venue,
          streetAddress: item.streetAddress,
          shortLocation: item.venue,
          locality: item.city,
          province: item.delegation || undefined,
          country: 'España',
          fullDetails: `${item.venue}, ${item.streetAddress}, ${item.city}`,
          latitude,
          longitude
        };
      }
    }
  }


  // Check 3: Try Nominatim OpenStreetMap reverse geocode
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
    );
    const nomData = await nomRes.json();
    if (nomData && nomData.display_name) {
      const addr = nomData.address || {};
      const poi = addr.building || addr.sports_centre || addr.leisure || addr.amenity || addr.stadium || "";
      const street = addr.road || addr.pedestrian || "";
      const houseNum = addr.house_number || "";
      const fullStreet = street ? (houseNum ? `${street}, ${houseNum}` : street) : "";
      const locality = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || "";
      const postalCode = addr.postcode || "";
      const province = addr.province || addr.state || addr.county || "";
      const country = addr.country || "España";
      let parts: string[] = [];
      if (poi) parts.push(poi);
      if (fullStreet && (!poi || !poi.toLowerCase().includes(fullStreet.toLowerCase()))) parts.push(fullStreet);
      if (postalCode && locality) parts.push(`${postalCode} ${locality}`);
      else if (locality && !parts.some(p => p.toLowerCase().includes(locality.toLowerCase()))) parts.push(locality);
      const text = parts.length > 0 ? parts.join(", ") : nomData.display_name.split(",").slice(0, 2).join(", ").trim();
      return {
        formattedAddress: nomData.display_name,
        buildingOrPointOfInterest: poi || undefined,
        streetAddress: fullStreet || undefined,
        shortLocation: text,
        locality: locality || undefined,
        postalCode: postalCode || undefined,
        province: province || undefined,
        country: country || undefined,
        fullDetails: nomData.display_name,
        latitude,
        longitude
      };
    }
  } catch (err) {
    console.warn("Nominatim reverse geocode attempt failed:", err);
  }

  // Check 4: Try BigDataCloud reverse geocode client (free, fast, CORS enabled)
  try {
    const bdcRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=es`
    );
    const bdcData = await bdcRes.json();
    if (bdcData && (bdcData.locality || bdcData.city)) {
      const city = bdcData.city || bdcData.locality || bdcData.principalSubdivision || '';
      const province = bdcData.principalSubdivision || '';
      const postalCode = bdcData.postcode || '';
      return {
        formattedAddress: `${city}, España`,
        shortLocation: city,
        locality: city,
        postalCode: postalCode || undefined,
        province: province || undefined,
        country: bdcData.countryName || 'España',
        fullDetails: `${city}, España`,
        latitude,
        longitude
      };
    }
  } catch (e) {}

  // Fallback if no result found
  const coordsStr = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  return {
    formattedAddress: coordsStr,
    shortLocation: coordsStr,
    latitude,
    longitude
  };
}

/**
 * Geocodes an address or query to coordinates (lat, lng).
 */
export async function getCoordsFromAddress(
  addressOrQuery: string
): Promise<{ latitude: number; longitude: number; formattedAddress?: string } | null> {
  if (!addressOrQuery || !addressOrQuery.trim()) return null;
  const q = addressOrQuery.trim().toLowerCase();

  // 1. Check Catalan Clubs & Pavilions Directory
  for (const item of FCF_CATALAN_CLUBS_DIRECTORY) {
    if (
      item.city.toLowerCase() === q ||
      item.venue.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      q.includes(item.city.toLowerCase()) ||
      q.includes(item.venue.toLowerCase())
    ) {
      return {
        latitude: item.latitude,
        longitude: item.longitude,
        formattedAddress: `${item.venue}, ${item.streetAddress}, ${item.city}`
      };
    }
  }


  // 3. Try Photon Komoot API (fast, CORS enabled)
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(addressOrQuery)}&lat=41.5&lon=2.2&lang=es&limit=3`
    );
    const photonData = await photonRes.json();
    if (photonData && photonData.features && photonData.features.length > 0) {
      const first = photonData.features[0];
      const coords = first.geometry.coordinates; // [lon, lat]
      const props = first.properties || {};
      const name = props.name || '';
      const street = props.street || '';
      const city = props.city || props.town || props.state || '';
      const addressParts = [name, street, city].filter(Boolean);
      return {
        latitude: coords[1],
        longitude: coords[0],
        formattedAddress: addressParts.join(', ') || addressOrQuery
      };
    }
  } catch (err) {
    console.warn("Photon lookup failed:", err);
  }

  // 4. Try Nominatim OpenStreetMap API
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(addressOrQuery)}&format=json&addressdetails=1&countrycodes=es&limit=3`
    );
    const nomData = await nomRes.json();
    if (nomData && nomData.length > 0) {
      const first = nomData[0];
      return {
        latitude: parseFloat(first.lat),
        longitude: parseFloat(first.lon),
        formattedAddress: first.display_name
      };
    }
  } catch (err) {
    console.warn("Nominatim geocode failed:", err);
  }

  return null;
}

export function isCoordinatesString(str?: string | null): boolean {
  if (!str) return false;
  const s = str.trim();
  if (!s) return false;
  const cleaned = s.replace(/^\((.*)\)$/, '$1').replace(/^lat:?\s*/i, '').trim();
  if (/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(cleaned)) return true;
  if (/^-?\d+(\.\d+)?\s*,\s*l(o?n)?g:?\s*-?\d+(\.\d+)?$/i.test(cleaned)) return true;
  if (/^\d+(\.\d+)?\s*[NSEW]\s*,\s*\d+(\.\d+)?\s*[NSEW]$/i.test(cleaned)) return true;
  return false;
}

export function parseCoordinates(str?: string | null): { latitude: number; longitude: number } | null {
  if (!str) return null;
  const s = str.trim().replace(/^\((.*)\)$/, '$1').replace(/^lat:?\s*/i, '').trim();
  const match = s.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(?:l(?:o?n)?g:?\s*)?(-?\d+(?:\.\d+)?)$/i);
  if (match) {
    const a = parseFloat(match[1]);
    const b = parseFloat(match[2]);
    if (!isNaN(a) && !isNaN(b)) {
      // Spain / Europe coordinates heuristic: latitude ~35-45, longitude ~ -15-5
      if ((a >= -15 && a <= 5) && (b >= 35 && b <= 45)) {
        return { latitude: b, longitude: a };
      }
      if ((a >= 35 && a <= 45) && (b >= -15 && b <= 5)) {
        return { latitude: a, longitude: b };
      }
      // Standard Google Maps format: First Latitude (-90 to 90), Second Longitude (-180 to 180)
      if (a >= -90 && a <= 90 && b >= -180 && b <= 180) {
        return { latitude: a, longitude: b };
      }
    }
  }
  return null;
}

/**
 * Formats coordinates into standard Google Maps format: "Latitude, Longitude" (ej: "42.10599, 2.77630")
 * Automatically detects parameter order for seamless backward compatibility.
 */
export function formatCoordinates(arg1?: number | null, arg2?: number | null): string {
  if (arg1 == null || arg2 == null || isNaN(arg1) || isNaN(arg2)) return '';
  
  let lat = arg1;
  let lng = arg2;

  // If passed as (longitude, latitude) where longitude is ~[-15, 5] and latitude is ~[35, 45] (Spain / Catalonia)
  if ((arg1 >= -15 && arg1 <= 5) && (arg2 >= 35 && arg2 <= 45)) {
    lat = arg2;
    lng = arg1;
  } else if ((arg2 >= -15 && arg2 <= 5) && (arg1 >= 35 && arg1 <= 45)) {
    lat = arg1;
    lng = arg2;
  } else if (Math.abs(arg1) <= 90 && Math.abs(arg2) > 90) {
    lat = arg1;
    lng = arg2;
  } else if (Math.abs(arg2) <= 90 && Math.abs(arg1) > 90) {
    lat = arg2;
    lng = arg1;
  }

  return `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
}

export function parseCoordinatesString(val?: string | null): { longitude: number; latitude: number } | null {
  if (!val) return null;
  
  // First check if it's a URL or contains coordinates in URL/text
  const extracted = extractLocationInfoFromMapsInput(val);
  if (extracted.latitude != null && extracted.longitude != null) {
    return { longitude: extracted.longitude, latitude: extracted.latitude };
  }

  const cleaned = val.trim().replace(/^\(/, '').replace(/\)$/, '').replace(/\[/, '').replace(/\]/, '').replace(/^lat:?\s*/i, '').replace(/^lng:?\s*/i, '');
  const parts = cleaned.split(/[,;\s]+/).map(p => parseFloat(p)).filter(n => !isNaN(n));
  if (parts.length < 2) return null;

  const a = parts[0];
  const b = parts[1];

  // If a is clearly longitude outside [-90, 90]
  if ((a > 90 || a < -90) && (b >= -90 && b <= 90)) {
    return { longitude: a, latitude: b };
  }
  // If b is clearly longitude outside [-90, 90]
  if ((b > 90 || b < -90) && (a >= -90 && a <= 90)) {
    return { longitude: b, latitude: a };
  }

  // Spain/Europe geography check:
  // In Spain: latitude is ~36 to 44, longitude is ~ -10 to 5
  if ((a >= -15 && a <= 5) && (b >= 35 && b <= 45)) {
    return { longitude: a, latitude: b };
  }
  if ((a >= 35 && a <= 45) && (b >= -15 && b <= 5)) {
    return { latitude: a, longitude: b };
  }

  // Standard Google Maps default: first number is Latitude, second is Longitude
  if (a >= -90 && a <= 90 && b >= -180 && b <= 180) {
    return { latitude: a, longitude: b };
  }

  return null;
}

export interface ExtractedMapsInputInfo {
  isUrl: boolean;
  latitude?: number;
  longitude?: number;
  placeName?: string;
  rawUrl?: string;
  isShortUrl?: boolean;
}

export interface ResolvedPlaceInfo {
  success?: boolean;
  venue: string;
  streetAddress: string;
  city: string;
  postalCode?: string;
  province?: string;
  latitude: number;
  longitude: number;
  coordinates: string;
  fullAddress: string;
  googleMapsUrl: string;
  source?: string;
}

/**
 * Extracts coordinates, place names, and URL info from any Google Maps link,
 * shared text, Plus Code, or raw coordinate string.
 */
export function extractLocationInfoFromMapsInput(input: string): ExtractedMapsInputInfo {
  if (!input) return { isUrl: false };
  const raw = input.trim();

  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  const isUrl = Boolean(urlMatch);
  const rawUrl = urlMatch ? urlMatch[0] : undefined;

  let latitude: number | undefined;
  let longitude: number | undefined;
  let placeName: string | undefined;

  // 1. Text surrounding the URL (often copied from Google Maps mobile app share, e.g. "Pavelló Municipal d'Esports - https://maps.app.goo.gl/xxx")
  if (rawUrl) {
    const textOutsideUrl = raw.replace(rawUrl, '').replace(/[·\-|–—]+/g, ' ').trim();
    if (textOutsideUrl.length > 2) {
      placeName = textOutsideUrl;
    }
  }

  // 2. Extract coordinates from Google Maps URLs
  if (rawUrl) {
    // a) URL path coordinates: /@41.538123,2.444512,17z
    const atMatch = rawUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) {
      latitude = parseFloat(atMatch[1]);
      longitude = parseFloat(atMatch[2]);
    }

    // b) Google Maps protobuf data parameters: !3d41.538123!4d2.444512
    if (latitude == null || longitude == null) {
      const protoMatch = rawUrl.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
      if (protoMatch) {
        latitude = parseFloat(protoMatch[1]);
        longitude = parseFloat(protoMatch[2]);
      }
    }

    // c) Query parameters: ?q=41.538123,2.444512 or ?ll=41.538123,2.444512 or ?query=41.538123,2.444512
    if (latitude == null || longitude == null) {
      const qCoordMatch = rawUrl.match(/[?&](?:q|query|ll|center|saddr|daddr)=(-?\d+\.\d+)[,+](-?\d+\.\d+)/i);
      if (qCoordMatch) {
        latitude = parseFloat(qCoordMatch[1]);
        longitude = parseFloat(qCoordMatch[2]);
      }
    }

    // d) Place name in URL path: /maps/place/Pavelló+Municipal+Teresa+Maria+Roca/
    const placeMatch = rawUrl.match(/(?:maps\/place|maps\/search)\/([^/@?#]+)/i);
    if (placeMatch && placeMatch[1]) {
      try {
        const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded && !placeName) {
          placeName = decoded;
        }
      } catch (e) {}
    }

    // e) Search query in query param: ?q=Pavello+Municipal+Ripollet
    if (!placeName) {
      const qTextMatch = rawUrl.match(/[?&](?:q|query)=([^&#]+)/i);
      if (qTextMatch && qTextMatch[1]) {
        try {
          const decoded = decodeURIComponent(qTextMatch[1].replace(/\+/g, ' ')).trim();
          if (decoded && !/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(decoded)) {
            placeName = decoded;
          }
        } catch (e) {}
      }
    }

    const isShortUrl = /maps\.app\.goo\.gl|goo\.gl\/maps/i.test(rawUrl);
    return {
      isUrl: true,
      latitude,
      longitude,
      placeName,
      rawUrl,
      isShortUrl
    };
  }

  // 3. If not a URL, check for direct coordinate string
  const cleaned = raw.replace(/^\(/, '').replace(/\)$/, '').replace(/\[/, '').replace(/\]/, '').replace(/^lat:?\s*/i, '').replace(/^lng:?\s*/i, '');
  const parts = cleaned.split(/[,;\s]+/).map(p => parseFloat(p)).filter(n => !isNaN(n));
  if (parts.length >= 2) {
    const a = parts[0];
    const b = parts[1];

    if ((a >= -15 && a <= 5) && (b >= 35 && b <= 45)) {
      // Longitude, Latitude (Spanish standard)
      longitude = a;
      latitude = b;
    } else if ((a >= 35 && a <= 45) && (b >= -15 && b <= 5)) {
      // Latitude, Longitude
      latitude = a;
      longitude = b;
    } else if (b >= -90 && b <= 90 && a >= -180 && a <= 180) {
      longitude = a;
      latitude = b;
    }
  }

  return {
    isUrl: false,
    latitude,
    longitude,
    placeName: (!latitude && raw.length > 2) ? raw : undefined
  };
}

/**
 * Resolves any Google Maps link, coordinates, or search query into full structured place data.
 * Handles short links (maps.app.goo.gl), Place URLs, coordinates, and city/club searches.
 */
export async function resolveMapsLinkOrQuery(input: string): Promise<ResolvedPlaceInfo | null> {
  if (!input || !input.trim()) return null;
  const trimmed = input.trim();
  const extracted = extractLocationInfoFromMapsInput(trimmed);

  let lat = extracted.latitude;
  let lng = extracted.longitude;
  let venueName = extracted.placeName || '';

  // 1. If it's a URL or short link (maps.app.goo.gl, goo.gl/maps, google.com/maps), try server-side endpoint first
  if (extracted.isUrl || /maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps/i.test(trimmed)) {
    const rawUrlToResolve = extracted.rawUrl || trimmed;
    try {
      const apiRes = await fetch(`/api/resolve-maps-url?url=${encodeURIComponent(rawUrlToResolve)}`);
      if (apiRes.ok) {
        const apiData = await apiRes.json();
        if (apiData && (apiData.success || apiData.latitude != null) && (apiData.venue || apiData.latitude != null)) {
          const resLat = apiData.latitude ?? lat;
          const resLng = apiData.longitude ?? lng;
          return {
            success: true,
            venue: apiData.venue || venueName || 'Pabellón Deportivo',
            streetAddress: apiData.streetAddress || '',
            city: apiData.city || '',
            postalCode: apiData.postalCode || '',
            province: apiData.province || '',
            latitude: resLat,
            longitude: resLng,
            coordinates: apiData.coordinates || (resLat != null && resLng != null ? formatCoordinates(resLng, resLat) : ''),
            fullAddress: [apiData.venue, apiData.streetAddress, apiData.city, apiData.postalCode, apiData.province].filter(Boolean).join(', '),
            googleMapsUrl: apiData.googleMapsUrl || (resLat != null && resLng != null ? `https://www.google.com/maps?q=${resLat},${resLng}` : rawUrlToResolve),
            source: 'Google Maps'
          };
        }
      }
    } catch (apiErr) {
      // Fallback to client-side extraction
    }

    // Fallback client-side proxies if backend is unavailable
    if (extracted.isShortUrl && (lat == null || lng == null) && extracted.rawUrl) {
      const proxies = [
        `https://corsproxy.io/?url=${encodeURIComponent(extracted.rawUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(extracted.rawUrl)}`,
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(extracted.rawUrl)}`
      ];

      for (const proxyUrl of proxies) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2500);
          const res = await fetch(proxyUrl, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (res.ok) {
            const html = await res.text();
            const deepExtracted = extractLocationInfoFromMapsInput(html);
            if (deepExtracted.latitude != null && deepExtracted.longitude != null) {
              lat = deepExtracted.latitude;
              lng = deepExtracted.longitude;
            }
            if (deepExtracted.placeName && !venueName) {
              venueName = deepExtracted.placeName;
            }
            const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
            if (titleMatch && titleMatch[1] && !venueName) {
              const cleanTitle = titleMatch[1].replace(/- Google Maps$/i, '').replace(/Google Maps$/i, '').trim();
              if (cleanTitle) venueName = cleanTitle;
            }
            if (lat != null && lng != null) break;
          }
        } catch (err) {
          // Try next proxy
        }
      }
    }
  }

  // 2. If coordinates are found, reverse geocode to get official place details
  if (lat != null && lng != null) {
    try {
      const geo = await getGoogleLocationFromCoords(lat, lng);
      const finalVenue = venueName || geo.buildingOrPointOfInterest || geo.shortLocation || 'Pabellón Deportivo';
      const finalStreet = geo.streetAddress || geo.formattedAddress.split(',')[0] || '';
      const finalCity = geo.locality || '';
      return {
        success: true,
        venue: finalVenue,
        streetAddress: finalStreet,
        city: finalCity,
        postalCode: geo.postalCode || '',
        province: geo.province || '',
        latitude: lat,
        longitude: lng,
        coordinates: formatCoordinates(lng, lat),
        fullAddress: geo.formattedAddress,
        googleMapsUrl: `https://www.google.com/maps?q=${lat},${lng}`
      };
    } catch (e) {
      return {
        success: true,
        venue: venueName || 'Pabellón Deportivo',
        streetAddress: '',
        city: '',
        postalCode: '',
        province: '',
        latitude: lat,
        longitude: lng,
        coordinates: formatCoordinates(lng, lat),
        fullAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        googleMapsUrl: `https://www.google.com/maps?q=${lat},${lng}`
      };
    }
  }

  // 3. If we have a query or place name, forward search it
  const searchQuery = venueName || trimmed;
  if (searchQuery && !extracted.isUrl) {
    // Check catalog first
    const norm = searchQuery.toLowerCase();
    for (const item of FCF_CATALAN_CLUBS_DIRECTORY) {
      if (
        item.city.toLowerCase() === norm ||
        item.venue.toLowerCase().includes(norm) ||
        item.name.toLowerCase().includes(norm) ||
        norm.includes(item.city.toLowerCase()) ||
        norm.includes(item.venue.toLowerCase())
      ) {
        return {
          success: true,
          venue: item.venue,
          streetAddress: item.streetAddress,
          city: item.city,
          province: item.delegation || '',
          latitude: item.latitude,
          longitude: item.longitude,
          coordinates: formatCoordinates(item.longitude, item.latitude),
          fullAddress: `${item.venue}, ${item.streetAddress}, ${item.city}`,
          googleMapsUrl: `https://www.google.com/maps?q=${item.latitude},${item.longitude}`,
          source: 'Federación Catalana'
        };
      }
    }

    // Try Google Maps Places text search / Geocode
    try {
      const gResults = await searchGoogleMapsPlaces(searchQuery);
      if (gResults && gResults.length > 0) {
        return { ...gResults[0], success: true };
      }
    } catch (e) {}

    // Try forward geocode
    try {
      const res = await getCoordsFromAddress(searchQuery);
      if (res && res.latitude != null && res.longitude != null) {
        const geo = await getGoogleLocationFromCoords(res.latitude, res.longitude);
        return {
          success: true,
          venue: venueName || geo.buildingOrPointOfInterest || geo.shortLocation || searchQuery,
          streetAddress: geo.streetAddress || geo.formattedAddress.split(',')[0] || '',
          city: geo.locality || '',
          postalCode: geo.postalCode || '',
          province: geo.province || '',
          latitude: res.latitude,
          longitude: res.longitude,
          coordinates: formatCoordinates(res.longitude, res.latitude),
          fullAddress: geo.formattedAddress || res.formattedAddress || '',
          googleMapsUrl: `https://www.google.com/maps?q=${res.latitude},${res.longitude}`
        };
      }
    } catch (e) {}
  }

  return null;
}

export interface TravelTimeResult {
  success: boolean;
  durationSeconds: number;
  durationText: string;
  distanceMeters: number;
  distanceKm: string;
  routeDescription?: string;
  navigationUrl: string;
  source: string;
}

// In-memory travel time cache
const travelTimeCache = new Map<string, TravelTimeResult>();

/**
 * Calculates driving travel time and distance between two GPS coordinates using Google Maps Routes API.
 */
export async function getTravelTime(
  origin: { latitude: number; longitude: number },
  destination: { latitude: number; longitude: number }
): Promise<TravelTimeResult | null> {
  if (!origin?.latitude || !origin?.longitude || !destination?.latitude || !destination?.longitude) {
    return null;
  }

  const cacheKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(4)}->${destination.latitude.toFixed(4)},${destination.longitude.toFixed(4)}`;
  if (travelTimeCache.has(cacheKey)) {
    return travelTimeCache.get(cacheKey)!;
  }

  try {
    const res = await fetch('/api/maps/travel-time', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, destination })
    });

    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    } else if (res.ok) {
      const data = await res.json();
      if (data?.quotaExceeded || data?.error?.status === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (data && data.success) {
        travelTimeCache.set(cacheKey, data);
        return data;
      }
    }
  } catch (err) {
    console.warn('Error fetching travel time from Google Maps:', err);
  }

  // Client-side fallback estimation if server call fails
  const R = 6371e3;
  const phi1 = (origin.latitude * Math.PI) / 180;
  const phi2 = (destination.latitude * Math.PI) / 180;
  const deltaPhi = ((destination.latitude - origin.latitude) * Math.PI) / 180;
  const deltaLambda = ((destination.longitude - origin.longitude) * Math.PI) / 180;
  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadMeters = Math.round(R * c * 1.28);
  const roadKm = roadMeters / 1000;
  const durationSeconds = Math.round((roadKm / 60) * 3600);
  const mins = Math.round(durationSeconds / 60);
  const durationText = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
  const navUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&travelmode=driving`;

  const fallbackResult: TravelTimeResult = {
    success: true,
    durationSeconds,
    durationText,
    distanceMeters: roadMeters,
    distanceKm: `${roadKm.toFixed(1)} km`,
    routeDescription: 'Ruta estimada',
    navigationUrl: navUrl,
    source: 'Estimación'
  };

  travelTimeCache.set(cacheKey, fallbackResult);
  return fallbackResult;
}

/**
 * Searches places directly with Google Maps Places API (New).
 */
export async function searchGoogleMapsPlaces(query: string, cityHint?: string): Promise<ResolvedPlaceInfo[]> {
  if (!query && !cityHint) return [];

  try {
    const res = await fetch('/api/maps/places-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, cityHint })
    });

    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return [];
    }

    if (res.ok) {
      const data = await res.json();
      if (data?.quotaExceeded || data?.error?.status === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (data && data.success && Array.isArray(data.places)) {
        return data.places;
      }
    }
  } catch (err) {
    console.warn('Google Maps Places search fetch failed:', err);
  }

  return [];
}

/**
 * Normalizes text removing accents, punctuation and excess whitespace.
 */
function normalizeSearchText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Checks if search tokens match the target field with word-boundary precision.
 * Prevents false positives like "Ripoll" matching "Ripollet", "Premià" matching "Premià de Dalt" incorrectly, etc.
 */
function matchVenueOrCity(target: string, query: string): boolean {
  if (!target || !query) return false;
  const tNorm = normalizeSearchText(target);
  const qNorm = normalizeSearchText(query);

  if (tNorm === qNorm) return true;

  // Stop words to ignore during token splitting
  const stopWords = new Set(['de', 'del', 'la', 'el', 'en', 'd', 'l', 'i', 'les', 'els', 'al', 'a', 'es', 'un', 'una', 'poliesportiu', 'pabellon', 'pavello']);
  const qWords = qNorm.split(/[\s,./\-_'"`()]+/).filter(w => w.length >= 2 && !stopWords.has(w));
  
  if (qWords.length === 0) {
    // If all words were stop words, check generic match
    return tNorm.includes(qNorm);
  }

  const tWords = tNorm.split(/[\s,./\-_'"`()]+/).filter(Boolean);

  // Every significant query word must find a distinct match in the target text
  return qWords.every(qWord => {
    return tWords.some(tWord => {
      if (tWord === qWord) return true;
      // Handle plurals (e.g. pista/pistas, esport/esports, avellaneda)
      if (tWord === qWord + 's' || tWord === qWord + 'es' || qWord === tWord + 's' || qWord === tWord + 'es') return true;
      // If query token is long (>= 7 chars) and not a distinct town name, allow prefix
      if (qWord.length >= 7 && tWord.startsWith(qWord) && !isDifferentTown(qWord, tWord)) return true;
      return false;
    });
  });
}

/**
 * Identifies distinctly different towns that share a prefix
 */
function isDifferentTown(a: string, b: string): boolean {
  const pairs = [
    ['ripoll', 'ripollet'],
    ['premia', 'premiamar'],
    ['arenys', 'arenysmunt'],
    ['castellar', 'castelldefels'],
    ['castellar', 'castellbisbal']
  ];
  return pairs.some(([p1, p2]) => (a === p1 && b.includes(p2)) || (a === p2 && b.includes(p1)));
}

/**
 * Determines if two entries represent the exact same facility (to deduplicate),
 * while preserving distinct venues located in the same sports complex
 * (e.g. Pavelló de l'Avellaneda vs Centre de Tecnificació de l'Avellaneda).
 */
function isDuplicateVenue(a: ResolvedPlaceInfo, b: ResolvedPlaceInfo): boolean {
  const normA = normalizeSearchText(a.venue);
  const normB = normalizeSearchText(b.venue);

  // If one is specifically a Technification Center and the other is a Pavilion, they are separate venues
  const aIsCTTA = normA.includes('tecnificacio') || normA.includes('ctta');
  const bIsCTTA = normB.includes('tecnificacio') || normB.includes('ctta');
  if (aIsCTTA !== bIsCTTA) return false;

  // If one is outdoor court and one is pavilion, keep both
  const aIsOutdoor = normA.includes('exterior') || normA.includes('pista poliesportiva');
  const bIsOutdoor = normB.includes('exterior') || normB.includes('pista poliesportiva');
  if (aIsOutdoor !== bIsOutdoor) return false;

  const latDiff = Math.abs(a.latitude - b.latitude);
  const lngDiff = Math.abs(a.longitude - b.longitude);

  // Exact coordinates (< 5 meters) and similar title
  if (latDiff < 0.00005 && lngDiff < 0.00005) {
    return true;
  }

  // Same core venue name in the same town/location (< 100 meters)
  if (normA === normB && latDiff < 0.001 && lngDiff < 0.001) {
    return true;
  }

  return false;
}

/**
 * Searches for sports facilities / pavilions / futsal courts in a given city or query.
 * Combines Google Maps Places API (New), Catalan clubs directory, and OpenStreetMap.
 */
export async function searchSportsVenues(query: string, cityHint?: string): Promise<ResolvedPlaceInfo[]> {
  const q = query.trim();
  const c = (cityHint || '').trim();
  const results: ResolvedPlaceInfo[] = [];

  if (!q && !c) return results;

  // 1. Google Maps Places API (New) Search (Official Google Maps data with full address and GPS)
  try {
    const gResults = await searchGoogleMapsPlaces(query, cityHint);
    for (const gr of gResults) {
      if (!results.some(r => isDuplicateVenue(r, gr))) {
        results.push(gr);
      }
    }
  } catch (err) {
    console.warn("Google Maps Places search failed:", err);
  }

  // 2. Instant Catalan Directory Search with word-boundary precision
  for (const item of FCF_CATALAN_CLUBS_DIRECTORY) {
    const matchesVenue = q && matchVenueOrCity(item.venue, q);
    const matchesCity = (q && matchVenueOrCity(item.city, q)) || (c && matchVenueOrCity(item.city, c));
    const matchesClub = q && matchVenueOrCity(item.name, q);

    if (matchesVenue || matchesCity || matchesClub) {
      const candidate: ResolvedPlaceInfo = {
        venue: item.venue,
        streetAddress: item.streetAddress,
        city: item.city,
        province: item.delegation || '',
        latitude: item.latitude,
        longitude: item.longitude,
        coordinates: formatCoordinates(item.longitude, item.latitude),
        fullAddress: `${item.venue}, ${item.streetAddress}, ${item.city}`,
        googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.venue + ' ' + item.streetAddress + ' ' + item.city)}`,
        source: 'Pabellón Oficial FCF'
      };

      if (!results.some(r => isDuplicateVenue(r, candidate))) {
        results.push(candidate);
      }
    }
  }

  // 3. Fallback: Photon Komoot API Search (sports pavilions & venues)
  if (results.length < 3) {
    const photonQueries = [
      `pavelló poliesportiu ${query}`,
      `${query} pabellón`,
      query
    ];

    for (const pQuery of photonQueries) {
      try {
        const pRes = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(pQuery)}&lat=41.5&lon=2.2&lang=es&limit=6`
        );
        const pData = await pRes.json();
        if (pData && pData.features) {
          for (const f of pData.features) {
            const coords = f.geometry.coordinates; // [lon, lat]
            const props = f.properties || {};
            const name = props.name || 'Pabellón Municipal';
            const street = [props.street, props.housenumber].filter(Boolean).join(' ');
            const city = props.city || props.town || props.state || '';
            const postalCode = props.postcode || '';
            const province = props.state || '';
            
            const candidate: ResolvedPlaceInfo = {
              venue: name,
              streetAddress: street || 'Dirección no especificada',
              city: city || query,
              postalCode: postalCode || undefined,
              province: province || undefined,
              latitude: coords[1],
              longitude: coords[0],
              coordinates: formatCoordinates(coords[0], coords[1]),
              fullAddress: [name, street, city].filter(Boolean).join(', '),
              googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + ' ' + (street ? street + ' ' : '') + city)}`,
              source: 'OpenStreetMap'
            };

            if (!results.some(r => isDuplicateVenue(r, candidate))) {
              results.push(candidate);
            }
          }
        }
      } catch (e) {}
    }
  }

  // 4. Fallback: Nominatim OpenStreetMap Search
  if (results.length === 0) {
    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ' poliesportiu')}&format=json&addressdetails=1&countrycodes=es&limit=4`
      );
      const nomData = await nomRes.json();
      if (nomData && Array.isArray(nomData)) {
        for (const n of nomData) {
          const lat = parseFloat(n.lat);
          const lon = parseFloat(n.lon);
          const addr = n.address || {};
          const venue = addr.building || addr.sports_centre || addr.leisure || addr.amenity || n.display_name.split(',')[0];
          const street = [addr.road, addr.house_number].filter(Boolean).join(' ');
          const city = addr.city || addr.town || addr.village || addr.municipality || query;
          const postalCode = addr.postcode || '';
          const province = addr.province || addr.state || '';

          const candidate: ResolvedPlaceInfo = {
            venue: venue,
            streetAddress: street || 'Dirección no especificada',
            city: city,
            postalCode: postalCode || undefined,
            province: province || undefined,
            latitude: lat,
            longitude: lon,
            coordinates: formatCoordinates(lon, lat),
            fullAddress: n.display_name,
            googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue + ' ' + city)}`,
            source: 'Nominatim'
          };

          if (!results.some(r => isDuplicateVenue(r, candidate))) {
            results.push(candidate);
          }
        }
      }
    } catch (e) {}
  }

  // Sort results: prioritize results that match the exact town or venue searched
  const qClean = normalizeSearchText(q);
  return results.sort((a, b) => {
    const aCityMatch = normalizeSearchText(a.city) === qClean;
    const bCityMatch = normalizeSearchText(b.city) === qClean;
    if (aCityMatch && !bCityMatch) return -1;
    if (!aCityMatch && bCityMatch) return 1;

    const aVenueMatch = normalizeSearchText(a.venue).includes(qClean);
    const bVenueMatch = normalizeSearchText(b.venue).includes(qClean);
    if (aVenueMatch && !bVenueMatch) return -1;
    if (!aVenueMatch && bVenueMatch) return 1;

    return 0;
  });
}
