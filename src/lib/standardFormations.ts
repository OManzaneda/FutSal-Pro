export interface Position {
  id: string;
  x: number;
  y: number;
  label: string;
}

export const STANDARD_FORMATIONS: { name: string; desc: string; positions: Position[] }[] = [
  {
    name: '1-2-1 (Rombo)',
    desc: 'Estándar y equilibrado',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 58, label: 'Cierre' },
      { id: 'POS_2', x: 18, y: 42, label: 'Ala Izq' },
      { id: 'POS_3', x: 82, y: 42, label: 'Ala Der' },
      { id: 'POS_4', x: 50, y: 18, label: 'Pívot' }
    ]
  },
  {
    name: '2-2 (Cuadrado)',
    desc: 'Salida de presión y equilibrio',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 28, y: 58, label: 'Cierre I' },
      { id: 'POS_2', x: 72, y: 58, label: 'Cierre D' },
      { id: 'POS_3', x: 28, y: 24, label: 'Ala-Pívot I' },
      { id: 'POS_4', x: 72, y: 24, label: 'Ala-Pívot D' }
    ]
  },
  {
    name: '3-1 (Pívot Fijo)',
    desc: 'Ataque directo y juego de cara',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 62, label: 'Cierre' },
      { id: 'POS_2', x: 18, y: 44, label: 'Ala Izq' },
      { id: 'POS_3', x: 82, y: 44, label: 'Ala Der' },
      { id: 'POS_4', x: 50, y: 16, label: 'Pívot Fijo' }
    ]
  },
  {
    name: '4-0 (Línea / Rotación)',
    desc: 'Posesión continua y rupturas al espacio',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 15, y: 48, label: 'Banda I' },
      { id: 'POS_2', x: 38, y: 44, label: 'Cierre I' },
      { id: 'POS_3', x: 62, y: 44, label: 'Cierre D' },
      { id: 'POS_4', x: 85, y: 48, label: 'Banda D' }
    ]
  },
  {
    name: '5v4 (Portero-Jugador)',
    desc: 'Ataque en abanico de superioridad',
    positions: [
      { id: 'POS_0', x: 50, y: 52, label: 'PJ' },
      { id: 'POS_1', x: 18, y: 38, label: 'Ala I' },
      { id: 'POS_2', x: 82, y: 38, label: 'Ala D' },
      { id: 'POS_3', x: 22, y: 15, label: 'Esquina I' },
      { id: 'POS_4', x: 78, y: 15, label: 'Esquina D' }
    ]
  },
  {
    name: '1-1-2-1 (Embudo Y)',
    desc: 'Transición rápida y canalización en Y',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 64, label: 'Cierre' },
      { id: 'POS_2', x: 50, y: 44, label: 'Conector' },
      { id: 'POS_3', x: 82, y: 30, label: 'Ala Abierto' },
      { id: 'POS_4', x: 28, y: 18, label: 'Pívot Córner' }
    ]
  },
  {
    name: '1-2-1 (Rombo Bajo)',
    desc: 'Defensa replegada y salida a la contra',
    positions: [
      { id: 'POS_0', x: 50, y: 88, label: 'GK' },
      { id: 'POS_1', x: 50, y: 72, label: 'Cierre' },
      { id: 'POS_2', x: 26, y: 60, label: 'Ala Def I' },
      { id: 'POS_3', x: 74, y: 60, label: 'Ala Def D' },
      { id: 'POS_4', x: 50, y: 46, label: 'Acoso Pívot' }
    ]
  },
  {
    name: '2-1-1 (Presión Alta)',
    desc: 'Acoso asfixiante en salida rival',
    positions: [
      { id: 'POS_0', x: 50, y: 84, label: 'GK' },
      { id: 'POS_1', x: 50, y: 48, label: 'Cierre Escolta' },
      { id: 'POS_2', x: 25, y: 28, label: 'Acoso Ala I' },
      { id: 'POS_3', x: 75, y: 28, label: 'Acoso Ala D' },
      { id: 'POS_4', x: 50, y: 12, label: 'Presión Cierre' }
    ]
  }
];
