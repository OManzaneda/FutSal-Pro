import { FCF_FETCH_HEADERS } from './fcfCore.ts';

const WAF_TOKEN_TTL_MS = 15 * 60 * 1000;
const WAF_RETRY_COOLDOWN_MS = 10 * 1000;

let cachedWafCookieHeader = '';
let cachedWafTokenValue = '';
let wafCookieFetchedAt = 0;
let lastWafAttemptAt = 0;
let wafRefreshPromise: Promise<string> | null = null;

export function getFcfWafCookieHeader(): string {
  if (!cachedWafCookieHeader || !cachedWafTokenValue) return '';
  if (Date.now() - wafCookieFetchedAt > WAF_TOKEN_TTL_MS) {
    return '';
  }
  return cachedWafCookieHeader;
}

export function clearFcfWafCookie(): void {
  cachedWafCookieHeader = '';
  cachedWafTokenValue = '';
  wafCookieFetchedAt = 0;
}

export function mergeCookieHeader(existingCookie: string | null | undefined, wafCookieHeader: string): string {
  if (!wafCookieHeader) return (existingCookie || '').trim();
  const base = (existingCookie || '').trim();
  if (!base) return wafCookieHeader;
  const parts = base
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && !p.toLowerCase().startsWith('aws-waf-token='));
  const wafParts = wafCookieHeader
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  return [...parts, ...wafParts].join('; ');
}

export async function refreshFcfWafCookie(force = false): Promise<string> {
  const existing = getFcfWafCookieHeader();
  if (!force && existing) {
    return existing;
  }

  if (wafRefreshPromise) {
    return wafRefreshPromise;
  }

  const now = Date.now();
  if (force && now - lastWafAttemptAt < WAF_RETRY_COOLDOWN_MS) {
    return existing;
  }

  lastWafAttemptAt = now;
  wafRefreshPromise = (async () => {
    let browser: any = null;
    try {
      const { default: puppeteer } = await import('puppeteer');
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu'
        ]
      });
      const page = await browser.newPage();
      await page.setUserAgent(FCF_FETCH_HEADERS['User-Agent']);
      await page.setExtraHTTPHeaders({
        'Accept-Language': FCF_FETCH_HEADERS['Accept-Language']
      });
      await page.setRequestInterception(true);
      page.on('request', (req: any) => {
        const resType = req.resourceType();
        if (resType === 'image' || resType === 'stylesheet' || resType === 'font' || resType === 'media') {
          req.abort().catch(() => {});
        } else {
          req.continue().catch(() => {});
        }
      });

      const targetUrls = [
        'https://www.fcf.cat/ca/clubs/15788',
        'https://www.fcf.cat/ca/competicio'
      ];

      for (const targetUrl of targetUrls) {
        try {
          await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 14000 });
        } catch {
          // Continue polling cookies even if domcontentloaded timed out slightly
        }

        const deadline = Date.now() + 9000;
        while (Date.now() < deadline) {
          const cookies = await page.cookies('https://www.fcf.cat');
          const wafCookie = cookies.find((c: any) => c.name === 'aws-waf-token' && c.value);
          if (wafCookie) {
            cachedWafTokenValue = wafCookie.value;
            cachedWafCookieHeader = `aws-waf-token=${wafCookie.value}`;
            wafCookieFetchedAt = Date.now();
            console.log('[FCF WAF] Obtained fresh aws-waf-token cookie via Puppeteer.');
            return cachedWafCookieHeader;
          }
          await new Promise((r) => setTimeout(r, 350));
        }
      }

      return cachedWafCookieHeader;
    } catch (err: any) {
      console.warn('[FCF WAF] Unable to refresh aws-waf-token cookie:', err?.message || err);
      return cachedWafCookieHeader;
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
      wafRefreshPromise = null;
    }
  })();

  return wafRefreshPromise;
}
