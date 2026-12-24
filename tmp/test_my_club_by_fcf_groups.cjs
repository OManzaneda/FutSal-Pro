const fs = require('fs');

async function testMyClubByFcfGroups() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  
  // Let's fetch the list of all competitions for season 24 (current) and discipline 19308236 (futsal)
  console.log('Fetching competitions...');
  const res = await fetch('https://www.fcf.cat/api/competition/competicions?disciplinaId=19308236&temporadaId=24', { headers });
  if (!res.ok) return;
  const comps = await res.json();
  console.log(`Found ${comps.length} competitions`);

  const matchedGroups = [];

  // Let's sample the first 20 competitions to search for groups containing club 15788 (or we can search concurrently)
  // Let's search concurrently for 20 competitions
  const subset = comps.slice(0, 20);
  await Promise.all(subset.map(async (comp) => {
    const compId = comp.value || comp.id;
    const compName = comp.label || comp.name;
    try {
      const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${compId}&temporadaId=24`, { headers });
      if (!gRes.ok) return;
      const groups = await gRes.json();
      
      for (const grp of groups) {
        const grpId = grp.value || grp.id;
        const grpName = grp.label || grp.name;
        
        // Fetch classificacio
        const cRes = await fetch(`https://www.fcf.cat/api/competition/classificacio?grupId=${grpId}&temporadaId=24`, { headers });
        if (!cRes.ok) continue;
        const clData = await cRes.json();
        const teamsList = clData.data || clData;
        if (Array.isArray(teamsList)) {
          for (const row of teamsList) {
            const team = row.team || row;
            if (team && String(team.clubId) === '15788') {
              console.log(`MATCH found! Comp: ${compName}, Group: ${grpName}, Team: ${team.name}`);
              matchedGroups.push({
                competicioId: compId,
                grupId: grpId,
                compName,
                grpName,
                teamName: team.name
              });
            }
          }
        }
      }
    } catch (e) {}
  }));

  console.log(`Finished sampling! Matched groups count: ${matchedGroups.length}`);
}

testMyClubByFcfGroups();
