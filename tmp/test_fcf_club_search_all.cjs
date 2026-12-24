const fs = require('fs');

async function searchAllGroups() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const disciplines = ['19308236', '24694879']; // Masculí y Femení
  const seasons = ['23', '24']; // 2025-2026 and 2026-2027
  const clubId = '15788'; // EFS Ripoll
  const matched = [];

  for (const season of seasons) {
    for (const disc of disciplines) {
      console.log(`Searching season ${season} discipline ${disc}...`);
      const cRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${disc}&temporadaId=${season}`, { headers });
      if (!cRes.ok) continue;
      const comps = await cRes.json();
      if (!Array.isArray(comps)) continue;

      // Fetch groups in parallel chunked
      const chunkSize = 15;
      for (let i = 0; i < comps.length; i += chunkSize) {
        const chunk = comps.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (comp) => {
          const compId = comp.value || comp.id;
          const compName = comp.label || comp.name;
          try {
            const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${compId}&temporadaId=${season}`, { headers });
            if (!gRes.ok) return;
            const groups = await gRes.json();
            if (!Array.isArray(groups)) return;

            for (const grp of groups) {
              const grpId = grp.value || grp.id;
              const grpName = grp.label || grp.name;

              const clRes = await fetch(`https://www.fcf.cat/api/competition/classificacio?grupId=${grpId}&temporadaId=${season}`, { headers });
              if (!clRes.ok) continue;
              const clData = await clRes.json();
              const list = clData.data || clData;
              if (Array.isArray(list)) {
                for (const row of list) {
                  const team = row.team || row;
                  if (team && String(team.clubId) === clubId) {
                    console.log(`[MATCH] Season ${season} - ${compName} - ${grpName} - Team: ${team.name}`);
                    matched.push({
                      season,
                      compId,
                      compName,
                      grpId,
                      grpName,
                      teamName: team.name
                    });
                  }
                }
              }
            }
          } catch (e) {}
        }));
      }
    }
  }

  console.log(`\n=== Total matched groups for EFS Ripoll (15788): ${matched.length} ===`);
}

searchAllGroups();
