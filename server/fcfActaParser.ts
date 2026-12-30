import {
  decodeHtmlEntitiesServer,
  stripTagsServer,
  normalizePersonKeyServer,
  normalizeFcfMatchUrlPath
} from './fcfCore.ts';
import { persistActaHintToDisk } from './fcfCacheStore.ts';

export interface FcfActaParserDeps {
  fcfActaUrlMap: Map<string, string>;
  normalizeTeamText: (str: string) => string;
  formatFcfShieldUrl: (urlOrName?: string) => string;
  resolveFcfTemporadaId: (seasonOrTid?: string) => { primaryTid: string; fallbackTids: string[]; seasonYear: string };
}

export function createFcfActaParser(deps: FcfActaParserDeps) {
  const { fcfActaUrlMap, normalizeTeamText, formatFcfShieldUrl, resolveFcfTemporadaId } = deps;

  function parseFcfPartitHtmlToActa(html: string, actaIdHint?: string, matchUrlHint?: string): any | null {
    if (!html || typeof html !== 'string' || html.length < 200) return null;
    const isRawRsc = !html.includes('self.__next_f') && /^[0-9a-fA-F]+:/m.test(html);
    if (
      !html.includes('TITULARS') &&
      !html.includes('TITULARES') &&
      !html.includes('ÀRBITRES') &&
      !html.includes('ÁRBITROS') &&
      !html.includes('lg:grid-cols-12') &&
      !html.includes('self.__next_f') &&
      !isRawRsc
    ) {
      return null;
    }

    // 1. Extract RSC next_f JSON payloads or raw text/x-component Flight stream
    let combined = '';
    if (isRawRsc) {
      combined = html;
    } else {
      const regex = /self\.__next_f\.push\(\[1,\s*\"([\s\S]*?)\"\]\)/g;
      let match;
      while ((match = regex.exec(html)) !== null) {
        try {
          combined += JSON.parse('"' + match[1] + '"');
        } catch {
          combined += match[1];
        }
      }
      if (!combined && /^[0-9a-fA-F]+:/m.test(html)) {
        combined = html;
      }
    }

    const rscPlayersByKey = new Map<string, any>();
    const rscPlayersByTeam = new Map<string, any[]>();
    let rscCodActa = '';
    let rscCodGrupo = '';
    let rscTemporada = '';
    let rscCompetitionName = '';
    let rscMatchUrl = normalizeFcfMatchUrlPath(matchUrlHint);

    const rscPattern = /"player":(\{[^}]+\}),"teamName":"([^"]+)"(?:,"competitionName":"([^"]*)")?(?:,"codgrupo":"([^"]*)")?(?:,"temporada":"([^"]*)")?(?:,"codacta":"([^"]*)")?(?:,"matchUrl":"([^"]*)")?/g;
    let rm;
    while ((rm = rscPattern.exec(combined)) !== null) {
      try {
        const pObj = JSON.parse(rm[1]);
        const tName = decodeHtmlEntitiesServer(rm[2] || '').trim();
        if (!rscCompetitionName && rm[3]) rscCompetitionName = decodeHtmlEntitiesServer(rm[3]).trim();
        if (!rscCodGrupo && rm[4]) rscCodGrupo = rm[4];
        if (!rscTemporada && rm[5]) rscTemporada = rm[5];
        if (!rscCodActa && rm[6]) rscCodActa = rm[6];
        if (!rscMatchUrl && rm[7]) rscMatchUrl = normalizeFcfMatchUrlPath(rm[7]);

        const pName = decodeHtmlEntitiesServer(pObj.nombre || '').trim();
        const pDorsal = String(pObj.dorsal || '').trim();
        const tNorm = normalizeTeamText(tName);
        const nKey = normalizePersonKeyServer(pName);

        if (nKey) {
          rscPlayersByKey.set(`${tNorm}|${nKey}|${pDorsal}`, pObj);
          rscPlayersByKey.set(`${tNorm}|${nKey}`, pObj);
          rscPlayersByKey.set(`any|${nKey}|${pDorsal}`, pObj);
          rscPlayersByKey.set(`any|${nKey}`, pObj);
        }
        if (pDorsal && tNorm) {
          rscPlayersByKey.set(`${tNorm}|d_${pDorsal}`, pObj);
        }

        if (pObj.titular !== undefined && tName) {
          if (!rscPlayersByTeam.has(tNorm)) rscPlayersByTeam.set(tNorm, []);
          const arr = rscPlayersByTeam.get(tNorm)!;
          if (!arr.some(x => String(x.id) === String(pObj.id))) {
            arr.push(pObj);
          }
        }
      } catch {
        // Skip malformed player JSON slice
      }
    }

    const resolvedCodActa = rscCodActa || actaIdHint || '';
    if (resolvedCodActa && rscMatchUrl) {
      fcfActaUrlMap.set(String(resolvedCodActa), rscMatchUrl);
      persistActaHintToDisk(String(resolvedCodActa), {
        matchUrl: rscMatchUrl,
        grupId: rscCodGrupo || undefined,
        temporadaId: rscTemporada || undefined
      });
    }

    // 2. Isolate <main> desktop grid (avoid mobile lg:hidden duplicate!) — skip when input is raw RSC text/x-component
    const mainMatch = isRawRsc ? null : html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    const mainHtml = mainMatch ? mainMatch[1] : (isRawRsc ? '' : html);
    const gridIdx = mainHtml.indexOf('lg:grid-cols-12');
    const hasDesktopHtmlGrid = !isRawRsc && (Boolean(mainMatch && gridIdx !== -1) || html.includes('<div class="col-span-4'));
    const htmlGridIdx = hasDesktopHtmlGrid ? gridIdx : -1;
    const gridTagStart = htmlGridIdx !== -1 ? mainHtml.lastIndexOf('<div', htmlGridIdx) : -1;
    const mobileIdx = htmlGridIdx !== -1 ? mainHtml.indexOf('lg:hidden', htmlGridIdx) : -1;
    const headerHtml = gridTagStart !== -1 ? mainHtml.slice(0, gridTagStart) : (htmlGridIdx !== -1 ? mainHtml.slice(0, htmlGridIdx) : '');
    const desktopHtml = htmlGridIdx !== -1
      ? mainHtml.slice(htmlGridIdx, mobileIdx !== -1 ? mobileIdx : mainHtml.length)
      : '';

    // 2b. RSC Flight Tree Parser (used for raw text/x-component streams OR when Next.js streams Suspense fallback <main>Carregant acta...</main>)
    if (!hasDesktopHtmlGrid && combined.includes('lg:grid-cols-12')) {
      const flightMap = new Map<string, any>();
      const lineStarts: Array<{ id: string; bodyStart: number; start: number }> = [];
      const lineRe = /^([0-9a-fA-F]+):/gm;
      let lm;
      while ((lm = lineRe.exec(combined)) !== null) {
        lineStarts.push({ id: lm[1], start: lm.index, bodyStart: lm.index + lm[0].length });
      }
      for (let i = 0; i < lineStarts.length; i++) {
        const cur = lineStarts[i];
        const end = i + 1 < lineStarts.length ? lineStarts[i + 1].start : combined.length;
        const body = combined.slice(cur.bodyStart, end).trim();
        if (body.startsWith('[') || body.startsWith('{') || body.startsWith('"')) {
          try {
            flightMap.set(cur.id, JSON.parse(body));
          } catch {}
        }
      }

      const resolveRscNode = (val: any, depth = 0): any => {
        if (depth > 28 || val === null || val === undefined) return val;
        if (typeof val === 'string') {
          if (val === '$undefined') return undefined;
          const refM = val.match(/^\$L?([0-9a-fA-F]+)$/);
          if (refM && flightMap.has(refM[1])) {
            return resolveRscNode(flightMap.get(refM[1]), depth + 1);
          }
          return val;
        }
        if (Array.isArray(val)) {
          if (val[0] === '$' && val.length >= 4 && typeof val[3] === 'object' && val[3] !== null) {
            const props: any = {};
            for (const [k, v] of Object.entries(val[3])) {
              props[k] = resolveRscNode(v, depth + 1);
            }
            return { __el: true, tag: val[1], key: val[2], props };
          }
          return val.map(item => resolveRscNode(item, depth + 1));
        }
        if (typeof val === 'object') {
          const out: any = {};
          for (const [k, v] of Object.entries(val)) {
            out[k] = resolveRscNode(v, depth + 1);
          }
          return out;
        }
        return val;
      };

      const rscText = (node: any): string => {
        if (node === null || node === undefined || typeof node === 'boolean') return '';
        if (typeof node === 'string' || typeof node === 'number') return String(node);
        if (Array.isArray(node)) return node.map(rscText).join('');
        if (node.__el) return rscText(node.props?.children);
        return '';
      };

      const findRscEls = (node: any, pred: (el: any) => boolean, out: any[] = []): any[] => {
        if (!node || typeof node !== 'object') return out;
        if (Array.isArray(node)) {
          for (let i = 0; i < node.length; i++) findRscEls(node[i], pred, out);
          return out;
        }
        if (node.__el) {
          if (pred(node)) out.push(node);
          findRscEls(node.props?.children, pred, out);
        }
        return out;
      };

      // Extract header metadata from flight chunks
      let rscCompName = rscCompetitionName;
      let rscGroupName = '';
      let rscJornadaStr = '';
      let rscDateIso = '';
      let rscTimeStr = '';
      let rscVenueStr = '';

      for (const [, val] of flightMap.entries()) {
        const rawJson = JSON.stringify(val);
        if (!rawJson || rawJson.includes('"messages":{')) continue;
        const rawLower = rawJson.toLowerCase();
        if (
          rawLower.includes('"data"') ||
          rawLower.includes('"data:"') ||
          rawLower.includes('"hora"') ||
          rawLower.includes('"horari"') ||
          rawLower.includes('"estadi"') ||
          rawLower.includes('/camps/') ||
          rawLower.includes('competici') ||
          rawLower.includes('acta del partit')
        ) {
          const cleanVenueLabel = (raw: string): string =>
            decodeHtmlEntitiesServer(String(raw || ''))
              .replace(/^\s*(?:estadi|camp|pavell[óo]|pabell[óo]n|instal[·.]?laci[óo])\s*:\s*/i, '')
              .replace(/\s+/g, ' ')
              .trim();

          const extractBannerFromText = (bannerTxt: string) => {
            const cm = bannerTxt.match(/COMPETICI[ÓO]\s*\/\s*(.+?)\s*\/\s*([^/]+?)\s*\/\s*Jornada\s*(\d+)/i);
            if (cm) {
              if (!rscCompName) rscCompName = cm[1].trim();
              if (!rscGroupName) rscGroupName = cm[2].trim();
              if (!rscJornadaStr) rscJornadaStr = cm[3].trim();
            } else {
              const jm = bannerTxt.match(/Jornada\s*(\d+)/i);
              if (jm && !rscJornadaStr) rscJornadaStr = jm[1];
            }
            const dm = bannerTxt.match(/(?:DATA|FECHA)\s*:\s*(\d{1,2})[\.\/-](\d{1,2})[\.\/-](\d{4})/i);
            if (dm && !rscDateIso) rscDateIso = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
            const tm = bannerTxt.match(/(?:HORARI|HORA)\s*:\s*(\d{1,2})[\.:](\d{2})\s*h?/i);
            if (tm && !rscTimeStr) rscTimeStr = `${tm[1].padStart(2, '0')}:${tm[2]}`;
            const em = bannerTxt.match(/(?:ESTADI|CAMPO|PAVELL[ÓO]|PABELL[ÓO]N)\s*:\s*(.+?)(?=\s*(?:TITULARS|SUPLENTS|EQUIP T[ÈE]CNIC|GOLS|[ÀA]RBITRES|ACTA DEL PARTIT|DATA\s*:|HORARI\s*:|HORA\s*:|TARGETES|$|\n))/i);
            if (em && !rscVenueStr) {
              const cleaned = cleanVenueLabel(em[1]);
              if (cleaned && cleaned.length >= 3) rscVenueStr = cleaned;
            }
          };

          const extractScopedMeta = (rootNode: any) => {
            if (!rscVenueStr) {
              const campLinks = findRscEls(rootNode, el => typeof el.props?.href === 'string' && el.props.href.includes('/camps/'));
              for (const cl of campLinks) {
                const cleaned = cleanVenueLabel(rscText(cl));
                if (cleaned && cleaned.length >= 3) {
                  rscVenueStr = cleaned;
                  break;
                }
              }
            }
            const leafNodes = findRscEls(rootNode, el => {
              const txt = rscText(el);
              if (!txt || txt.length > 260) return false;
              const tl = txt.toLowerCase();
              return (
                tl.includes('estadi:') ||
                tl.includes('camp:') ||
                tl.includes('data:') ||
                tl.includes('hora:') ||
                tl.includes('horari:') ||
                tl.includes('competici')
              );
            });
            if (leafNodes.length > 0) {
              for (const ln of leafNodes) {
                extractBannerFromText(rscText(ln).trim());
              }
            } else {
              const fullTxt = rscText(rootNode).trim();
              if (fullTxt.length < 1500) extractBannerFromText(fullTxt);
            }
          };

          const hasCampHref = Boolean(Array.isArray(val) && typeof val[3]?.href === 'string' && val[3].href.includes('/camps/'));
          const hasPrimitiveChildren = Boolean(Array.isArray(val) && Array.isArray(val[3]?.children) && val[3].children.some((c: any) => typeof c === 'string'));
          if (hasCampHref || hasPrimitiveChildren) {
            extractScopedMeta(resolveRscNode(val, 0));
          } else if (Array.isArray(val) && Array.isArray(val[3]?.children)) {
            for (const ch of val[3].children) {
              const s = JSON.stringify(ch);
              if (!s) continue;
              const sl = s.toLowerCase();
              if (
                sl.includes('acta del partit') ||
                sl.includes('competici') ||
                sl.includes('"data"') ||
                sl.includes('data:') ||
                sl.includes('"hora"') ||
                sl.includes('horari') ||
                sl.includes('"estadi"') ||
                sl.includes('/camps/')
              ) {
                extractScopedMeta(resolveRscNode(ch, 0));
              }
            }
          } else if (rawJson.length < 30000) {
            extractScopedMeta(resolveRscNode(val, 0));
          }
        }
      }
      // Direct RSC flight-stream regex fallbacks (handles any wrapper / $L reference depth)
      if (!rscVenueStr) {
        const evm = combined.match(/"(?:Estadi|ESTADI|Camp|CAMPO|Pavell[óo]|Pabell[óo]n)",\s*":\s*",\s*"([^"]+)"/i);
        if (evm && evm[1]) {
          const cleaned = decodeHtmlEntitiesServer(evm[1]).replace(/\s+/g, ' ').trim();
          if (cleaned.length >= 3) rscVenueStr = cleaned;
        }
      }
      if (!rscVenueStr) {
        const mdv = combined.match(/Detalls de l'acta\s*-\s*([^"\\]+)/i);
        if (mdv && mdv[1]) {
          const cleaned = decodeHtmlEntitiesServer(mdv[1]).replace(/\.\s*$/, '').replace(/\s+/g, ' ').trim();
          if (cleaned.length >= 3) rscVenueStr = cleaned;
        }
      }
      if (!rscDateIso) {
        const edate = combined.match(/"(?:Data|DATA|Fecha|FECHA)",\s*":\s*",\s*"(\d{1,2})[\.\/-](\d{1,2})[\.\/-](\d{4})"/i);
        if (edate) rscDateIso = `${edate[3]}-${edate[2].padStart(2, '0')}-${edate[1].padStart(2, '0')}`;
      }
      if (!rscTimeStr) {
        const etime = combined.match(/"(?:Hora|HORA|Horari|HORARI)",\s*":\s*",\s*"(\d{1,2})[\.:](\d{2})"/i);
        if (etime) rscTimeStr = `${etime[1].padStart(2, '0')}:${etime[2]}`;
      }
      if (!rscJornadaStr && rscMatchUrl) {
        const jmUrl = rscMatchUrl.match(/jornada-(\d+)/i);
        if (jmUrl) rscJornadaStr = jmUrl[1];
      }

      let gridChunkId = '';
      for (const [id, val] of flightMap.entries()) {
        if (JSON.stringify(val).includes('lg:grid-cols-12')) {
          gridChunkId = id;
          break;
        }
      }

      if (gridChunkId) {
        const gridRoot = resolveRscNode(flightMap.get(gridChunkId), 0);
        const cols = findRscEls(gridRoot, el => String(el.props?.className || '').includes('col-span-4'));
        if (cols.length >= 3) {
          const colHome = cols[0];
          const colCenter = cols[1];
          const colAway = cols[2];

          // Parse Center Scoreboard, Referees, Goals
          let cHomeName = '';
          let cAwayName = '';
          let cHomeShield = '';
          let cAwayShield = '';
          let cHomeClubId = '';
          let cAwayClubId = '';
          let hScoreVal: number | null = null;
          let aScoreVal: number | null = null;
          let sBadge = '';

          const sbClubLinks = findRscEls(colCenter, el => typeof el.props?.href === 'string' && el.props.href.startsWith('/ca/clubs/'));
          const seenClubs: Array<{ name: string; shield: string; href: string; clubId: string }> = [];
          for (const lnk of sbClubLinks) {
            const href = String(lnk.props?.href || '');
            const cMatch = href.match(/\/clubs\/(\d+)/);
            const clubId = cMatch ? cMatch[1] : '';
            const imgs = findRscEls(lnk, img => Boolean(img.props?.src));
            const img = imgs[0];
            const name = decodeHtmlEntitiesServer(String(lnk.props?.title || img?.props?.alt || rscText(lnk) || '')).trim();
            const shield = img?.props?.src ? formatFcfShieldUrl(decodeHtmlEntitiesServer(String(img.props.src)).trim()) : '';
            const existing = seenClubs.find(x => x.href === href);
            if (existing) {
              if (!existing.name && name) existing.name = name;
              if (!existing.shield && shield) existing.shield = shield;
              if (!existing.clubId && clubId) existing.clubId = clubId;
            } else {
              seenClubs.push({ href, name, shield, clubId });
            }
          }
          if (seenClubs[0]) { cHomeName = seenClubs[0].name; cHomeShield = seenClubs[0].shield; cHomeClubId = seenClubs[0].clubId; }
          if (seenClubs[1]) { cAwayName = seenClubs[1].name; cAwayShield = seenClubs[1].shield; cAwayClubId = seenClubs[1].clubId; }

          const scoreSpans = findRscEls(colCenter, el => String(el.props?.className || '').includes('leading-none tracking-tight'));
          const scoreNums = scoreSpans.map(s => parseInt(rscText(s).trim(), 10)).filter(n => !isNaN(n));
          if (scoreNums.length >= 2) {
            hScoreVal = scoreNums[0];
            aScoreVal = scoreNums[1];
          }

          const badgeEl = findRscEls(colCenter, el => {
            const cls = String(el.props?.className || '');
            return cls.includes('uppercase tracking-wider') && cls.includes('bg-[#181D50]');
          })[0];
          if (badgeEl) sBadge = decodeHtmlEntitiesServer(rscText(badgeEl)).trim();

          const rscCards = findRscEls(colCenter, el => String(el.props?.className || '').includes('rounded-[16px]'));
          const rscArbitros: Array<{ nombre: string; nombre_arbitro: string; cargo: string; rol: string; delegacion: string }> = [];
          const arbCard = rscCards.find(card => findRscEls(card, h => h.tag === 'h3' && rscText(h).includes('ÀRBITRES')).length > 0);
          if (arbCard) {
            const arbRows = findRscEls(arbCard, el => String(el.props?.className || '').includes('border-b'));
            for (const row of arbRows) {
              const nameSpan = findRscEls(row, el => String(el.props?.className || '').includes('truncate block'))[0];
              const roleSpan = findRscEls(row, el => String(el.props?.className || '').includes('normal-case'))[0];
              const delSpan = findRscEls(row, el => String(el.props?.className || '').includes('bg-gray-200/80'))[0];
              const rawName = nameSpan ? decodeHtmlEntitiesServer(rscText(nameSpan)).replace(/\s*,\s*/g, ', ').trim() : '';
              if (!rawName) continue;
              const rawRole = roleSpan ? decodeHtmlEntitiesServer(rscText(roleSpan)).replace(/^[(\s]+|[)\s]+$/g, '').trim() : 'Principal';
              const rawDel = delSpan ? decodeHtmlEntitiesServer(rscText(delSpan)).trim() : '';
              rscArbitros.push({
                nombre: rawName,
                nombre_arbitro: rawName,
                cargo: rawRole,
                rol: rawRole,
                delegacion: rawDel
              });
            }
          }

          const isRscCardBadgeEl = (c: any) =>
            Boolean(c?.props?.title && /^targeta/i.test(String(c.props.title))) ||
            String(c?.props?.className || '').includes('bg-[#FFEB3B]') ||
            String(c?.props?.className || '').includes('bg-[#F30000]');

          const deduplicateRscTeamCards = (list: any[]) => {
            const seen = new Set<string>();
            return list.filter(c => {
              if (!c) return false;
              const min = String(c.minuto || c.minut || '0');
              const idKey = String(c.id_jugador || c.id || '').trim() || normalizePersonKeyServer(String(c.nombre_jugador || c.jugador || '').replace(/\s*\([^)]*\)\s*$/, ''));
              const isRed = c.cardType === 'RED' || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1';
              const dedupKey = `${min}_${idKey}_${isRed ? 'r' : 'y'}`;
              if (seen.has(dedupKey)) return false;
              seen.add(dedupKey);
              return true;
            });
          };

          const extractRscCards = (rowEl: any, personName: string, personDorsal: string, personId: string, isHome: boolean, cardsOut: any[]) => {
            const cardWrappers = findRscEls(rowEl, el => {
              const cls = String(el.props?.className || '');
              if (!cls.includes('flex items-center gap-1')) return false;
              const hasNestedWrapper = findRscEls(el.props?.children, sub => String(sub?.props?.className || '').includes('flex items-center gap-1')).length > 0;
              if (hasNestedWrapper) return false;
              return findRscEls(el.props?.children, isRscCardBadgeEl).length > 0;
            });
            let yellowCount = 0;
            for (const cw of cardWrappers) {
              const badges = findRscEls(cw.props?.children, isRscCardBadgeEl);
              if (badges.length === 0) continue;
              const minSpan = findRscEls(cw.props?.children, s => /\d+[’']/.test(rscText(s)))[0];
              const minM = minSpan ? rscText(minSpan).match(/(\d+)/) : null;
              const minute = minM ? minM[1] : '0';
              for (const badge of badges) {
                const cls = String(badge.props?.className || '');
                const title = decodeHtmlEntitiesServer(String(badge.props?.title || '')).trim();
                const isRed = cls.includes('#F30000') || /vermella|roja|red|doble/i.test(title);
                if (!isRed) yellowCount++;
                const isDoubleYellow = isRed && (/doble/i.test(title) || yellowCount >= 2);
                cardsOut.push({
                  minuto: minute,
                  minut: minute,
                  id_jugador: personId || '',
                  id: personId || '',
                  dorsal: personDorsal,
                  nombre_jugador: personName,
                  jugador: personName,
                  playerName: personName,
                  nombre: personName,
                  equipo: isHome ? 'local' : 'visitante',
                  team: isHome ? 'home' : 'away',
                  tipo_tarjeta: isDoubleYellow ? '102' : (isRed ? '101' : '0'),
                  segunda_amarilla: isDoubleYellow ? '1' : '0',
                  cardType: isRed ? 'RED' : 'YELLOW',
                  tarjeta: isDoubleYellow ? 'Doble amarilla / Roja' : (isRed ? 'Targeta vermella' : 'Targeta groga'),
                  motivo: title
                });
              }
            }
          };

          const parseRscTeamColumn = (colEl: any, fallbackName: string, fallbackShield: string, fallbackClubId: string, isHome: boolean) => {
            let teamName = fallbackName;
            let teamShield = fallbackShield;
            let clubId = fallbackClubId;
            let teamCode = '';
            const catLnk = findRscEls(colEl, el => typeof el.props?.href === 'string' && el.props.href.includes('/clubs/') && el.props.href.includes('/categories/'))[0];
            if (catLnk) {
              const hrefStr = String(catLnk.props?.href || '');
              const idsM = hrefStr.match(/\/clubs\/([^/"?]+)\/categories\/([^/"?]+)/);
              if (idsM) {
                if (/^\d+$/.test(idsM[1])) clubId = idsM[1];
                if (/^\d+$/.test(idsM[2])) teamCode = idsM[2];
              }
              const img = findRscEls(catLnk, x => Boolean(x.props?.src))[0];
              const tTitle = decodeHtmlEntitiesServer(String(catLnk.props?.title || img?.props?.alt || '')).trim();
              if (tTitle) teamName = tTitle;
              if (img?.props?.src) teamShield = formatFcfShieldUrl(decodeHtmlEntitiesServer(String(img.props.src)).trim());
            }
            const teamNorm = normalizeTeamText(teamName);
            const colCards = findRscEls(colEl, el => String(el.props?.className || '').includes('rounded-[16px]'));
            const players: any[] = [];
            const cards: any[] = [];
            const staff: any[] = [];
            const substitutions: any[] = [];
            const seenPKeys = new Set<string>();

            const handlePlayerCardSection = (heading: string, isStarter: boolean) => {
              const card = colCards.find(c => findRscEls(c, h => h.tag === 'h3' && rscText(h).trim().toUpperCase() === heading).length > 0);
              if (!card) return;
              const rows = findRscEls(card, el => String(el.props?.className || '').includes('py-2 px-1 border-b'));
              for (const row of rows) {
                const playerEl = findRscEls(row, el => Boolean(el.props?.player))[0];
                const pProp = playerEl?.props?.player;
                const dorsalSpan = findRscEls(row, el => String(el.props?.className || '').includes('w-5'))[0];
                const dorsal = String(pProp?.dorsal || (dorsalSpan ? rscText(dorsalSpan).trim() : '') || '').trim();
                const titleEls = findRscEls(row, el => typeof el.props?.title === 'string').map(e => decodeHtmlEntitiesServer(String(e.props.title)).trim());
                const rawName = decodeHtmlEntitiesServer(String(pProp?.nombre || titleEls.find(t => t && !/^capit[àa]$/i.test(t) && !/^targeta/i.test(t)) || '')).trim();
                if (!rawName) continue;
                const isCap = titleEls.some(t => /^capit[àa]$/i.test(t)) || pProp?.capitan === '1' || pProp?.capitan === 1;
                const nKey = normalizePersonKeyServer(rawName);
                const rscP = pProp || rscPlayersByKey.get(`${teamNorm}|${nKey}|${dorsal}`) || rscPlayersByKey.get(`${teamNorm}|${nKey}`);
                const resolvedId = rscP?.id ? String(rscP.id) : `${isHome ? 'l' : 'v'}_${dorsal || nKey}`;
                const isGk = Boolean(rscP && (rscP.portero === 1 || rscP.portero === '1'));
                const dedupKey = `${resolvedId}_${nKey}`;
                if (!seenPKeys.has(dedupKey)) {
                  seenPKeys.add(dedupKey);
                  players.push({
                    id: resolvedId,
                    id_jugador: rscP?.id ? String(rscP.id) : undefined,
                    codjugador: rscP?.id ? String(rscP.id) : undefined,
                    nombre: rawName,
                    dorsal,
                    titular: isStarter ? 1 : 0,
                    capitan: isCap ? 1 : 0,
                    portero: isGk ? 1 : 0,
                    posicion: isGk ? 'Porter' : 'Jugador'
                  });
                }
                extractRscCards(row, rawName, dorsal, resolvedId, isHome, cards);
              }
            };

            handlePlayerCardSection('TITULARS', true);
            handlePlayerCardSection('SUPLENTS', false);

            const tecCard = colCards.find(c => findRscEls(c, h => (h.tag === 'summary' || h.tag === 'h3' || h.tag === 'span') && rscText(h).toUpperCase().includes('EQUIP TÈCNIC')).length > 0);
            if (tecCard) {
              const tecRows = findRscEls(tecCard, el => String(el.props?.className || '').includes('py-2 px-1 border-b'));
              for (const row of tecRows) {
                const roleEl = findRscEls(row, el => String(el.props?.className || '').includes('text-[#181D50]'))[0];
                const nameEl = findRscEls(row, el => typeof el.props?.title === 'string' && !/^targeta/i.test(String(el.props.title)))[0];
                const staffName = nameEl ? decodeHtmlEntitiesServer(String(nameEl.props.title)).trim() : '';
                const role = roleEl ? decodeHtmlEntitiesServer(rscText(roleEl)).trim() : 'Cuerpo Técnico';
                if (!staffName || /^jugador\/a$/i.test(staffName)) continue;
                const staffId = `staff_${isHome ? 'l' : 'v'}_${normalizePersonKeyServer(staffName)}`;
                staff.push({ id: staffId, nombre: staffName, cargo: role, carrec: role });
                extractRscCards(row, `${staffName} (${role})`, '', staffId, isHome, cards);
              }
            }

            const canvisCard = colCards.find(c => findRscEls(c, h => (h.tag === 'summary' || h.tag === 'h3' || h.tag === 'span') && rscText(h).toUpperCase().includes('CANVIS')).length > 0);
            if (canvisCard) {
              const subRows = findRscEls(canvisCard, el => String(el.props?.className || '').includes('py-2 px-1 border-b'));
              for (const row of subRows) {
                const minM = rscText(row).match(/\((\d+)[’']\)|(\d+)[’']/);
                const titles = findRscEls(row, el => typeof el.props?.title === 'string').map(e => decodeHtmlEntitiesServer(String(e.props.title)).trim()).filter(Boolean);
                if (titles.length >= 2) {
                  substitutions.push({
                    minuto: minM ? (minM[1] || minM[2] || '0') : '0',
                    jugador_entra: titles[0],
                    jugador_sale: titles[1]
                  });
                }
              }
            }

            return { teamName, teamShield, clubId, teamCode, players, staff, cards: deduplicateRscTeamCards(cards), substitutions };
          };

          const rscLocal = parseRscTeamColumn(colHome, cHomeName || 'Local', cHomeShield, cHomeClubId, true);
          const rscAway = parseRscTeamColumn(colAway, cAwayName || 'Visitante', cAwayShield, cAwayClubId, false);
          const lName = rscLocal.teamName || cHomeName || 'Local';
          const aName = rscAway.teamName || cAwayName || 'Visitante';
          const lShield = rscLocal.teamShield || cHomeShield || formatFcfShieldUrl(lName);
          const aShield = rscAway.teamShield || cAwayShield || formatFcfShieldUrl(aName);

          const rscLocalGoals: any[] = [];
          const rscVisGoals: any[] = [];
          const rscAllGoals: any[] = [];

          const golsCard = rscCards.find(card => findRscEls(card, h => h.tag === 'h3' && rscText(h).trim().toUpperCase() === 'GOLS').length > 0);
          if (golsCard) {
            const goalRows = findRscEls(golsCard, el => String(el.props?.className || '').includes('py-2 px-1 border-b'));
            let prevH = 0;
            let prevA = 0;
            for (const row of goalRows) {
              const scoreSpan = findRscEls(row, el => el.tag === 'span' && /^\d+\s*-\s*\d+$/.test(rscText(el).trim()))[0];
              const scoreAtGoal = scoreSpan ? rscText(scoreSpan).replace(/\s+/g, ' ').trim() : '';
              const img = findRscEls(row, el => Boolean(el.props?.src))[0];
              const imgAlt = img?.props?.alt ? decodeHtmlEntitiesServer(String(img.props.alt)).trim() : '';
              const imgSrc = img?.props?.src ? decodeHtmlEntitiesServer(String(img.props.src)).trim() : '';
              const rowTxt = rscText(row);
              const minM = rowTxt.match(/\((\d+)['’]\)/);
              const minuteStr = minM ? minM[1] : '0';
              const dorsalSpan = findRscEls(row, el => String(el.props?.className || '').includes('text-[#E50011]'))[0];
              const pEl = findRscEls(row, el => Boolean(el.props?.player))[0];
              const pProp = pEl?.props?.player;
              const dorsalStr = String(pProp?.dorsal || (dorsalSpan ? rscText(dorsalSpan).trim() : '') || '').trim();
              const titleEl = findRscEls(row, el => typeof el.props?.title === 'string')[0];
              const scorerName = decodeHtmlEntitiesServer(String(pProp?.nombre || titleEl?.props?.title || '')).trim();
              const goalTeamHint = decodeHtmlEntitiesServer(String(pEl?.props?.teamName || imgAlt || '')).trim();
              if (!rscCompName && pEl?.props?.competitionName) {
                rscCompName = decodeHtmlEntitiesServer(String(pEl.props.competitionName)).trim();
              }

              if (!scorerName && !scoreAtGoal) continue;

              let isHomeGoal: boolean | null = null;
              if (scoreAtGoal) {
                const sp = scoreAtGoal.match(/(\d+)\s*-\s*(\d+)/);
                if (sp) {
                  const curH = parseInt(sp[1], 10);
                  const curA = parseInt(sp[2], 10);
                  if (curH > prevH && curA === prevA) isHomeGoal = true;
                  else if (curA > prevA && curH === prevH) isHomeGoal = false;
                  prevH = curH;
                  prevA = curA;
                }
              }
              if (isHomeGoal === null) {
                const hintNorm = normalizeTeamText(goalTeamHint || imgAlt);
                const locNorm = normalizeTeamText(lName);
                const visNorm = normalizeTeamText(aName);
                if (hintNorm && locNorm && (hintNorm === locNorm || locNorm.includes(hintNorm) || hintNorm.includes(locNorm))) {
                  isHomeGoal = true;
                } else if (hintNorm && visNorm && (hintNorm === visNorm || visNorm.includes(hintNorm) || hintNorm.includes(visNorm))) {
                  isHomeGoal = false;
                } else if (imgSrc && lShield && lShield.includes(imgSrc.split('/').pop() || '___')) {
                  isHomeGoal = true;
                } else {
                  isHomeGoal = false;
                }
              }

              const circles = findRscEls(row, el => el.tag === 'circle');
              const fills = circles.map(c => String(c.props?.fill || ''));
              let tipoGol = '100';
              let tipoLabel = 'Gol';
              if (fills.includes('#82E4FF')) {
                tipoGol = '102';
                tipoLabel = 'Penalti';
              } else if (fills.includes('#F30000')) {
                tipoGol = '101';
                tipoLabel = 'Propia puerta';
              }

              const scorerKey = normalizePersonKeyServer(scorerName);
              const rosterSearch = isHomeGoal ? rscLocal.players : rscAway.players;
              const matchedP =
                rosterSearch.find(p => normalizePersonKeyServer(p.nombre) === scorerKey) ||
                (dorsalStr ? rosterSearch.find(p => String(p.dorsal) === dorsalStr) : undefined) ||
                rscPlayersByKey.get(`any|${scorerKey}|${dorsalStr}`) ||
                rscPlayersByKey.get(`any|${scorerKey}`);

              const goalObj = {
                minuto: minuteStr,
                minut: minuteStr,
                id_jugador: pProp?.id ? String(pProp.id) : (matchedP?.id ? String(matchedP.id) : ''),
                jugador: scorerName,
                nombre_jugador: scorerName,
                dorsal: dorsalStr || matchedP?.dorsal || '',
                equipo: isHomeGoal ? 'local' : 'visitante',
                team: isHomeGoal ? 'home' : 'away',
                resultado: scoreAtGoal,
                tipo_gol: tipoGol,
                tipo: tipoLabel
              };
              rscAllGoals.push(goalObj);
              if (isHomeGoal) rscLocalGoals.push(goalObj);
              else rscVisGoals.push(goalObj);
            }
          }

          const rscHasScores = hScoreVal !== null && aScoreVal !== null;
          const rscFinished = rscHasScores || /finalitzat|tancad|jugat/i.test(sBadge);
          const rscSeason = rscMatchUrl
            ? (rscMatchUrl.match(/\/partit\/(20\d{2}-20\d{2})\//)?.[1] || '')
            : '';
          const rscTempLabel = rscSeason || (rscTemporada ? resolveFcfTemporadaId(rscTemporada).seasonYear : '2026-2027');
          const rscEstadoLabel = sBadge || (rscFinished ? 'FINALIZADO' : 'PROGRAMADO');
          const rscOfficialUrl = rscMatchUrl
            ? `https://www.fcf.cat/ca${rscMatchUrl}`
            : (resolvedCodActa ? `https://www.fcf.cat/ca/competicio/acta/${encodeURIComponent(String(resolvedCodActa))}` : undefined);

          return {
            success: true,
            data: {
              acta: {
                CODACTA: resolvedCodActa,
                FECHA: rscDateIso,
                HORA: rscTimeStr,
                COMIENZO1: rscDateIso && rscTimeStr ? `${rscDateIso} ${rscTimeStr}:00` : rscDateIso,
                CAMPO: rscVenueStr,
                COMPETICION: rscCompName,
                GRUPO: rscGroupName,
                CODGRUPO: rscCodGrupo || '',
                CODTEMPORADA: rscTemporada || '22',
                TEMPORADA: rscTempLabel,
                JORNADA: rscJornadaStr || (rscCodGrupo === '0' ? '0' : '1'),
                ESTADO: rscFinished ? '1' : '0',
                ESTADO_TEXTO: rscEstadoLabel,
                CERRADA: rscFinished ? '1' : '0',
                GOLES_CASA: hScoreVal !== null ? String(hScoreVal) : undefined,
                GOLES_FUERA: aScoreVal !== null ? String(aScoreVal) : undefined,
                MATCH_URL: rscMatchUrl || undefined
              },
              FECHA: rscDateIso,
              HORA: rscTimeStr,
              COMIENZO1: rscDateIso && rscTimeStr ? `${rscDateIso} ${rscTimeStr}:00` : rscDateIso,
              CAMPO: rscVenueStr,
              COMPETICION: rscCompName,
              nombre_competicion: rscCompName,
              nombre_grupo: rscGroupName,
              temporada: rscTempLabel,
              ESTADO: rscEstadoLabel,
              CODGRUPO: rscCodGrupo || '',
              JORNADA: rscJornadaStr || (rscCodGrupo === '0' ? '0' : '1'),
              GOLES_CASA: hScoreVal !== null ? String(hScoreVal) : undefined,
              GOLES_FUERA: aScoreVal !== null ? String(aScoreVal) : undefined,
              goles_local: hScoreVal !== null ? hScoreVal : undefined,
              goles_visitante: aScoreVal !== null ? aScoreVal : undefined,
              MATCH_URL: rscMatchUrl || undefined,
              officialActaUrl: rscOfficialUrl,
              CODEQUIPO_CASA: rscLocal.teamCode || undefined,
              CODEQUIPO_FUERA: rscAway.teamCode || undefined,
              CODCLUB_CASA: rscLocal.clubId || undefined,
              CODCLUB_FUERA: rscAway.clubId || undefined,
              equipo_local: {
                CODEQUIPO: rscLocal.teamCode || undefined,
                CODCLUB: rscLocal.clubId || undefined,
                NOMBRE_EQUIPO: lName,
                nombre: lName,
                escudo: lShield,
                GOLES: hScoreVal !== null ? hScoreVal : undefined,
                jugadores: rscLocal.players
              },
              equipo_visitante: {
                CODEQUIPO: rscAway.teamCode || undefined,
                CODCLUB: rscAway.clubId || undefined,
                NOMBRE_EQUIPO: aName,
                nombre: aName,
                escudo: aShield,
                GOLES: aScoreVal !== null ? aScoreVal : undefined,
                jugadores: rscAway.players
              },
              jugadores_equipo_local: rscLocal.players,
              jugadores_equipo_visitante: rscAway.players,
              jugadores: [...rscLocal.players, ...rscAway.players],
              tecnicos_equipo_local: rscLocal.staff,
              tecnicos_equipo_visitante: rscAway.staff,
              goles_equipo_local: rscLocalGoals,
              goles_equipo_visitante: rscVisGoals,
              goles: rscAllGoals,
              tarjetas_equipo_local: rscLocal.cards,
              tarjetas_equipo_visitante: rscAway.cards,
              tarjetas: [...rscLocal.cards, ...rscAway.cards],
              arbitros: rscArbitros,
              sustituciones_equipo_local: rscLocal.substitutions,
              sustituciones_equipo_visitante: rscAway.substitutions,
              _parserVersion: 3
            }
          };
        }
      }
    }

    // 3. Extract Header Metadata (COMPETICIÓ, TEMPORADA, DATA, HORARI, ESTADI)
    const headerText = stripTagsServer(headerHtml);
    let compName = rscCompetitionName;
    let groupName = '';
    let jornadaStr = '';
    const compHeaderMatch = headerText.match(/COMPETICI[ÓO]\s*\/\s*(.+?)\s*\/\s*([^/]+?)\s*\/\s*Jornada\s*(\d+)/i);
    if (compHeaderMatch) {
      if (!compName) compName = compHeaderMatch[1].trim();
      groupName = compHeaderMatch[2].trim();
      jornadaStr = compHeaderMatch[3].trim();
    } else {
      const jMatch = headerText.match(/Jornada\s*(\d+)/i) || (rscMatchUrl ? rscMatchUrl.match(/jornada-(\d+)/i) : null);
      if (jMatch) jornadaStr = jMatch[1];
    }

    let dateIso = '';
    const dateDotMatch = headerText.match(/(?:DATA|FECHA)\s*:\s*(\d{1,2})[\.\/-](\d{1,2})[\.\/-](\d{4})/i);
    if (dateDotMatch) {
      dateIso = `${dateDotMatch[3]}-${dateDotMatch[2].padStart(2, '0')}-${dateDotMatch[1].padStart(2, '0')}`;
    }
    let timeStr = '';
    const timeHMatch = headerText.match(/(?:HORARI|HORA)\s*:\s*(\d{1,2})[\.:](\d{2})\s*h?/i);
    if (timeHMatch) {
      timeStr = `${timeHMatch[1].padStart(2, '0')}:${timeHMatch[2]}`;
    }
    let venueStr = '';
    const campAnchorMatch = headerHtml.match(/<a[^>]*href="[^"]*\/camps\/[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
    if (campAnchorMatch) {
      const cleaned = decodeHtmlEntitiesServer(stripTagsServer(campAnchorMatch[1] || ''))
        .replace(/^\s*(?:estadi|camp|pavell[óo]|pabell[óo]n)\s*:\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned && cleaned.length >= 3) venueStr = cleaned;
    }
    if (!venueStr) {
      const estadiMatch = headerText.match(/(?:ESTADI|CAMPO|PAVELL[ÓO]|PABELL[ÓO]N)\s*:\s*(.+)$/i);
      if (estadiMatch) {
        venueStr = estadiMatch[1].trim();
      }
    }

    // 4. Split Desktop Grid into [Col 1: Local, Col 2: Center, Col 3: Visitor]
    const colSplitParts = desktopHtml.split(/<div class="col-span-4 flex flex-col gap-5[^"]*">/);
    const colHomeHtml = colSplitParts[1] || '';
    const colCenterHtml = colSplitParts[2] || '';
    const colAwayHtml = colSplitParts[3] || '';

    // 5. Parse Center Scoreboard, Referees, and Goals
    let centerHomeName = '';
    let centerAwayName = '';
    let centerHomeShield = '';
    let centerAwayShield = '';
    let homeScoreVal: number | null = null;
    let awayScoreVal: number | null = null;
    let statusBadge = '';

    const arbHeaderIdx = colCenterHtml.indexOf('ÀRBITRES');
    const scoreboardHtml = arbHeaderIdx !== -1 ? colCenterHtml.slice(0, arbHeaderIdx) : colCenterHtml;

    const sbTeamMatches = [...scoreboardHtml.matchAll(/<a[^>]*href="\/ca\/clubs\/[^"]+"[^>]*>[\s\S]*?<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*>[\s\S]*?<\/a>/g)];
    if (sbTeamMatches.length >= 1) {
      centerHomeName = decodeHtmlEntitiesServer(sbTeamMatches[0][1] || '').trim();
      centerHomeShield = formatFcfShieldUrl(decodeHtmlEntitiesServer(sbTeamMatches[0][2] || '').trim());
    }
    if (sbTeamMatches.length >= 2) {
      centerAwayName = decodeHtmlEntitiesServer(sbTeamMatches[1][1] || '').trim();
      centerAwayShield = formatFcfShieldUrl(decodeHtmlEntitiesServer(sbTeamMatches[1][2] || '').trim());
    }

    const bigScores = [...scoreboardHtml.matchAll(/<span[^>]*leading-none tracking-tight[^>]*>(\d+)<\/span>/g)].map(m => parseInt(m[1], 10));
    if (bigScores.length >= 2) {
      homeScoreVal = bigScores[0];
      awayScoreVal = bigScores[1];
    }

    const statusBadgeMatch = scoreboardHtml.match(/uppercase tracking-wider bg-\[#181D50\][^>]*>([^<]+)<\/div>/i);
    if (statusBadgeMatch) {
      statusBadge = decodeHtmlEntitiesServer(statusBadgeMatch[1]).trim();
    }

    // Referees
    const arbitros: Array<{ nombre: string; nombre_arbitro: string; cargo: string; rol: string; delegacion: string }> = [];
    const golsHeaderIdx = colCenterHtml.indexOf('>GOLS<');
    if (arbHeaderIdx !== -1) {
      const arbSlice = colCenterHtml.slice(arbHeaderIdx, golsHeaderIdx !== -1 ? golsHeaderIdx : colCenterHtml.length);
      const arbRows = arbSlice.split(/<div class="py-2\.5 px-1 border-b/);
      for (let i = 1; i < arbRows.length; i++) {
        const row = arbRows[i];
        const nameMatch = row.match(/<span class="truncate block w-full min-w-0">([\s\S]*?)<\/span>/);
        const roleMatch = row.match(/<span[^>]*normal-case[^>]*>([\s\S]*?)<\/span>/);
        const delMatch = row.match(/<span[^>]*bg-gray-200\/80[^>]*>([\s\S]*?)<\/span>/);
        const rawName = nameMatch ? stripTagsServer(nameMatch[1]).replace(/\s*,\s*/g, ', ') : '';
        if (!rawName) continue;
        const rawRole = roleMatch ? stripTagsServer(roleMatch[1]).replace(/^[(\s]+|[)\s]+$/g, '') : 'Principal';
        const rawDel = delMatch ? stripTagsServer(delMatch[1]) : '';
        arbitros.push({
          nombre: rawName,
          nombre_arbitro: rawName,
          cargo: rawRole,
          rol: rawRole,
          delegacion: rawDel
        });
      }
    }

    // 6. Parse Team Columns (Lineups, Technical Staff, Cards, Substitutions)
    const parseTeamColumn = (colHtml: string, fallbackName: string, fallbackShield: string, isHome: boolean) => {
      let teamName = fallbackName;
      let teamShield = fallbackShield;
      let clubSlug = '';
      let teamSlug = '';

      const teamHeaderMatch = colHtml.match(/<a[^>]*href="\/ca\/clubs\/([^/"?]+)\/categories\/([^/"?]+)"[^>]*>([\s\S]*?)<\/a>/);
      if (teamHeaderMatch) {
        clubSlug = teamHeaderMatch[1];
        teamSlug = teamHeaderMatch[2];
        const titleM = teamHeaderMatch[3].match(/title="([^"]+)"/);
        const altM = teamHeaderMatch[3].match(/alt="([^"]+)"/);
        const srcM = teamHeaderMatch[3].match(/src="([^"]+)"/);
        if (titleM && titleM[1]) teamName = decodeHtmlEntitiesServer(titleM[1]).trim();
        else if (altM && altM[1]) teamName = decodeHtmlEntitiesServer(altM[1]).trim();
        if (srcM && srcM[1]) teamShield = formatFcfShieldUrl(decodeHtmlEntitiesServer(srcM[1]).trim());
      }

      const titIdx = colHtml.indexOf('>TITULARS<');
      const supIdx = colHtml.indexOf('>SUPLENTS<');
      const tecIdx = colHtml.indexOf('>EQUIP TÈCNIC<');
      const canvisIdx = colHtml.indexOf('>CANVIS<');

      const getSectionBounds = (startIdx: number, candidates: number[]) => {
        if (startIdx === -1) return '';
        const nextOffsets = candidates.filter(idx => idx > startIdx);
        const endIdx = nextOffsets.length > 0 ? Math.min(...nextOffsets) : colHtml.length;
        return colHtml.slice(startIdx, endIdx);
      };

      const titHtml = getSectionBounds(titIdx, [supIdx, tecIdx, canvisIdx]);
      const supHtml = getSectionBounds(supIdx, [tecIdx, canvisIdx]);
      const tecHtml = getSectionBounds(tecIdx, [canvisIdx]);
      const canvisHtml = getSectionBounds(canvisIdx, []);

      const teamNorm = normalizeTeamText(teamName);
      const players: any[] = [];
      const cards: any[] = [];
      const seenPlayerKeys = new Set<string>();

      const extractCardsFromRow = (rowHtml: string, personName: string, personDorsal: string, personId: string) => {
        const cardMatches = [...rowHtml.matchAll(/<span[^>]*text-\[11px\][^>]*>(\d+)[’']<\/span>\s*<div[^>]*class="([^"]*)"[^>]*title="([^"]*)"/g)];
        let yellowCountInRow = 0;
        for (const cm of cardMatches) {
          const minute = cm[1] || '0';
          const cls = cm[2] || '';
          const title = decodeHtmlEntitiesServer(cm[3] || '');
          const isRed = cls.includes('#F30000') || /vermella|roja|red|doble/i.test(title);
          if (!isRed) yellowCountInRow++;
          const isDoubleYellow = isRed && (/doble/i.test(title) || yellowCountInRow >= 2);
          cards.push({
            minuto: minute,
            minut: minute,
            id_jugador: personId || '',
            id: personId || '',
            dorsal: personDorsal,
            nombre_jugador: personName,
            jugador: personName,
            playerName: personName,
            nombre: personName,
            equipo: isHome ? 'local' : 'visitante',
            team: isHome ? 'home' : 'away',
            tipo_tarjeta: isDoubleYellow ? '102' : (isRed ? '101' : '0'),
            segunda_amarilla: isDoubleYellow ? '1' : '0',
            cardType: isRed ? 'RED' : 'YELLOW',
            tarjeta: isDoubleYellow ? 'Doble amarilla / Roja' : (isRed ? 'Targeta vermella' : 'Targeta groga'),
            motivo: title
          });
        }
      };

      const parsePlayerRows = (sectionHtml: string, isStarter: boolean) => {
        if (!sectionHtml) return;
        const rows = sectionHtml.split(/<div class="py-2 px-1 border-b/);
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          const dorsalMatch = row.match(/<span class="w-5[^>]*>(\d+)<\/span>/);
          const dorsal = dorsalMatch ? dorsalMatch[1].trim() : '';

          // Extract name from title="..." skipping "Capità" and "Targeta..."
          const titleMatches = [...row.matchAll(/title="([^"]+)"/g)].map(m => decodeHtmlEntitiesServer(m[1]).trim());
          const rawPlayerName = titleMatches.find(t => t && !/^capit[àa]$/i.test(t) && !/^targeta/i.test(t)) || '';
          if (!rawPlayerName) continue;

          const isCaptain = /title="Capit[àa]"/i.test(row);
          const nKey = normalizePersonKeyServer(rawPlayerName);
          const rscPlayer =
            rscPlayersByKey.get(`${teamNorm}|${nKey}|${dorsal}`) ||
            rscPlayersByKey.get(`${teamNorm}|${nKey}`) ||
            rscPlayersByKey.get(`any|${nKey}|${dorsal}`) ||
            rscPlayersByKey.get(`any|${nKey}`) ||
            (dorsal ? rscPlayersByKey.get(`${teamNorm}|d_${dorsal}`) : undefined);

          const resolvedId = rscPlayer?.id ? String(rscPlayer.id) : `${isHome ? 'l' : 'v'}_${dorsal || nKey}`;
          const isGk = Boolean(rscPlayer && (rscPlayer.portero === 1 || rscPlayer.portero === '1'));
          const dedupKey = `${resolvedId}_${nKey}`;

          if (!seenPlayerKeys.has(dedupKey)) {
            seenPlayerKeys.add(dedupKey);
            players.push({
              id: resolvedId,
              id_jugador: rscPlayer?.id ? String(rscPlayer.id) : undefined,
              codjugador: rscPlayer?.id ? String(rscPlayer.id) : undefined,
              nombre: rawPlayerName,
              dorsal,
              titular: isStarter ? 1 : 0,
              capitan: isCaptain || rscPlayer?.capitan === '1' || rscPlayer?.capitan === 1 ? 1 : 0,
              portero: isGk ? 1 : 0,
              posicion: isGk ? 'Porter' : 'Jugador'
            });
          }

          extractCardsFromRow(row, rawPlayerName, dorsal, resolvedId);
        }
      };

      parsePlayerRows(titHtml, true);
      parsePlayerRows(supHtml, false);

      // Fallback to RSC players if HTML row split matched nothing
      if (players.length === 0 && rscPlayersByTeam.has(teamNorm)) {
        for (const rp of rscPlayersByTeam.get(teamNorm)!) {
          players.push({
            id: String(rp.id),
            id_jugador: String(rp.id),
            codjugador: String(rp.id),
            nombre: decodeHtmlEntitiesServer(rp.nombre || '').trim(),
            dorsal: String(rp.dorsal || ''),
            titular: rp.titular === '1' || rp.titular === 1 ? 1 : 0,
            capitan: rp.capitan === '1' || rp.capitan === 1 ? 1 : 0,
            portero: rp.portero === 1 || rp.portero === '1' ? 1 : 0,
            posicion: rp.portero === 1 || rp.portero === '1' ? 'Porter' : 'Jugador'
          });
        }
      }

      // Technical Staff
      const staff: any[] = [];
      if (tecHtml) {
        const tecRows = tecHtml.split(/<div class="py-2 px-1 border-b/);
        for (let i = 1; i < tecRows.length; i++) {
          const row = tecRows[i];
          const roleMatch = row.match(/<span class="text-\[#181D50\][^>]*>([\s\S]*?)<\/span>/);
          const titleMatches = [...row.matchAll(/title="([^"]+)"/g)].map(m => decodeHtmlEntitiesServer(m[1]).trim());
          const staffName = titleMatches.find(t => t && !/^targeta/i.test(t)) || '';
          const role = roleMatch ? stripTagsServer(roleMatch[1]) : 'Cuerpo Técnico';
          if (!staffName || /^jugador\/a$/i.test(staffName)) continue;
          const staffId = `staff_${isHome ? 'l' : 'v'}_${normalizePersonKeyServer(staffName)}`;
          staff.push({
            id: staffId,
            nombre: staffName,
            cargo: role,
            carrec: role
          });
          extractCardsFromRow(row, `${staffName} (${role})`, '', staffId);
        }
      }

      // Substitutions (CANVIS - mainly football 11v11)
      const substitutions: any[] = [];
      if (canvisHtml) {
        const subRows = canvisHtml.split(/<div class="py-2 px-1 border-b/);
        for (let i = 1; i < subRows.length; i++) {
          const row = subRows[i];
          const minM = row.match(/\((\d+)[’']\)|(\d+)[’']/);
          const titles = [...row.matchAll(/title="([^"]+)"/g)].map(m => decodeHtmlEntitiesServer(m[1]).trim()).filter(Boolean);
          if (titles.length >= 2) {
            substitutions.push({
              minuto: minM ? (minM[1] || minM[2] || '0') : '0',
              jugador_entra: titles[0],
              jugador_sale: titles[1]
            });
          }
        }
      }

      const seenCards = new Set<string>();
      const dedupedHtmlCards = cards.filter(c => {
        if (!c) return false;
        const min = String(c.minuto || c.minut || '0');
        const idKey = String(c.id_jugador || c.id || '').trim() || normalizePersonKeyServer(String(c.nombre_jugador || c.jugador || '').replace(/\s*\([^)]*\)\s*$/, ''));
        const isRed = c.cardType === 'RED' || c.tipo_tarjeta === '101' || c.tipo_tarjeta === '102' || c.segunda_amarilla === '1';
        const dedupKey = `${min}_${idKey}_${isRed ? 'r' : 'y'}`;
        if (seenCards.has(dedupKey)) return false;
        seenCards.add(dedupKey);
        return true;
      });

      return { teamName, teamShield, clubSlug, teamSlug, players, staff, cards: dedupedHtmlCards, substitutions };
    };

    const localParsed = parseTeamColumn(colHomeHtml, centerHomeName || 'Local', centerHomeShield, true);
    const awayParsed = parseTeamColumn(colAwayHtml, centerAwayName || 'Visitante', centerAwayShield, false);

    const localTeamName = localParsed.teamName || centerHomeName || 'Local';
    const awayTeamName = awayParsed.teamName || centerAwayName || 'Visitante';
    const localShield = localParsed.teamShield || centerHomeShield || formatFcfShieldUrl(localTeamName);
    const awayShield = awayParsed.teamShield || centerAwayShield || formatFcfShieldUrl(awayTeamName);

    // 7. Parse Center Goals Section
    const localGoals: any[] = [];
    const visGoals: any[] = [];
    const allGoals: any[] = [];

    if (golsHeaderIdx !== -1) {
      const golsSlice = colCenterHtml.slice(golsHeaderIdx);
      const goalRows = golsSlice.split(/<div class="py-2 px-1 border-b/);
      let prevHomeScore = 0;
      let prevAwayScore = 0;

      for (let i = 1; i < goalRows.length; i++) {
        const row = goalRows[i];
        const scoreMatch = row.match(/<span[^>]*>(\d+\s*-\s*\d+)<\/span>/);
        const imgAltM = row.match(/<img[^>]*alt="([^"]*)"[^>]*>/);
        const imgSrcM = row.match(/<img[^>]*src="([^"]*)"[^>]*>/);
        const cleanRowForMin = decodeHtmlEntitiesServer(row);
        const minMatch = cleanRowForMin.match(/\((\d+)['’]\)/);
        const dorsalMatch = row.match(/<span class="text-\[#E50011\][^>]*>(\d+)<\/span>/);
        const scorerMatch = row.match(/title="([^"]+)"/);

        const scorerName = scorerMatch ? decodeHtmlEntitiesServer(scorerMatch[1]).trim() : '';
        const minuteStr = minMatch ? minMatch[1] : '0';
        const dorsalStr = dorsalMatch ? dorsalMatch[1].trim() : '';
        const scoreAtGoal = scoreMatch ? scoreMatch[1].replace(/\s+/g, ' ').trim() : '';
        const imgAlt = imgAltM ? decodeHtmlEntitiesServer(imgAltM[1]).trim() : '';
        const imgSrc = imgSrcM ? decodeHtmlEntitiesServer(imgSrcM[1]).trim() : '';

        if (!scorerName && !scoreAtGoal) continue;

        // Determine team using exact score progression first, then shield name/URL match
        let isHomeGoal: boolean | null = null;
        if (scoreAtGoal) {
          const sp = scoreAtGoal.match(/(\d+)\s*-\s*(\d+)/);
          if (sp) {
            const curH = parseInt(sp[1], 10);
            const curA = parseInt(sp[2], 10);
            if (curH > prevHomeScore && curA === prevAwayScore) isHomeGoal = true;
            else if (curA > prevAwayScore && curH === prevHomeScore) isHomeGoal = false;
            prevHomeScore = curH;
            prevAwayScore = curA;
          }
        }
        if (isHomeGoal === null) {
          const altNorm = normalizeTeamText(imgAlt);
          const locNorm = normalizeTeamText(localTeamName);
          const visNorm = normalizeTeamText(awayTeamName);
          if (altNorm && locNorm && (altNorm === locNorm || locNorm.includes(altNorm) || altNorm.includes(locNorm))) {
            isHomeGoal = true;
          } else if (altNorm && visNorm && (altNorm === visNorm || visNorm.includes(altNorm) || altNorm.includes(visNorm))) {
            isHomeGoal = false;
          } else if (imgSrc && localShield && localShield.includes(imgSrc.split('/').pop() || '___')) {
            isHomeGoal = true;
          } else {
            isHomeGoal = false;
          }
        }

        // Goal SVG ball icon color: #82E4FF = penalty, #F30000 = own goal, #00FF73 = normal
        // Scope check to the SVG element only (row wrapper uses hover:text-[#F30000] on every goal)
        const svgSliceMatch = row.match(/<svg[\s\S]*?<\/svg>/i);
        const svgMarkup = svgSliceMatch ? svgSliceMatch[0] : '';
        let tipoGol = '100';
        let tipoLabel = 'Gol';
        if (svgMarkup.includes('#82E4FF')) {
          tipoGol = '102';
          tipoLabel = 'Penalti';
        } else if (svgMarkup.includes('#F30000')) {
          tipoGol = '101';
          tipoLabel = 'Propia puerta';
        }

        // Resolve scorer ID from roster / RSC
        const scorerKey = normalizePersonKeyServer(scorerName);
        const rosterToSearch = isHomeGoal ? localParsed.players : awayParsed.players;
        const matchedRosterPlayer =
          rosterToSearch.find(p => normalizePersonKeyServer(p.nombre) === scorerKey) ||
          (dorsalStr ? rosterToSearch.find(p => String(p.dorsal) === dorsalStr) : undefined) ||
          rscPlayersByKey.get(`any|${scorerKey}|${dorsalStr}`) ||
          rscPlayersByKey.get(`any|${scorerKey}`);

        const goalObj = {
          minuto: minuteStr,
          minut: minuteStr,
          id_jugador: matchedRosterPlayer?.id ? String(matchedRosterPlayer.id) : '',
          jugador: scorerName,
          nombre_jugador: scorerName,
          dorsal: dorsalStr || matchedRosterPlayer?.dorsal || '',
          equipo: isHomeGoal ? 'local' : 'visitante',
          team: isHomeGoal ? 'home' : 'away',
          resultado: scoreAtGoal,
          tipo_gol: tipoGol,
          tipo: tipoLabel
        };

        allGoals.push(goalObj);
        if (isHomeGoal) localGoals.push(goalObj);
        else visGoals.push(goalObj);
      }
    }

    const allCards = [...localParsed.cards, ...awayParsed.cards];
    const hasScores = homeScoreVal !== null && awayScoreVal !== null;
    const isFinished = hasScores || /finalitzat|tancad|jugat/i.test(statusBadge);
    const officialUrl = rscMatchUrl ? `https://www.fcf.cat/ca${rscMatchUrl}` : undefined;

    const seasonFromUrl = rscMatchUrl ? (rscMatchUrl.match(/\/partit\/(20\d{2}-20\d{2})\//)?.[1] || '') : '';
    const temporadaLabel = seasonFromUrl || (rscTemporada ? resolveFcfTemporadaId(rscTemporada).seasonYear : '2026-2027');
    const estadoLabel = statusBadge || (isFinished ? 'FINALIZADO' : 'PROGRAMADO');

    return {
      success: true,
      data: {
        acta: {
          CODACTA: resolvedCodActa,
          FECHA: dateIso,
          HORA: timeStr,
          COMIENZO1: dateIso && timeStr ? `${dateIso} ${timeStr}:00` : dateIso,
          CAMPO: venueStr,
          COMPETICION: compName,
          GRUPO: groupName,
          CODGRUPO: rscCodGrupo || '',
          CODTEMPORADA: rscTemporada || '22',
          TEMPORADA: temporadaLabel,
          JORNADA: jornadaStr || '1',
          ESTADO: isFinished ? '1' : '0',
          ESTADO_TEXTO: estadoLabel,
          CERRADA: isFinished ? '1' : '0',
          GOLES_CASA: homeScoreVal !== null ? String(homeScoreVal) : undefined,
          GOLES_FUERA: awayScoreVal !== null ? String(awayScoreVal) : undefined,
          MATCH_URL: rscMatchUrl || undefined
        },
        FECHA: dateIso,
        HORA: timeStr,
        COMIENZO1: dateIso && timeStr ? `${dateIso} ${timeStr}:00` : dateIso,
        CAMPO: venueStr,
        COMPETICION: compName,
        nombre_competicion: compName,
        nombre_grupo: groupName,
        temporada: temporadaLabel,
        ESTADO: estadoLabel,
        CODGRUPO: rscCodGrupo || '',
        JORNADA: jornadaStr || '1',
        GOLES_CASA: homeScoreVal !== null ? String(homeScoreVal) : undefined,
        GOLES_FUERA: awayScoreVal !== null ? String(awayScoreVal) : undefined,
        goles_local: homeScoreVal !== null ? homeScoreVal : undefined,
        goles_visitante: awayScoreVal !== null ? awayScoreVal : undefined,
        MATCH_URL: rscMatchUrl || undefined,
        officialActaUrl: officialUrl,
        CODEQUIPO_CASA: /^\d+$/.test(localParsed.teamSlug) ? localParsed.teamSlug : undefined,
        CODEQUIPO_FUERA: /^\d+$/.test(awayParsed.teamSlug) ? awayParsed.teamSlug : undefined,
        CODCLUB_CASA: /^\d+$/.test(localParsed.clubSlug) ? localParsed.clubSlug : undefined,
        CODCLUB_FUERA: /^\d+$/.test(awayParsed.clubSlug) ? awayParsed.clubSlug : undefined,
        equipo_local: {
          CODEQUIPO: /^\d+$/.test(localParsed.teamSlug) ? localParsed.teamSlug : undefined,
          CODCLUB: /^\d+$/.test(localParsed.clubSlug) ? localParsed.clubSlug : undefined,
          NOMBRE_EQUIPO: localTeamName,
          nombre: localTeamName,
          escudo: localShield,
          GOLES: homeScoreVal !== null ? homeScoreVal : undefined,
          jugadores: localParsed.players
        },
        equipo_visitante: {
          CODEQUIPO: /^\d+$/.test(awayParsed.teamSlug) ? awayParsed.teamSlug : undefined,
          CODCLUB: /^\d+$/.test(awayParsed.clubSlug) ? awayParsed.clubSlug : undefined,
          NOMBRE_EQUIPO: awayTeamName,
          nombre: awayTeamName,
          escudo: awayShield,
          GOLES: awayScoreVal !== null ? awayScoreVal : undefined,
          jugadores: awayParsed.players
        },
        jugadores_equipo_local: localParsed.players,
        jugadores_equipo_visitante: awayParsed.players,
        jugadores: [...localParsed.players, ...awayParsed.players],
        tecnicos_equipo_local: localParsed.staff,
        tecnicos_equipo_visitante: awayParsed.staff,
        goles_equipo_local: localGoals,
        goles_equipo_visitante: visGoals,
        goles: allGoals,
        tarjetas_equipo_local: localParsed.cards,
        tarjetas_equipo_visitante: awayParsed.cards,
        tarjetas: allCards,
        arbitros,
        sustituciones_equipo_local: localParsed.substitutions,
        sustituciones_equipo_visitante: awayParsed.substitutions,
        _parserVersion: 3
      }
    };
  }

  return { parseFcfPartitHtmlToActa };
}
