import { OFFICIAL_FCF_SHIELDS_MAP } from './fcfConstants.ts';

export function toCanonicalTeamCategoryServer(rawCategoryOrCompName?: string): string {
  if (!rawCategoryOrCompName) return 'Senior';
  const norm = rawCategoryOrCompName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const isFem = /femeni|femenino|femenin|dona|dones|chica|femenina/i.test(norm);
  if (norm.includes('escoleta') || norm.includes('debutant') || norm.includes('menut') || norm.includes('promes')) return 'Escoleta';
  if (norm.includes('prebenjami') || norm.includes('pre-benjami') || norm.includes('pre benjami')) return 'Prebenjamín';
  if (norm.includes('benjami')) return isFem ? 'Benjamín Femenino' : 'Benjamín';
  if (norm.includes('alevi')) return isFem ? 'Alevín Femenino' : 'Alevín';
  if (norm.includes('infantil')) return isFem ? 'Infantil Femenino' : 'Infantil';
  if (norm.includes('cadet') || norm.includes('cadete')) return isFem ? 'Cadete Femenino' : 'Cadete';
  if (norm.includes('juvenil')) return isFem ? 'Juvenil Femenino' : 'Juvenil';
  if (norm.includes('veteran')) return 'Veteranos';
  if (isFem && (norm.includes('senior') || norm.includes('divisio') || norm.includes('preferent') || norm.includes('catalana'))) return 'Senior Femenino';
  if (norm.includes('senior') || norm.includes('preferent') || norm.includes('catalana') || norm.includes('divisio honor') || norm.includes("divisio d'honor")) return 'Senior';
  if (isFem) return 'Senior Femenino';
  return 'Senior';
}

export function normalizeHexColorServer(hex?: string, fallback: string = ''): string {
  if (!hex || typeof hex !== 'string') return fallback;
  let cleaned = hex.trim().replace(/[^#a-fA-F0-9]/g, '');
  if (!cleaned) return fallback;
  if (!cleaned.startsWith('#')) cleaned = `#${cleaned}`;
  if (cleaned.length === 4) {
    cleaned = `#${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}${cleaned[3]}${cleaned[3]}`;
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(cleaned)) return fallback;
  return cleaned.toUpperCase();
}

export function mapFcfKitPatternServer(kit: any): string {
  if (!kit) return 'solid';
  const mapStr = (raw?: string): string | null => {
    if (!raw || typeof raw !== 'string') return null;
    const low = raw.trim().toLowerCase();
    if (['solid', 'diagonal', 'stripes', 'horizontal', 'halves', 'sash', 'sash-right'].includes(low)) return low;
    const p = raw.toUpperCase();
    if (p.includes('DIAGONALDRETA') || p.includes('DIAGONAL DRETA') || p.includes('FRANJA DIAGONAL DERECHA')) return 'sash-right';
    if (p.includes('FRANJA DIAGONAL') || p.includes('DIAGONALESQUERRA') || p.includes('DIAGONAL ESQUERRA') || p.includes('BANDA') || p.includes('SASH') || p.includes('CREUADA')) return 'sash';
    if (p.includes('DIAGONAL')) return 'diagonal';
    if (p.includes('HORITZONTAL') || p.includes('HORIZONTAL') || p.includes('FINESHORITZONTALS')) return 'horizontal';
    if (p.includes('BARRES') || p.includes('RAYAS') || p.includes('FRANGES') || p.includes('STRIPES') || p.includes('VETES')) return 'stripes';
    if (p.includes('MEITAT') || p.includes('MITAD') || p.includes('HALVES') || p.includes('DIVIDIDA')) return 'halves';
    if (p.includes('LISA') || p.includes('LLISA') || p.includes('FAF-BASE') || p.includes('SOLID')) return 'solid';
    return null;
  };
  if (typeof kit === 'string') return mapStr(kit) || 'solid';
  for (const cand of [kit.DISSENY_CAMISETA, kit.NOMBRE_CAMISETA, kit.CLASE_CSS_CAMISETA]) {
    const mapped = mapStr(cand);
    if (mapped && mapped !== 'solid') return mapped;
  }
  if (kit.pattern) {
    const m = mapStr(String(kit.pattern));
    if (m) return m;
  }
  for (const cand of [kit.DISSENY_CAMISETA, kit.NOMBRE_CAMISETA, kit.CLASE_CSS_CAMISETA]) {
    const mapped = mapStr(cand);
    if (mapped) return mapped;
  }
  return 'solid';
}

export function normalizeFcfKitsListServer(kits?: any[], preserveTeamScope: boolean = false): any[] {
  if (!Array.isArray(kits) || kits.length === 0) return [];
  const normalized = kits
    .filter((k) => k && typeof k === 'object')
    .map((k, idx) => {
      const principalRaw = k.PRINCIPAL !== undefined && k.PRINCIPAL !== null ? String(k.PRINCIPAL).trim() : '';
      const principal = principalRaw || (idx === 0 ? '1' : '2');
      const c1 = normalizeHexColorServer(k.COLOR_CAMISETA1 || k.COLOR_CAMISETA || k.color1, '#FFFFFF');
      const c2 = normalizeHexColorServer(k.COLOR_CAMISETA2 || k.color2, '');
      const p1 = normalizeHexColorServer(k.COLOR_PANTALON1 || k.COLOR_PANTALON || k.pantsColor, c1 || '#FFFFFF');
      const p2 = normalizeHexColorServer(k.COLOR_PANTALON2, '');
      const m1 = normalizeHexColorServer(k.COLOR_MEDIAS1 || k.COLOR_MEDIAS || k.socksColor, c1 || '#FFFFFF');
      const m2 = normalizeHexColorServer(k.COLOR_MEDIAS2, '');
      const pattern = mapFcfKitPatternServer(k);
      return {
        ...k,
        PRINCIPAL: principal,
        NOMBRE_CAMISETA: k.NOMBRE_CAMISETA || (principal === '1' ? '1ª Equipació Oficial' : '2ª Equipació Oficial'),
        COLOR_CAMISETA1: c1,
        COLOR_CAMISETA2: c2 || undefined,
        COLOR_PANTALON1: p1,
        ...(p2 ? { COLOR_PANTALON2: p2 } : {}),
        COLOR_MEDIAS1: m1,
        ...(m2 ? { COLOR_MEDIAS2: m2 } : {}),
        pattern
      };
    });

  const rank = (k: any) => {
    const p = String(k.PRINCIPAL ?? '').trim();
    if (p === '1') return 0;
    if (p === '2') return 1;
    if (p === '0') return 2;
    return 3;
  };
  normalized.sort((a, b) => rank(a) - rank(b));

  const seen = new Set<string>();
  const deduped: any[] = [];
  for (const k of normalized) {
    const teamScope = preserveTeamScope ? `${String(k.CODEQUIPO || k.codequipo || k.NOMBRE_EQUIPO || k.nombre_equipo || '').trim().toLowerCase()}|` : '';
    const visualKey = `${teamScope}${k.COLOR_CAMISETA1 || ''}|${k.COLOR_CAMISETA2 || ''}|${k.COLOR_PANTALON1 || ''}|${k.COLOR_MEDIAS1 || ''}|${k.pattern || 'solid'}`;
    if (seen.has(visualKey)) continue;
    seen.add(visualKey);
    deduped.push(k);
  }
  return deduped;
}

export function parseFcfDateToIso(rawDate?: any, rawTime?: any): { date: string; time: string } {
  let dateVal = rawDate !== undefined && rawDate !== null ? String(rawDate).trim() : '';
  let timeVal = rawTime !== undefined && rawTime !== null ? String(rawTime).trim() : '';

  // Extract time from dateVal if timeVal is empty/invalid/00:00
  if (!timeVal || timeVal === '00:00' || timeVal === 'undefined') {
    const timeMatch = dateVal.match(/(\d{1,2}:\d{2})/);
    if (timeMatch) {
      timeVal = timeMatch[1];
      dateVal = dateVal.replace(timeMatch[1], '').trim();
    }
  }
  const combined = `${dateVal} ${timeVal}`.trim();

  if (!combined && !dateVal) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return { date: `${y}-${m}-${d}`, time: '' };
  }

  // 1. Time extraction
  let timeStr = '';
  const tMatch = (timeVal && timeVal.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/)) ||
                 combined.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (tMatch) {
    timeStr = `${tMatch[1].padStart(2, '0')}:${tMatch[2]}`;
  }

  // 2. YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD (CRITICAL: MUST MATCH 4-DIGIT YEAR FIRST!)
  const isoMatch = combined.match(/(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})(?:T|\s)(\d{1,2}):(\d{2})/);
  if (isoMatch) {
    const year = isoMatch[1];
    const month = isoMatch[2].padStart(2, '0');
    const day = isoMatch[3].padStart(2, '0');
    const hour = isoMatch[4].padStart(2, '0');
    const minute = isoMatch[5];
    return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
  }

  const yyyymmdd = combined.match(/(?:^|[^\d])(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})(?=[T\s]|$|[^\d])/);
  if (yyyymmdd) {
    const year = yyyymmdd[1];
    const month = yyyymmdd[2].padStart(2, '0');
    const day = yyyymmdd[3].padStart(2, '0');
    const mNum = Number(month);
    const dNum = Number(day);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return { date: `${year}-${month}-${day}`, time: timeStr || '' };
    }
  }

  // 4. European/Spanish/Catalan format: DD/MM/YYYY, DD-MM-YYYY, or DD.MM.YYYY
  const ddmmyyyy = combined.match(/(?:^|[^\d])(\d{1,2})[-\/\.](\d{1,2})[-\/\.](\d{2,4})(?=[T\s]|$|[^\d])/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0');
    const month = ddmmyyyy[2].padStart(2, '0');
    let year = ddmmyyyy[3];
    if (year.length === 2) {
      const yNum = Number(year);
      year = yNum > 50 ? `19${year}` : `20${year}`;
    }
    const mNum = Number(month);
    const dNum = Number(day);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return { date: `${year}-${month}-${day}`, time: timeStr || '' };
    }
  }

  // 5. Textual month names (Catalan and Spanish)
  const textMonthRegex = /(?:^|[^\d])(\d{1,2})\s*(?:de|\/|-|\.|\s)\s*([a-zà-ú]{3,12})\s*(?:de|\/|-|\.|\s)?\s*(\d{2,4})\b/i;
  const textMatch = combined.match(textMonthRegex);
  if (textMatch) {
    const day = textMatch[1].padStart(2, '0');
    const mWord = textMatch[2].toLowerCase();
    let year = textMatch[3];
    if (year.length === 2) {
      const yNum = Number(year);
      year = yNum > 50 ? `19${year}` : `20${year}`;
    }

    const MONTHS_MAP: Record<string, string> = {
      gener: '01', enero: '01', gen: '01', ene: '01', jan: '01',
      febrer: '02', febrero: '02', feb: '02',
      març: '03', marc: '03', marzo: '03', mar: '03',
      abril: '04', abr: '04', apr: '04',
      maig: '05', mayo: '05', mai: '05', may: '05',
      juny: '06', junio: '06', jun: '06',
      juliol: '07', julio: '07', jul: '07',
      agost: '08', agosto: '08', ago: '08', aug: '08',
      setembre: '09', septiembre: '09', set: '09', sep: '09',
      octubre: '10', oct: '10',
      novembre: '11', noviembre: '11', nov: '11',
      desembre: '12', diciembre: '12', des: '12', dic: '12', dec: '12'
    };

    let month = '';
    for (const [key, val] of Object.entries(MONTHS_MAP)) {
      if (mWord.startsWith(key) || key.startsWith(mWord)) {
        month = val;
        break;
      }
    }

    if (month && Number(day) >= 1 && Number(day) <= 31) {
      return { date: `${year}-${month}-${day}`, time: timeStr || undefined };
    }
  }

  // 6. Numeric timestamp
  const numOnly = combined.match(/^\d{10,13}$/);
  if (numOnly) {
    const ts = Number(numOnly[0]) * (numOnly[0].length === 10 ? 1000 : 1);
    const d = new Date(ts);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return { date: `${year}-${month}-${day}`, time: timeStr || undefined };
    }
  }

  // 7. Safe Date constructor fallback using local getFullYear, getMonth, getDate
  const parsed = new Date(dateVal || combined);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    const h = String(parsed.getHours()).padStart(2, '0');
    const min = String(parsed.getMinutes()).padStart(2, '0');
    return { date: `${year}-${month}-${day}`, time: timeStr || (h !== '00' || min !== '00' ? `${h}:${min}` : undefined) };
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return { date: `${y}-${m}-${d}`, time: timeStr || undefined };
}

export function extractSeasonYearFromDateServer(rawDate?: any): string {
  if (rawDate === undefined || rawDate === null) return '';
  const str = String(rawDate).trim();
  if (!str) return '';
  // Guard against parseFcfDateToIso's fallback to `new Date()` on non-date strings
  if (!/\d{4}|\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\b\d{10,13}\b/.test(str)) {
    return '';
  }
  const parsed = parseFcfDateToIso(str);
  const isoDate = parsed.date || (str.match(/^(\d{4})-(\d{2})/) ? str : '');
  const m = isoDate.match(/^(\d{4})-(\d{2})/);
  if (!m) return '';
  const yr = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  if (isNaN(yr) || isNaN(mo) || mo < 1 || mo > 12) return '';
  const startYr = mo >= 7 ? yr : yr - 1;
  return `${startYr}-${startYr + 1}`;
}

export function normalizeTeamText(str: string): string {
  if (!str) return '';
  return str.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GENERIC_TEAM_WORDS = new Set([
  'club', 'esportiu', 'futbol', 'sala', 'fs', 'cfs', 'cefs', 'efs', 'futsal',
  'de', 'del', 'd', 'l', 'la', 'les', 'els', 'i', 'ce', 'ae', 'cf', 'associacio', 'escola'
]);

export function getSignificantTeamTokens(name: string): string[] {
  const norm = normalizeTeamText(name);
  return norm.split(' ').filter(w => w.length > 1 && !GENERIC_TEAM_WORDS.has(w));
}

export function isRipollClubNameServer(name?: string): boolean {
  const norm = normalizeTeamText(name || '');
  if (!norm) return false;
  return /\bripoll\b/.test(norm) && !/\bripollet\b/.test(norm);
}

export function extractTeamLetter(name: string): string | null {
  const m = name.toUpperCase().match(/(?:^|\s|\"|\'|\,)([A-F])(?:$|\s|\"|\'|\,)/);
  return m ? m[1] : null;
}

export function extractTeamColor(name: string): string | null {
  const norm = normalizeTeamText(name);
  const colors = ['verd', 'negre', 'blanc', 'blau', 'roig', 'grocs', 'grana', 'azul', 'negro', 'blanco', 'verde', 'rojo', 'amarillo'];
  return colors.find(c => norm.includes(c)) || null;
}

// Strict and accurate team name matcher
export function isSameTeamStrict(nameA: string, nameB: string, idA?: string, idB?: string): boolean {
  if (idA && idB && String(idA) === String(idB)) return true;
  if (!nameA || !nameB) return false;

  const normA = normalizeTeamText(nameA);
  const normB = normalizeTeamText(nameB);
  if (normA === normB) return true;

  // Prevent Ripoll <-> Ripollet collision explicitly
  if ((/\bripoll\b/.test(normA) && /\bripollet\b/.test(normB)) || (/\bripollet\b/.test(normA) && /\bripoll\b/.test(normB))) {
    return false;
  }

  // Treat teams without an explicit letter as 'A'
  const letterA = extractTeamLetter(nameA) || 'A';
  const letterB = extractTeamLetter(nameB) || 'A';
  if (letterA !== letterB) {
    return false;
  }

  // Never match Verd with Negre!
  const colorA = extractTeamColor(nameA);
  const colorB = extractTeamColor(nameB);
  if (colorA && colorB && colorA !== colorB) {
    return false;
  }

  const tokensA = getSignificantTeamTokens(nameA);
  const tokensB = getSignificantTeamTokens(nameB);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const common = tokensA.filter(t => tokensB.includes(t));
  if (common.length === 0) return false;

  const isSubset = common.length === tokensA.length || common.length === tokensB.length;
  if (isSubset) return true;

  if (common.length >= 2 && (tokensA.length <= common.length + 1 || tokensB.length <= common.length + 1)) {
    return true;
  }

  return false;
}

export function isMatchingTeamName(a: string, b: string): boolean {
  return isSameTeamStrict(a, b);
}

// Format FCF shield URLs properly
export function formatServerShieldUrl(rawEscudo?: string, teamName?: string): string {
  if (rawEscudo && typeof rawEscudo === 'string') {
    const trimmed = rawEscudo.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    const clean = trimmed.replace(/^\/+/, '');
    if (clean.startsWith('files.fcf.cat')) return `https://${clean}`;
    if (clean.includes('escudos/')) return `https://files.fcf.cat/${clean}`;
    if (clean.endsWith('.png') || clean.endsWith('.jpg') || clean.endsWith('.jpeg')) {
      return `https://files.fcf.cat/escudos/clubes/escudos/${clean}`;
    }
  }

  if (teamName) {
    const norm = normalizeTeamText(teamName);
    const entries = Object.entries(OFFICIAL_FCF_SHIELDS_MAP).sort((a, b) => b[0].length - a[0].length);
    for (const [k, url] of entries) {
      const normK = normalizeTeamText(k);
      if (!normK) continue;
      if (norm === normK) return url;
      const escaped = normK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?:^| )${escaped}(?: |$)`).test(norm)) return url;
    }
  }

  return '';
}

export function toTitleCaseServer(str: string): string {
  if (!str) return '';
  const lowercaseParticles = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'i', 'y', 'd', 'da', 'di', 'van', 'von', 'der']);
  return str
    .trim()
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && lowercaseParticles.has(lower)) {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function formatPlayerDisplayNameServer(rawName?: string): string {
  if (!rawName) return '';
  let cleaned = rawName.trim();
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const surnames = parts[0];
      const firstName = parts.slice(1).join(' ');
      cleaned = `${firstName} ${surnames}`;
    }
  }
  cleaned = cleaned.replace(/[()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
  return toTitleCaseServer(cleaned);
}

export function generatePlayerDeduplicationKeyServer(rawName?: string): string {
  if (!rawName) return '';
  let cleaned = rawName.trim();
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      cleaned = `${parts.slice(1).join(' ')} ${parts[0]}`;
    }
  }
  cleaned = cleaned.replace(/[()[\]{}]/g, ' ');
  const ignoreParticles = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'i', 'y', 'd', 'da', 'di', 'van', 'von', 'der']);
  const tokens = cleaned
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length > 0 && !ignoreParticles.has(t));

  if (tokens.length === 0) {
    return rawName.toLowerCase().replace(/[^a-z0-9]/g, '');
  }
  return Array.from(new Set(tokens)).sort().join('_');
}

export function detectTechnicalStaffRoleServer(rawName?: string, rawRole?: string): { isStaff: boolean; cleanName: string; role: string; roleCode: string } {
  if (!rawName) return { isStaff: false, cleanName: '', role: '', roleCode: '' };
  
  const roleText = (rawRole || '').trim();
  let nameText = rawName.trim();
  const roleLower = roleText.toLowerCase();
  const nameLower = nameText.toLowerCase();
  const combined = `${roleLower} ${nameLower}`.trim();

  const isEntrenador = /entrenador|entrenadora|director|dt|mister/i.test(roleLower) || /^(est|1e|2e|e)$/i.test(roleLower);
  const is2Entrenador = /2n\s*entrenador|segon\s*entrenador|segundo\s*entrenador/i.test(roleLower) || /^(2e)$/i.test(roleLower);
  const isDelegat = /delegat|delegada|delegado/i.test(roleLower) || /^(d|ds|dcs|dc|del)$/i.test(roleLower);
  const isPrepFisic = /preparador|prep\.?\s*f[ií]sic/i.test(roleLower) || /^(pf)$/i.test(roleLower);
  const isFisio = /fisioterapeuta|fisio|metge|m[eé]dico/i.test(roleLower) || /^(ft|m)$/i.test(roleLower);
  const isAuxiliar = /auxiliar|encarregat|encargado|material|utillero/i.test(roleLower) || /^(aux|em)$/i.test(roleLower);
  const isStaffGeneric = /cos t[eè]cnic|cuerpo t[eé]cnico|oficial|staff|t[eè]cnic|t[eé]cnico/i.test(roleLower) || /^(ct|of)$/i.test(roleLower);

  const isStaff = isEntrenador || isDelegat || isPrepFisic || isFisio || isAuxiliar || isStaffGeneric || /^(entrenador:|delegat:|delegado:|auxiliar:|d:|e:|p:|a:)/i.test(nameText);

  if (!isStaff) {
    return { isStaff: false, cleanName: nameText, role: '', roleCode: '' };
  }

  let role = 'Cuerpo Técnico';
  let roleCode = 'CT';
  if (is2Entrenador) {
    role = '2º Entrenador';
    roleCode = '2E';
  } else if (isEntrenador) {
    role = 'Entrenador';
    roleCode = 'E';
  } else if (isDelegat) {
    role = 'Delegado';
    roleCode = 'D';
  } else if (isPrepFisic) {
    role = 'Preparador Físico';
    roleCode = 'PF';
  } else if (isFisio) {
    role = 'Fisioterapeuta / Médico';
    roleCode = 'FT';
  } else if (isAuxiliar) {
    role = 'Auxiliar / Material';
    roleCode = 'AUX';
  }

  if (/^(1e|est)$/i.test(roleLower)) roleCode = 'E';
  else if (/^2e$/i.test(roleLower)) roleCode = '2E';
  else if (/^(d|ds|dcs|dc|del)$/i.test(roleLower)) roleCode = 'D';
  else if (/^(aux|em)$/i.test(roleLower)) roleCode = 'AUX';
  else if (/^pf$/i.test(roleLower)) roleCode = 'PF';
  else if (/^(ft|fisio)$/i.test(roleLower)) roleCode = 'FT';
  else if (/^(m|me)$/i.test(roleLower)) roleCode = 'ME';

  let cleanName = nameText
    .replace(/^(entrenador|delegat|delegado|auxiliar|fisioterapeuta|preparador fisic|preparador físico|cos tècnic|cuerpo técnico|encarregat|encargado):\s*/i, '')
    .replace(/^(e:|d:|p:|a:)\s*/i, '')
    .replace(/^cargo:\s*/i, '')
    .trim();

  // Invert "SURNAME1 SURNAME2, FIRSTNAME" format to "Firstname Surname1 Surname2"
  if (cleanName.includes(',')) {
    const parts = cleanName.split(',');
    const sur = parts[0]?.trim() || '';
    const first = parts[1]?.trim() || '';
    if (first && sur) {
      cleanName = `${first} ${sur}`;
    }
  }

  if (/^(entrenador|delegat|delegado|auxiliar|fisioterapeuta|preparador|cos tècnic|cuerpo técnico|staff)$/i.test(cleanName) && roleText) {
    cleanName = roleText;
  }

  return { isStaff: true, cleanName, role, roleCode };
}

export function separatePlayersAndTechnicalStaffServer(rawList: any[]): { players: any[]; technicalStaff: any[] } {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return { players: [], technicalStaff: [] };
  }

  const rawPlayers: any[] = [];
  const staffMap = new Map<string, any>();

  for (const item of rawList) {
    if (!item) continue;
    const rawName = String(item.name || item.NOMBRE || item.nombre || item.nom || '').trim();
    if (!rawName) continue;
    const rawRole = String(item.role || item.position || item.posicion || item.cargo || item.carrec || item.carrer || item.tipo_nombre || item.tipo || '').trim();

    const { isStaff, cleanName, role, roleCode } = detectTechnicalStaffRoleServer(rawName, rawRole);

    if (isStaff) {
      if (cleanName && cleanName.length >= 2) {
        const staffKey = cleanName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!staffMap.has(staffKey)) {
          staffMap.set(staffKey, {
            id: item.id || `ts_${Math.random().toString(36).substr(2, 7)}`,
            name: formatPlayerDisplayNameServer(cleanName),
            role: role || 'Cuerpo Técnico',
            roleCode: roleCode || 'CT',
            license: item.licencia || item.llicencia || ''
          });
        }
      }
    } else {
      rawPlayers.push({
        ...item,
        name: formatPlayerDisplayNameServer(rawName)
      });
    }
  }

  const unifiedPlayers = unifyAndDeduplicatePlayersServer(rawPlayers);
  const staffList = Array.from(staffMap.values());

  return {
    players: unifiedPlayers,
    technicalStaff: staffList
  };
}

export function resolveServerPlayerFcfId(candidateId: any, playerName: string): string {
  if (candidateId !== undefined && candidateId !== null) {
    const trimmed = String(candidateId).trim();
    if (/^\d{4,20}$/.test(trimmed)) return trimmed;
    const stripped = trimmed.replace(/^FCF-/i, '').trim();
    if (/^\d{4,20}$/.test(stripped)) return stripped;
  }
  const clean = (playerName || 'jugador')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join('_');
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = ((hash << 5) - hash) + clean.charCodeAt(i);
    hash |= 0;
  }
  return String(100000 + Math.abs(hash % 900000));
}

export function unifyAndDeduplicatePlayersServer(playersList: any[]): any[] {
  if (!Array.isArray(playersList) || playersList.length === 0) return [];
  const grouped = new Map<string, any[]>();
  const nameVariants = new Map<string, Set<string>>();

  for (const p of playersList) {
    if (!p || !p.name) continue;
    const key = generatePlayerDeduplicationKeyServer(p.name);
    if (!grouped.has(key)) {
      grouped.set(key, []);
      nameVariants.set(key, new Set());
    }
    grouped.get(key)!.push(p);
    nameVariants.get(key)!.add(p.name.trim());
  }

  const result: any[] = [];
  grouped.forEach((candidates, key) => {
    const rawNames = Array.from(nameVariants.get(key) || []);
    let bestDisplayName = formatPlayerDisplayNameServer(candidates[0].name);
    const accented = rawNames.find(n => /[áéíóúÁÉÍÓÚàèòÀÈÒñÑçÇ]/.test(n));
    if (accented) bestDisplayName = formatPlayerDisplayNameServer(accented);

    let bestNum: number | undefined;
    for (const c of candidates) {
      const val = c.number ?? c.dorsal;
      if (val !== undefined && val !== null && val !== '') {
        const n = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
        if (!isNaN(n) && n > 0 && bestNum === undefined) {
          bestNum = n;
        }
      }
    }

    let officialId: string | undefined;
    for (const c of candidates) {
      const cand = c.idFcf || c.idjugador || c.id_jugador || c.codjugador || c.codigo_jugador || c.id;
      if (cand && /^\d{4,20}$/.test(String(cand).trim())) {
        officialId = String(cand).trim();
        break;
      }
    }
    const finalFcfId = resolveServerPlayerFcfId(officialId, bestDisplayName);

    const isGK = candidates.some(c => c.isGoalkeeper || c.position === 'GK' || c.portero === 1 || c.portero === '1');
    const isCap = candidates.some(c => c.isCaptain || c.capitan === 1 || c.capitan === '1');
    const isStart = candidates.some(c => c.isStarter || c.titular === 1 || c.titular === '1');
    const totalMatches = candidates.reduce((acc, c) => acc + (c.matchesPlayed || 0), 0);

    const base = candidates[0];
    result.push({
      ...base,
      id: finalFcfId,
      idFcf: finalFcfId,
      idjugador: finalFcfId,
      name: bestDisplayName,
      number: bestNum,
      dorsal: bestNum !== undefined ? String(bestNum) : '',
      position: isGK ? 'Portero' : (base.position && base.position !== 'Portero' ? base.position : 'Jugador de Campo'),
      isGoalkeeper: isGK,
      isCaptain: isCap,
      isStarter: isStart,
      matchesPlayed: totalMatches > 0 ? totalMatches : (base.matchesPlayed || 0)
    });
  });

  return result.sort((a, b) => {
    const numA = a.number && a.number > 0 ? a.number : 999;
    const numB = b.number && b.number > 0 ? b.number : 999;
    if (numA !== numB) return numA - numB;
    if (a.isGoalkeeper && !b.isGoalkeeper) return -1;
    if (!a.isGoalkeeper && b.isGoalkeeper) return 1;
    return a.name.localeCompare(b.name);
  });
}

// Helper to extract age category key
export function extractTargetCategory(compName?: string, category?: string, teamName?: string): string {
  const combined = `${compName || ''} ${category || ''} ${teamName || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (combined.includes('cadet') || combined.includes('cadete')) return 'CADETE';
  if (combined.includes('juvenil')) return 'JUVENIL';
  if (combined.includes('infantil')) return 'INFANTIL';
  if (combined.includes('alevi') || combined.includes('alevin')) return 'ALEVIN';
  if (combined.includes('benjami') || combined.includes('benjamin')) return 'BENJAMIN';
  if (combined.includes('prebenjami') || combined.includes('prebenjamin') || combined.includes('escoleta') || combined.includes('debutant') || combined.includes('menut') || combined.includes('minibenjami')) return 'PREBENJAMIN';
  if (combined.includes('femeni') || combined.includes('femenin')) return 'FEMENINO';
  if (combined.includes('veteran')) return 'VETERANOS';
  if (combined.includes('senior') || combined.includes('preferent') || combined.includes('primera catalana') || combined.includes('segona catalana') || combined.includes('tercera catalana') || combined.includes("divisio d'honor") || combined.includes('divisio honor') || combined.includes('nacional') || combined.includes('divisio nacional')) return 'SENIOR';
  return '';
}

export function isTeamInSameCategory(teamCategoryName?: string, targetCat?: string): boolean {
  if (!targetCat) return false;
  const tc = (teamCategoryName || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (targetCat === 'CADETE') {
    return (tc.includes('cadet') || tc.includes('cadete')) && !tc.includes('juvenil') && !tc.includes('infantil');
  }
  if (targetCat === 'JUVENIL') {
    return tc.includes('juvenil') && !tc.includes('cadet');
  }
  if (targetCat === 'INFANTIL') {
    return tc.includes('infantil') && !tc.includes('cadet') && !tc.includes('alevi');
  }
  if (targetCat === 'ALEVIN') {
    return (tc.includes('alevi') || tc.includes('alevin')) && !tc.includes('infantil') && !tc.includes('benjami');
  }
  if (targetCat === 'BENJAMIN') {
    return (tc.includes('benjami') || tc.includes('benjamin')) && !tc.includes('prebenjami') && !tc.includes('alevi');
  }
  if (targetCat === 'PREBENJAMIN') {
    return tc.includes('prebenjami') || tc.includes('prebenjamin') || tc.includes('escoleta') || tc.includes('debutant') || tc.includes('menut') || tc.includes('minibenjami');
  }
  if (targetCat === 'FEMENINO') {
    return tc.includes('femeni') || tc.includes('femenin');
  }
  if (targetCat === 'VETERANOS') {
    return tc.includes('veteran');
  }
  if (targetCat === 'SENIOR') {
    if (tc.includes('cadet') || tc.includes('juvenil') || tc.includes('infantil') || tc.includes('alevi') || tc.includes('benjami') || tc.includes('debutant') || tc.includes('escoleta') || tc.includes('minibenjami')) {
      return false;
    }
    return tc.includes('senior') || tc.includes('sènior') || tc.includes('preferent') || tc.includes('primera catalana') || tc.includes('segona catalana') || tc.includes('tercera catalana') || tc.includes('divisió d\'honor') || tc.includes('divisio honor') || tc.includes('nacional');
  }
  return false;
}

export const WEAK_FUZZY_TEAM_TOKENS = new Set([
  'sant', 'santa', 'san', 'nou', 'nova', 'ath', 'atletic', 'athletic', 'sport', 'esport',
  'esportiva', 'ciutat', 'vila', 'uni', 'unio', 'union', 'penya', 'real', 'reial', 'racing',
  'olympic', 'olimpyc', 'municipal', 'barri', 'barrio', 'associacio', 'escola', 'futbol',
  'futsal', 'sala', 'club', 'cfs', 'cefs', 'efs', 'lliga', 'preferent', 'base', 'academy',
  'senior', 'juvenil', 'cadet', 'cadete', 'infantil', 'alevi', 'alevin', 'benjami', 'benjamin',
  'prebenjami', 'prebenjamin', 'femeni', 'femenin', 'femenino', 'femenina', 'dona', 'dones'
]);

export function isSameTeamFuzzyWithLetter(matchTeamStr: string, officialTeamName: string, category: string, expectedLetter: string): boolean {
  if (!matchTeamStr || !officialTeamName) return false;
  const mtNorm = normalizeTeamText(matchTeamStr);
  const offNorm = normalizeTeamText(officialTeamName);

  // Guard Ripoll vs Ripollet strictly
  if ((/\bripoll\b/.test(mtNorm) && /\bripollet\b/.test(offNorm)) || (/\bripollet\b/.test(mtNorm) && /\bripoll\b/.test(offNorm))) {
    return false;
  }

  // Guard gender mismatch when explicitly indicated in either string
  const mtHasFem = /\b(femeni|femenin|femenina|femenino|dona|dones|noies)\b/i.test(mtNorm);
  const offHasFem = /\b(femeni|femenin|femenina|femenino|dona|dones|noies)\b/i.test(offNorm);
  const catHasFem = /\b(femeni|femenin|femenina|femenino|dona|dones|noies)\b/i.test(normalizeTeamText(category || ''));
  if (mtHasFem && !offHasFem && !catHasFem) {
    return false;
  }

  const mtTokens = getSignificantTeamTokens(matchTeamStr);
  const offTokens = getSignificantTeamTokens(officialTeamName);
  const commonTokens = offTokens.filter(w => mtTokens.includes(w));
  if (offTokens.length > 0) {
    if (commonTokens.length === 0) return false;
    const distinctiveCommon = commonTokens.filter(w => !WEAK_FUZZY_TEAM_TOKENS.has(w));
    const distinctiveOff = offTokens.filter(w => !WEAK_FUZZY_TEAM_TOKENS.has(w));
    // Require at least one distinctive club token (avoid matching "Sant Julià" with "Sant Gregori" or "FS Ath Tordera" with "Ath Vidreres")
    if (distinctiveOff.length > 0 && distinctiveCommon.length === 0) return false;
    if (commonTokens.length === 1 && distinctiveOff.length >= 2) return false;
  } else {
    const exactMatch = Boolean(offNorm && mtNorm && (mtNorm === offNorm || new RegExp(`\\b${offNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(mtNorm)));
    if (!exactMatch) return false;
  }

  // Check category match if explicitly mentioned in match team string
  const targetCat = extractTargetCategory('', category, officialTeamName);
  const matchCat = extractTargetCategory('', '', matchTeamStr);
  if (matchCat && targetCat && matchCat !== targetCat) {
    return false;
  }

  // Check team letter match (including quoted letters like "A", "B")
  if (expectedLetter) {
    const foundLetter = extractTeamLetter(matchTeamStr) || 'A';
    if (foundLetter !== expectedLetter.toUpperCase().trim()) {
      return false;
    }
  }

  return true;
}

export function doesMatchBelongToTeam(m: any, teamCode: string, teamName: string, category: string, letter?: string): boolean {
  const tCodeStr = String(teamCode).trim();
  const casaCode = String(m.CODEQUIPO_CASA || m.codEquipoCasa || '').trim();
  const fueraCode = String(m.CODEQUIPO_FUERA || m.codEquipoFuera || '').trim();

  const hasCasaCode = Boolean(casaCode && casaCode !== '0' && casaCode !== 'null');
  const hasFueraCode = Boolean(fueraCode && fueraCode !== '0' && fueraCode !== 'null');

  if (hasCasaCode && casaCode === tCodeStr) return true;
  if (hasFueraCode && fueraCode === tCodeStr) return true;

  // If BOTH sides have explicit numeric team codes and neither matched, strictly exclude
  if (hasCasaCode && hasFueraCode) {
    return false;
  }

  // Fallback when one or both sides lack a team code (common in official friendlies):
  // strictly verify club/team name, category (if provided), and team letter on the uncoded side(s).
  const hName = (m.NOMBRE_CASA || m.CASA || m.homeTeam || '').toLowerCase();
  const aName = (m.NOMBRE_FUERA || m.FUERA || m.awayTeam || '').toLowerCase();
  const tNameLower = (teamName || '').toLowerCase();
  const targetLetter = (letter || '').toUpperCase().trim();

  const matchCatRaw = String(m.CATEGORY_AMISTOSO || m.categoria || m.NOMBRE_COMPETICION || '');
  const teamTargetCat = extractTargetCategory('', category, teamName);
  const matchTargetCat = extractTargetCategory(matchCatRaw, '', '');
  if (teamTargetCat && matchTargetCat && teamTargetCat !== matchTargetCat) {
    return false;
  }
  if (teamTargetCat && matchCatRaw) {
    const teamIsFem = /femeni|femení|femenin/i.test(`${category} ${teamName}`);
    const matchIsFem = /femeni|femení|femenin/i.test(matchCatRaw);
    if (teamIsFem !== matchIsFem && (teamTargetCat === 'FEMENINO' || matchTargetCat === 'FEMENINO' || /infantil|cadet|juvenil|alevi|benjami|senior|sènior/i.test(matchCatRaw))) {
      return false;
    }
  }

  const isHomeCandidate = !hasCasaCode && isSameTeamFuzzyWithLetter(hName, tNameLower, category, targetLetter);
  const isAwayCandidate = !hasFueraCode && isSameTeamFuzzyWithLetter(aName, tNameLower, category, targetLetter);

  return isHomeCandidate || isAwayCandidate;
}
