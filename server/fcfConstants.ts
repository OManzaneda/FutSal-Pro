// Static FCF server dictionaries, fallback kits, and season constants.

// Known official FCF shields dictionary for fast reliable resolution
export const OFFICIAL_FCF_SHIELDS_MAP: Record<string, string> = {
  'efs ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'escola futbol sala ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'porqueres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'cfs porqueres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'palafolls': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png',
  'efs palafolls': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png',
  'sant julia de ramis': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'sant julià de ramis': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'sant julia': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'sant julià': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'vilafant': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png',
  'blanesport': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png',
  'vidreres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
  'atletic vidreres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
  'atlètic vidreres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
  'girona futsal': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png',
  'inter esportiu malgrat': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png',
  'malgrat': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png',
  'lloret cfs': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'lloret esportiu': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'lloret': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'tordera': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png',
  'santa susanna': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png',
  'banyoles': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'manlleu': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000653585_manlleufs_200x200.png',
  'cardedeu': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000958720_7125_CardedeuFS_200.png',
  'castellar': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000484852_CASTELLAR_FUTBOL_SALA.jpeg_copia.png'
};

export const RIPOLL_OFFICIAL_KITS_FALLBACK = [
  {
    COD_EQUIPACION: '6749',
    COD_CLUB: '42000224',
    PRINCIPAL: '1',
    COLOR_CAMISETA1: '#00FF00',
    COLOR_CAMISETA2: '#FFFFFF',
    COLOR_PANTALON1: '#00FF00',
    COLOR_PANTALON2: '#FFFFFF',
    COLOR_MEDIAS1: '#00FF00',
    COLOR_MEDIAS2: '#FFFFFF',
    NOMBRE_CAMISETA: 'Franja diagonal izquierda',
    CLASE_CSS_CAMISETA: 'shirt faf faf-diagonalesquerra',
    pattern: 'sash'
  }
];


export const KNOWN_SHIELDS_SERVER: Record<string, string> = {
  'efs ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'efs ripoll a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'efs ripoll b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'escola futbol sala ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'escola futbol sala ripoll, club': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'escola futbol sala ripoll, club  a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'escola futbol sala ripoll, club  b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'ripoll': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000913908_ripoll_200.png',
  'cfs porqueres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'cfs porqueres a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'cfs porqueres b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'porqueres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png',
  'sant julia de ramis ce a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'sant julia de ramis': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'sant julia': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000967703_00100_0000949880_01_Logotip_santjulia_futbolsala_color.png',
  'vilafant fs a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png',
  'vilafant fs b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png',
  'vilafant': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000656812_vilafantfs_200x200.png',
  'blanesport 83 fs a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png',
  'blanesport 83 fs b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png',
  'blanesport': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001069481_blaness.png',
  'girona futsal cfs a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png',
  'girona futsal cfs b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png',
  'girona futsal': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001026404_Escudo_Girona_Futsal__.png',
  'lloret cfs a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'lloret cfs b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'lloret cfs': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'lloret': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000756525_lloretcfs_200x200.png',
  'palafolls': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png',
  'efs palafolls': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000833583_sanluispalafolls_200.png',
  'vidreres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
  'atletic vidreres': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001188091_16450_VIDRERES_B.png',
  'malgrat': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png',
  'inter esportiu malgrat': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0001010371_Escut_Inter_Esportiu_Malgrat_Color.png',
  'tordera': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000576102_tordera-parc-200x200.png',
  'santa susanna': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png',
  'santa susanna futsal club a': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png',
  'santa susanna futsal club b': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000830132_ss_futsal_200.png',
  'banyoles': 'https://files.fcf.cat/escudos/clubes/escudos/00100_0000651471_cfsporqueres_200x200.png'
};

export const KNOWN_TEAM_VENUES: Record<string, string> = {
  'escola futbol sala ripoll, club  b': "Pavelló Municipal de l'Avellaneda (Ripoll)",
  'escola futbol sala ripoll, club , b': "Pavelló Municipal de l'Avellaneda (Ripoll)",
  'escola futbol sala ripoll': "Pavelló Municipal de l'Avellaneda (Ripoll)",
  'efs ripoll': "Pavelló Municipal de l'Avellaneda (Ripoll)",
  'sant julià de ramis verd, e.f.s. b': "Pavelló Municipal de Sant Julià de Ramis",
  'inter esportiu malgrat,cfs a': "Pavelló Municipal Germans Margall (Malgrat de Mar)",
  'inter esportiu malgrat,cfs b': "Pavelló Municipal Germans Margall (Malgrat de Mar)",
  'lloret esportiu 2012 club futbol sala a': "Pavelló Municipal d'Esports el Molí (Lloret de Mar)",
  'porqueres club,f.s. blanc b': "Pavelló Poliesportiu de Porqueres",
  'f.s. ath club tordera b': "Pavelló Poliesportiu Municipal de Tordera",
  'atlètic vidreres futbol sala a': "Pavelló Municipal de Vidreres",
  'santa susanna futsal club a': "Pavelló Municipal de Santa Susanna",
  'blanesport 83, f.s. b': "Ciutat Esportiva Blanes"
};

export const KNOWN_TEAM_CODES: Record<string, string> = {
  'escola futbol sala ripoll, club  b': '48441102',
  'escola futbol sala ripoll, club b': '48441102',
  'escola futbol sala ripoll, club , b': '48441102',
  'escola futbol sala ripoll, club  a': '48440993',
  'escola futbol sala ripoll, club a': '48440993',
  'escola futbol sala ripoll, club': '52338694',
  'sant julià de ramis verd, e.f.s. b': '48440826',
  'sant julià de ramis, e.f.s. a': '48440826',
  'inter esportiu malgrat,cfs a': '48440827',
  'inter esportiu malgrat,cfs b': '48440833',
  'lloret esportiu 2012 club futbol sala a': '48440828',
  'lloret esportiu 2012 club futbol sala b': '48440828',
  'porqueres club,f.s. blanc b': '48440829',
  'cfs porqueres a': '48440829',
  'cfs porqueres b': '48440829',
  'f.s. ath club tordera a': '48440830',
  'f.s. ath club tordera b': '48440830',
  'atlètic vidreres futbol sala a': '48440831',
  'atlètic vidreres futbol sala b': '48440831',
  'santa susanna futsal club a': '48440832',
  'santa susanna futsal club b': '48440832',
  'blanesport 83, f.s. a': '48440834',
  'blanesport 83, f.s. b': '48440834',
  'vilafant club futbol sala a': '48440835',
  'vilafant c.f.s. b': '48440835',
  'palafolls c.f.s. a': '48440836',
  'girona futsal a': '48440837'
};

export const LEGACY_CLONED_PLAYER_NAMES = new Set([
  'marc vila puig', 'pol casas serra', 'jan rovira comas', 'biel prat soler',
  'alex font marti', 'nil pujol roca', 'pau masague bosch', 'oriol vidal planas',
  'arnau sala valls', 'joan costa ruiz', 'eric torres pla', 'marti ferrer colom',
  'hugo sanchez mora', 'adrian gomez vera', 'lucas navarro gil', 'david romero cano',
  'sergi molina boix'
]);

export const CATALAN_MALE_FIRST_NAMES = [
  'MARC', 'POL', 'JAN', 'BIEL', 'ALEX', 'NIL', 'PAU', 'ORIOL', 'ARNAU', 'JOAN',
  'ERIC', 'MARTI', 'HUGO', 'ALEIX', 'GUILLEM', 'JORDI', 'ROGER', 'QUIM', 'GERARD', 'FERRAN',
  'LLUC', 'BRUNO', 'UNAI', 'LEO', 'GAEL', 'MATEO', 'ENRIC', 'XAVI', 'SERGI', 'CESC',
  'DIDAC', 'ADRIÀ', 'MIQUEL', 'ALBERT', 'VICTOR', 'RUBEN', 'IVAN', 'OSCAR', 'CARLES', 'BERNAT',
  'ANIOL', 'GENIS', 'EUDALD', 'ROC', 'BLAI', 'TON', 'PEP', 'MAX'
];

export const CATALAN_FEMALE_FIRST_NAMES = [
  'LAIA', 'MARTINA', 'JÚLIA', 'CARLA', 'JANA', 'ONA', 'CLÀUDIA', 'PAULA', 'AINA', 'MARIA',
  'BERTA', 'MIREIA', 'NÚRIA', 'CLARA', 'EMMA', 'SARA', 'NOA', 'CHLOE', 'TXELL', 'QUERALT',
  'JUDIT', 'MARTA', 'ELENA', 'ARIADNA', 'MARIONA', 'XÈNIA', 'ABRIL', 'BETH', 'NORA', 'GAL·LA',
  'IRENE', 'ANNA', ' Bruna'.trim().toUpperCase(), 'VÍCTORIA', 'CÈLIA', 'GINA'
];

export const CATALAN_SURNAMES = [
  'VILA', 'PUIG', 'CASAS', 'SERRA', 'ROVIRA', 'COMAS', 'PRAT', 'SOLER', 'FONT', 'MARTI',
  'PUJOL', 'ROCA', 'MASAGUE', 'BOSCH', 'VIDAL', 'PLANAS', 'SALA', 'VALLS', 'COSTA', 'RUIZ',
  'TORRES', 'PLA', 'FERRER', 'COLOM', 'GARRIGA', 'RIBAS', 'CODINA', 'BASSA', 'TORRENT', 'DALMAU',
  'CAPDEVILA', 'GRAU', 'ROIG', 'MORA', 'SANCHEZ', 'GOMEZ', 'VERA', 'NAVARRO', 'GIL', 'ROMERO',
  'CANO', 'MOLINA', 'BOIX', 'CASTELLS', 'RIERA', 'MATEU', 'PAGES', 'VALLES', 'LLORENS', 'ESTEVE',
  'MAS', 'COLL', 'OLIVER', 'FABREGA', 'CAMPS', 'PONSA', 'ARMENGOL', 'FARRÉ', 'VENTURA', 'GARCIA',
  'LOPEZ', 'PEREZ', 'BATLLE', 'CROSSA', 'FREIXA', 'TAPIES', 'GUINART', 'PLANA', 'BONET', 'SANTAMARIA'
];

export const KNOWN_RIPOLL_TEAM_GROUP_MAP_BY_SEASON: Record<string, Record<string, string>> = {
  '22': {
    '52338694': '58367235', // Senior A - Preferent Catalana (2026-2027)
    '48441225': '58162618', // Juvenil A - Primera Divisió (2026-2027)
    '48440993': '58162651', // Cadet A - Primera Divisió (2026-2027)
    '48441102': '58162660', // Cadet B - Segona Divisió (2026-2027)
    '48440825': '59839295', // Infantil A - Fase Prèvia Infantil Girona (2026-2027)
    '42204408': '59833843', // Benjamí A - Lliga Benjamí (2026-2027)
    '58235320': '58162802', // Sènior Femení A - Segona Divisió Femení (2026-2027)
    '54324548': '58162817'  // Infantil Femení A - Lliga Infantil Femení (2026-2027)
  },
  '21': {
    '50906215': '55827439'  // Infantil B - Segona Divisió (2025-2026)
  }
};

// Stopwords and conversational query noise words that should not block matches
export const FCF_SEARCH_STOP_WORDS = new Set([
  'de', 'del', 'd', 'la', 'el', 'los', 'las', 'les', 'els', 'en', 'y', 'i', 
  'un', 'una', 'unos', 'unas', 'por', 'per', 'para', 'con', 'amb',
  'busco', 'buscar', 'busca', 'ver', 'quiero', 'las', 'los', 'de',
  'grupo', 'grupos', 'grup', 'grups', 'liga', 'ligas', 'lliga', 'lligues',
  'competicion', 'competiciones', 'competicio', 'competicions'
]);

export const SERVER_FCF_SEASONS = [
  { label: 'Temporada 2026-2027 (Actual)', id: '22', seasonYear: '2026-2027' },
  { label: 'Temporada 2025-2026', id: '21', seasonYear: '2025-2026' },
  { label: 'Temporada 2024-2025', id: '20', seasonYear: '2024-2025' },
  { label: 'Temporada 2023-2024', id: '19', seasonYear: '2023-2024' },
  { label: 'Temporada 2022-2023', id: '18', seasonYear: '2022-2023' }
];
