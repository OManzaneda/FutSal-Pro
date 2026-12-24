const fs = require('fs');

async function testFetch() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  
  // Test grupId 56054574 (Lliga Femenina Futsal)
  console.log('--- Fetching equipos for grupId 56054574 ---');
  const eqRes = await fetch('https://www.fcf.cat/api/competition/equipos?grupId=56054574', { headers });
  if (eqRes.ok) {
    const eq = await eqRes.json();
    console.log('Equipos result type:', typeof eq, Array.isArray(eq) ? eq.length : 'not array');
    console.log('Sample equipos:', JSON.stringify(eq).slice(0, 500));
  }

  console.log('--- Fetching classificacio for grupId 56054574 ---');
  const clRes = await fetch('https://www.fcf.cat/api/competition/classificacio?grupId=56054574', { headers });
  if (clRes.ok) {
    const cl = await clRes.json();
    console.log('Classificacio sample:', JSON.stringify(cl).slice(0, 500));
  }

  console.log('--- Fetching partidos for grupId 56054574 ---');
  const ptRes = await fetch('https://www.fcf.cat/api/competition/partidos?grupId=56054574', { headers });
  if (ptRes.ok) {
    const pt = await ptRes.json();
    console.log('Partidos sample:', JSON.stringify(pt).slice(0, 500));
  }
}

testFetch();
