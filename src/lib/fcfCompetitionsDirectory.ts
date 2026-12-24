export interface FCFCompetitionDirectoryItem {
  id: string;
  name: string;
  seasonId: string;
  categoryName: string;
  groupName: string;
  delegation: string;
  disciplinaId?: string;
  competicioId?: string;
  grupId: string;
  url: string;
  teams?: string[];
  temporadaId?: string;
  seasonYear?: string;
}

export const BASE_FCF_COMPETITIONS: Omit<FCFCompetitionDirectoryItem, 'id' | 'seasonId' | 'url'>[] = [
  // ==========================================
  // GIRONA INFANTIL
  // ==========================================
  {
    name: 'LLIGA PRIMERA DIVISIÓ INFANTIL FUTBOL SALA - GIR Gr. 4 A',
    categoryName: 'Infantil Primera Divisió FS',
    groupName: 'GIR Gr. 4 A',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162678',
    grupId: '58162684',
    teams: [
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'F.S. ATH CLUB TORDERA A',
      'PALAFOLLS C.F.S. A'
    ]
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ INFANTIL FUTBOL SALA - GIR Gr. 4 B',
    categoryName: 'Infantil Primera Divisió FS',
    groupName: 'GIR Gr. 4 B',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162678',
    grupId: '60035168'
  },
  {
    name: 'FASE PRÈVIA INFANTIL GIRONA FUTBOL SALA - GRUP A',
    categoryName: 'Infantil Primera Divisió FS',
    groupName: 'GRUP A',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '59837550',
    grupId: '59839295',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'F.S. ATH CLUB TORDERA A',
      'PALAFOLLS C.F.S. A'
    ]
  },
  {
    name: 'FASE PRÈVIA INFANTIL GIRONA FUTBOL SALA - GRUP B',
    categoryName: 'Infantil Primera Divisió FS',
    groupName: 'GRUP B',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '59837550',
    grupId: '59839380'
  },
  {
    name: 'LLIGA SEGONA DIVISIÓ INFANTIL FUTBOL SALA - GIR Gr. 7',
    categoryName: 'Infantil Segona Divisió FS',
    groupName: 'GIR Gr. 7',
    delegation: 'Girona',
    disciplinaId: '19308236',
    temporadaId: '21',
    seasonYear: '2025-2026',
    competicioId: '54323032',
    grupId: '55827439',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  B',
      'SANT JULIÀ DE RAMIS VERD, E.F.S. B',
      'INTER ESPORTIU MALGRAT,CFS A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'PORQUERES CLUB,F.S. BLANC B',
      'F.S. ATH CLUB TORDERA B',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'SANTA SUSANNA FUTSAL CLUB A',
      'INTER ESPORTIU MALGRAT,CFS B',
      'BLANESPORT 83, F.S. B'
    ]
  },
  {
    name: 'LLIGA PREFERENT INFANTIL FUTBOL SALA - BCN-GIR Gr 1',
    categoryName: 'Infantil Preferent FS',
    groupName: 'BCN-GIR Gr 1',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162675',
    grupId: '58162676'
  },
  {
    name: 'LLIGA DIVISIÓ D\'HONOR INFANTIL FUTBOL SALA - GRUP 1',
    categoryName: 'Infantil Divisió d\'Honor FS',
    groupName: 'GRUP 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236',
    competicioId: '58162670',
    grupId: '58162672'
  },
  {
    name: 'COPA GIRONA INFANTIL FUTBOL SALA - GRUP ÚNIC',
    categoryName: 'Infantil Copa Girona FS',
    groupName: 'GRUP ÚNIC',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '59837600',
    grupId: '59839450'
  },

  // ==========================================
  // GIRONA CADET
  // ==========================================
  {
    name: 'LLIGA PRIMERA DIVISIÓ CADET FUTBOL SALA - GIR Gr. 4',
    categoryName: 'Cadet Primera Divisió FS',
    groupName: 'GIR Gr. 4',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162645',
    grupId: '58162651',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'F.S. ATH CLUB TORDERA A',
      'PALAFOLLS C.F.S. A'
    ]
  },
  {
    name: 'LLIGA SEGONA DIVISIÓ CADET FUTBOL SALA - GIR Gr. 7',
    categoryName: 'Cadet Segona Divisió FS',
    groupName: 'GIR Gr. 7',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162652',
    grupId: '58162660',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  B',
      'SANT JULIÀ DE RAMIS VERD, E.F.S. B',
      'CFS PORQUERES B',
      'INTER ESPORTIU MALGRAT,CFS B',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA B',
      'ATLÈTIC VIDRERES FUTBOL SALA B',
      'SANTA SUSANNA FUTSAL CLUB B',
      'F.S. ATH CLUB TORDERA B',
      'BLANESPORT 83, F.S. B',
      'VILAFANT C.F.S. B'
    ]
  },

  // ==========================================
  // GIRONA JUVENIL & SENIOR & OTRAS
  // ==========================================
  {
    name: 'LLIGA PREFERENT CATALANA FUTBOL SALA - GIR Gr. 4',
    categoryName: 'Preferent Catalana FS',
    groupName: 'GIR Gr. 4',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58163391',
    grupId: '58367235',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'GIRONA FUTSAL A',
      'F.S. ATH CLUB TORDERA A'
    ]
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ CATALANA FUTBOL SALA - GIR Gr. 7 A',
    categoryName: 'Primera Catalana FS',
    groupName: 'GIR Gr. 7 A',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162562',
    grupId: '58162563'
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ CATALANA FUTBOL SALA - GIR Gr. 7 B',
    categoryName: 'Primera Catalana FS',
    groupName: 'GIR Gr. 7 B',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162562',
    grupId: '60035123'
  },
  {
    name: 'LLIGA SEGONA DIVISIÓ CATALANA FUTBOL SALA - GIR Gr. 7',
    categoryName: 'Segona Catalana FS',
    groupName: 'GIR Gr. 7',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162570',
    grupId: '58162582'
  },
  {
    name: 'LLIGA PREFERENT JUVENIL FUTBOL SALA - BCN-GIR Gr 1',
    categoryName: 'Juvenil Preferent FS',
    groupName: 'BCN-GIR Gr 1',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162606',
    grupId: '58162608'
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ JUVENIL FUTBOL SALA - GIR Gr. 4',
    categoryName: 'Juvenil Primera Divisió FS',
    groupName: 'GIR Gr. 4',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162612',
    grupId: '58162618',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'F.S. ATH CLUB TORDERA A',
      'PALAFOLLS C.F.S. A'
    ]
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ ALEVÍ FUTBOL SALA - GIR Gr. 4 A',
    categoryName: 'Aleví Primera Divisió FS',
    groupName: 'GIR Gr. 4 A',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162711',
    grupId: '60035269'
  },
  {
    name: 'LLIGA PRIMERA DIVISIÓ ALEVÍ FUTBOL SALA - GIR Gr. 4 B',
    categoryName: 'Aleví Primera Divisió FS',
    groupName: 'GIR Gr. 4 B',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162711',
    grupId: '60035272'
  },
  {
    name: 'FASE PRÈVIA ALEVÍ GIRONA FUTBOL SALA - GRUP AAA',
    categoryName: 'Aleví Primera Divisió FS',
    groupName: 'GRUP AAA',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '59930896',
    grupId: '59931033'
  },
  {
    name: 'FASE PRÈVIA ALEVÍ GIRONA FUTBOL SALA - GRUP A',
    categoryName: 'Aleví Primera Divisió FS',
    groupName: 'GRUP A',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '59930896',
    grupId: '60272885'
  },
  {
    name: 'LLIGA BENJAMÍ FUTBOL SALA - GIR Gr 21',
    categoryName: 'Benjamí Primera Divisió FS',
    groupName: 'GIR Gr 21',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162737',
    grupId: '59833843',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'SANT JULIÀ DE RAMIS, E.F.S. A',
      'CFS PORQUERES A',
      'LLORET ESPORTIU 2012 CLUB FUTBOL SALA A',
      'INTER ESPORTIU MALGRAT,CFS A',
      'ATLÈTIC VIDRERES FUTBOL SALA A',
      'BLANESPORT 83, F.S. A',
      'VILAFANT CLUB FUTBOL SALA A',
      'F.S. ATH CLUB TORDERA A',
      'PALAFOLLS C.F.S. A'
    ]
  },
  {
    name: 'LLIGA BENJAMÍ FUTBOL SALA - GIR Gr 22',
    categoryName: 'Benjamí Primera Divisió FS',
    groupName: 'GIR Gr 22',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162737',
    grupId: '59833883'
  },
  {
    name: 'LLIGA BENJAMÍ FUTBOL SALA - GIR Gr 23',
    categoryName: 'Benjamí Primera Divisió FS',
    groupName: 'GIR Gr 23',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162737',
    grupId: '59931502'
  },
  {
    name: 'CAMPIONAT CATALUNYA BENJAMÍ FUTBOL SALA - GIR Gr. 6',
    categoryName: 'Benjamí Campionat FS',
    groupName: 'GIR Gr. 6',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162897',
    grupId: '58162898'
  },
  {
    name: 'LLIGA PROMOCIÓ BENJAMÍ FUTBOL SALA - GIR Gr. 11',
    categoryName: 'Benjamí Promoció FS',
    groupName: 'GIR Gr. 11',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162905',
    grupId: '58162906'
  },
  {
    name: 'LLIGA PREBENJAMÍ FUTBOL SALA - GIR Gr. 8',
    categoryName: 'Prebenjamí FS',
    groupName: 'GIR Gr. 8',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58162776',
    grupId: '58162785'
  },
  {
    name: 'LLIGA VETERANS FUTBOL SALA - GRUP GIR',
    categoryName: 'Veterans FS',
    groupName: 'GRUP GIR',
    delegation: 'Girona',
    disciplinaId: '19308236',
    competicioId: '58163280',
    grupId: '58163282'
  },

  // ==========================================
  // FUTBOL SALA FEMENÍ (CATALUNYA & GIRONA)
  // ==========================================
  {
    name: 'DIVISIÓ D´HONOR CATALANA FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Divisió d\'Honor Catalana Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '592',
    grupId: '5920592'
  },
  {
    name: 'PRIMERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Primera Divisió Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '593',
    grupId: '5930593'
  },
  {
    name: 'PRIMERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 2',
    categoryName: 'Primera Divisió Femení FS',
    groupName: 'Grup 2',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '593',
    grupId: '5931186'
  },
  {
    name: 'PRIMERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 3',
    categoryName: 'Primera Divisió Femení FS',
    groupName: 'Grup 3',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '593',
    grupId: '5931779'
  },
  {
    name: 'SEGONA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Segona Divisió Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162802',
    grupId: '58162802',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL, CLUB  A',
      'CEFS MANLLEU A',
      'AIGUAFREDA CFS A',
      'PURA BRASA RACING PINEDA A',
      'SANT FELIU DE CODINES CFS A'
    ]
  },
  {
    name: 'SEGONA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 2',
    categoryName: 'Segona Divisió Femení FS',
    groupName: 'Grup 2',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '594',
    grupId: '5941188'
  },
  {
    name: 'TERCERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Tercera Divisió Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '595',
    grupId: '5950595'
  },
  {
    name: 'TERCERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 2',
    categoryName: 'Tercera Divisió Femení FS',
    groupName: 'Grup 2',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '595',
    grupId: '5951190'
  },
  {
    name: 'TERCERA DIVISIÓ FEMENÍ FUTBOL SALA - GRUP 3',
    categoryName: 'Tercera Divisió Femení FS',
    groupName: 'Grup 3',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '595',
    grupId: '5951785'
  },
  {
    name: 'LLIGA FEMENÍ JUVENIL CADET FUTBOL SALA - GRUP 1',
    categoryName: 'Juvenil-Cadet Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '596',
    grupId: '5960596'
  },
  {
    name: 'CAMPIONAT CATALUNYA CADET FEMENÍ FUTBOL SALA - GRUP ÚNIC',
    categoryName: 'Cadet Femení FS',
    groupName: 'GRUP ÚNIC',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162890',
    grupId: '58162891'
  },
  {
    name: 'CAMPIONAT CATALUNYA INFANTIL FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Infantil Femení FS',
    groupName: 'GRUP 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162817',
    grupId: '58162817',
    teams: [
      'ESCOLA FUTBOL SALA RIPOLL  A',
      "FUTSAL EL FOGONET D'ELMA MATARÓ CE A",
      'CFS ARENYS DE MUNT A',
      'DENTAL COMPANY FUTSAL PINEDA A',
      'CFS PREMIA DE DALT A',
      'CFS CIUTAT DE MATARÓ A'
    ]
  },
  {
    name: 'CAMPIONAT CATALUNYA INFANTIL FEMENÍ FUTBOL SALA - GRUP 2',
    categoryName: 'Infantil Femení FS',
    groupName: 'GRUP 2',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162880',
    grupId: '58162882'
  },
  {
    name: 'CAMPIONAT CATALUNYA INFANTIL FEMENÍ FUTBOL SALA - GRUP 3',
    categoryName: 'Infantil Femení FS',
    groupName: 'GRUP 3',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162880',
    grupId: '58162883'
  },
  {
    name: 'CAMPIONAT CATALUNYA ALEVÍ FEMENÍ FUTBOL SALA - GRUP 1',
    categoryName: 'Aleví Femení FS',
    groupName: 'GRUP 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162873',
    grupId: '58162874'
  },
  {
    name: 'CAMPIONAT CATALUNYA ALEVÍ FEMENÍ FUTBOL SALA - GRUP 2',
    categoryName: 'Aleví Femení FS',
    groupName: 'GRUP 2',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162873',
    grupId: '58162875'
  },
  {
    name: 'COPA CATALUNYA BENJAMÍ FEMENÍ FUTBOL SALA',
    categoryName: 'Benjamí Femení FS',
    groupName: 'RONDES ELIMINATÒRIES',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162868',
    grupId: '58162869'
  },
  {
    name: 'COPA CATALUNYA ALEVÍ FEMENÍ FUTBOL SALA',
    categoryName: 'Aleví Femení FS',
    groupName: 'RONDES ELIMINATÒRIES',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162866',
    grupId: '58162867'
  },
  {
    name: 'COPA CATALUNYA FEMENINA FUTBOL SALA',
    categoryName: 'Senior Femení FS',
    groupName: 'Quadrant',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '58162834',
    grupId: '58162835'
  },
  {
    name: 'LLIGA FEMENÍ BASE SALA - GRUP 1',
    categoryName: 'Base Femení FS',
    groupName: 'Grup 1',
    delegation: 'Catalunya',
    disciplinaId: '19308236-fem',
    competicioId: '598',
    grupId: '5980598'
  }
];

// Official FCF platform season IDs (22=2026-2027, 21=2025-2026, 20=2024-2025, 19=2023-2024, 18=2022-2023)
const SUPPORTED_DIRECTORY_SEASONS = ['22', '21', '20', '19', '18'];

export const ALL_FCF_COMPETITIONS_DIRECTORY: FCFCompetitionDirectoryItem[] = SUPPORTED_DIRECTORY_SEASONS.flatMap(sId =>
  BASE_FCF_COMPETITIONS
    .filter(base => (base.temporadaId ? base.temporadaId === sId : sId === '22'))
    .map(base => ({
      ...base,
      id: `fcf-${sId}-${base.competicioId || 'c'}-${base.grupId}`,
      seasonId: sId,
      temporadaId: sId,
      url: `https://www.fcf.cat/ca/competicio?temporadaId=${sId}&disciplinaId=${base.disciplinaId || '19308236'}&competicioId=${base.competicioId || ''}&grupId=${base.grupId}`
    }))
);
