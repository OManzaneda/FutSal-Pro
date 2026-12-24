const fs = require('fs');

async function testClubTeams() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const res = await fetch('https://www.fcf.cat/api/clubs/15788', { headers });
  if (res.ok) {
    const data = await res.json();
    const teams = data.data?.teams || [];
    console.log('Total teams for Ripoll (15788):', teams.length);
    console.log('Keys of first team object:', Object.keys(teams[0] || {}));
    console.log('First 5 teams details:', JSON.stringify(teams.slice(0, 5), null, 2));
  }
}

testClubTeams();
