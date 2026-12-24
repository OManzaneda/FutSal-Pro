const fs = require('fs');

const FCF_FETCH_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'ca,es;q=0.9,en;q=0.8',
  'Referer': 'https://www.fcf.cat/',
  'Sec-Fetch-Dest': 'empty',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Site': 'same-origin'
};

async function testClassification() {
  const res = await fetch('https://www.fcf.cat/api/competition/classificacio?grupId=56054574&temporadaId=21', { headers: FCF_FETCH_HEADERS });
  if (res.ok) {
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      const rows = data.data || [];
      console.log('Rows count:', rows.length);
      for (const r of rows) {
        console.log(`Team: "${r.team?.name}", clubId: "${r.team?.clubId}", teamId: "${r.team?.teamId}"`);
      }
    } catch (e) {
      console.log('JSON Parse failed. text sample:', text.slice(0, 1000));
    }
  } else {
    console.log('Fetch failed, status:', res.status);
  }
}

testClassification();
