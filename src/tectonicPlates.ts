/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Principales límites de placas tectónicas y fallas sísmicas activas
 * Clasificación: Subducción / Convergente, Dorsal / Divergente, Transformante
 */

export type FaultType = 'subduction' | 'divergent' | 'transform';

export interface TectonicFault {
  id: string;
  name: string;
  type: FaultType;
  coords: Array<[number, number]>; // [lat, lon]
}

export const TECTONIC_FAULTS: TectonicFault[] = [
  // =========================================================
  // ZONAS DE SUBDUCCIÓN Y CONVERGENCIA (Cinturón de Fuego y Alpes-Himalaya)
  // =========================================================
  {
    id: 'aleutian-trench',
    name: 'Fosa de las Aleutianas',
    type: 'subduction',
    coords: [
      [56.2, 162.5], [55.1, 166.0], [53.2, 171.5], [51.6, 177.0],
      [51.1, -178.0], [51.5, -172.0], [52.6, -166.5], [54.2, -160.5],
      [56.0, -155.0], [57.8, -150.2], [59.5, -146.5]
    ]
  },
  {
    id: 'kuril-kamchatka-japan',
    name: 'Fosa Kuriles - Kamchatka - Japón',
    type: 'subduction',
    coords: [
      [56.2, 162.5], [53.5, 161.2], [50.5, 158.0], [47.5, 154.5],
      [44.6, 150.2], [42.0, 146.0], [40.2, 144.2], [38.0, 143.8],
      [35.2, 142.3], [33.5, 141.6]
    ]
  },
  {
    id: 'izu-bonin-mariana',
    name: 'Fosa Izu - Bonin - Marianas',
    type: 'subduction',
    coords: [
      [33.5, 141.6], [30.5, 142.2], [27.0, 143.1], [23.5, 144.5],
      [20.0, 147.2], [16.5, 147.8], [13.2, 146.5], [11.4, 143.5], [11.2, 140.5]
    ]
  },
  {
    id: 'ryukyu-philippine',
    name: 'Fosa Ryukyu - Filipinas',
    type: 'subduction',
    coords: [
      [31.5, 132.0], [28.2, 129.8], [25.3, 126.5], [23.5, 122.2],
      [20.5, 122.5], [16.5, 123.4], [13.0, 125.6], [9.5, 127.0],
      [6.0, 127.2], [2.5, 126.5]
    ]
  },
  {
    id: 'sunda-java-trench',
    name: 'Fosa de Sonda - Sumatra - Java',
    type: 'subduction',
    coords: [
      [18.5, 93.2], [14.0, 92.2], [9.5, 91.5], [5.2, 93.2],
      [1.5, 96.4], [-2.5, 99.6], [-6.2, 103.5], [-8.8, 108.5],
      [-10.2, 114.0], [-10.5, 119.5], [-9.2, 124.5], [-7.0, 130.5]
    ]
  },
  {
    id: 'melanesia-new-guinea',
    name: 'Arco Nueva Guinea - Salomón - Vanuatu',
    type: 'subduction',
    coords: [
      [-1.0, 134.0], [-3.2, 140.0], [-5.2, 146.0], [-6.5, 151.5],
      [-8.8, 156.5], [-10.8, 161.5], [-13.0, 165.8], [-16.5, 166.8],
      [-19.8, 168.5], [-22.2, 171.2]
    ]
  },
  {
    id: 'tonga-kermadec-nz',
    name: 'Fosa de Tonga - Kermadec - Hikurangi',
    type: 'subduction',
    coords: [
      [-15.2, -172.5], [-18.5, -172.8], [-22.5, -174.2], [-26.5, -175.4],
      [-31.0, -177.2], [-35.2, -178.6], [-38.5, 178.6], [-41.8, 175.6]
    ]
  },
  {
    id: 'middle-america-trench',
    name: 'Trinchera Mesoamericana (Cocos - Norteamérica / Orizaba)',
    type: 'subduction',
    coords: [
      [20.6, -106.2], [19.0, -104.9], [17.4, -102.3], [15.9, -98.8],
      [14.9, -95.2], [13.8, -92.6], [12.3, -89.6], [10.6, -86.8],
      [8.6, -84.2], [7.2, -82.6]
    ]
  },
  {
    id: 'peru-chile-trench',
    name: 'Fosa de Perú - Chile (Nazca - Sudamérica)',
    type: 'subduction',
    coords: [
      [5.5, -78.2], [1.5, -80.5], [-3.2, -81.6], [-8.0, -80.8],
      [-12.5, -78.4], [-16.8, -74.8], [-19.6, -71.5], [-24.0, -71.3],
      [-29.5, -72.1], [-34.2, -73.0], [-39.5, -74.6], [-44.8, -75.5]
    ]
  },
  {
    id: 'lesser-antilles-arc',
    name: 'Arco de las Antillas Menores',
    type: 'subduction',
    coords: [
      [19.5, -65.0], [18.6, -61.8], [16.5, -60.2], [14.2, -60.0],
      [11.8, -60.6], [10.4, -62.0]
    ]
  },
  {
    id: 'cascadia-subduction',
    name: 'Zona de Subducción de Cascadia',
    type: 'subduction',
    coords: [
      [40.4, -125.0], [42.8, -125.2], [45.5, -125.1], [48.2, -126.2], [50.2, -128.4]
    ]
  },
  {
    id: 'hellenic-arc',
    name: 'Arco Helénico y Chipre',
    type: 'subduction',
    coords: [
      [38.5, 20.2], [36.2, 21.8], [34.4, 24.5], [35.0, 27.6],
      [35.6, 30.8], [34.6, 33.8], [36.2, 36.0]
    ]
  },
  {
    id: 'himalayan-zagros-front',
    name: 'Cinturón Alpino - Zagros - Himalaya',
    type: 'subduction',
    coords: [
      [36.5, 36.5], [37.5, 42.0], [34.5, 46.5], [30.2, 51.5],
      [27.2, 56.5], [25.2, 62.5], [27.5, 67.0], [32.5, 70.5],
      [34.8, 74.5], [32.0, 78.2], [28.6, 83.5], [27.2, 88.5],
      [27.6, 94.0], [25.5, 96.5], [21.0, 94.5]
    ]
  },

  // =========================================================
  // DORSALES OCEÁNICAS Y RIFTS DIVERGENTES
  // =========================================================
  {
    id: 'mid-atlantic-north',
    name: 'Dorsal Mesoatlántica Norte',
    type: 'divergent',
    coords: [
      [71.0, -8.5], [66.5, -17.5], [63.8, -22.5], [58.0, -32.2],
      [52.5, -34.5], [46.0, -27.8], [39.5, -29.8], [33.0, -39.2],
      [24.0, -45.5], [15.5, -45.2], [8.5, -39.0], [2.5, -31.0], [0.0, -24.0]
    ]
  },
  {
    id: 'mid-atlantic-south',
    name: 'Dorsal Mesoatlántica Sur',
    type: 'divergent',
    coords: [
      [0.0, -24.0], [-2.5, -14.5], [-8.0, -13.2], [-15.5, -13.5],
      [-23.5, -13.8], [-32.0, -14.5], [-40.5, -16.5], [-48.5, -10.5],
      [-54.5, -1.5]
    ]
  },
  {
    id: 'east-pacific-rise',
    name: 'Dorsal del Pacífico Oriental',
    type: 'divergent',
    coords: [
      [23.2, -108.5], [18.5, -106.5], [12.5, -103.8], [6.5, -102.2],
      [2.0, -102.0], [-4.5, -106.0], [-11.5, -110.5], [-18.5, -113.5],
      [-26.5, -113.8], [-34.5, -111.5], [-42.0, -110.0], [-51.5, -114.5],
      [-56.5, -124.0], [-61.5, -145.0]
    ]
  },
  {
    id: 'galapagos-cocos-ridge',
    name: 'Rift de Galápagos (Cocos - Nazca)',
    type: 'divergent',
    coords: [
      [2.0, -102.0], [1.5, -96.0], [0.8, -90.5], [1.2, -85.5], [4.5, -82.8]
    ]
  },
  {
    id: 'indian-ridge-system',
    name: 'Dorsal Índica Central y Sudoriental',
    type: 'divergent',
    coords: [
      [12.5, 44.0], [11.8, 51.5], [9.5, 58.0], [3.5, 64.5],
      [-5.5, 68.2], [-14.5, 66.5], [-24.5, 69.8], [-32.5, 77.5],
      [-41.5, 86.0], [-48.5, 102.0], [-51.5, 125.0], [-56.0, 148.0],
      [-62.5, 165.0]
    ]
  },
  {
    id: 'southwest-indian-ridge',
    name: 'Dorsal Índica Suroccidental',
    type: 'divergent',
    coords: [
      [-24.5, 69.8], [-31.5, 58.0], [-38.5, 47.0], [-44.5, 36.0],
      [-50.5, 22.0], [-53.8, 8.0], [-54.5, -1.5]
    ]
  },
  {
    id: 'east-african-rift',
    name: 'Rift de África Oriental y Mar Rojo',
    type: 'divergent',
    coords: [
      [27.5, 34.2], [21.0, 38.2], [14.5, 41.8], [10.5, 41.2],
      [6.5, 38.0], [1.5, 36.2], [-3.5, 35.8], [-8.5, 34.2], [-14.5, 34.8]
    ]
  },

  // =========================================================
  // FALLAS TRANSFORMANTES Y DE DESGARRE CONTINENTAL
  // =========================================================
  {
    id: 'san-andreas-system',
    name: 'Sistema de Falla de San Andrés y Golfo de California',
    type: 'transform',
    coords: [
      [40.4, -124.5], [38.2, -123.0], [36.5, -121.2], [34.4, -118.2],
      [32.8, -115.4], [29.8, -113.5], [26.2, -110.5], [23.2, -108.5]
    ]
  },
  {
    id: 'queen-charlotte-fairweather',
    name: 'Falla Queen Charlotte - Fairweather',
    type: 'transform',
    coords: [
      [50.2, -128.4], [52.8, -132.4], [56.2, -135.8], [58.8, -138.2], [59.8, -142.5]
    ]
  },
  {
    id: 'north-anatolian-fault',
    name: 'Falla de Anatolia del Norte',
    type: 'transform',
    coords: [
      [40.2, 26.2], [40.7, 29.5], [40.8, 33.5], [40.5, 37.5],
      [39.6, 40.8], [39.1, 42.5]
    ]
  },
  {
    id: 'dead-sea-east-anatolian',
    name: 'Falla del Mar Muerto - Anatolia Oriental',
    type: 'transform',
    coords: [
      [28.5, 34.6], [31.5, 35.4], [34.2, 36.1], [36.6, 36.6],
      [37.9, 38.6], [39.1, 41.2]
    ]
  },
  {
    id: 'motagua-cayman-transform',
    name: 'Falla Motagua - Fosa de las Caimán',
    type: 'transform',
    coords: [
      [14.8, -91.5], [15.5, -88.2], [17.4, -84.2], [18.9, -79.2],
      [19.5, -74.5], [19.7, -69.5], [19.5, -65.0]
    ]
  },
  {
    id: 'azores-gibraltar-transform',
    name: 'Zona de Fractura Azores - Gibraltar',
    type: 'transform',
    coords: [
      [39.5, -29.8], [37.5, -22.5], [36.8, -14.5], [36.0, -7.2], [35.8, -2.5]
    ]
  },
  {
    id: 'alpine-fault-nz',
    name: 'Falla Alpina (Nueva Zelanda)',
    type: 'transform',
    coords: [
      [-41.8, 175.6], [-42.5, 172.0], [-43.8, 169.2], [-45.8, 166.5],
      [-51.0, 163.5], [-56.0, 158.0], [-61.5, 154.0]
    ]
  },
  {
    id: 'scotia-arc',
    name: 'Arco y Fallas de Escocia',
    type: 'transform',
    coords: [
      [-54.8, -68.0], [-54.5, -56.0], [-54.2, -40.0], [-56.0, -26.5],
      [-60.2, -28.0], [-61.0, -45.0], [-58.5, -64.0]
    ]
  }
];
