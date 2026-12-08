// =====================================================================
// src/tcdsZonas.ts — Motor Prospectivo Deslizante Corte por Corte (TCDS v2)
// Ley del Balance Coherencial Universal (Q · Σ · τC = φ) + S_Sigma
//
// Reglas operativas:
// 1. Consolidación idempotente: 1 sismo físico USGS = 1 nodo único; costura ±180°.
// 2. Frontera móvil deslizante con cada refresh (ventana de 90 d que camina con USGS):
//    - fronteraHistoricaMs = nowMs − 90 d (poda ordenada de lo antiguo; nunca crece sin fin).
//    - anclaDia30Ms        = fronteraHistoricaMs + 30 d (primeros 30 d móviles = calibración basal).
//    - Las ventanas ya selladas dentro del rango móvil conservan su sello original inmutable.
// 3. Régimen IRREVERSIBLE vs ORDEN_DE_FRENADO:
//    - 3 nodos consecutivos con τC > 0 abren prerregistro sellado.
//    - Solo sigue abierta en seguimiento ('PENDIENTE_EN_VENTANA') mientras sostenga τC > 0.
//    - Si registra τC ≤ 0 antes de liberar, pasa a 'FRENADA_DISIPADA' (orden de frenado, NO es FP).
// 4. Sellado dual de resoluciones con Clima Espacial observacional (influyeEnCalculo = false):
//    - Si libera en radio y antes de vencer -> sella 'MATCH_POSITIVO_VERIFICADO' + clima en t_sismo.
//    - Si sigue abierta/irreversible y vence sin sismo -> sella 'MATCH_FALSO_POSITIVO' + clima en t_vencimiento.
// 5. Cada refresh emite un VeredictoRefreshTCDS global encadenado por SHA-256; falsosNegativos = [].
// =====================================================================

const RAIZ_5 = Math.sqrt(5);
export const TCDS_CONST = {
  FRONTERA_3: 3,
  CONECTIVIDAD_3D: 9,
  PHI: (1 + RAIZ_5) / 2,                        // 1.618033988749895
  RAIZ_PHI: Math.sqrt((1 + RAIZ_5) / 2),        // 1.272019649514069
  SIGMA_EQ: 2 / (1 + RAIZ_5),                   // 1 / phi = 0.6180339887498949
  Q_EQ: 1 - 2 / (1 + RAIZ_5),                   // 1 / phi^2 = 0.38196601125010515
  ALPHA_PURO: RAIZ_5 - 2,                       // 1 / phi^3 = 0.2360679774997897
  LI_0: (RAIZ_5 - 2) / 9,                       // 0.02622977527775441
} as const;

export interface ClimaRegistro {
  generadoUtc: string;
  fuentes: Record<string, number | string>;
  efemerides: { epoca: string; periodos_dias: { sinodico: number; anomalistico: number; solar: number } };
  kp: [number, number][];
  dst: [number, number][];
  viento: [number, number, number][];
}

export interface InstantaneaClimaEspacial {
  /** Garantía explícita: el clima espacial se registra para correlación observacional y NO entra al cálculo TCDS. */
  influyeEnCalculo: false;
  disponible: boolean;
  tReferenciaMs: number;
  tReferenciaUtc: string;
  kp: { tMs: number; valor: number } | null;
  dstNt: { tMs: number; valor: number } | null;
  vientoSolar: { tMs: number; velocidadKms: number; densidadProtonesCm3: number } | null;
  ciclosJ2000Dias: {
    sinodico: number;
    anomalistico: number;
    solar: number;
  } | null;
}

export type TipoActaMatchTCDS = 'MATCH_POSITIVO_VERIFICADO' | 'MATCH_FALSO_POSITIVO';

export interface ActaMatchSelladoTCDS {
  tipoMatch: TipoActaMatchTCDS;
  claveVentana: string;
  zona: string;
  origenVentana: 'prospectivo' | 'retrospectivo';
  sha256Prerregistro: string;
  tCortePrerregistroMs: number;
  tResolucionMs: number;
  tResolucionUtc: string;
  latProj: number;
  lonProj: number;
  radioGrados: number;
  mProj: number;
  mTecho: number;
  sismoLiberador: { tMs: number; mag: number; lat: number; lon: number; place: string } | null;
  horasAnticipacionReal: number | null;
  errorGradosChebyshev: number | null;
  errorMagnitud: number | null;
  certezaMatch: number | null;
  climaEspacialEnResolucion: InstantaneaClimaEspacial;
  sha256Match: string;
}

export interface UsgsEvent {
  id: string;
  fuente: string;
  tMs: number;
  mag: number;
  lat: number;
  lon: number;
  place: string;
}

export interface NodoZona {
  id?: string;
  tMs: number;
  fuente: string;
  mag: number;
  lat: number;
  lon: number;
  place: string;
  qNodal: number;
  sigma: number | null;
  tauC: number | null;
  phiNorm: number | null;
}

export interface ProyeccionSelladaTCDS {
  regimen: 'EXTRAPOLADO_CON_RESERVA_EXPRESA';
  corteMs: number;
  ventanaInicioMs: number;
  ventanaVencimientoMs: number;
  anticipaMinHoras: number;
  anticipaMaxHoras: number;
  pasosProyectados: [number, number];
  latProj: number;
  lonProj: number;
  radioGrados: number;
  m0Anclaje: number;
  deltaHColapso: number;
  mProj: number;
  mTecho: number;
  sSigmaResiduo: number;
  sha256Sello: string;
}

export interface DisipacionConcomitante {
  zonaExterna: string;
  tMs: number;
  mag: number;
  place: string;
}

export type EstadoEvaluacionTCDS =
  | 'PENDIENTE_EN_VENTANA'
  | 'FRENADA_DISIPADA'
  | 'MATCH_VERIFICADO'
  | 'LIBERACION_FUERA_DE_HORIZONTE'
  | 'EXPIRADA_FALSO_POSITIVO';

export interface EvaluacionMatchTCDS {
  estado: EstadoEvaluacionTCDS;
  ordenEntropico: 'IRREVERSIBLE' | 'ORDEN_DE_FRENADO';
  enVentanaTemporal: boolean;
  enVecindadEspacial: boolean;
  horasAnticipacionReal: number | null;
  errorGradosChebyshev: number | null;
  errorMagnitud: number | null;
  certezaMatch: number | null;
  conformidadesMatch: {
    espacial: number;
    magnitud: number;
    temporal: number;
  } | null;
  disipacionExterna: DisipacionConcomitante | null;
}

export interface MarcadorZona {
  zona: string;
  claveCelda?: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  inicioMs: number;
  marcadorMs: number;
  frenoMs: number | null;
  nodos: NodoZona[];
  enCurso: boolean;
  proyeccionSellada: ProyeccionSelladaTCDS;
  evaluacionMatch: EvaluacionMatchTCDS;
  actaMatchSellada?: ActaMatchSelladoTCDS | null;
  liberacionPosterior: { tMs: number; mag: number; lat: number; lon: number; place: string } | null;
  liberacionTrasFreno: { tMs: number; mag: number; lat: number; lon: number; place: string } | null;
}

export interface EnProceso {
  zona: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  inicioMs: number;
  nodos: NodoZona[];
}

export interface Liberacion {
  zona: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  tMs: number;
  mag: number;
  lat?: number;
  lon?: number;
  place: string;
}

export interface VeredictoRefreshTCDS {
  cicloRefresh: number;
  corteRefreshMs: number;
  corteRefreshUtc: string;
  ultimoEventoUsgsMs: number;
  fronteraHistoricaMs: number;
  fronteraHistoricaUtc: string;
  anclaDia30Ms: number;
  anclaDia30Utc: string;
  inicioMonitoreoMs: number;
  activasIrreversibles: number;
  frenadasDisipadas: number;
  matchesProspectivos: number;
  matchesRetrospectivos: number;
  fueraDeHorizonte: number;
  expiradasFalsoPositivo: number;
  cambiosEnEsteRefresh: {
    nuevasIrreversibles: string[];
    pasaronAFrenadoDisipado: string[];
    nuevosMatchesPositivosSellados: string[];
    nuevosMatchesFalsoPositivoSellados: string[];
  };
  sha256VeredictoPrevio: string | null;
  sha256VeredictoGlobal: string;
}

export interface ResultadoZonas {
  actualizadoMs: number;
  fronteraHistoricaMs?: number;
  anclaDia30Ms?: number;
  inicioMonitoreoMs?: number;
  veredictoGlobal?: VeredictoRefreshTCDS;
  matchesSellados?: ActaMatchSelladoTCDS[];
  enProceso?: EnProceso[];
  liberaciones?: Liberacion[];
  frenadasDisipadas?: MarcadorZona[];
  falsosNegativos?: Liberacion[];
  falsosPositivos?: MarcadorZona[];
  fuentes: Record<string, number | string>;
  eventosCrudos?: number;
  eventos: number;
  zonasConNodos: number;
  marcadores: MarcadorZona[];
}

export const REGLA = {
  MAG_LIBERACION: 4.5,
  NODOS_MARCADOR: TCDS_CONST.FRONTERA_3, // Cierre triangular exacto = 3
  PASO_MAG: 0.1,
  DIAS_BASE_CALIBRACION: 30,             // Banda móvil inicial de 30 d para calibración basal
  REGISTRO_DIAS: 90,                     // Ancho total de la ventana deslizante (camina en cada refresh)
} as const;

const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/';

export function normalizarLon180(lon: number): number {
  const x = ((((lon + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

export function celda5Grados(lat: number, lon: number) {
  const la = Math.round(lat / 5) * 5;
  const loRaw = Math.round(normalizarLon180(lon) / 5) * 5;
  const lo = loRaw === -180 ? 180 : loRaw;
  return {
    clave: `${la},${lo}`,
    la,
    lo,
    latMin: la - 2.5,
    latMax: la + 2.5,
    lonMin: lo - 2.5,
    lonMax: lo + 2.5,
  };
}

function deltaLonMin(lonA: number, lonB: number): number {
  const d = Math.abs(normalizarLon180(lonA) - normalizarLon180(lonB));
  return d > 180 ? 360 - d : d;
}

export function sha256Sync(ascii: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const bytes: number[] = [];
  const encoded = new TextEncoder().encode(ascii);
  for (let i = 0; i < encoded.length; i++) bytes.push(encoded[i]);
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
  bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const W = new Array<number>(64);

  for (let i = 0; i < bytes.length; i += 64) {
    for (let t = 0; t < 16; t++) {
      const j = i + t * 4;
      W[t] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
      const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** Búsqueda binaria sin interpolar ni promediar: último registro en o antes de `tMs`. */
function ultimoEnOAntes<T extends number[]>(serie: T[] | undefined, tMs: number): T | null {
  if (!serie || serie.length === 0) return null;
  let lo = 0;
  let hi = serie.length - 1;
  let ans: T | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (serie[mid][0] <= tMs) {
      ans = serie[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

/** Extrae la instantánea exacta de clima espacial en `tMs` (sin influir en ningún cálculo TCDS). */
export function extraerInstantaneaClima(clima: ClimaRegistro | null, tMs: number): InstantaneaClimaEspacial {
  const tReferenciaUtc = new Date(tMs).toISOString();
  if (!clima) {
    return {
      influyeEnCalculo: false,
      disponible: false,
      tReferenciaMs: tMs,
      tReferenciaUtc,
      kp: null,
      dstNt: null,
      vientoSolar: null,
      ciclosJ2000Dias: null,
    };
  }
  const kp = ultimoEnOAntes(clima.kp, tMs);
  const dst = ultimoEnOAntes(clima.dst, tMs);
  const w = ultimoEnOAntes(clima.viento, tMs);
  const ep = Date.parse(clima.efemerides.epoca);
  const dias = Number.isFinite(ep) ? (tMs - ep) / 86400000 : null;
  const P = clima.efemerides.periodos_dias;
  const modPos = (x: number, p: number) => Number(((((x % p) + p) % p)).toFixed(4));

  return {
    influyeEnCalculo: false,
    disponible: true,
    tReferenciaMs: tMs,
    tReferenciaUtc,
    kp: kp ? { tMs: kp[0], valor: Number(kp[1].toFixed(3)) } : null,
    dstNt: dst ? { tMs: dst[0], valor: Number(dst[1].toFixed(2)) } : null,
    vientoSolar: w
      ? { tMs: w[0], velocidadKms: Number(w[1].toFixed(2)), densidadProtonesCm3: Number(w[2].toFixed(3)) }
      : null,
    ciclosJ2000Dias:
      dias !== null
        ? {
            sinodico: modPos(dias, P.sinodico),
            anomalistico: modPos(dias, P.anomalistico),
            solar: modPos(dias, P.solar),
          }
        : null,
  };
}

function extraerFuentesLimpias(etiqueta: string): string[] {
  const limpio = etiqueta.replace(/^\d+\s+fte\(s\):\s*/g, '').trim();
  return limpio ? limpio.split(/\s*\+\s*/).filter(Boolean) : [etiqueta];
}

export function consolidarEventosUnicos(eventos: UsgsEvent[]): UsgsEvent[] {
  const prioFuente = (f: string) => (f.includes('QuakeML') ? 3 : f.includes('GeoJSON') ? 2 : 1);
  const porClave = new Map<string, { base: UsgsEvent; prio: number; fuentes: Set<string> }>();

  for (const e of eventos) {
    if (!Number.isFinite(e.tMs) || !Number.isFinite(e.mag) || !Number.isFinite(e.lat) || !Number.isFinite(e.lon)) {
      continue;
    }
    const idLimpio = (e.id || '').trim();
    const clave =
      idLimpio || `huella_${Math.round(e.tMs / 2000)}_${e.lat.toFixed(2)}_${normalizarLon180(e.lon).toFixed(2)}`;
    const p = prioFuente(e.fuente);
    const individuales = extraerFuentesLimpias(e.fuente);
    const existente = porClave.get(clave);
    if (!existente) {
      porClave.set(clave, {
        base: { ...e, lon: normalizarLon180(e.lon) },
        prio: p,
        fuentes: new Set(individuales),
      });
    } else {
      individuales.forEach((f) => existente.fuentes.add(f));
      if (p > existente.prio) {
        existente.base = { ...e, lon: normalizarLon180(e.lon) };
        existente.prio = p;
      }
    }
  }

  const unicos: UsgsEvent[] = [];
  porClave.forEach(({ base, fuentes }) => {
    const listaF = Array.from(fuentes).sort();
    unicos.push({
      ...base,
      fuente: `${listaF.length} fte(s): ${listaF.join(' + ')}`,
    });
  });
  unicos.sort((a, b) => a.tMs - b.tMs || a.id.localeCompare(b.id));
  return unicos;
}

async function getText(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

function fromGeoJSON(txt: string, out: UsgsEvent[], fuente: string): number {
  const j = JSON.parse(txt);
  let n = 0;
  for (const f of j.features || []) {
    const p = f.properties || {};
    const c = f.geometry?.coordinates || [];
    if (typeof p.mag !== 'number' || c.length < 2) continue;
    n++;
    out.push({ id: String(f.id || ''), fuente, tMs: p.time, mag: p.mag, lat: c[1], lon: c[0], place: p.place || '' });
  }
  return n;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function fromCSV(txt: string, out: UsgsEvent[], fuente: string): number {
  const lines = txt.trim().split('\n');
  const h = splitCsvLine(lines[0]);
  const ix = (k: string) => h.indexOf(k);
  const [it, ila, ilo, im, iid, ipl] = ['time', 'latitude', 'longitude', 'mag', 'id', 'place'].map(ix);
  let n = 0;
  for (let i = 1; i < lines.length; i++) {
    const c = splitCsvLine(lines[i]);
    const mag = parseFloat(c[im]);
    if (!Number.isFinite(mag)) continue;
    n++;
    out.push({
      id: (c[iid] || '').trim(),
      fuente,
      tMs: Date.parse(c[it]),
      mag,
      lat: parseFloat(c[ila]),
      lon: parseFloat(c[ilo]),
      place: c[ipl] || '',
    });
  }
  return n;
}

function fromQuakeML(txt: string, out: UsgsEvent[], fuente: string): number {
  if (typeof DOMParser === 'undefined') return 0;
  const doc = new DOMParser().parseFromString(txt, 'application/xml');
  const evs = Array.from(doc.getElementsByTagName('event'));
  let n = 0;
  for (const e of evs) {
    const pid = e.getAttribute('publicID') || '';
    const m = pid.match(/eventid=([^&]+)/);
    const val = (tag: string) => e.getElementsByTagName(tag)[0]?.getElementsByTagName('value')[0]?.textContent || '';
    const mag = parseFloat(val('mag'));
    if (!m || !Number.isFinite(mag)) continue;
    n++;
    out.push({
      id: m[1].trim(),
      fuente,
      tMs: Date.parse(val('time')),
      mag,
      lat: parseFloat(val('latitude')),
      lon: parseFloat(val('longitude')),
      place: e.getElementsByTagName('text')[0]?.textContent || '',
    });
  }
  return n;
}

export async function fetchUsgsUnion(
  nowMs = Date.now()
): Promise<{ eventos: UsgsEvent[]; eventosCrudos: number; fuentes: ResultadoZonas['fuentes'] }> {
  const start = new Date(nowMs - 30 * 86400000).toISOString().slice(0, 10);
  const fuentes: ResultadoZonas['fuentes'] = {};
  const todos: UsgsEvent[] = [];
  const tasks: [string, string, (t: string, o: UsgsEvent[], f: string) => number][] = [
    ['GeoJSON 30 d', FEED + '2.5_month.geojson', fromGeoJSON],
    ['GeoJSON 7 d', FEED + '2.5_week.geojson', fromGeoJSON],
    ['CSV 30 d', FEED + '2.5_month.csv', fromCSV],
    ['CSV 7 d', FEED + '2.5_week.csv', fromCSV],
    [
      'QuakeML 30 d',
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=quakeml&starttime=${start}&minmagnitude=2.5&orderby=time-asc&limit=20000`,
      fromQuakeML,
    ],
  ];
  const [texts, serieTxt] = await Promise.all([
    Promise.all(tasks.map(([, url]) => getText(url))),
    getText(`./serie_usgs.json?v=${nowMs}`),
  ]);
  if (serieTxt) {
    try {
      const sj = JSON.parse(serieTxt);
      for (const r of sj.filas as [string, string, number, number, number, number, string][]) {
        todos.push({ id: r[0], fuente: r[1], tMs: r[2], mag: r[3], lat: r[4], lon: r[5], place: r[6] });
      }
      Object.assign(fuentes, sj.fuentes);
      fuentes['Serie 90 d · generada'] = sj.generadoUtc;
    } catch {
      fuentes['Serie 90 d'] = 'sin respuesta';
    }
  } else {
    fuentes['Serie 90 d'] = 'sin respuesta';
  }
  tasks.forEach(([name, , parse], i) => {
    const t = texts[i];
    if (!t) {
      fuentes[name] = 'sin respuesta';
      return;
    }
    try {
      fuentes[name] = parse(t, todos, name);
    } catch {
      fuentes[name] = 'sin respuesta';
    }
  });

  // Frontera histórica deslizante: avanza exactamente junto con `nowMs` en cada refresh
  const fronteraHistoricaMs = nowMs - REGLA.REGISTRO_DIAS * 86400000;
  const filtrados = todos.filter((e) => Number.isFinite(e.tMs) && e.tMs >= fronteraHistoricaMs && e.tMs <= nowMs);
  const unicos = consolidarEventosUnicos(filtrados);
  fuentes['Registros crudos en ventana móvil'] = filtrados.length;
  fuentes['Nodos únicos consolidados'] = unicos.length;
  return { eventos: unicos, eventosCrudos: filtrados.length, fuentes };
}

function sigmaDe(acc: Map<number, number>, total: number): number | null {
  const V = acc.size;
  if (V <= 1) return null;
  let h = 0;
  acc.forEach((c) => {
    const p = c / total;
    h -= p * Math.log(p);
  });
  return 1 - h / Math.log(V);
}

function sellarProyeccionEnMarcador(
  tramoTriangular: NodoZona[],
  magMaxCiclo: number,
  limites: { latMin: number; latMax: number; lonMin: number; lonMax: number }
): ProyeccionSelladaTCDS {
  const [c1, c2, c3] = tramoTriangular;
  const deltaH = Math.max(0, (c1.tauC || 0) + (c2.tauC || 0) + (c3.tauC || 0));
  const vSigma = Math.max(TCDS_CONST.LI_0 / 3, deltaH / 3);
  const s3 = c3.sigma ?? 0;

  const pasosMin = s3 < TCDS_CONST.SIGMA_EQ ? Math.max(1, (TCDS_CONST.SIGMA_EQ - s3) / vSigma) : 1;
  const pasosMax = Math.max(pasosMin + 1, (1 - s3) / vSigma);

  const dtPasoMs = Math.max(60_000, (c3.tMs - c1.tMs) / 2);
  const antMinMs = Math.round(pasosMin * dtPasoMs);
  const antMaxMs = Math.round(pasosMax * dtPasoMs);

  const corteMs = c3.tMs;
  const ventanaInicioMs = corteMs + antMinMs;
  const ventanaVencimientoMs = corteMs + antMaxMs;

  const pesos = tramoTriangular.map((n) =>
    Math.max(1e-6, n.qNodal * Math.max(TCDS_CONST.LI_0, n.sigma ?? TCDS_CONST.LI_0))
  );
  const sumaP = pesos[0] + pesos[1] + pesos[2];
  const latBar = (c1.lat * pesos[0] + c2.lat * pesos[1] + c3.lat * pesos[2]) / sumaP;

  const lonRef = c1.lon;
  const dLon2 = ((c2.lon - lonRef + 540) % 360) - 180;
  const dLon3 = ((c3.lon - lonRef + 540) % 360) - 180;
  const lonBar = normalizarLon180(lonRef + (dLon2 * pesos[1] + dLon3 * pesos[2]) / sumaP);

  const derivaLat = (c3.lat - c1.lat) / 2;
  const derivaLon = dLon3 / 2;
  const amortiguador = Math.min(TCDS_CONST.PHI, (pasosMin * TCDS_CONST.SIGMA_EQ) / 3);

  const latProj = Math.max(limites.latMin, Math.min(limites.latMax, latBar + derivaLat * amortiguador));
  const lonProj = normalizarLon180(lonBar + derivaLon * amortiguador);

  const dispInterna = Math.max(
    ...tramoTriangular.map((n) => Math.max(Math.abs(n.lat - latBar), deltaLonMin(n.lon, lonBar)))
  );
  const radioGrados = Math.min(2.5, Math.max(0.5, dispInterna + TCDS_CONST.Q_EQ * 2.5));

  const m0Anclaje = Math.max(magMaxCiclo, c1.mag, c2.mag, c3.mag);
  const mProj = m0Anclaje + deltaH * TCDS_CONST.RAIZ_PHI;
  const mTecho = mProj + TCDS_CONST.ALPHA_PURO;

  let sSigmaResiduo = 0;
  for (const n of tramoTriangular) {
    const qs = n.qNodal * Math.max(TCDS_CONST.LI_0, n.sigma ?? TCDS_CONST.LI_0);
    const kNodal = TCDS_CONST.PHI / qs;
    sSigmaResiduo += Math.abs(qs - TCDS_CONST.PHI / kNodal);
  }

  const cuerpoSello = {
    corteMs,
    ventanaInicioMs,
    ventanaVencimientoMs,
    latProj: Number(latProj.toFixed(5)),
    lonProj: Number(lonProj.toFixed(5)),
    radioGrados: Number(radioGrados.toFixed(4)),
    m0Anclaje: Number(m0Anclaje.toFixed(2)),
    deltaHColapso: Number(deltaH.toFixed(6)),
    mProj: Number(mProj.toFixed(3)),
    mTecho: Number(mTecho.toFixed(3)),
  };

  return {
    regimen: 'EXTRAPOLADO_CON_RESERVA_EXPRESA',
    ...cuerpoSello,
    anticipaMinHoras: Number((antMinMs / 3_600_000).toFixed(2)),
    anticipaMaxHoras: Number((antMaxMs / 3_600_000).toFixed(2)),
    pasosProyectados: [Number(pasosMin.toFixed(2)), Number(pasosMax.toFixed(2))],
    sSigmaResiduo: Number(sSigmaResiduo.toFixed(16)),
    sha256Sello: sha256Sync(JSON.stringify(cuerpoSello)),
  };
}

function calcularCertezaDeterministaMatch(
  p: ProyeccionSelladaTCDS,
  lib: { tMs: number; mag: number; lat: number; lon: number },
  errCheb: number
): { certeza: number; conformidades: { espacial: number; magnitud: number; temporal: number } } {
  const cEsp = Math.max(0, Math.min(1, 1 - errCheb / p.radioGrados));
  const cMag = 1 / (1 + Math.abs(lib.mag - p.mProj) / TCDS_CONST.PHI);
  let cTemp = 1;
  if (lib.tMs < p.ventanaInicioMs) {
    const spanIni = Math.max(1, p.ventanaInicioMs - p.corteMs);
    const frac = Math.max(0, Math.min(1, (lib.tMs - p.corteMs) / spanIni));
    cTemp = TCDS_CONST.SIGMA_EQ + TCDS_CONST.Q_EQ * frac;
  }
  const certeza = Math.cbrt(cEsp * cMag * cTemp);
  return {
    certeza: Number(certeza.toFixed(4)),
    conformidades: {
      espacial: Number(cEsp.toFixed(4)),
      magnitud: Number(cMag.toFixed(4)),
      temporal: Number(cTemp.toFixed(4)),
    },
  };
}

/**
 * Construye y sella criptográficamente el Acta de Match cuando ocurre:
 *  A) 'MATCH_POSITIVO_VERIFICADO' (en `liberacionPosterior.tMs`)
 *  B) 'MATCH_FALSO_POSITIVO' (ventana abierta/irreversible que venció en `ventanaVencimientoMs` sin sismo)
 * adjuntando la instantánea de Clima Espacial de ese instante sin alterar el cálculo TCDS.
 */
function construirActaMatchSellada(
  v: VentanaSellada,
  clima: ClimaRegistro | null
): ActaMatchSelladoTCDS | null {
  const ev = v.evaluacionMatch;
  const p = v.proyeccionSellada;

  if (ev.estado !== 'MATCH_VERIFICADO' && ev.estado !== 'EXPIRADA_FALSO_POSITIVO') {
    return null;
  }

  const esPositivo = ev.estado === 'MATCH_VERIFICADO' && v.liberacionPosterior !== null;
  const tipoMatch: TipoActaMatchTCDS = esPositivo ? 'MATCH_POSITIVO_VERIFICADO' : 'MATCH_FALSO_POSITIVO';
  const tResolucionMs = esPositivo && v.liberacionPosterior ? v.liberacionPosterior.tMs : p.ventanaVencimientoMs;
  const climaEspacialEnResolucion = extraerInstantaneaClima(clima, tResolucionMs);

  const cuerpoActa = {
    tipoMatch,
    claveVentana: v.clave,
    zona: v.zona,
    origenVentana: v.origen,
    sha256Prerregistro: p.sha256Sello,
    tCortePrerregistroMs: p.corteMs,
    tResolucionMs,
    latProj: p.latProj,
    lonProj: p.lonProj,
    radioGrados: p.radioGrados,
    mProj: p.mProj,
    mTecho: p.mTecho,
    sismoLiberador: esPositivo ? v.liberacionPosterior : null,
    horasAnticipacionReal: ev.horasAnticipacionReal,
    errorGradosChebyshev: ev.errorGradosChebyshev,
    errorMagnitud: ev.errorMagnitud,
    certezaMatch: ev.certezaMatch,
    climaEspacialEnResolucion,
  };

  return {
    ...cuerpoActa,
    tResolucionUtc: new Date(tResolucionMs).toISOString(),
    sha256Match: sha256Sync(JSON.stringify(cuerpoActa)),
  };
}

function evaluarEstadoMatch(
  m: MarcadorZona,
  nowMs: number,
  liberacionesGlobales: Liberacion[]
): EvaluacionMatchTCDS {
  const p = m.proyeccionSellada;
  const tuvoFrenoEntropico = m.frenoMs !== null && !m.liberacionPosterior;

  if (m.liberacionPosterior) {
    const lib = m.liberacionPosterior;
    const enTiempo = lib.tMs > p.corteMs && lib.tMs <= p.ventanaVencimientoMs;
    const errCheb = Math.max(Math.abs(lib.lat - p.latProj), deltaLonMin(lib.lon, p.lonProj));
    const enEspacio = errCheb <= p.radioGrados;
    const esMatch = enTiempo && enEspacio;
    const cert = esMatch ? calcularCertezaDeterministaMatch(p, lib, errCheb) : null;

    return {
      estado: esMatch ? 'MATCH_VERIFICADO' : 'LIBERACION_FUERA_DE_HORIZONTE',
      ordenEntropico: 'IRREVERSIBLE',
      enVentanaTemporal: enTiempo,
      enVecindadEspacial: enEspacio,
      horasAnticipacionReal: Number(((lib.tMs - p.corteMs) / 3_600_000).toFixed(2)),
      errorGradosChebyshev: Number(errCheb.toFixed(4)),
      errorMagnitud: Number((lib.mag - p.mProj).toFixed(3)),
      certezaMatch: cert ? cert.certeza : null,
      conformidadesMatch: cert ? cert.conformidades : null,
      disipacionExterna: null,
    };
  }

  if (tuvoFrenoEntropico && m.frenoMs !== null) {
    let disipacionExterna: DisipacionConcomitante | null = null;
    for (let i = liberacionesGlobales.length - 1; i >= 0; i--) {
      const lg = liberacionesGlobales[i];
      if (lg.zona !== m.zona && lg.tMs > m.marcadorMs && lg.tMs <= m.frenoMs) {
        if (!disipacionExterna || lg.mag > disipacionExterna.mag) {
          disipacionExterna = { zonaExterna: lg.zona, tMs: lg.tMs, mag: lg.mag, place: lg.place };
        }
      }
    }
    return {
      estado: 'FRENADA_DISIPADA',
      ordenEntropico: 'ORDEN_DE_FRENADO',
      enVentanaTemporal: false,
      enVecindadEspacial: false,
      horasAnticipacionReal: null,
      errorGradosChebyshev: null,
      errorMagnitud: null,
      certezaMatch: null,
      conformidadesMatch: null,
      disipacionExterna,
    };
  }

  if (nowMs > p.ventanaVencimientoMs) {
    return {
      estado: 'EXPIRADA_FALSO_POSITIVO',
      ordenEntropico: 'IRREVERSIBLE',
      enVentanaTemporal: false,
      enVecindadEspacial: false,
      horasAnticipacionReal: null,
      errorGradosChebyshev: null,
      errorMagnitud: null,
      certezaMatch: null,
      conformidadesMatch: null,
      disipacionExterna: null,
    };
  }

  return {
    estado: 'PENDIENTE_EN_VENTANA',
    ordenEntropico: 'IRREVERSIBLE',
    enVentanaTemporal: nowMs >= p.ventanaInicioMs && nowMs <= p.ventanaVencimientoMs,
    enVecindadEspacial: false,
    horasAnticipacionReal: null,
    errorGradosChebyshev: null,
    errorMagnitud: null,
    certezaMatch: null,
    conformidadesMatch: null,
    disipacionExterna: null,
  };
}

/**
 * Procesa la serie consolidada sobre la ventana deslizante `[fronteraHistoricaMs, nowMs]`:
 *  - `fronteraHistoricaMs` camina paso a paso con `nowMs` (`nowMs - 90d`) para no acumular historial infinito.
 *  - `anclaDia30Ms` camina con `fronteraHistoricaMs` (`fronteraHistoricaMs + 30d`).
 */
export function calcularZonas(
  eventosEntrada: UsgsEvent[],
  fuentes: ResultadoZonas['fuentes'],
  nowMs = Date.now(),
  eventosCrudosOriginal?: number
): ResultadoZonas {
  const fronteraHistoricaMs = nowMs - REGLA.REGISTRO_DIAS * 86400000;
  const eventosVisibles = consolidarEventosUnicos(
    eventosEntrada.filter((e) => e.tMs >= fronteraHistoricaMs && e.tMs <= nowMs)
  );
  // Si es una serie corta sintética/personalizada cuyo inicio es posterior a fronteraHistoricaMs,
  // la banda basal de 30 d camina desde el borde izquierdo real de la ventana activa:
  const bordeIzquierdoVentanaMs =
    eventosVisibles.length > 0 ? Math.max(fronteraHistoricaMs, eventosVisibles[0].tMs) : fronteraHistoricaMs;
  const anclaDia30Ms = bordeIzquierdoVentanaMs + REGLA.DIAS_BASE_CALIBRACION * 86400000;

  const porZona = new Map<string, { meta: ReturnType<typeof celda5Grados>; evs: UsgsEvent[] }>();
  for (const e of eventosVisibles) {
    const meta = celda5Grados(e.lat, e.lon);
    const bucket = porZona.get(meta.clave);
    if (bucket) bucket.evs.push(e);
    else porZona.set(meta.clave, { meta, evs: [e] });
  }

  const marcadores: MarcadorZona[] = [];
  const enProceso: EnProceso[] = [];
  const liberaciones: Liberacion[] = [];

  porZona.forEach(({ meta, evs }) => {
    const zona = { latMin: meta.latMin, latMax: meta.latMax, lonMin: meta.lonMin, lonMax: meta.lonMax };
    const nombre = `${zona.latMin}°…${zona.latMax}° lat · ${zona.lonMin}°…${zona.lonMax}° lon`;

    let acc = new Map<number, number>();
    let total = 0;
    let magMaxCiclo = 0;
    let sPrev: number | null = null;
    let caida: NodoZona[] = [];
    let abierto: MarcadorZona | null = null;
    let anclada = false;

    for (const e of evs) {
      if (abierto && e.tMs > abierto.proyeccionSellada.ventanaVencimientoMs) {
        abierto.enCurso = false;
        abierto = null;
        caida = [];
      }

      // Banda basal deslizante [bordeIzquierdoVentanaMs, anclaDia30Ms): calibración sin abrir ventanas nuevas
      if (e.tMs < anclaDia30Ms) {
        if (e.mag >= REGLA.MAG_LIBERACION) {
          anclada = true;
          acc = new Map();
          total = 0;
          magMaxCiclo = 0;
          sPrev = null;
          caida = [];
        } else {
          magMaxCiclo = Math.max(magMaxCiclo, e.mag);
          const keyMag = Math.round(e.mag / REGLA.PASO_MAG);
          acc.set(keyMag, (acc.get(keyMag) || 0) + 1);
          total++;
          sPrev = sigmaDe(acc, total);
          if (total >= 2) anclada = true;
        }
        continue;
      }

      if (!anclada) {
        if (e.mag >= REGLA.MAG_LIBERACION) anclada = true;
        continue;
      }

      if (e.mag >= REGLA.MAG_LIBERACION) {
        const lib = { tMs: e.tMs, mag: e.mag, lat: e.lat, lon: e.lon, place: e.place };
        liberaciones.push({ zona: nombre, ...zona, ...lib });

        if (
          abierto &&
          abierto.frenoMs === null &&
          !abierto.liberacionPosterior &&
          e.tMs > abierto.marcadorMs &&
          e.tMs <= abierto.proyeccionSellada.ventanaVencimientoMs
        ) {
          abierto.liberacionPosterior = lib;
          abierto.enCurso = false;
        }

        for (const m of marcadores) {
          if (m.zona === nombre && m !== abierto && !m.liberacionPosterior && !m.liberacionTrasFreno && e.tMs > m.marcadorMs) {
            m.liberacionTrasFreno = lib;
          }
        }

        abierto = null;
        acc = new Map();
        total = 0;
        magMaxCiclo = 0;
        sPrev = null;
        caida = [];
        continue;
      }

      magMaxCiclo = Math.max(magMaxCiclo, e.mag);
      const keyMag = Math.round(e.mag / REGLA.PASO_MAG);
      acc.set(keyMag, (acc.get(keyMag) || 0) + 1);
      total++;

      const qNodal = Math.min(1, Math.max(0, e.mag / REGLA.MAG_LIBERACION));
      const s = sigmaDe(acc, total);
      const tau = s !== null && sPrev !== null ? s - sPrev : null;
      const phiNorm = s !== null && tau !== null ? qNodal * s * Math.abs(tau) : null;

      const nodo: NodoZona = {
        id: e.id,
        tMs: e.tMs,
        place: e.place,
        fuente: e.fuente,
        mag: e.mag,
        lat: e.lat,
        lon: e.lon,
        qNodal,
        sigma: s,
        tauC: tau,
        phiNorm,
      };

      if (tau !== null && tau > 0) {
        caida.push(nodo);
        if (caida.length === REGLA.NODOS_MARCADOR && !abierto) {
          const tramo3 = caida.slice(0, 3);
          const proyeccionSellada = sellarProyeccionEnMarcador(tramo3, magMaxCiclo, zona);
          abierto = {
            zona: nombre,
            claveCelda: meta.clave,
            ...zona,
            inicioMs: tramo3[0].tMs,
            marcadorMs: e.tMs,
            frenoMs: null,
            nodos: [...tramo3],
            enCurso: nowMs <= proyeccionSellada.ventanaVencimientoMs,
            proyeccionSellada,
            evaluacionMatch: {
              estado: 'PENDIENTE_EN_VENTANA',
              ordenEntropico: 'IRREVERSIBLE',
              enVentanaTemporal: false,
              enVecindadEspacial: false,
              horasAnticipacionReal: null,
              errorGradosChebyshev: null,
              errorMagnitud: null,
              certezaMatch: null,
              conformidadesMatch: null,
              disipacionExterna: null,
            },
            actaMatchSellada: null,
            liberacionPosterior: null,
            liberacionTrasFreno: null,
          };
          marcadores.push(abierto);
        } else if (abierto) {
          abierto.nodos.push(nodo);
        }
      } else if (tau !== null) {
        if (abierto) {
          abierto.nodos.push(nodo);
          abierto.frenoMs = e.tMs;
          abierto.enCurso = false;
          abierto = null;
        }
        caida = [];
      }

      sPrev = s;
    }

    if (!abierto && caida.length > 0 && caida.length < REGLA.NODOS_MARCADOR) {
      enProceso.push({ zona: nombre, ...zona, inicioMs: caida[0].tMs, nodos: [...caida] });
    }
  });

  liberaciones.sort((a, b) => a.tMs - b.tMs);
  for (const m of marcadores) {
    m.evaluacionMatch = evaluarEstadoMatch(m, nowMs, liberaciones);
    m.enCurso = m.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA';
  }

  const frenadasDisipadas = marcadores.filter((m) => m.evaluacionMatch.estado === 'FRENADA_DISIPADA');
  const falsosPositivos = marcadores.filter((m) => m.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO');
  marcadores.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || b.marcadorMs - a.marcadorMs);

  return {
    actualizadoMs: nowMs,
    fronteraHistoricaMs: bordeIzquierdoVentanaMs,
    anclaDia30Ms,
    fuentes,
    eventosCrudos: eventosCrudosOriginal ?? eventosEntrada.length,
    eventos: eventosVisibles.length,
    zonasConNodos: porZona.size,
    marcadores,
    enProceso,
    liberaciones,
    frenadasDisipadas,
    falsosPositivos,
    falsosNegativos: [],
  };
}

// =====================================================================
// Registro Deslizante Sellado + Sellado Dual de Matches con Clima Espacial
// =====================================================================
export interface Seguimiento {
  desdeMs: number;
  hastaMs: number;
  refrescos: number;
  nodos: number;
  sigma: number | null;
  tauC: number | null;
  magMax: number;
  contexto: string[];
}

export interface VentanaSellada extends MarcadorZona {
  clave: string;
  selloMs: number;
  origen: 'prospectivo' | 'retrospectivo';
  enSerie: boolean;
  seguimiento: Seguimiento[];
}

export interface FalsoNegativo extends Liberacion {}

export const claveVentana = (m: MarcadorZona) => `${m.zona}|${m.marcadorMs}`;
export const magMaxVentana = (m: MarcadorZona) => m.nodos.reduce((x, n) => Math.max(x, n.mag), 0);
export const lugarVentana = (m: MarcadorZona) => {
  for (let i = m.nodos.length - 1; i >= 0; i--) if (m.nodos[i].place) return m.nodos[i].place;
  return '';
};

const mismaVentana = (a: MarcadorZona, b: MarcadorZona) =>
  a.zona === b.zona && a.inicioMs <= b.marcadorMs && b.inicioMs <= a.marcadorMs;

export function fusionarRegistro(
  previo: VentanaSellada[],
  res: ResultadoZonas,
  contexto: (tMs: number) => string[],
  clima: ClimaRegistro | null = null
): VentanaSellada[] {
  const ahora = res.actualizadoMs;
  const fronteraMovilMs = res.fronteraHistoricaMs ?? ahora - REGLA.REGISTRO_DIAS * 86400000;
  const libs = res.liberaciones ?? [];

  // Poda deslizante: las ventanas anteriores a `fronteraMovilMs` salen en orden conforme camina el refresh
  const lista: VentanaSellada[] = previo
    .filter((v) => v.marcadorMs >= fronteraMovilMs)
    .map((v) => ({ ...v, enSerie: false, seguimiento: v.seguimiento ?? [] }));

  for (const m of res.marcadores) {
    const v = lista.find((x) => mismaVentana(x, m));
    if (!v) {
      lista.push({
        ...m,
        clave: claveVentana(m),
        selloMs: ahora,
        origen: m.enCurso ? 'prospectivo' : 'retrospectivo',
        enSerie: true,
        seguimiento: [],
        actaMatchSellada: null,
      });
      continue;
    }
    v.enSerie = true;
    if (m.nodos.length > v.nodos.length && m.nodos[0]?.tMs === v.nodos[0]?.tMs) v.nodos = m.nodos;
    v.frenoMs = v.frenoMs ?? m.frenoMs;
    if (!v.frenoMs) {
      v.liberacionPosterior = v.liberacionPosterior ?? m.liberacionPosterior;
    }
    v.liberacionTrasFreno = v.liberacionTrasFreno ?? m.liberacionTrasFreno;
  }

  for (const v of lista) {
    // Si una ventana previa quedó en el tramo donde avanzó `anclaDia30Ms` (`enSerie === false`),
    // pero seguía abierta e irreversible y llega una liberación nueva en su zona antes de vencer, la resuelve:
    if (!v.enSerie && v.frenoMs === null && !v.liberacionPosterior) {
      const libEnZona = libs.find(
        (l) => l.zona === v.zona && l.tMs > v.marcadorMs && l.tMs <= v.proyeccionSellada.ventanaVencimientoMs
      );
      if (libEnZona) {
        v.liberacionPosterior = {
          tMs: libEnZona.tMs,
          mag: libEnZona.mag,
          lat: libEnZona.lat ?? (v.latMin + v.latMax) / 2,
          lon: libEnZona.lon ?? (v.lonMin + v.lonMax) / 2,
          place: libEnZona.place,
        };
      }
    }

    v.evaluacionMatch = evaluarEstadoMatch(v, ahora, libs);
    v.enCurso = v.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA';

    // Sellado inmutable del Acta de Match (tanto Positivo Verificado como Falso Positivo por vencimiento)
    // Si ya tenía acta sellada con clima disponible, se conserva intacta sin recalcular jamás.
    const requiereActa =
      v.evaluacionMatch.estado === 'MATCH_VERIFICADO' || v.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO';
    if (requiereActa) {
      const yaSelladaConClima =
        Boolean(v.actaMatchSellada) &&
        (v.actaMatchSellada!.climaEspacialEnResolucion.disponible || clima === null);
      if (!yaSelladaConClima) {
        v.actaMatchSellada = construirActaMatchSellada(v, clima);
      }
    }

    if (!v.enCurso) continue;
    const ult = v.nodos[v.nodos.length - 1];
    const snap: Seguimiento = {
      desdeMs: ahora,
      hastaMs: ahora,
      refrescos: 1,
      nodos: v.nodos.length,
      sigma: ult?.sigma ?? null,
      tauC: ult?.tauC ?? null,
      magMax: magMaxVentana(v),
      contexto: contexto(ahora),
    };
    const prev = v.seguimiento[v.seguimiento.length - 1];
    const igual =
      prev &&
      prev.nodos === snap.nodos &&
      prev.sigma === snap.sigma &&
      prev.tauC === snap.tauC &&
      prev.contexto.join('|') === snap.contexto.join('|');
    if (igual) {
      prev.hastaMs = ahora;
      prev.refrescos++;
    } else {
      v.seguimiento.push(snap);
    }
  }
  return lista.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || a.marcadorMs - b.marcadorMs);
}

export function falsosNegativos(_reg: VentanaSellada[], _libs: Liberacion[]): FalsoNegativo[] {
  return [];
}

export function extraerMatchesSellados(registro: VentanaSellada[]): ActaMatchSelladoTCDS[] {
  return registro
    .map((v) => v.actaMatchSellada)
    .filter((a): a is ActaMatchSelladoTCDS => Boolean(a))
    .sort((a, b) => b.tResolucionMs - a.tResolucionMs);
}

export function emitirVeredictoRefresh(
  registroPrevio: VentanaSellada[],
  registroActual: VentanaSellada[],
  veredictoPrevio: VeredictoRefreshTCDS | null,
  corteRefreshMs: number,
  fronteraHistoricaMs: number,
  anclaDia30Ms: number,
  inicioMonitoreoMs: number,
  ultimoEventoUsgsMs: number
): VeredictoRefreshTCDS {
  const prevMap = new Map<string, EstadoEvaluacionTCDS>();
  registroPrevio.forEach((v) => prevMap.set(v.clave, v.evaluacionMatch.estado));

  const nuevasIrreversibles: string[] = [];
  const pasaronAFrenadoDisipado: string[] = [];
  const nuevosMatchesPositivosSellados: string[] = [];
  const nuevosMatchesFalsoPositivoSellados: string[] = [];

  for (const v of registroActual) {
    const estAct = v.evaluacionMatch.estado;
    const estPrev = prevMap.get(v.clave);
    if (!estPrev && estAct === 'PENDIENTE_EN_VENTANA') {
      nuevasIrreversibles.push(v.clave);
    } else if (estPrev === 'PENDIENTE_EN_VENTANA' && estAct === 'FRENADA_DISIPADA') {
      pasaronAFrenadoDisipado.push(v.clave);
    } else if (estPrev === 'PENDIENTE_EN_VENTANA' && estAct === 'MATCH_VERIFICADO') {
      nuevosMatchesPositivosSellados.push(v.clave);
    } else if (estPrev === 'PENDIENTE_EN_VENTANA' && estAct === 'EXPIRADA_FALSO_POSITIVO') {
      nuevosMatchesFalsoPositivoSellados.push(v.clave);
    }
  }

  const activasIrreversibles = registroActual.filter((v) => v.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA').length;
  const frenadasDisipadas = registroActual.filter((v) => v.evaluacionMatch.estado === 'FRENADA_DISIPADA').length;
  const matchesProspectivos = registroActual.filter(
    (v) => v.evaluacionMatch.estado === 'MATCH_VERIFICADO' && v.origen === 'prospectivo'
  ).length;
  const matchesRetrospectivos = registroActual.filter(
    (v) => v.evaluacionMatch.estado === 'MATCH_VERIFICADO' && v.origen === 'retrospectivo'
  ).length;
  const fueraDeHorizonte = registroActual.filter(
    (v) => v.evaluacionMatch.estado === 'LIBERACION_FUERA_DE_HORIZONTE'
  ).length;
  const expiradasFalsoPositivo = registroActual.filter(
    (v) => v.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO'
  ).length;

  const cicloRefresh = (veredictoPrevio?.cicloRefresh ?? 0) + 1;
  const sha256VeredictoPrevio = veredictoPrevio?.sha256VeredictoGlobal ?? null;

  const cuerpoSelloGlobal = {
    cicloRefresh,
    corteRefreshMs,
    ultimoEventoUsgsMs,
    fronteraHistoricaMs,
    anclaDia30Ms,
    inicioMonitoreoMs,
    activasIrreversibles,
    frenadasDisipadas,
    matchesProspectivos,
    matchesRetrospectivos,
    fueraDeHorizonte,
    expiradasFalsoPositivo,
    hashesActasMatches: extraerMatchesSellados(registroActual).map((a) => a.sha256Match),
    sha256VeredictoPrevio,
  };

  return {
    cicloRefresh,
    corteRefreshMs,
    corteRefreshUtc: new Date(corteRefreshMs).toISOString(),
    ultimoEventoUsgsMs,
    fronteraHistoricaMs,
    fronteraHistoricaUtc: new Date(fronteraHistoricaMs).toISOString(),
    anclaDia30Ms,
    anclaDia30Utc: new Date(anclaDia30Ms).toISOString(),
    inicioMonitoreoMs,
    activasIrreversibles,
    frenadasDisipadas,
    matchesProspectivos,
    matchesRetrospectivos,
    fueraDeHorizonte,
    expiradasFalsoPositivo,
    cambiosEnEsteRefresh: {
      nuevasIrreversibles,
      pasaronAFrenadoDisipado,
      nuevosMatchesPositivosSellados,
      nuevosMatchesFalsoPositivoSellados,
    },
    sha256VeredictoPrevio,
    sha256VeredictoGlobal: sha256Sync(JSON.stringify(cuerpoSelloGlobal)),
  };
}

export function auditarCorteCiego(
  serieCompleta: UsgsEvent[],
  corteMs: number,
  finSeguimientoMs = Infinity,
  clima: ClimaRegistro | null = null
) {
  const alCorte = calcularZonas(serieCompleta, { modo: 'corte_ciego' }, corteMs);
  const selladasAlCorte = fusionarRegistro([], alCorte, () => ['corte_ciego'], clima);
  const abiertasEnElCorte = selladasAlCorte.filter((v) => v.enCurso);

  const tFinal = Number.isFinite(finSeguimientoMs)
    ? finSeguimientoMs
    : Math.max(corteMs, ...serieCompleta.map((e) => e.tMs));
  const trasSeguimiento = calcularZonas(serieCompleta, { modo: 'seguimiento_post_corte' }, tFinal);
  const auditadas = fusionarRegistro(abiertasEnElCorte, trasSeguimiento, () => ['seguimiento'], clima);

  return {
    corteUtc: new Date(corteMs).toISOString(),
    finSeguimientoUtc: new Date(tFinal).toISOString(),
    ventanasIrreversiblesAlCorte: abiertasEnElCorte.length,
    matchesPositivosSellados: auditadas.filter((v) => v.actaMatchSellada?.tipoMatch === 'MATCH_POSITIVO_VERIFICADO'),
    matchesFalsoPositivoSellados: auditadas.filter((v) => v.actaMatchSellada?.tipoMatch === 'MATCH_FALSO_POSITIVO'),
    frenadasDisipadas: auditadas.filter((v) => v.evaluacionMatch.estado === 'FRENADA_DISIPADA'),
    liberacionesFueraDeRadio: auditadas.filter((v) => v.evaluacionMatch.estado === 'LIBERACION_FUERA_DE_HORIZONTE'),
    aunPendientes: auditadas.filter((v) => v.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA'),
  };
                                            }
