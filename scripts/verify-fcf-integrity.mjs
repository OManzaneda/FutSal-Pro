/**
 * Verificación rápida de regresión para EFS Ripoll (2026-2027, temporadaId=22).
 * Uso: node scripts/verify-fcf-integrity.mjs [http://127.0.0.1:3000]
 */
const BASE_URL = process.argv[2] || 'http://127.0.0.1:3000';
const SEASON = '2026-2027';
const TEMPORADA_ID = '22';
const CLUB_ID = '15788';

const EXPECTED_TEAMS = [
  { codequipo: '52338694', label: 'Senior A', cat: 'Senior', fem: false, letter: 'A', grupId: '58367235' },
  { codequipo: '48441225', label: 'Juvenil A', cat: 'Juvenil', fem: false, letter: 'A', grupId: '58162618' },
  { codequipo: '48440993', label: 'Cadet A', cat: 'Cadete', fem: false, letter: 'A', grupId: '58162651' },
  { codequipo: '48441102', label: 'Cadet B', cat: 'Cadete', fem: false, letter: 'B', grupId: '58162660' },
  { codequipo: '48440825', label: 'Infantil A', cat: 'Infantil', fem: false, letter: 'A', grupId: '59839295' },
  { codequipo: '42204408', label: 'Benjamí A', cat: 'Benjamín', fem: false, letter: 'A', grupId: '59833843' },
  { codequipo: '58235320', label: 'Sènior Femení A', cat: 'Senior Femenino', fem: true, letter: 'A', grupId: '58162802' },
  { codequipo: '54324548', label: 'Infantil Femení A', cat: 'Infantil Femenino', fem: true, letter: 'A', grupId: '58162817' },
  { codequipo: '48440031', label: 'Aleví A', cat: 'Alevín', fem: false, letter: 'A', grupId: null }
];

async function run() {
  let failures = 0;
  const warnings = [];

  // 1. Auditoría del club
  const clubRes = await fetch(`${BASE_URL}/api/fcf/club/${CLUB_ID}?season=${SEASON}&temporadaId=${TEMPORADA_ID}`);
  if (!clubRes.ok) {
    console.error(`FAIL club audit HTTP ${clubRes.status}`);
    process.exit(1);
  }
  const clubJson = await clubRes.json();
  const clubTeams = clubJson.data?.teams || [];
  console.log(`Club ${CLUB_ID}: ${clubTeams.length} equipos detectados`);

  const seenClubCodes = new Set();
  for (const exp of EXPECTED_TEAMS) {
    const matches = clubTeams.filter(t => String(t.codequipo || '') === exp.codequipo);
    if (matches.length !== 1) {
      console.error(`FAIL club team ${exp.label} (${exp.codequipo}): encontrados=${matches.length}`);
      failures++;
      continue;
    }
    const t = matches[0];
    seenClubCodes.add(exp.codequipo);
    const ltr = String(t.letra_equipo || t.letra || t.letter || '').toUpperCase().trim();
    const femOk = Boolean(t.isFemenino) === exp.fem;
    const ltrOk = ltr === exp.letter;
    if (!femOk || !ltrOk) {
      console.error(`FAIL club team ${exp.label}: fem=${t.isFemenino} (esp ${exp.fem}), letter=${ltr} (esp ${exp.letter})`);
      failures++;
    } else {
      console.log(`OK   club team ${exp.label} (${exp.codequipo}) | fem=${t.isFemenino} | L=${ltr} | players=${t.playersCount ?? (t.players || []).length}`);
    }
    if (exp.grupId) {
      const grp = (t.realGroups || []).find(g => String(g.grupId) === exp.grupId);
      if (!grp) {
        console.error(`FAIL club team ${exp.label}: falta grupo ${exp.grupId}`);
        failures++;
      } else {
        const tmCount = t.matchesCount ?? (t.matches || []).length;
        if (grp.matchesCount != null && tmCount !== grp.matchesCount) {
          warnings.push(`${exp.label}: ficha=${tmCount} partidos vs grupo=${grp.matchesCount}`);
        }
        if (String(grp.competicioId || grp.compId || '') === String(grp.grupId)) {
          warnings.push(`${exp.label}: compId coincide con grupId (${grp.grupId})`);
        }
      }
    } else if ((t.realGroups || []).length === 0) {
      warnings.push(`${exp.label} (${exp.codequipo}): sin liga asignada todavía`);
    }
  }

  // 2. Comprobación de los 8 grupos oficiales (sin mezcla de categorías, género ni Cadet A/B)
  const expectedRipollByGroup = new Map(EXPECTED_TEAMS.filter(e => e.grupId).map(e => [e.grupId, e]));
  const assignedRipollAcrossGroups = new Map();

  for (const [grupId, exp] of expectedRipollByGroup.entries()) {
    const r = await fetch(`${BASE_URL}/api/fcf/live/group-full?grupId=${grupId}&temporadaId=${TEMPORADA_ID}&season=${SEASON}`);
    const j = await r.json();
    const d = j.data || j;
    const teams = d.teams || [];
    const cats = [...new Set(teams.map(t => t.category))];
    const fems = [...new Set(teams.map(t => Boolean(t.isFemenino)))];
    const codes = teams.map(t => String(t.codequipo || t.fcfTeamId || '')).filter(Boolean);
    const dupCodes = codes.filter((c, i) => codes.indexOf(c) !== i);
    const ripolls = teams.filter(t => String(t.codequipo || '') === exp.codequipo || /ripoll/i.test(t.name || ''));
    const reportOk = d.integrityReport ? d.integrityReport.ok === true : true;

    const ok =
      r.ok &&
      reportOk &&
      cats.length === 1 && cats[0] === exp.cat &&
      fems.length === 1 && fems[0] === exp.fem &&
      dupCodes.length === 0 &&
      ripolls.length === 1 &&
      String(ripolls[0].codequipo) === exp.codequipo &&
      String(ripolls[0].letter || ripolls[0].letra_equipo || '') === exp.letter;

    for (const rt of ripolls) {
      const code = String(rt.codequipo || '');
      if (assignedRipollAcrossGroups.has(code)) {
        console.error(`FAIL cruce: ${code} aparece en grupos ${assignedRipollAcrossGroups.get(code)} y ${grupId}`);
        failures++;
      } else {
        assignedRipollAcrossGroups.set(code, grupId);
      }
    }

    if (!ok) {
      failures++;
      console.error(`FAIL group ${grupId} (${exp.label}) | http=${r.status} | reportOk=${reportOk} | cats=${cats.join(',')} | fems=${fems.join(',')} | dupCodes=${dupCodes.join(',')} | ripolls=${ripolls.map(x => `${x.codequipo}(L:${x.letter})`).join(';')}`);
    } else {
      console.log(`OK   group ${grupId} (${exp.label}) | cat=${cats[0]} | fem=${fems[0]} | L=${ripolls[0].letter} | teams=${teams.length} | matches=${(d.matches || []).length} | reportOk=${reportOk}`);
    }
    if (d.integrityReport?.warnings?.length) {
      for (const w of d.integrityReport.warnings) warnings.push(`Grupo ${grupId}: ${w}`);
    }
  }

  if (warnings.length > 0) {
    console.log('\nAvisos no bloqueantes:');
    for (const w of warnings) console.log(`  - ${w}`);
  }

  console.log(`\nResultado final: ${failures === 0 ? 'TODO OK' : `${failures} FALLO(S)`}`);
  process.exit(failures === 0 ? 0 : 1);
}

run().catch(err => {
  console.error('Error ejecutando verificación:', err);
  process.exit(1);
});
