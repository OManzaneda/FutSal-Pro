export const APP_VERSION = '1.7.28';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const APP_RELEASE_DATE = '29 Diciembre 2026';

export interface AppChangelogEntry {
  version: string;
  date: string;
  type: 'feature' | 'fix';
  title: string;
  changes: string[];
}

export const APP_CHANGELOG: AppChangelogEntry[] = [
  {
    version: '1.7.28',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Reinicio completo del partido incluyendo desactivación de cambios automáticos y calculadora de rotación',
    changes: [
      'Al reiniciar un partido, se restablecen por completo todos los estados iniciales, desactivando los cambios automáticos (scheduled rotation) y limpiando los planes de rotación guardados.'
    ]
  },
  {
    version: '1.7.27',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Optimización de rendimiento y ajuste del aviso de cambios a 1 minuto',
    changes: [
      'Optimizado el rendimiento general y la fluidez de renderizado en vistas de partidos y plantillas.',
      'Ajustadas las flechas e indicadores de cambio automático para que aparezcan exactamente cuando falta 1 minuto para la sustitución.'
    ]
  },
  {
    version: '1.7.26',
    date: '29 Diciembre 2026',
    type: 'fix',
    title: 'Mostrar todos los partidos en Competiciones sin filtro automático de club',
    changes: [
      'Eliminado el filtro automático por equipos del club en la página de Competiciones para mostrar todos los partidos de cada liga y filtrar solo cuando se selecciona un equipo en el selector.',
      'Mantenido el filtro de equipos del club exclusivamente en la página de Partidos.'
    ]
  },
  {
    version: '1.7.25',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Pases encadenados en vivo en las 3 vistas y control en Ajustes de Pista',
    changes: [
      'Activada la animación del balón clásico en las tres vistas de En Vivo (A, B y C) cuando el crono está en marcha.',
      'Corregida la circulación del balón para que cada pase salga siempre del jugador que acaba de recibirlo y rote de forma continua entre los 4 jugadores de pista y el portero.',
      'Añadido el interruptor de activación en Ajustes Generales -> Pista.'
    ]
  },
  {
    version: '1.7.24',
    date: '29 Diciembre 2026',
    type: 'fix',
    title: 'Corrección de variable isTimerRunning y fechas futuras de partidos',
    changes: [
      'Corregido el fallo de referencia de isTimerRunning y useEffect en la pista de En Vivo que bloqueaba la aplicación.',
      'Afinada la comprobación de fecha futura en partidos sin acta para no alterar partidos programados para el día de hoy.'
    ]
  },
  {
    version: '1.7.23',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Animación de pases en vivo y corrección de partidos futuros sin jugar',
    changes: [
      'Implementada la animación dinámica de circulación de balón entre los jugadores en pista cuando el crono del partido está activo en En Vivo.',
      'Corregido automáticamente el estado de partidos con fecha futura marcados erróneamente como finalizados (0-0) sin acta oficial, respetando siempre los cambios manuales del usuario.'
    ]
  },
  {
    version: '1.7.22',
    date: '29 Diciembre 2026',
    type: 'fix',
    title: 'Blindaje de arranque, saneado táctico y recuperación ante fallos de carga',
    changes: [
      'Corregido un fallo de renderizado al cargar tácticas antiguas o incompletas y corregido el orden de hooks en los avatares de pista.',
      'Añadido tiempo máximo de espera al iniciar datos locales para evitar bloqueos prolongados en pantalla de carga.',
      'Mejorado el aviso inicial de arranque y la pantalla de recuperación ante errores de caché o red.'
    ]
  },
  {
    version: '1.7.21',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Cancha entera en Vista C, porterías unificadas y cuadrícula doble espejo 5×6+POR',
    changes: [
      'Igualada la altura real de las porterías en cancha entera con respecto a media cancha (sin estiramiento vertical) en todas las vistas.',
      'Añadida la pista de Cancha Entera en Vista C (500/880) y duplicadas en espejo las posiciones de campo a 30 huecos (5×6) manteniendo únicamente nuestra portería inferior (POR).',
      'Adaptado el editor de Tácticas a Cancha Entera o Media Cancha según la vista activa en Vivo, con guardado independiente, conversión automática y etiqueta Entera/Media en sistemas guardados.'
    ]
  },
  {
    version: '1.7.20',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Pista y cuadrícula 5×4 unificadas en Vistas A, B y Tácticas',
    changes: [
      'Las Vistas A y B usan ahora la misma media pista (500/440) y cuadrícula 5×4 de posiciones que la Vista C, manteniendo todas las opciones de configuración de pista y avatares.',
      'El editor de Tácticas adopta la misma pista y posiciones que la Vista C e incorpora selector Snap (prioritario) y Libre.',
      'En Vista A los botones de acción/evento quedan alineados entre el borde superior e inferior de la pista, y en Vista B los avatares del banquillo igualan el tamaño de los de pista.'
    ]
  },
  {
    version: '1.7.19',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Selector de nombre en avatar en Ajustes de partido',
    changes: [
      'En Ajustes de partido, la fecha y la hora pasan a mostrarse siempre en dos columnas (también en móvil) para ganar espacio.',
      'Añadido un selector de 4 botones (Nombre, Apellido, Nombre + Apellido, Apodo) que hereda por defecto la configuración de la ficha del equipo y permite personalizar cada partido.',
      'Los avatares de la pista, el banquillo y el cartel de cambios automáticos aplican ahora la prioridad: Ajuste del partido → Ficha del equipo → Ajuste global.'
    ]
  },
  {
    version: '1.7.18',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Botones de Deshacer y Recalcular más grandes (×1,5) en el cartel automático',
    changes: [
      'Aumentado el tamaño de los botones e iconos de Deshacer y Recalcular a ×1,5 para pulsarlos con mayor comodidad en En Vivo.'
    ]
  },
  {
    version: '1.7.17',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Mejora visual y formato de nombres en el cartel de cambio automático',
    changes: [
      'Los botones de Deshacer (ahora solo icono) y Recalcular se sitúan debajo de Próx: para liberar todo el ancho para los cambios.',
      'Los nombres de jugadores ya no se cortan y siguen el modo configurado en Ajustes (nombre, apellido, nombre + apellido o apodo).'
    ]
  },
  {
    version: '1.7.16',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Cartel de cambio automático en columna, hora por parte y sin aviso flotante',
    changes: [
      'El cartel de cambio automático en En Vivo y las flechas de pista muestran el minuto igual que el crono de la parte actual (ej. 3:00 en lugar de 28:00 en la 2ª parte), añadiendo (2ª) si el próximo cambio pertenece a la siguiente parte.',
      'Los cambios del cartel se muestran en una sola columna vertical para leerlos fácilmente de un vistazo.',
      'Eliminado el aviso flotante (toast) al ejecutarse los cambios automáticos.'
    ]
  },
  {
    version: '1.7.15',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Colocación automática por posición al alinear los 5 iniciales y rotar',
    changes: [
      'Al confirmar los 5 iniciales (desde el aviso de inicio de parte o la calculadora de Rotación) y tras cambios automáticos en En Vivo, el portero se coloca en portería y los 4 jugadores de campo se ubican en la posición del sistema que coincida con su rol principal (y lado IZQ/DER).',
      'Si no hay coincidencia principal, se respeta su posición alternativa, después comodín (Libre) y por último el hueco disponible.'
    ]
  },
  {
    version: '1.7.14',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: '5 Iniciales libres (1 Portero + 4 Campo) en Aviso y Calculadora de Rotación',
    changes: [
      'Tanto el aviso de inicio de parte como la calculadora de Rotación ahora permiten elegir 5 iniciales (1 Portero + 4 de campo) con cualquier jugador convocado, sin bloquear por posición.',
      'Los porteros habituales o con alternativa de portero pueden entrar como jugadores de campo, y cualquier jugador de campo puede asignarse en portería con intercambio automático.',
      'El motor de rotación automática respeta el portero asignado en cada parte para no sacarlo como cambio de pista e incluir en la rotación a los porteros que jueguen en campo.'
    ]
  },
  {
    version: '1.7.13',
    date: '29 Diciembre 2026',
    type: 'fix',
    title: 'Recálculo automático de rotación en cada cambio manual en En Vivo',
    changes: [
      'Corregido el fallo que bloqueaba el recálculo automático en cambios manuales consecutivos o tras guardar el plan con Auto Cambios activo.',
      'Ahora la rotación futura también se recalcula al instante si el cambio manual o la tarjeta roja ocurren en pausa o durante un tiempo muerto, incluyendo jugadores cedidos.'
    ]
  },
  {
    version: '1.7.12',
    date: '29 Diciembre 2026',
    type: 'feature',
    title: 'Acceso directo a Competiciones desde fichas de equipo y enlace ais-pre en Ajustes',
    changes: [
      'Al pulsar una competición desde la ficha de cualquier equipo (propio o rival), se abre directamente la página de Competiciones con esa liga seleccionada y su categoría/temporada ajustadas.',
      'Añadido el enlace compartido ais-pre (con opciones de copiar y abrir en nueva pestaña) justo debajo de ais-dev en Ajustes Generales → Datos → Entorno y URL de Conexión.'
    ]
  },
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
