const fs = require('fs');

async function testClassification() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const res = await fetch('https://www.fcf.cat/api/competition/classificacio?grupId=56054574', { headers });
  if (res.ok) {
    const data = await res.json();
    const rows = data.data || [];
    for (const r of rows) {
      console.log(`Team: ${r.team?.name}, clubId: ${r.team?.clubId}, teamId: ${r.team?.teamId}`);
    }
  }
}

testClassification();
