export const APP_VERSION = '1.7.11';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const APP_RELEASE_DATE = '24 Diciembre 2026';

export interface AppChangelogEntry {
  version: string;
  date: string;
  type: 'feature' | 'fix';
  title: string;
  changes: string[];
}

export const APP_CHANGELOG: AppChangelogEntry[] = [
  {
    version: '1.7.11',
    date: '24 Diciembre 2026',
    type: 'feature',
    title: 'Filtro por equipo en Competiciones y Sincronización Automática de Plantillas desde Actas',
    changes: [
      'Añadido selector desplegable en la ficha de partidos de competiciones para filtrar instantáneamente por equipo (local, visitante o descanso).',
      'Implementada la incorporación automática de jugadores desde actas oficiales FCF a las plantillas de los equipos sin perder bajas manuales ni cesiones.'
    ]
  },
  {
    version: '1.7.10',
    date: '03 Diciembre 2026',
    type: 'fix',
    title: 'Cabecera en dos líneas con botones de ancho igual y filtro Categoría + Letra',
    changes: [
      'Movido el título a su propia primera línea junto al escudo del club y repartidos los botones de acción con el mismo ancho en la segunda fila tanto en Competiciones como en Partidos.',
      'Actualizado el selector de categoría en Competiciones para mostrar la categoría y letra de cada equipo en lugar del nombre largo.'
    ]
  },
  {
    version: '1.7.9',
    date: '03 Diciembre 2026',
    type: 'fix',
    title: 'Botones táctiles cuadrados en cabecera de Competiciones',
    changes: [
      'Convertidos los botones de acción de la cabecera en Competiciones en cuadrados con esquinas redondeadas (36×36 px en móvil y 40×40 px en tableta), igualando la altura de Partidos para mejorar la pulsación táctil.'
    ]
  },
  {
    version: '1.7.8',
    date: '03 Diciembre 2026',
    type: 'fix',
    title: 'Escudo de dos líneas y botones de cabecera ampliados',
    changes: [
      'Aumentada la altura de la primera fila de cabecera y el tamaño de los botones manteniendo todos los controles en una sola línea tanto en móvil como en escritorio.',
      'Ajustado proporcionalmente el escudo del club en Partidos y Competiciones para ocupar la altura completa de las dos filas de la cabecera.'
    ]
  },
  {
    version: '1.7.7',
    date: '03 Diciembre 2026',
    type: 'fix',
    title: 'Cabeceras optimizadas en Partidos y Competiciones',
    changes: [
      'Situado el escudo del club en el margen superior izquierdo junto al título tanto en Partidos como en Competiciones, eliminando espacios vacíos innecesarios.',
      'Alineados los botones de acción a la derecha del título dentro de la pantalla visible en móvil en Competiciones, con los filtros debajo en formato compacto: Categoría y Temporada en años cortos (26/27) seleccionada por defecto en la temporada actual.'
    ]
  },
  {
    version: '1.7.6',
    date: '02 Diciembre 2026',
    type: 'fix',
    title: 'Recuperación completa de alineaciones y goles en actas de amistosos FCF',
    changes: [
      'Implementado el análisis completo del árbol RSC de actas oficiales FCF (/ca/competicio/acta/...) para recuperar titulares, suplentes, técnicos, árbitros, tarjetas y goles minuto a minuto en partidos amistosos.',
      'Permitida la actualización directa de actas en competiciones amistosas y la sincronización de alineaciones y goleadores tanto al importar desde Auditoría como desde el informe del acta.'
    ]
  },
  {
    version: '1.7.5',
    date: '01 Diciembre 2026',
    type: 'fix',
    title: 'Recuperación de partidos amistosos oficiales FCF en Auditoría',
    changes: [
      'Recuperada la consulta oficial de amistosos de la FCF (/api/competition/amistosos) con detección automática del código interno de club para incluir todos los amistosos oficiales jugados y programados.',
      'Corregido el emparejamiento por equipo, fecha, hora y acta oficial FCF en Auditoría, evitando que se descarten partidos programados o amistosos entre equipos sin grupo de liga.'
    ]
  },
  {
    version: '1.7.4',
    date: '01 Diciembre 2026',
    type: 'fix',
    title: 'Propuesta completa de jugadores en pista para gol y los otros 4 en asistencia',
    changes: [
      'Corregido el selector de goleador para mostrar siempre a todos los jugadores en pista de nuestro equipo (incluidos jugadores cedidos y evitando conflictos visuales de animación).',
      'Corregido el selector de asistencia para excluir al jugador que marcó el gol y proponer únicamente a los otros 4 jugadores en pista.'
    ]
  },
  {
    version: '1.7.3',
    date: '30 Noviembre 2026',
    type: 'fix',
    title: 'Visibilidad de partidos y competiciones amistosas',
    changes: [
      'Optimizada la herencia de categorías en competiciones amistosas y personalizadas para que aparezcan correctamente en las vistas de partidos y competiciones al filtrar por categoría o equipo.'
    ]
  },
  {
    version: '1.7.2',
    date: '30 Noviembre 2026',
    type: 'fix',
    title: 'Filtro estricto de jugadores en pista al marcar gol y rivales completos',
    changes: [
      'Al marcar gol para nuestro equipo, ahora se proponen exclusivamente los jugadores que se encuentran en pista (los jugadores en banquillo ya no aparecen).',
      'Para el equipo rival, dado que no se gestiona alineación en pista, se siguen proponiendo todos los jugadores del equipo.'
    ]
  },
  {
    version: '1.7.1',
    date: '30 Noviembre 2026',
    type: 'fix',
    title: 'Propuesta de jugadores en pista al marcar y opción de gol en propia',
    changes: [
      'Corregido el selector de goleador en vivo para proponer y destacar siempre a los jugadores en pista al marcar.',
      'Añadida la opción de marcar "Gol en propia puerta" con su respectivo check, sumando automáticamente el tanto al marcador del equipo rival.'
    ]
  },
  {
    version: '1.7.0',
    date: '30 Noviembre 2026',
    type: 'feature',
    title: 'Colocación táctica inteligente al entrar a pista',
    changes: [
      'Al meter a un jugador en pista desde el banquillo (doble clic o doble toque táctil), el sistema busca automáticamente la posición libre óptima según su demarcación principal y lado preferido, priorizando su posición secundaria si la principal está ocupada.'
    ]
  },
  {
    version: '1.6.1',
    date: '30 Noviembre 2026',
    type: 'fix',
    title: 'Cronos de jugadores en pista en tiempo real',
    changes: [
      'Corregido el congelamiento de los cronos de jugadores en pista: ahora avanzan cada segundo en tiempo real junto al marcador en todas las vistas (A, B y C).',
      'Sincronizado el reloj vivo al pausar, reanudar, cambiar de parte o realizar sustituciones y eventos para evitar pérdidas o saltos de segundos en pista.'
    ]
  },
  {
    version: '1.6.0',
    date: '30 Noviembre 2026',
    type: 'feature',
    title: 'Control de umbral Rojo de cansancio',
    changes: [
      'Añadido ajuste independiente en minutos para el semáforo rojo (Cansado / Fatiga) tanto en En Vivo → Semáforo como en Ajustes.',
      'Perfiles rápidos actualizados con ambos tiempos (Intenso 3m/4m, Estándar 5m/7m, Conservador 8m/10m) y rango visual Verde · Amarillo · Rojo.'
    ]
  },
  {
    version: '1.5.0',
    date: '30 Noviembre 2026',
    type: 'feature',
    title: 'Historial de cambios en Acerca de',
    changes: [
      'Añadido registro visible de novedades y correcciones por versión dentro del modal Acerca de.',
      'Control centralizado de versionado semántico automático (parches +0.0.1 y nuevas funciones +0.1.0).'
    ]
  },
  {
    version: '1.4.0',
    date: '30 Noviembre 2026',
    type: 'feature',
    title: 'Control rápido de Semáforo en Vivo',
    changes: [
      'Nuevo botón rápido de Semáforo junto a Ajustes en la vista en vivo.',
      'Perfiles de 1 toque (Intenso, Estándar, Conservador y Apagado) y 3 criterios (Físico por turno, Mixto y Reparto Fair Play).',
      'Guardado por partido o como predeterminado sincronizado con Ajustes generales.'
    ]
  },
  {
    version: '1.3.1',
    date: '30 Noviembre 2026',
    type: 'fix',
    title: 'Doble toque móvil en pista y banquillo',
    changes: [
      'Corregido el doble toque en pantallas táctiles móviles para mover jugadores entre banquillo y pista en todos los diseños.'
    ]
  },
  {
    version: '1.3.0',
    date: '30 Noviembre 2026',
    type: 'feature',
    title: 'Optimización general y doble clic en vivo',
    changes: [
      'Mejora general de fluidez y rendimiento en pestañas, listas y directo.',
      'Restaurado el doble clic para entrar o salir de pista tanto con huecos libres como con quinteto completo.'
    ]
  }
];
