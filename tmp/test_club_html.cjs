const fs = require('fs');

async function testClubHtml() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  
  // Try clubs/15788
  console.log('--- Fetching ca/clubs/15788 HTML ---');
  const res = await fetch('https://www.fcf.cat/ca/clubs/15788', { headers });
  console.log('ca/clubs/15788 status:', res.status);
  if (res.ok) {
    const html = await res.text();
    console.log('HTML length:', html.length);
    
    // Look for competition links like /ca/competicio?temporadaId=...
    const matches = [...html.matchAll(/href=["']([^"']*(?:competicio|grupId|competicioId)[^"']*)["']/g)];
    console.log(`Found ${matches.length} competition-related links on the page`);
    if (matches.length > 0) {
      console.log('Sample links:', matches.slice(0, 15).map(m => m[1]));
    }
  }
}

testClubHtml();
