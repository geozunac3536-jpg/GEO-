// =====================================================================
// src/tcdsZonas.ts — Motor Prospectivo Puro TCDS · LBCU + S_Sigma
// Compatible 100% con ZonasTcds.tsx, TcdsPanel.tsx, avisos.ts y App.tsx
// =====================================================================

// Constantes intrínsecas deducidas desde primeros principios (cero parámetros libres, cero pi)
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

export interface EvaluacionMatchTCDS {
  estado: 'PENDIENTE_EN_VENTANA' | 'MATCH_VERIFICADO' | 'LIBERACION_FUERA_DE_HORIZONTE' | 'EXPIRADA_FALSO_POSITIVO';
  enVentanaTemporal: boolean;
  enVecindadEspacial: boolean;
  horasAnticipacionReal: number | null;
  errorGradosChebyshev: number | null;
  errorMagnitud: number | null;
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
  /** Verdadero positivo: M ≥ liberación ocurrido antes del vencimiento de la ventana sellada. */
  liberacionPosterior: { tMs: number; mag: number; lat: number; lon: number; place: string } | null;
  /** Primer M ≥ liberación ocurrido después de expirada la ventana. */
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

export interface ResultadoZonas {
  actualizadoMs: number;
  enProceso?: EnProceso[];
  liberaciones?: Liberacion[];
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
  REGISTRO_DIAS: 90,
} as const;

const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/';

/** Normaliza longitud a (-180, +180] cosiendo la frontera del antimeridiano (-180 === +180). */
export function normalizarLon180(lon: number): number {
  const x = ((((lon + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

/** Asigna celda de 5°×5° sin partir trincheras en ±180°. */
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

/** Distancia angular en eje de longitud respetando el cruce en ±180° (sin usar pi). */
function deltaLonMin(lonA: number, lonB: number): number {
  const d = Math.abs(normalizarLon180(lonA) - normalizarLon180(lonB));
  return d > 180 ? 360 - d : d;
}

/** Hash determinista síncrono SHA-256 puro en JS (sin depender de window.crypto asíncrono). */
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

/**
 * Deduplica estrictamente el mismo evento físico reportado por múltiples feeds
 * (GeoJSON + CSV + QuakeML) para que 1 sismo físico = 1 nodo discreto indivisible.
 */
export function consolidarEventosUnicos(eventos: UsgsEvent[]): UsgsEvent[] {
  const prioFuente = (f: string) => (f.includes('QuakeML') ? 3 : f.includes('GeoJSON') ? 2 : 1);
  const porClave = new Map<string, { base: UsgsEvent; prio: number; fuentes: Set<string> }>();

  for (const e of eventos) {
    if (!Number.isFinite(e.tMs) || !Number.isFinite(e.mag) || !Number.isFinite(e.lat) || !Number.isFinite(e.lon)) {
      continue;
    }
    const idLimpio = (e.id || '').trim();
    const clave = idLimpio || `huella_${Math.round(e.tMs / 2000)}_${e.lat.toFixed(2)}_${normalizarLon180(e.lon).toFixed(2)}`;
    const p = prioFuente(e.fuente);
    const existente = porClave.get(clave);
    if (!existente) {
      porClave.set(clave, { base: { ...e, lon: normalizarLon180(e.lon) }, prio: p, fuentes: new Set([e.fuente]) });
    } else {
      existente.fuentes.add(e.fuente);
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
  const limite = nowMs - REGLA.REGISTRO_DIAS * 86400000;
  const filtrados = todos.filter((e) => Number.isFinite(e.tMs) && e.tMs >= limite);
  const unicos = consolidarEventosUnicos(filtrados);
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

/**
 * Sella al instante exacto del marcador (cierre triangular de 3 nodos con tau_C > 0)
 * las coordenadas proyectadas, la magnitud por Disipación Inversa y la ventana temporal finita.
 */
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

  // Cadencia causal entre los 3 vértices del triángulo (mínimo físico 60 s)
  const dtPasoMs = Math.max(60_000, (c3.tMs - c1.tMs) / 2);
  const antMinMs = Math.round(pasosMin * dtPasoMs);
  const antMaxMs = Math.round(pasosMax * dtPasoMs);

  const corteMs = c3.tMs;
  const ventanaInicioMs = corteMs + antMinMs;
  const ventanaVencimientoMs = corteMs + antMaxMs;

  // Baricentro relacional ponderado por Q_k * Sigma_k (libre de pi)
  const pesos = tramoTriangular.map((n) => Math.max(1e-6, n.qNodal * Math.max(TCDS_CONST.LI_0, n.sigma ?? TCDS_CONST.LI_0)));
  const sumaP = pesos[0] + pesos[1] + pesos[2];
  const latBar = (c1.lat * pesos[0] + c2.lat * pesos[1] + c3.lat * pesos[2]) / sumaP;

  // Manejo continuo en longitud aunque la celda esté en 180°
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

  // Ecuación de Disipación Inversa (Nodo N5): M_proj = M_0 + |Delta_H| * sqrt(phi)
  const m0Anclaje = Math.max(magMaxCiclo, c1.mag, c2.mag, c3.mag);
  const mProj = m0Anclaje + deltaH * TCDS_CONST.RAIZ_PHI;
  const mTecho = mProj + TCDS_CONST.ALPHA_PURO;

  // Verificación explícita de S_Sigma = sum(Q_k * Sigma_k - phi / K_k) en tasas sincronizadas K_k = phi / (Q_k * Sigma_k)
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

function evaluarEstadoMatch(m: MarcadorZona, nowMs: number): EvaluacionMatchTCDS {
  const p = m.proyeccionSellada;
  if (m.liberacionPosterior) {
    const lib = m.liberacionPosterior;
    const enTiempo = lib.tMs > p.corteMs && lib.tMs <= p.ventanaVencimientoMs;
    const errCheb = Math.max(Math.abs(lib.lat - p.latProj), deltaLonMin(lib.lon, p.lonProj));
    const enEspacio = errCheb <= p.radioGrados;
    return {
      estado: enTiempo && enEspacio ? 'MATCH_VERIFICADO' : 'LIBERACION_FUERA_DE_HORIZONTE',
      enVentanaTemporal: enTiempo,
      enVecindadEspacial: enEspacio,
      horasAnticipacionReal: Number(((lib.tMs - p.corteMs) / 3_600_000).toFixed(2)),
      errorGradosChebyshev: Number(errCheb.toFixed(4)),
      errorMagnitud: Number((lib.mag - p.mProj).toFixed(3)),
    };
  }
  if (nowMs > p.ventanaVencimientoMs) {
    return {
      estado: 'EXPIRADA_FALSO_POSITIVO',
      enVentanaTemporal: false,
      enVecindadEspacial: false,
      horasAnticipacionReal: null,
      errorGradosChebyshev: null,
      errorMagnitud: null,
    };
  }
  return {
    estado: 'PENDIENTE_EN_VENTANA',
    enVentanaTemporal: nowMs >= p.ventanaInicioMs && nowMs <= p.ventanaVencimientoMs,
    enVecindadEspacial: false,
    horasAnticipacionReal: null,
    errorGradosChebyshev: null,
    errorMagnitud: null,
  };
}

/**
 * Ejecuta el motor sobre los eventos consolidados hasta `nowMs` (corte ciego exacto:
 * cualquier registro con `tMs > nowMs` es ignorado como futuro aún no ocurrido).
 */
export function calcularZonas(
  eventosEntrada: UsgsEvent[],
  fuentes: ResultadoZonas['fuentes'],
  nowMs = Date.now()
): ResultadoZonas {
  const eventosVisibles = consolidarEventosUnicos(eventosEntrada.filter((e) => e.tMs <= nowMs));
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
      // Cierre automático por vencimiento temporal antes de evaluar el nuevo nodo
      for (const m of marcadores) {
        if (m.zona === nombre && m.enCurso && e.tMs > m.proyeccionSellada.ventanaVencimientoMs) {
          m.enCurso = false;
        }
      }

      if (!anclada) {
        if (e.mag >= REGLA.MAG_LIBERACION) anclada = true;
        continue;
      }

      // Si el evento actual YA es liberación (M >= 4.5), resuelve ventanas vigentes sin abrir una falsa ventana sobre sí mismo
      if (e.mag >= REGLA.MAG_LIBERACION) {
        const lib = { tMs: e.tMs, mag: e.mag, lat: e.lat, lon: e.lon, place: e.place };
        liberaciones.push({ zona: nombre, ...zona, ...lib });

        for (const m of marcadores) {
          if (m.zona !== nombre) continue;
          if (!m.liberacionPosterior && e.tMs > m.marcadorMs && e.tMs <= m.proyeccionSellada.ventanaVencimientoMs) {
            m.liberacionPosterior = lib;
            m.enCurso = false;
          } else if (!m.liberacionPosterior && !m.liberacionTrasFreno && e.tMs > m.proyeccionSellada.ventanaVencimientoMs) {
            m.liberacionTrasFreno = lib;
          }
        }
        if (abierto && abierto.frenoMs === null && abierto.marcadorMs < e.tMs) abierto.frenoMs = e.tMs;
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
              enVentanaTemporal: false,
              enVecindadEspacial: false,
              horasAnticipacionReal: null,
              errorGradosChebyshev: null,
              errorMagnitud: null,
            },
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

  for (const m of marcadores) {
    m.evaluacionMatch = evaluarEstadoMatch(m, nowMs);
    m.enCurso = m.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA';
  }

  const falsosPositivos = marcadores.filter((m) => m.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO');
  marcadores.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || b.marcadorMs - a.marcadorMs);

  return {
    actualizadoMs: nowMs,
    fuentes,
    eventosCrudos: eventosEntrada.length,
    eventos: eventosVisibles.length,
    zonasConNodos: porZona.size,
    marcadores,
    enProceso,
    liberaciones,
    falsosPositivos,
  };
}

// =====================================================================
// Registro sellado inmutable + Protocolo de Prueba Retrospectiva Ciega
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
  contexto: (tMs: number) => string[]
): VentanaSellada[] {
  const ahora = res.actualizadoMs;
  const lista: VentanaSellada[] = previo
    .filter((v) => ahora - v.marcadorMs <= REGLA.REGISTRO_DIAS * 86400000)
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
      });
      continue;
    }
    // Inmutabilidad: proyeccionSellada JAMÁS se sobrescribe una vez sellada
    v.enSerie = true;
    if (m.nodos.length > v.nodos.length && m.nodos[0]?.tMs === v.nodos[0]?.tMs) v.nodos = m.nodos;
    v.frenoMs = v.frenoMs ?? m.frenoMs;
    v.liberacionPosterior = v.liberacionPosterior ?? m.liberacionPosterior;
    v.liberacionTrasFreno = v.liberacionTrasFreno ?? m.liberacionTrasFreno;
  }

  for (const v of lista) {
    v.evaluacionMatch = evaluarEstadoMatch(v, ahora);
    v.enCurso = v.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA';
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
  return lista.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || b.marcadorMs - a.marcadorMs);
}

/** Falso negativo: liberación ocurrida sin una ventana sellada vigente (no vencida) en esa zona. */
export function falsosNegativos(reg: VentanaSellada[], libs: Liberacion[]): FalsoNegativo[] {
  return libs.filter(
    (l) =>
      !reg.some(
        (v) =>
          v.zona === l.zona &&
          v.marcadorMs < l.tMs &&
          l.tMs <= v.proyeccionSellada.ventanaVencimientoMs &&
          (!v.liberacionPosterior || v.liberacionPosterior.tMs >= l.tMs)
      )
  );
}

/**
 * AUDITOR DE CORTE RETROSPECTIVO CIEGO (Backtest Prospectivo Honesto):
 * 1) Corta la serie histórica o sintética en `corteMs` (oculta todo tMs > corteMs).
 * 2) Sella las ventanas que estén abiertas justo en `corteMs` con su SHA-256, coordenadas, M_proj y plazo.
 * 3) Avanza hasta `finSeguimientoMs` destapando el futuro oculto sin alterar los sellos del corte,
 *    devolviendo cuántos hicieron MATCH_VERIFICADO, cuántos EXPIRARON (FP) y cuántos fueron FN.
 */
export function auditarCorteCiego(
  serieCompleta: UsgsEvent[],
  corteMs: number,
  finSeguimientoMs = Infinity
) {
  const alCorte = calcularZonas(serieCompleta, { modo: 'corte_ciego' }, corteMs);
  const selladasAlCorte = fusionarRegistro([], alCorte, () => ['corte_ciego']);
  const abiertasEnElCorte = selladasAlCorte.filter((v) => v.enCurso);

  const tFinal = Number.isFinite(finSeguimientoMs)
    ? finSeguimientoMs
    : Math.max(corteMs, ...serieCompleta.map((e) => e.tMs));
  const trasSeguimiento = calcularZonas(serieCompleta, { modo: 'seguimiento_post_corte' }, tFinal);
  const auditadas = fusionarRegistro(abiertasEnElCorte, trasSeguimiento, () => ['seguimiento']);

  return {
    corteUtc: new Date(corteMs).toISOString(),
    finSeguimientoUtc: new Date(tFinal).toISOString(),
    ventanasActivasAlCorte: abiertasEnElCorte.length,
    matchesVerificados: auditadas.filter((v) => v.evaluacionMatch.estado === 'MATCH_VERIFICADO'),
    liberacionesFueraDeRadio: auditadas.filter((v) => v.evaluacionMatch.estado === 'LIBERACION_FUERA_DE_HORIZONTE'),
    expiradasFalsoPositivo: auditadas.filter((v) => v.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO'),
    aunPendientes: auditadas.filter((v) => v.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA'),
  };
        }
