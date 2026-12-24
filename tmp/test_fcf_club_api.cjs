const fs = require('fs');

async function testClubApi() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  
  // Try clubs/15788
  console.log('--- Fetching api/clubs/15788 ---');
  const res1 = await fetch('https://www.fcf.cat/api/clubs/15788', { headers });
  console.log('clubs/15788 status:', res1.status);
  if (res1.ok) {
    const data = await res1.json();
    console.log('clubs/15788 data keys:', Object.keys(data));
    console.log('clubs/15788 sample data:', JSON.stringify(data).slice(0, 500));
  }

  // Try club/15788
  console.log('--- Fetching api/club/15788 ---');
  const res2 = await fetch('https://www.fcf.cat/api/club/15788', { headers });
  console.log('club/15788 status:', res2.status);
  if (res2.ok) {
    const data = await res2.json();
    console.log('club/15788 data keys:', Object.keys(data));
    console.log('club/15788 sample data:', JSON.stringify(data).slice(0, 500));
  }
}

testClubApi();
