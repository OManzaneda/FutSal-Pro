import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes any date string, timestamp, or object into standard YYYY-MM-DD.
 * Handles FCF format variations, dates with times, timestamps, and fixes previously corrupted inverted dates.
 */
export function normalizeMatchDate(rawDate?: string | number | null, defaultToToday: boolean = false): string {
  if (!rawDate) {
    if (!defaultToToday) return '';
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(rawDate).trim();
  if (!str) {
    if (!defaultToToday) return '';
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // 1. Exact match YYYY-MM-DD (e.g. "2026-09-11")
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // 3. YYYY-MM-DD followed by time or space or T (e.g. "2026-09-11 19:30:00", "2026-09-11T19:30:00")
  // CRITICAL: MUST CHECK YYYY-MM-DD FIRST to prevent capturing "26-09-11" as DD-MM-YY!
  const yyyymmddMatch = str.match(/(?:^|[^\d])(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})(?=[T\s]|$|[^\d])/);
  if (yyyymmddMatch) {
    const year = yyyymmddMatch[1];
    const month = yyyymmddMatch[2].padStart(2, '0');
    const day = yyyymmddMatch[3].padStart(2, '0');
    const mNum = Number(month);
    const dNum = Number(day);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  // 4. DD/MM/YYYY, DD-MM-YYYY, or DD.MM.YYYY (European / Spanish / Catalan)
  const ddmmyyyyMatch = str.match(/(?:^|[^\d])(\d{1,2})[-\/\.](\d{1,2})[-\/\.](\d{2,4})(?=[T\s]|$|[^\d])/);
  if (ddmmyyyyMatch) {
    const day = ddmmyyyyMatch[1].padStart(2, '0');
    const month = ddmmyyyyMatch[2].padStart(2, '0');
    let year = ddmmyyyyMatch[3];
    if (year.length === 2) {
      const yNum = Number(year);
      year = yNum > 50 ? `19${year}` : `20${year}`;
    }
    const mNum = Number(month);
    const dNum = Number(day);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  // 5. Handle numeric timestamp (e.g. 1790640000000 or seconds 1790640000)
  const numOnly = str.match(/^\d{10,13}$/);
  if (numOnly) {
    const ts = Number(numOnly[0]) * (numOnly[0].length === 10 ? 1000 : 1);
    const d = new Date(ts);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  // 6. Safe Date constructor fallback using local getFullYear, getMonth, getDate
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Checks whether a match's scheduled date (and time) has already passed.
 */
export function isMatchDatePassed(rawDate?: string | number | null, rawTime?: string | null): boolean {
  if (!rawDate) return false;
  const iso = normalizeMatchDate(rawDate);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const today = getTodayLocalDateString();
  if (iso < today) return true;
  if (iso === today && rawTime) {
    const timeMatch = String(rawTime).trim().match(/^(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      const matchHour = parseInt(timeMatch[1], 10);
      const matchMin = parseInt(timeMatch[2], 10);
      const now = new Date();
      const curHour = now.getHours();
      const curMin = now.getMinutes();
      return (curHour > matchHour) || (curHour === matchHour && curMin >= matchMin);
    }
  }
  return false;
}

/**
 * Safely formats any match date to DD/MM/YYYY for UI display without UTC timezone shift.
 */
export function formatMatchDate(rawDate?: string | number | null): string {
  if (!rawDate) return '';
  const iso = normalizeMatchDate(rawDate);
  const parts = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (parts) {
    const [, y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return iso;
}



