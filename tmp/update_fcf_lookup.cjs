const fs = require('fs');

function updateFcfLookup() {
  const catalogData = JSON.parse(fs.readFileSync('tmp/fast_futsal_catalog.json', 'utf8'));
  let fcfLookupContent = fs.readFileSync('src/lib/fcfLookup.ts', 'utf8');

  // Format clubs into TS array
  const formattedClubs = catalogData.clubs.map(c => {
    const code = String(c.fcfClubCode || c.id);
    const venue = c.venue || '';
    const city = c.city || (venue ? venue.replace(/PAVELLÓ MPAL\.?\s*(DE|D'|D´|D)?/i, '').trim() : '');
    const logoUrl = c.logoUrl || '';
    const disciplines = c.disciplines || ['19308236'];
    const shortName = c.shortName || c.name;

    return `  {
    id: ${JSON.stringify(code)},
    fcfClubCode: ${JSON.stringify(code)},
    name: ${JSON.stringify(c.name)},
    shortName: ${JSON.stringify(shortName)},
    city: ${JSON.stringify(city)},
    venue: ${JSON.stringify(venue)},
    logoUrl: ${JSON.stringify(logoUrl)},
    disciplines: ${JSON.stringify(disciplines)}
  }`;
  }).join(',\n');

  // Format shields map into TS object
  const formattedShields = Object.entries(catalogData.shields).map(([k, v]) => {
    return `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`;
  }).join(',\n');

  // Replace FCF_ALL_CATALAN_CLUBS definition
  const newClubsArray = `export const FCF_ALL_CATALAN_CLUBS: FcfClubCatalogItem[] = [\n${formattedClubs}\n];`;
  fcfLookupContent = fcfLookupContent.replace(
    /export const FCF_ALL_CATALAN_CLUBS: FcfClubCatalogItem\[\] = \[[\s\S]*?\];/,
    newClubsArray
  );

  // Replace KNOWN_FCF_SHIELDS definition
  const newShieldsObj = `export const KNOWN_FCF_SHIELDS: Record<string, string> = {\n${formattedShields}\n};`;
  fcfLookupContent = fcfLookupContent.replace(
    /export const KNOWN_FCF_SHIELDS: Record<string, string> = \{[\s\S]*?\};/,
    newShieldsObj
  );

  fs.writeFileSync('src/lib/fcfLookup.ts', fcfLookupContent, 'utf8');
  console.log('Successfully updated src/lib/fcfLookup.ts!');
}

updateFcfLookup();
