const fs = require('fs');

async function testTeamEndpoint() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const res = await fetch('https://www.fcf.cat/api/clubs/15788/team/52338694', { headers });
  if (res.ok) {
    const data = await res.json();
    const matches = data.data?.matches || [];
    console.log('Matches length:', matches.length);
    if (matches.length > 0) {
      console.log('First match details:', matches[0]);
    }
  }
}

testTeamEndpoint();
