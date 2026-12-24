const fs = require('fs');

async function buildCatalog() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const disciplines = [
    { id: '19308236', name: 'Futbol Sala Masculí/Mixt' },
    { id: '24694879', name: 'Futbol Sala Femení' }
  ];
  const season = '24';
  const clubsMap = new Map(); // key = clubCode or normalizedName -> clubObj

  for (const disc of disciplines) {
    console.log(`\n=== Fetching competitions for ${disc.name} (${disc.id}) ===`);
    const cRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${disc.id}&temporadaId=${season}`, { headers });
    if (!cRes.ok) {
      console.log(`Failed to fetch competitions for ${disc.id}`);
      continue;
    }
    const comps = await cRes.json();
    console.log(`Found ${comps.length} competitions`);

    for (let i = 0; i < comps.length; i++) {
      const comp = comps[i];
      const compId = comp.value || comp.id;
      const compName = (comp.label || comp.name || '').trim();

      const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${compId}&temporadaId=${season}`, { headers });
      if (!gRes.ok) continue;
      const groups = await gRes.json();

      for (const grp of groups) {
        const grpId = grp.value || grp.id;
        const grpName = (grp.label || grp.name || '').trim();

        // Fetch classificacio and partidos
        try {
          const [clRes, ptRes] = await Promise.all([
            fetch(`https://www.fcf.cat/api/competition/classificacio?grupId=${grpId}&temporadaId=${season}`, { headers }),
            fetch(`https://www.fcf.cat/api/competition/partidos?grupId=${grpId}&temporadaId=${season}`, { headers })
          ]);

          if (clRes.ok) {
            const clData = await clRes.json();
            const teamsList = clData.data || clData;
            if (Array.isArray(teamsList)) {
              for (const row of teamsList) {
                const team = row.team || row;
                if (!team || !team.name) continue;
                const clubId = team.clubId || '';
                const rawName = team.name.trim();
                const logo = team.logo ? (team.logo.startsWith('http') ? team.logo : `https://files.fcf.cat/escudos/clubes/escudos/${team.logo}`) : '';

                const key = clubId ? `club_${clubId}` : rawName.toLowerCase();
                if (!clubsMap.has(key)) {
                  clubsMap.set(key, {
                    id: clubId || `fcf_${Math.random().toString(36).substring(2, 9)}`,
                    fcfClubCode: clubId,
                    name: rawName,
                    shortName: rawName.replace(/\s+(C\.E\.|C\.F\.S\.|A\.E\.|C\.E|C\.F\.S|A\.E|CLUB|A|B|C|D|E|F|G|H)$/i, '').trim(),
                    logoUrl: logo,
                    disciplines: [disc.id],
                    groups: [`${compName} - ${grpName}`]
                  });
                } else {
                  const existing = clubsMap.get(key);
                  if (!existing.disciplines.includes(disc.id)) {
                    existing.disciplines.push(disc.id);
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
            // Partidos can be object indexed by jornada or array
            const rounds = Array.isArray(ptData) ? ptData : Object.values(ptData);
            for (const matches of rounds) {
              if (!Array.isArray(matches)) continue;
              for (const m of matches) {
                if (m.ESCUDO_CASA && m.NOMBRE_CASA) {
                  const logoC = m.ESCUDO_CASA.startsWith('http') ? m.ESCUDO_CASA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_CASA}`;
                  const keyC = m.NOMBRE_CASA.toLowerCase();
                  for (const [k, c] of clubsMap.entries()) {
                    if (keyC.includes(c.shortName.toLowerCase()) || c.name.toLowerCase().includes(keyC)) {
                      if (!c.logoUrl || c.logoUrl.includes('default')) c.logoUrl = logoC;
                      if (m.CAMPO && !c.venue) c.venue = m.CAMPO;
                    }
                  }
                }
                if (m.ESCUDO_FUERA && m.NOMBRE_FUERA) {
                  const logoF = m.ESCUDO_FUERA.startsWith('http') ? m.ESCUDO_FUERA : `https://files.fcf.cat/escudos/clubes/escudos/${m.ESCUDO_FUERA}`;
                  const keyF = m.NOMBRE_FUERA.toLowerCase();
                  for (const [k, c] of clubsMap.entries()) {
                    if (keyF.includes(c.shortName.toLowerCase()) || c.name.toLowerCase().includes(keyF)) {
                      if (!c.logoUrl || c.logoUrl.includes('default')) c.logoUrl = logoF;
                    }
                  }
                }
              }
            }
          }
        } catch (err) {}
      }
    }
  }

  console.log(`\n=== Total unique futsal clubs discovered: ${clubsMap.size} ===`);
  const sample = Array.from(clubsMap.values()).slice(0, 10);
  console.log('Sample clubs:', JSON.stringify(sample, null, 2));

  fs.writeFileSync('tmp/discovered_futsal_clubs.json', JSON.stringify(Array.from(clubsMap.values()), null, 2));
}

buildCatalog();
