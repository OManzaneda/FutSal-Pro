const fs = require('fs');

async function testAllClubTeams() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const res = await fetch('https://www.fcf.cat/api/clubs/15788', { headers });
  if (res.ok) {
    const data = await res.json();
    const teams = data.data?.teams || [];
    console.log('Total teams for Ripoll (15788):', teams.length);
    for (const t of teams) {
      console.log(`[${t.codequipo}] ${t.nombre_equipo} "${t.letra_equipo}" -> ${t.categoria_nombre}`);
    }
  }
}

testAllClubTeams();
