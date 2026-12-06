// =====================================================================
// Serie temporal USGS por zona · LBCU · determinista
// Fuentes: USGS 2.5_month y 2.5_week (GeoJSON y CSV) + QuakeML FDSN 30 días.
// Unión sin duplicados por id de evento. Se recalcula en cada refresco.
//
// Reglas (sin promedios, ventanas móviles, probabilidades ni ajustes):
//   zona      celda de 5°×5°: lat ∈ [5k−2.5, 5k+2.5), lon ∈ [5j−2.5, 5j+2.5)
//   nodo n    cada sismo de la zona, en orden de tiempo
//   Σn        1 − H_norm de las magnitudes (pasos de 0.1) acumuladas desde la
//             última liberación de la zona; H_norm = −Σ p ln p / ln V, V > 1
//   τCn       Σn − Σn−1  (tC = dΣ/dt)
//   liberación  sismo M ≥ 4.5 en la zona: reinicia la acumulación
//   caída     τC > 0 en nodos consecutivos (la entropía baja)
//   marcador  la caída alcanza 3 nodos seguidos (cierre ν = 3)
//   freno     primer nodo con τC ≤ 0 después del marcador
// =====================================================================

export interface UsgsEvent {
  id: string;
  tMs: number;
  mag: number;
  lat: number;
  lon: number;
  place: string;
}

export interface NodoZona {
  tMs: number;
  mag: number;
  sigma: number | null;
  tauC: number | null;
}

export interface MarcadorZona {
  zona: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  inicioMs: number;
  marcadorMs: number;
  frenoMs: number | null;
  nodos: NodoZona[];
  enCurso: boolean;
  liberacionPosterior: { tMs: number; mag: number; place: string } | null;
}

export interface ResultadoZonas {
  actualizadoMs: number;
  fuentes: Record<string, number | 'sin respuesta'>;
  eventos: number;
  zonasConNodos: number;
  marcadores: MarcadorZona[];
}

export const REGLA = { MAG_LIBERACION: 4.5, NODOS_MARCADOR: 3, PASO_MAG: 0.1 } as const;

const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/';

async function getText(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

function fromGeoJSON(txt: string, out: Map<string, UsgsEvent>): number {
  const j = JSON.parse(txt);
  let n = 0;
  for (const f of j.features || []) {
    const p = f.properties || {};
    const c = f.geometry?.coordinates || [];
    if (typeof p.mag !== 'number' || c.length < 2) continue;
    n++;
    if (!out.has(f.id)) out.set(f.id, { id: f.id, tMs: p.time, mag: p.mag, lat: c[1], lon: c[0], place: p.place || '' });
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

function fromCSV(txt: string, out: Map<string, UsgsEvent>): number {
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
    const id = c[iid];
    if (!out.has(id))
      out.set(id, { id, tMs: Date.parse(c[it]), mag, lat: parseFloat(c[ila]), lon: parseFloat(c[ilo]), place: c[ipl] || '' });
  }
  return n;
}

function fromQuakeML(txt: string, out: Map<string, UsgsEvent>): number {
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
    const id = m[1];
    if (!out.has(id))
      out.set(id, {
        id,
        tMs: Date.parse(val('time')),
        mag,
        lat: parseFloat(val('latitude')),
        lon: parseFloat(val('longitude')),
        place: e.getElementsByTagName('text')[0]?.textContent || ''
      });
  }
  return n;
}

export async function fetchUsgsUnion(nowMs = Date.now()): Promise<{ eventos: UsgsEvent[]; fuentes: ResultadoZonas['fuentes'] }> {
  const start = new Date(nowMs - 30 * 86400000).toISOString().slice(0, 10);
  const fuentes: ResultadoZonas['fuentes'] = {};
  const map = new Map<string, UsgsEvent>();
  const tasks: [string, string, (t: string, o: Map<string, UsgsEvent>) => number][] = [
    ['GeoJSON 30 d', FEED + '2.5_month.geojson', fromGeoJSON],
    ['GeoJSON 7 d', FEED + '2.5_week.geojson', fromGeoJSON],
    ['CSV 30 d', FEED + '2.5_month.csv', fromCSV],
    ['CSV 7 d', FEED + '2.5_week.csv', fromCSV],
    [
      'QuakeML 30 d',
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=quakeml&starttime=${start}&minmagnitude=2.5&orderby=time-asc&limit=20000`,
      fromQuakeML
    ]
  ];
  const texts = await Promise.all(tasks.map(([, url]) => getText(url)));
  tasks.forEach(([name, , parse], i) => {
    const t = texts[i];
    if (!t) {
      fuentes[name] = 'sin respuesta';
      return;
    }
    try {
      fuentes[name] = parse(t, map);
    } catch {
      fuentes[name] = 'sin respuesta';
    }
  });
  const eventos = Array.from(map.values()).filter((e) => Number.isFinite(e.tMs) && Number.isFinite(e.lat) && Number.isFinite(e.lon));
  eventos.sort((a, b) => a.tMs - b.tMs);
  return { eventos, fuentes };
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

export function calcularZonas(eventos: UsgsEvent[], fuentes: ResultadoZonas['fuentes'], nowMs = Date.now()): ResultadoZonas {
  const porZona = new Map<string, UsgsEvent[]>();
  for (const e of eventos) {
    const k = `${Math.round(e.lat / 5) * 5},${Math.round(e.lon / 5) * 5}`;
    const arr = porZona.get(k);
    if (arr) arr.push(e);
    else porZona.set(k, [e]);
  }
  const marcadores: MarcadorZona[] = [];
  porZona.forEach((evs, k) => {
    const [la, lo] = k.split(',').map(Number);
    const zona = {
      latMin: la - 2.5,
      latMax: la + 2.5,
      lonMin: lo - 2.5,
      lonMax: lo + 2.5
    };
    const nombre = `${zona.latMin}°…${zona.latMax}° lat · ${zona.lonMin}°…${zona.lonMax}° lon`;
    let acc = new Map<number, number>();
    let total = 0;
    let sPrev: number | null = null;
    let caida: NodoZona[] = [];
    let abierto: MarcadorZona | null = null;

    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      const key = Math.round(e.mag / REGLA.PASO_MAG);
      acc.set(key, (acc.get(key) || 0) + 1);
      total++;
      const s = sigmaDe(acc, total);
      const tau = s !== null && sPrev !== null ? s - sPrev : null;
      const nodo: NodoZona = { tMs: e.tMs, mag: e.mag, sigma: s, tauC: tau };

      if (tau !== null && tau > 0) {
        caida.push(nodo);
        if (caida.length === REGLA.NODOS_MARCADOR && !abierto) {
          abierto = {
            zona: nombre,
            ...zona,
            inicioMs: caida[0].tMs,
            marcadorMs: e.tMs,
            frenoMs: null,
            nodos: [...caida],
            enCurso: true,
            liberacionPosterior: null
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

      if (e.mag >= REGLA.MAG_LIBERACION) {
        if (abierto) {
          abierto.enCurso = false;
          abierto = null;
        }
        acc = new Map();
        total = 0;
        sPrev = null;
        caida = [];
        // registra la liberación como posterior a los marcadores previos de la zona
        for (const m of marcadores) {
          if (m.zona === nombre && !m.liberacionPosterior && e.tMs > m.marcadorMs) {
            m.liberacionPosterior = { tMs: e.tMs, mag: e.mag, place: e.place };
          }
        }
        continue;
      }
      sPrev = s;
    }
  });
  marcadores.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || b.marcadorMs - a.marcadorMs);
  return { actualizadoMs: nowMs, fuentes, eventos: eventos.length, zonasConNodos: porZona.size, marcadores };
}
