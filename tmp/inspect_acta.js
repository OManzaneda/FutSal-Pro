const fs = require('fs');

async function test() {
  const res = await fetch("https://www.fcf.cat/ca/competicio/acta/4051082", {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const html = await res.text();
  
  const titleM = html.match(/<title>Acta:\s*(.*?)\s*vs\s*(.*?)\s*\|/i);
  console.log("Local:", titleM?.[1]);
  console.log("Visitor:", titleM?.[2]);

  // Search for RSC chunks or JSON or HTML sections
  // Look for "local" or "visitant" or "alineacio"
  const alignMatches = [...html.matchAll(/(local|visitant|titulars|suplents|equip)/gi)];
  console.log("Keywords count:", alignMatches.length);

  // Let's write matches to console
  const pRegex = /"children":\["([A-ZÀ-Ú\s,.'-]{3,60})"/g;
  let pm;
  const players = [];
  while ((pm = pRegex.exec(html)) !== null) {
    if (pm[1].includes(',')) {
      players.push({ name: pm[1], idx: pm.index });
    }
  }
  console.log("Found players:", players.length);
  for (let i = 0; i < players.length; i++) {
    console.log(i, players[i].name, players[i].idx);
  }
}
test();
