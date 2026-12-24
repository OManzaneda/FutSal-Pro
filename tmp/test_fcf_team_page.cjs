const fs = require('fs');

async function testTeamPage() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  
  console.log('--- Fetching ca/equip/52338694 HTML ---');
  const res = await fetch('https://www.fcf.cat/ca/equip/52338694', { headers });
  console.log('Status:', res.status);
  if (res.ok) {
    const html = await res.text();
    console.log('HTML length:', html.length);
    
    // Look for competition links like /ca/competicio?temporadaId=...
    const matches = [...html.matchAll(/competicio\?[^"'>]*/g)];
    console.log(`Found ${matches.length} competition queries on the page`);
    if (matches.length > 0) {
      console.log('Sample matches:', matches.slice(0, 10).map(m => m[0]));
    }
  }
}

testTeamPage();
