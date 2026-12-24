const fs = require('fs');

async function testFetch() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const disciplines = ['19308236', '24694879']; // Masculí/Mixt y Femení Futsal
  const season = '24';
  
  for (const disc of disciplines) {
    console.log(`=== Fetching comps for discipline ${disc} ===`);
    const cRes = await fetch(`https://www.fcf.cat/api/competition/competicions?disciplinaId=${disc}&temporadaId=${season}`, { headers });
    if (!cRes.ok) continue;
    const comps = await cRes.json();
    console.log(`Found ${comps.length} competitions for discipline ${disc}`);

    // Let's check a competition
    if (comps.length > 0) {
      const comp = comps[0];
      const compId = comp.value || comp.id;
      console.log(`First comp: ${comp.label || comp.name} (ID: ${compId})`);
      const gRes = await fetch(`https://www.fcf.cat/api/competition/grupos?competicioId=${compId}&temporadaId=${season}`, { headers });
      if (gRes.ok) {
        const groups = await gRes.json();
        console.log(`Groups count: ${groups.length}`);
        if (groups.length > 0) {
          const grpId = groups[0].value || groups[0].id;
          const url = `https://www.fcf.cat/ca/competicio?temporadaId=${season}&disciplinaId=${disc}&competicioId=${compId}&grupId=${grpId}`;
          console.log(`Fetching HTML for ${url}`);
          const pageRes = await fetch(url, { headers });
          if (pageRes.ok) {
            const html = await pageRes.text();
            
            // Extract team links or club links or table rows
            const teamLinks = [...html.matchAll(/href=["'](\/ca\/equip\/[^"']+)["']/g)];
            const clubLinks = [...html.matchAll(/href=["'](\/ca\/clubs\/(\d+))["']/g)];
            const escudos = [...html.matchAll(/src=["'](https:\/\/files\.fcf\.cat\/escudos\/[^"']+)["']/g)];

            console.log(`Found ${teamLinks.length} team links, ${clubLinks.length} club links, ${escudos.length} shield image URLs`);
            if (escudos.length > 0) {
              console.log('Sample shield URLs:', escudos.slice(0, 3).map(m => m[1]));
            }
          }
        }
      }
    }
  }
}

testFetch();
