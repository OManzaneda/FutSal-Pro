import https from 'https';
import { extractPartidosMap, FCF_FETCH_HEADERS, normalizeFcfMatchUrlPath } from './fcfCore.ts';
import { getFcfWafCookieHeader, mergeCookieHeader, refreshFcfWafCookie } from './fcfWafCookie.ts';

export interface FcfEndpointCheckResult {
  name: string;
  ok: boolean;
  status: number | string;
  ms: number;
  size: number;
  detail?: string;
}

export interface FcfHealthcheckReport {
  ok: boolean;
  checkedAt: string;
  grupId: string;
  temporadaId: string;
  totalMs: number;
  checks: FcfEndpointCheckResult[];
}

function fetchFcfRawViaBypass(
  pathWithQuery: string,
  acceptHeader = FCF_FETCH_HEADERS.Accept,
  timeoutMs = 10000,
  extraHeaders: Record<string, string> = {},
  maxRedirects = 4
): Promise<{ status: number; body: string; ms: number }> {
  const startedAt = Date.now();

  const singleHop = (rawPath: string): Promise<{ status: number; body: string; location?: string; wafAction?: string }> =>
    new Promise((resolve) => {
      const cleanPath = rawPath.startsWith('/./')
        ? rawPath
        : '/.' + (rawPath.startsWith('/') ? rawPath : '/' + rawPath);

      const wafCookie = getFcfWafCookieHeader();
      const mergedCookie = mergeCookieHeader(extraHeaders['Cookie'] || extraHeaders['cookie'], wafCookie);
      const requestHeaders: Record<string, string> = {
        ...FCF_FETCH_HEADERS,
        Accept: acceptHeader,
        'Accept-Encoding': 'identity',
        ...extraHeaders
      };
      if (mergedCookie) {
        requestHeaders['Cookie'] = mergedCookie;
      }

      const req = https.request({
        hostname: 'www.fcf.cat',
        port: 443,
        path: cleanPath,
        method: 'GET',
        headers: requestHeaders,
        timeout: timeoutMs
      }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on('end', () => {
          const loc = Array.isArray(res.headers['location']) ? res.headers['location'][0] : res.headers['location'];
          const wafHeader = Array.isArray(res.headers['x-amzn-waf-action']) ? res.headers['x-amzn-waf-action'][0] : res.headers['x-amzn-waf-action'];
          resolve({
            status: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
            location: loc,
            wafAction: wafHeader
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({ status: 408, body: '' });
      });

      req.on('error', () => {
        resolve({ status: 502, body: '' });
      });

      req.end();
    });

  return (async () => {
    let curPath = pathWithQuery;
    let res = await singleHop(curPath);
    if (res.status === 202 || res.wafAction === 'challenge') {
      const freshCookie = await refreshFcfWafCookie(true);
      if (freshCookie) {
        res = await singleHop(curPath);
      }
    }
    for (let i = 0; i < maxRedirects && [301, 302, 303, 307, 308].includes(res.status) && res.location; i++) {
      try {
        const nextUrl = new URL(res.location, `https://www.fcf.cat${curPath.startsWith('/') ? curPath : '/' + curPath}`);
        if (!nextUrl.hostname.endsWith('fcf.cat')) break;
        curPath = `${nextUrl.pathname}${nextUrl.search}`;
        res = await singleHop(curPath);
      } catch {
        break;
      }
    }
    return { status: res.status, body: res.body, ms: Date.now() - startedAt };
  })();
}

export async function runFcfHealthcheck(
  grupId = '58367235',
  temporadaId = '22'
): Promise<FcfHealthcheckReport> {
  const startedAt = Date.now();
  const safeGrupId = encodeURIComponent(grupId);
  const safeTemporadaId = encodeURIComponent(temporadaId);

  if (!getFcfWafCookieHeader()) {
    await refreshFcfWafCookie(false);
  }

  const [clRes, pRes, gRes, eqRes, kitsRes] = await Promise.all([
    fetchFcfRawViaBypass(`/api/competition/classificacio?grupId=${safeGrupId}&temporadaId=${safeTemporadaId}`),
    fetchFcfRawViaBypass(`/api/competition/partidos?grupId=${safeGrupId}&temporadaId=${safeTemporadaId}`),
    fetchFcfRawViaBypass(`/api/competition/goleadores?grupId=${safeGrupId}&temporadaId=${safeTemporadaId}`),
    fetchFcfRawViaBypass(`/api/competition/equipos?grupId=${safeGrupId}&temporadaId=${safeTemporadaId}`),
    fetchFcfRawViaBypass(`/api/competition/equipacions?grupId=${safeGrupId}&temporadaId=${safeTemporadaId}`)
  ]);

  const checks: FcfEndpointCheckResult[] = [];

  let standingsCount = 0;
  try {
    const parsedCl = JSON.parse(clRes.body);
    standingsCount = Array.isArray(parsedCl) ? parsedCl.length : (Array.isArray(parsedCl?.data) ? parsedCl.data.length : 0);
  } catch {}
  checks.push({
    name: 'classificacio',
    ok: clRes.status === 200 && standingsCount > 0,
    status: clRes.status,
    ms: clRes.ms,
    size: clRes.body.length,
    detail: `${standingsCount} equipos`
  });

  let partidosCount = 0;
  let sampleMatchUrl = '';
  let sampleCodActa = '';
  try {
    const parsedP = JSON.parse(pRes.body);
    const pMap = extractPartidosMap(parsedP);
    for (const roundMatches of Object.values(pMap)) {
      if (!Array.isArray(roundMatches)) continue;
      for (const m of roundMatches) {
        partidosCount++;
        if (!sampleMatchUrl && m?.MATCH_URL && (m?.GOLES_CASA !== null && m?.GOLES_CASA !== undefined && m?.GOLES_CASA !== '')) {
          sampleMatchUrl = normalizeFcfMatchUrlPath(m.MATCH_URL);
          sampleCodActa = String(m.CODACTA || '');
        }
      }
    }
  } catch {}
  checks.push({
    name: 'partidos',
    ok: pRes.status === 200 && partidosCount > 0,
    status: pRes.status,
    ms: pRes.ms,
    size: pRes.body.length,
    detail: `${partidosCount} partidos`
  });

  let goleadoresCount = 0;
  try {
    const parsedG = JSON.parse(gRes.body);
    goleadoresCount = Array.isArray(parsedG) ? parsedG.length : (Array.isArray(parsedG?.data) ? parsedG.data.length : 0);
  } catch {}
  checks.push({
    name: 'goleadores',
    ok: gRes.status === 200 && goleadoresCount > 0,
    status: gRes.status,
    ms: gRes.ms,
    size: gRes.body.length,
    detail: `${goleadoresCount} goleadores`
  });

  checks.push({
    name: 'equipos',
    ok: eqRes.status === 200 && eqRes.body.length > 20,
    status: eqRes.status,
    ms: eqRes.ms,
    size: eqRes.body.length
  });

  checks.push({
    name: 'equipacions',
    ok: kitsRes.status === 200 && kitsRes.body.length > 50,
    status: kitsRes.status,
    ms: kitsRes.ms,
    size: kitsRes.body.length
  });

  if (sampleMatchUrl) {
    let actaRes = await fetchFcfRawViaBypass(
      `/ca${sampleMatchUrl}?_rsc`,
      '*/*',
      12000,
      { RSC: '1' }
    );
    if (actaRes.status !== 200 || actaRes.body.length < 30000) {
      actaRes = await fetchFcfRawViaBypass(
        `/ca${sampleMatchUrl}?_rsc=`,
        '*/*',
        12000,
        { RSC: '1' }
      );
    }
    const hasLineups = actaRes.body.includes('TITULARS') || actaRes.body.includes('"player":');
    const hasRefs = actaRes.body.includes('ÀRBITRES') || actaRes.body.includes('ARBITRES');
    checks.push({
      name: `acta_ssr (${sampleCodActa || 'sample'})`,
      ok: actaRes.status === 200 && actaRes.body.length > 50000 && hasLineups && hasRefs,
      status: actaRes.status,
      ms: actaRes.ms,
      size: actaRes.body.length,
      detail: hasLineups && hasRefs ? 'Alineaciones y árbitros OK' : 'Falta payload de alineaciones/árbitros'
    });
  } else {
    checks.push({
      name: 'acta_ssr',
      ok: false,
      status: 0,
      ms: 0,
      size: 0,
      detail: 'No se encontró MATCH_URL de partido cerrado en el grupo'
    });
  }

  return {
    ok: checks.every((c) => c.ok),
    checkedAt: new Date().toISOString(),
    grupId,
    temporadaId,
    totalMs: Date.now() - startedAt,
    checks
  };
}

// Allow standalone CLI execution: `npm run fcf:check`
const isDirectCli = process.argv[1] && process.argv[1].includes('fcfHealthcheck');
if (isDirectCli) {
  const grupId = process.argv[2] || '58367235';
  const temporadaId = process.argv[3] || '22';
  runFcfHealthcheck(grupId, temporadaId).then((report) => {
    console.table(report.checks);
    console.log(`FCF Healthcheck overall: ${report.ok ? 'PASS' : 'FAIL'} (${report.totalMs} ms)`);
    process.exit(report.ok ? 0 : 1);
  }).catch((err) => {
    console.error('FCF Healthcheck failed:', err);
    process.exit(1);
  });
}
