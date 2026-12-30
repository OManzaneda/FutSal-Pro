import { type Team, type ClubProfile, getCleanClubName } from '../types.ts';
import { isSafeTeamMatch } from './teamDeduplication.ts';
import type { KitPattern } from '../components/KitIcon.tsx';

export function normalizeTeamStr(s: string) {
  if (!s) return '';
  return s.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(escola\s+(de\s+)?futbol\s+sala|efs|cfs|ce|cf|fs|ae|cd|cp|atletic|club|ue)\s+/i, '')
    .replace(/,\s*(club|ce|cf|fs|ae|cd|cp|cfs|efs|ue)$/i, '')
    .replace(/['"]([a-z])['"]/gi, '$1')
    .replace(/[^a-z0-9]/g, '');
}

export function extractTeamLetter(name: string): string | undefined {
  if (!name) return undefined;
  const m = name.match(/["']?([A-Fa-f])["']?\s*$/);
  return m ? m[1].toUpperCase() : undefined;
}

export function areTeamsMatching(name1: string, name2: string, code1?: string, code2?: string): boolean {
  if (code1 && code2) return String(code1) === String(code2);
  const norm1 = normalizeTeamStr(name1);
  const norm2 = normalizeTeamStr(name2);
  if (!norm1 || !norm2) return false;
  if (norm1 === norm2) return true;
  return isSafeTeamMatch(name1, name2, code1, code2);
}


const VALID_KIT_PATTERNS: KitPattern[] = ['solid', 'diagonal', 'stripes', 'horizontal', 'halves', 'sash', 'sash-right'];

export function normalizeHexColor(hex?: string, fallback: string = ''): string {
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

function mapPatternString(raw?: string): KitPattern | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (VALID_KIT_PATTERNS.includes(trimmed as KitPattern)) {
    return trimmed as KitPattern;
  }
  const p = raw.toUpperCase();
  if (p.includes('DIAGONALDRETA') || p.includes('FRANJA DIAGONAL DERECHA') || p.includes('DIAGONAL DRETA')) {
    return 'sash-right';
  }
  if (
    p.includes('FRANJA DIAGONAL') ||
    p.includes('DIAGONALESQUERRA') ||
    p.includes('BANDA') ||
    p.includes('SASH') ||
    p.includes('CREUADA')
  ) {
    return 'sash';
  }
  if (p.includes('DIAGONAL')) return 'diagonal';
  if (
    p.includes('HORITZONTAL') ||
    p.includes('HORIZONTAL') ||
    p.includes('FINESHORITZONTALS')
  ) {
    return 'horizontal';
  }
  if (
    p.includes('BARRES') ||
    p.includes('RAYAS') ||
    p.includes('FRANGES') ||
    p.includes('STRIPES') ||
    p.includes('VETES')
  ) {
    return 'stripes';
  }
  if (p.includes('MEITAT') || p.includes('MITAD') || p.includes('HALVES') || p.includes('DIVIDIDA')) {
    return 'halves';
  }
  if (p.includes('LISA') || p.includes('LLISA') || p.includes('FAF-BASE') || p.includes('SOLID')) {
    return 'solid';
  }
  return null;
}

export function mapFcfKitPattern(kitOrString: any): KitPattern {
  if (!kitOrString) return 'solid';
  if (typeof kitOrString === 'string') {
    return mapPatternString(kitOrString) || 'solid';
  }
  if (kitOrString.isCustomPattern && kitOrString.pattern && VALID_KIT_PATTERNS.includes(kitOrString.pattern)) {
    return kitOrString.pattern;
  }
  const metadataCandidates = [
    kitOrString.DISSENY_CAMISETA,
    kitOrString.NOMBRE_CAMISETA,
    kitOrString.CLASE_CSS_CAMISETA
  ];
  for (const candidate of metadataCandidates) {
    const mapped = mapPatternString(candidate);
    if (mapped && mapped !== 'solid') return mapped;
  }
  if (kitOrString.pattern) {
    const mappedExisting = mapPatternString(String(kitOrString.pattern));
    if (mappedExisting) return mappedExisting;
  }
  for (const candidate of metadataCandidates) {
    const mapped = mapPatternString(candidate);
    if (mapped) return mapped;
  }
  return 'solid';
}

export function normalizeFcfKit(kit: any, fallbackIndex: number = 0): any {
  if (!kit || typeof kit !== 'object') return kit;
  const principalRaw = kit.PRINCIPAL !== undefined && kit.PRINCIPAL !== null ? String(kit.PRINCIPAL).trim() : '';
  const principal = principalRaw || (fallbackIndex === 0 ? '1' : '2');
  const c1 = normalizeHexColor(kit.COLOR_CAMISETA1 || kit.COLOR_CAMISETA || kit.color1, '#FFFFFF');
  const c2Raw = normalizeHexColor(kit.COLOR_CAMISETA2 || kit.color2, '');
  const p1 = normalizeHexColor(kit.COLOR_PANTALON1 || kit.COLOR_PANTALON || kit.pantsColor, c1 || '#FFFFFF');
  const p2Raw = normalizeHexColor(kit.COLOR_PANTALON2, '');
  const m1 = normalizeHexColor(kit.COLOR_MEDIAS1 || kit.COLOR_MEDIAS || kit.socksColor, c1 || '#FFFFFF');
  const m2Raw = normalizeHexColor(kit.COLOR_MEDIAS2, '');
  const pattern = mapFcfKitPattern(kit);

  return {
    ...kit,
    PRINCIPAL: principal,
    NOMBRE_CAMISETA: kit.NOMBRE_CAMISETA || (principal === '1' ? '1ª Equipación Oficial' : '2ª Equipación Oficial'),
    COLOR_CAMISETA1: c1,
    COLOR_CAMISETA2: c2Raw && c2Raw !== c1 ? c2Raw : (c2Raw || undefined),
    COLOR_PANTALON1: p1,
    ...(p2Raw ? { COLOR_PANTALON2: p2Raw } : {}),
    COLOR_MEDIAS1: m1,
    ...(m2Raw ? { COLOR_MEDIAS2: m2Raw } : {}),
    pattern
  };
}

export function normalizeAndSortFcfKits(kits?: any[]): any[] {
  if (!Array.isArray(kits) || kits.length === 0) return [];
  const normalized = kits
    .filter((k) => k && typeof k === 'object')
    .map((k, idx) => normalizeFcfKit(k, idx));

  const priorityRank = (k: any) => {
    const p = String(k.PRINCIPAL ?? '').trim();
    if (p === '1') return 0;
    if (p === '2') return 1;
    if (p === '0') return 2;
    return 3;
  };

  normalized.sort((a, b) => priorityRank(a) - priorityRank(b));

  const seen = new Set<string>();
  const deduped: any[] = [];
  for (const k of normalized) {
    const visualKey = [
      k.COLOR_CAMISETA1 || '',
      k.COLOR_CAMISETA2 || '',
      k.COLOR_PANTALON1 || '',
      k.COLOR_MEDIAS1 || '',
      k.pattern || 'solid'
    ].join('|');
    const fullKey = `${String(k.PRINCIPAL || '')}|${visualKey}`;
    if (seen.has(fullKey) || seen.has(`visual:${visualKey}`)) continue;
    seen.add(fullKey);
    seen.add(`visual:${visualKey}`);
    deduped.push(k);
  }

  return deduped;
}

const PLACEHOLDER_HEX_SET = new Set([
  '#10B981', '#064E3B', '#3B82F6', '#1E293B', '#EF4444', '#991B1B',
  '#2563EB', '#1E40AF', '#FACC15', '#1E3A8A', '#FFFFFF'
]);

export function arePlaceholderKits(kits?: any[]): boolean {
  if (!Array.isArray(kits) || kits.length === 0) return true;
  return kits.every((k) => {
    if (!k || typeof k !== 'object') return true;
    if (k.isUserCustomized || k.isCustomPattern || k.COD_EQUIPACION || k.CLASE_CSS_CAMISETA || k.DISSENY_CAMISETA) {
      return false;
    }
    const name = String(k.NOMBRE_CAMISETA || '').trim();
    if (name && !/^(1ª|2ª)\s+Equipación(\s+Oficial)?$/i.test(name)) {
      return false;
    }
    const pattern = mapFcfKitPattern(k);
    if (pattern !== 'solid') return false;
    const c1 = normalizeHexColor(k.COLOR_CAMISETA1 || k.COLOR_CAMISETA || k.color1, '#FFFFFF');
    const c2 = normalizeHexColor(k.COLOR_CAMISETA2 || k.color2, '');
    const p1 = normalizeHexColor(k.COLOR_PANTALON1 || k.COLOR_PANTALON || k.pantsColor, '#FFFFFF');
    const m1 = normalizeHexColor(k.COLOR_MEDIAS1 || k.COLOR_MEDIAS || k.socksColor, '#FFFFFF');
    return (
      PLACEHOLDER_HEX_SET.has(c1) &&
      (!c2 || PLACEHOLDER_HEX_SET.has(c2)) &&
      PLACEHOLDER_HEX_SET.has(p1) &&
      PLACEHOLDER_HEX_SET.has(m1)
    );
  });
}

function pickKitBySlot(kits: any[], slot: '1' | '2'): any | undefined {
  if (!Array.isArray(kits) || kits.length === 0) return undefined;
  const normalized = normalizeAndSortFcfKits(kits);
  if (slot === '1') {
    return normalized.find((k) => String(k.PRINCIPAL ?? '').trim() === '1') || normalized[0];
  }
  return (
    normalized.find((k) => {
      const p = String(k.PRINCIPAL ?? '').trim();
      return p === '2' || p === '0';
    }) || normalized[1]
  );
}

/**
 * Merges incoming (e.g. FCF official) kits with existing local team kits and optional club kits.
 * Crucial when FCF only registers 1 primary kit (e.g. PRINCIPAL='1'): any non-placeholder or
 * user-customized 2nd kit (PRINCIPAL='2') on the team or club profile is preserved instead of
 * being overwritten.
 */
export function mergeIncomingAndExistingKits(
  incomingKits?: any[],
  existingKits?: any[],
  clubKits?: any[]
): any[] {
  const normIncoming = normalizeAndSortFcfKits(incomingKits || []);
  const normExisting = normalizeAndSortFcfKits(existingKits || []);
  const normClub = normalizeAndSortFcfKits(clubKits || []);

  const in1 = pickKitBySlot(normIncoming, '1');
  const in2 = pickKitBySlot(normIncoming, '2');
  const ex1 = pickKitBySlot(normExisting, '1');
  const ex2 = pickKitBySlot(normExisting, '2');
  const cl1 = pickKitBySlot(normClub, '1');
  const cl2 = pickKitBySlot(normClub, '2');

  const isRealSingle = (k?: any) => Boolean(k && !arePlaceholderKits([k]));

  const chosen1 =
    (ex1?.isUserCustomized ? ex1 : undefined) ||
    (isRealSingle(in1) ? in1 : undefined) ||
    (isRealSingle(ex1) ? ex1 : undefined) ||
    (isRealSingle(cl1) ? cl1 : undefined) ||
    in1 ||
    ex1 ||
    cl1;

  const chosen2 =
    (ex2?.isUserCustomized ? ex2 : undefined) ||
    (isRealSingle(in2) ? in2 : undefined) ||
    (isRealSingle(ex2) ? ex2 : undefined) ||
    (isRealSingle(cl2) ? cl2 : undefined) ||
    in2 ||
    ex2 ||
    cl2;

  const merged: any[] = [];
  if (chosen1) merged.push({ ...chosen1, PRINCIPAL: '1' });
  if (chosen2) merged.push({ ...chosen2, PRINCIPAL: chosen2.PRINCIPAL === '0' ? '0' : '2' });

  return normalizeAndSortFcfKits(merged);
}

export function resolveTeamKitsForEdit(teamObj: Team | null, isRival: boolean = false, clubProf: ClubProfile | null = null) {
  if (teamObj?.kits && Array.isArray(teamObj.kits) && teamObj.kits.length > 0 && (!arePlaceholderKits(teamObj.kits) || isRival || !clubProf?.kits?.length)) {
    const normalized = normalizeAndSortFcfKits(teamObj.kits);
    return normalized.map((k: any, idx: number) => {
      const c1 = normalizeHexColor(k.COLOR_CAMISETA1 || k.COLOR_CAMISETA || k.color1, idx === 0 ? (teamObj.primaryColor || (isRival ? '#3B82F6' : '#10B981')) : (teamObj.secondaryColor || '#1E293B'));
      const c2 = normalizeHexColor(k.COLOR_CAMISETA2 || k.color2, '') || undefined;
      const p1 = normalizeHexColor(k.COLOR_PANTALON1 || k.COLOR_PANTALON || k.pantsColor, idx === 0 ? (teamObj.secondaryColor || (isRival ? '#1E293B' : '#064E3B')) : (teamObj.primaryColor || (isRival ? '#3B82F6' : '#10B981')));
      const m1 = normalizeHexColor(k.COLOR_MEDIAS1 || k.COLOR_MEDIAS || k.socksColor, c1);
      return {
        ...k,
        PRINCIPAL: k.PRINCIPAL ?? (idx === 0 ? '1' : '2'),
        NOMBRE_CAMISETA: k.NOMBRE_CAMISETA || (idx === 0 ? '1ª Equipación Oficial' : '2ª Equipación Oficial'),
        COLOR_CAMISETA1: c1,
        COLOR_CAMISETA2: c2,
        COLOR_PANTALON1: p1,
        COLOR_MEDIAS1: m1,
        pattern: mapFcfKitPattern(k)
      };
    });
  }

  if (!isRival && clubProf?.kits && Array.isArray(clubProf.kits) && clubProf.kits.length > 0) {
    const normalized = normalizeAndSortFcfKits(clubProf.kits);
    return normalized.map((k: any, idx: number) => {
      const c1 = normalizeHexColor(k.COLOR_CAMISETA1 || k.COLOR_CAMISETA, idx === 0 ? (clubProf.primaryColor || '#10B981') : (clubProf.secondaryColor || '#FFFFFF'));
      const c2 = normalizeHexColor(k.COLOR_CAMISETA2, '') || undefined;
      const p1 = normalizeHexColor(k.COLOR_PANTALON1 || k.COLOR_PANTALON, idx === 0 ? (clubProf.secondaryColor || clubProf.primaryColor || '#064E3B') : (clubProf.primaryColor || '#10B981'));
      const m1 = normalizeHexColor(k.COLOR_MEDIAS1 || k.COLOR_MEDIAS, idx === 0 ? (clubProf.primaryColor || '#10B981') : (clubProf.secondaryColor || '#FFFFFF'));
      return {
        ...k,
        PRINCIPAL: k.PRINCIPAL ?? (idx === 0 ? '1' : '2'),
        NOMBRE_CAMISETA: k.NOMBRE_CAMISETA || (idx === 0 ? '1ª Equipación Oficial' : '2ª Equipación Oficial'),
        COLOR_CAMISETA1: c1,
        COLOR_CAMISETA2: c2,
        COLOR_PANTALON1: p1,
        COLOR_MEDIAS1: m1,
        pattern: mapFcfKitPattern(k)
      };
    });
  }

  const pColor = normalizeHexColor(teamObj?.primaryColor || (!isRival ? clubProf?.primaryColor : undefined), isRival ? '#3B82F6' : '#10B981');
  const sColor = normalizeHexColor(teamObj?.secondaryColor || (!isRival ? clubProf?.secondaryColor : undefined), isRival ? '#1E293B' : '#FFFFFF');

  return [
    {
      PRINCIPAL: '1',
      NOMBRE_CAMISETA: '1ª Equipación Oficial',
      COLOR_CAMISETA1: pColor,
      COLOR_CAMISETA2: sColor !== pColor ? sColor : undefined,
      COLOR_PANTALON1: isRival ? '#1E293B' : '#064E3B',
      COLOR_MEDIAS1: pColor,
      pattern: 'solid' as KitPattern
    },
    {
      PRINCIPAL: '2',
      NOMBRE_CAMISETA: '2ª Equipación Oficial',
      COLOR_CAMISETA1: sColor,
      COLOR_CAMISETA2: undefined,
      COLOR_PANTALON1: pColor,
      COLOR_MEDIAS1: sColor,
      pattern: 'solid' as KitPattern
    }
  ];
}
