const fs = require('fs');

async function buildFastCatalog() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const disciplines = [
    { id: '19308236', name: 'Futbol Sala Masculí/Mixt' },
    { id: '24694879', name: 'Futbol Sala Femení' }
  ];
  const season = '24';
  const clubsMap = new Map(); // key = clubCode or normalizedName -> clubObj
  const shieldsMap = new Map(); // normalized name -> shield URL

  const allGroupTasks = [];

  for (const disc of disciplines) {
    console.log(`Fetching comp list for discipline ${disc.id}...`);
    try {
      const cRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${disc.id}&temporadaId=${season}`, { headers });
      if (!cRes.ok) continue;
      const comps = await cRes.json();
      if (!Array.isArray(comps)) continue;

      for (const comp of comps) {
        const compId = comp.value || comp.id;
        const compName = (comp.label || comp.name || '').trim();
        allGroupTasks.push({ discId: disc.id, compId, compName });
      }
    } catch (e) {}
  }

  console.log(`Total competitions to process: ${allGroupTasks.length}`);

  // Process in chunks of 15
  const chunkSize = 15;
  for (let i = 0; i < allGroupTasks.length; i += chunkSize) {
    const chunk = allGroupTasks.slice(i, i + chunkSize);
    await Promise.allSettled(chunk.map(async (task) => {
      try {
        const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${task.compId}&temporadaId=${season}`, { headers });
        if (!gRes.ok) return;
        const groups = await gRes.json();
        if (!Array.isArray(groups)) return;

        for (const grp of groups) {
          const grpId = grp.value || grp.id;
          const grpName = (grp.label || grp.name || '').trim();

          const [clRes, ptRes] = await Promise.all([
            fetch(`https://www.fcf.cat/api/competition/classificacio?grupId=${grpId}&temporadaId=${season}`, { headers }),
            fetch(`https://www.fcf.cat/api/competition/partidos?grupId=${grpId}&temporadaId=${season}`, { headers })
          ]);

          if (clRes.ok) {
            const clData = await clRes.json();
            const teamsList = clData.data || (Array.isArray(clData) ? clData : []);
            if (Array.isArray(teamsList)) {
              for (const row of teamsList) {
                const team = row.team || row;
                if (!team || !team.name) continue;
                const clubId = team.clubId || '';
                const rawName = team.name.trim();
                let logo = team.logo ? (team.logo.startsWith('http') ? team.logo : `https://files.fcf.cat/escudos/clubes/escudos/${team.logo}`) : '';

                if (logo && logo.includes('default.png')) logo = '';

                const normName = rawName.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
                if (logo) {
                  shieldsMap.set(normName, logo);
                  // Also set for short name
                  const cleanShort = normName.replace(/\b(a|b|c|d|e|f|cfs|efs|ce|ae|fs|club|sporting|futsal)\b/g, '').trim();
                  if (cleanShort.length > 3) shieldsMap.set(cleanShort, logo);
                }

                const key = clubId ? `club_${clubId}` : normName;
                if (!clubsMap.has(key)) {
                  clubsMap.set(key, {
                    id: clubId || `fcf_${Math.random().toString(36).substring(2, 9)}`,
                    fcfClubCode: clubId,
                    name: rawName,
                    shortName: rawName.replace(/\s+(C\.E\.|C\.F\.S\.|A\.E\.|C\.E|C\.F\.S|A\.E|CLUB|A|B|C|D|E|F|G|H)$/i, '').trim(),
                    logoUrl: logo,
                    disciplines: [task.discId],
                    competitionName: task.compName,
                    groupName: grpName
                  });
                } else {
                  const existing = clubsMap.get(key);
                  if (!existing.disciplines.includes(task.discId)) {
                    existing.disciplines.push(task.discId);
                  }
                  if (logo && (!existing.logoUrl || existing.logoUrl.includes('default'))) {
                    existing.logoUrl = logo;
                  }
                }
              }
            }
          }

          if (ptRes.ok) {
            const ptData = await ptRes.json();
            const rounds = Array.isArray(ptData) ? ptData : Object.values(ptData);
            for (const matches of rounds) {
              if (!Array.isArray(matches)) continue;
              for (const m of matches) {
                if (m.NOMBRE_CASA) {
                  const normC = m.NOMBRE_CASA.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
                  if (m.ESCUDO_CASA && !m.ESCUDO_CASA.includes('default.png')) {
                    const logoC = m.ESCUDO_CASA.startsWith('http') ? m.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_CASA}`;
                    shieldsMap.set(normC, logoC);
                  }
                  if (m.CAMPO) {
                    for (const c of clubsMap.values()) {
                      if (normC.includes(c.shortName.toLowerCase())) {
                        if (!c.venue) c.venue = m.CAMPO;
                      }
                    }
                  }
                }
                if (m.NOMBRE_FUERA && m.ESCUDO_FUERA && !m.ESCUDO_FUERA.includes('default.png')) {
                  const normF = m.NOMBRE_FUERA.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
                  const logoF = m.ESCUDO_FUERA.startsWith('http') ? m.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_FUERA}`;
                  shieldsMap.set(normF, logoF);
                }
              }
            }
          }
        }
      } catch (err) {}
    }));
  }

  // Update clubs without logo using shieldsMap
  for (const c of clubsMap.values()) {
    if (!c.logoUrl) {
      const normN = c.name.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      if (shieldsMap.has(normN)) {
        c.logoUrl = shieldsMap.get(normN);
      } else {
        // try short name matching
        for (const [k, sh] of shieldsMap.entries()) {
          if (normN.includes(k) || k.includes(normN)) {
            c.logoUrl = sh;
            break;
          }
        }
      }
    }
  }

  console.log(`Done! Found ${clubsMap.size} clubs. Shields map size: ${shieldsMap.size}`);
  
  const resultObj = {
    totalClubs: clubsMap.size,
    clubs: Array.from(clubsMap.values()),
    shields: Object.fromEntries(shieldsMap)
  };

  fs.writeFileSync('tmp/fast_futsal_catalog.json', JSON.stringify(resultObj, null, 2));
}

buildFastCatalog();
