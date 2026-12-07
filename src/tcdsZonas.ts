// =====================================================================
// Serie temporal USGS por zona · LBCU · determinista
// Fuentes: serie de arranque de 90 días (serie_usgs.json, renovada a diario) +
// USGS 2.5_month y 2.5_week (GeoJSON y CSV) + QuakeML FDSN 30 días en cada refresco.
// Se conservan todos los registros de todas las fuentes, cada uno con sus
// propios valores (no se descarta ningún duplicado). Se recalcula en cada refresco.
//
// Reglas (sin promedios, ventanas móviles, probabilidades ni ajustes):
//   zona      celda de 5°×5°: lat ∈ [5k−2.5, 5k+2.5), lon ∈ [5j−2.5, 5j+2.5)
//   nodo n    cada instante con registros en la zona; todos los registros de ese
//             instante (todas las fuentes) entran al nodo
//   Σn        1 − H_norm de las magnitudes (pasos de 0.1) acumuladas desde la
//             última liberación de la zona (sin liberación previa en la serie: no se calcula); H_norm = −Σ p ln p / ln V, V > 1
//   τCn       Σn − Σn−1  (tC = dΣ/dt)
//   liberación  sismo M ≥ 4.5 en la zona: reinicia la acumulación
//   caída     τC > 0 en nodos consecutivos (la entropía baja)
//   marcador  la caída alcanza 3 nodos seguidos (cierre ν = 3)
//   ventana   se abre en el marcador, se sella y queda en cola: es irreversible.
//             El freno no la cierra; solo marca dónde dejó de caer la entropía.
//   freno     primer nodo con τC ≤ 0 después del marcador (dato de la ventana)
//   cola      ventanas abiertas de una zona, una por marcador, sin fusionarse
//   en proceso  caída de 1 o 2 nodos aún sin marcador
//   verdadero positivo  primera liberación en la zona después del marcador
//   sin vencimiento     una ventana sellada sigue abierta hasta su liberación
//   falso negativo      liberación en una zona sin ventana abierta antes de ella
//                       (solo después del ancla de la zona, donde hay cálculo)
//   cálculo ciego       cada nodo usa solo registros de su instante o anteriores
// =====================================================================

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
  tMs: number;
  fuente: string;
  mag: number;
  place: string;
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
  /** Verdadero positivo: M ≥ liberación ocurrido con la ventana abierta (después del marcador, hasta su freno). */
  liberacionPosterior: { tMs: number; mag: number; place: string } | null;
  /** Primer M ≥ liberación en la zona después del freno (la ventana ya estaba cerrada). */
  liberacionTrasFreno: { tMs: number; mag: number; place: string } | null;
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
  place: string;
}

export interface ResultadoZonas {
  actualizadoMs: number;
  enProceso?: EnProceso[];
  /** liberaciones evaluables (después del ancla de su zona) */
  liberaciones?: Liberacion[];
  /** liberaciones sin ventana sellada abierta antes en su zona */
  falsosNegativos?: Liberacion[];
  fuentes: Record<string, number | string>;
  eventos: number;
  zonasConNodos: number;
  marcadores: MarcadorZona[];
}

export const REGLA = { MAG_LIBERACION: 4.5, NODOS_MARCADOR: 3, PASO_MAG: 0.1, REGISTRO_DIAS: 90 } as const;

const FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/';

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
    out.push({ id: f.id, fuente, tMs: p.time, mag: p.mag, lat: c[1], lon: c[0], place: p.place || '' });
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
    out.push({ id: c[iid], fuente, tMs: Date.parse(c[it]), mag, lat: parseFloat(c[ila]), lon: parseFloat(c[ilo]), place: c[ipl] || '' });
  }
  return n;
}

function fromQuakeML(txt: string, out: UsgsEvent[], fuente: string): number {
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
        id: m[1],
        fuente,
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
  const todos: UsgsEvent[] = [];
  const tasks: [string, string, (t: string, o: UsgsEvent[], f: string) => number][] = [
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
  const [texts, serieTxt] = await Promise.all([
    Promise.all(tasks.map(([, url]) => getText(url))),
    getText(`./serie_usgs.json?v=${nowMs}`)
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
  const eventos = todos.filter(
    (e) => Number.isFinite(e.tMs) && e.tMs >= limite && Number.isFinite(e.lat) && Number.isFinite(e.lon)
  );
  eventos.sort((a, b) => a.tMs - b.tMs || a.fuente.localeCompare(b.fuente));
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
  const enProceso: EnProceso[] = [];
  const liberaciones: Liberacion[] = [];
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
    // Anclaje: la acumulación solo existe desde una liberación conocida. Los nodos
    // anteriores a la primera liberación de la serie no tienen inicio definido y
    // no se calculan; así recortar el inicio de la ventana de 90 días no altera
    // los nodos que sí tienen ancla.
    let anclada = false;

    // Un nodo = un instante. Todos los registros con el mismo tiempo (de cualquier
    // fuente) entran juntos al mismo nodo: entre ellos dt = 0, y τC = dΣ/dt solo
    // existe entre instantes distintos. Ningún registro se descarta.
    for (let i = 0; i < evs.length; ) {
      let j = i;
      while (j < evs.length && evs[j].tMs === evs[i].tMs) j++;
      const grupo = evs.slice(i, j);
      i = j;
      if (!anclada) {
        if (grupo.some((g) => g.mag >= REGLA.MAG_LIBERACION)) anclada = true;
        continue;
      }
      for (const g of grupo) {
        const key = Math.round(g.mag / REGLA.PASO_MAG);
        acc.set(key, (acc.get(key) || 0) + 1);
        total++;
      }
      const e = grupo.reduce((a, b) => (b.mag > a.mag ? b : a));
      const fuentesNodo = Array.from(new Set(grupo.map((g) => g.fuente))).join(' + ');
      const s = sigmaDe(acc, total);
      const tau = s !== null && sPrev !== null ? s - sPrev : null;
      const abiertoAntes = abierto;
      const nodo: NodoZona = { tMs: e.tMs, place: e.place, fuente: `${grupo.length} reg. · ${fuentesNodo}`, mag: e.mag, sigma: s, tauC: tau };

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
            liberacionPosterior: null,
            liberacionTrasFreno: null
          };
          marcadores.push(abierto);
        } else if (abierto) {
          abierto.nodos.push(nodo);
        }
      } else if (tau !== null) {
        if (abierto) {
          // freno: la ventana deja de acumular nodos, pero sigue abierta en la cola
          abierto.nodos.push(nodo);
          abierto.frenoMs = e.tMs;
          abierto = null;
        }
        caida = [];
      }

      if (e.mag >= REGLA.MAG_LIBERACION) {
        const lib = { tMs: e.tMs, mag: e.mag, place: e.place };
        liberaciones.push({ zona: nombre, ...zona, ...lib });
        // Verdadero positivo para cada ventana de la cola de esta zona abierta antes de este instante
        for (const m of marcadores) {
          if (m.zona === nombre && !m.liberacionPosterior && e.tMs > m.marcadorMs) {
            m.liberacionPosterior = lib;
            m.enCurso = false;
          }
        }
        if (abierto && abierto.frenoMs === null && abierto.marcadorMs < e.tMs) abierto.frenoMs = e.tMs;
        abierto = null;
        acc = new Map();
        total = 0;
        sPrev = null;
        caida = [];
        continue;
      }
      sPrev = s;
    }
    if (!abierto && caida.length > 0 && caida.length < REGLA.NODOS_MARCADOR) {
      enProceso.push({ zona: nombre, ...zona, inicioMs: caida[0].tMs, nodos: [...caida] });
    }
  });
  for (const m of marcadores) m.enCurso = !m.liberacionPosterior;
  marcadores.sort((a, b) => Number(b.enCurso) - Number(a.enCurso) || b.marcadorMs - a.marcadorMs);
  return { actualizadoMs: nowMs, fuentes, eventos: eventos.length, zonasConNodos: porZona.size, marcadores, enProceso, liberaciones };
}

// =====================================================================
// Registro sellado de ventanas (en el dispositivo, 90 días)
// USGS revisa magnitudes, cambia ids y agrega registros tarde; al recalcular,
// una ventana ya vista podría dejar de reproducirse. El registro conserva cada
// ventana tal como se calculó la primera vez (sello) y solo avanza su estado:
// abierta → freno o verdadero positivo. Nunca se borra antes de 90 días.
// =====================================================================
export interface Seguimiento {
  /** primer y último refresco con este mismo estado */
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
  /** prospectivo: la app la vio abierta antes de su liberación. */
  origen: 'prospectivo' | 'retrospectivo';
  /** false: la serie revisada de USGS ya no reproduce esta ventana; se conserva su último estado. */
  enSerie: boolean;
  /** un registro por cambio de estado entre refrescos (los refrescos iguales se cuentan) */
  seguimiento: Seguimiento[];
}

export interface FalsoNegativo extends Liberacion {}

export const claveVentana = (m: MarcadorZona) => `${m.zona}|${m.marcadorMs}`;

export const magMaxVentana = (m: MarcadorZona) => m.nodos.reduce((x, n) => Math.max(x, n.mag), 0);
export const lugarVentana = (m: MarcadorZona) => {
  for (let i = m.nodos.length - 1; i >= 0; i--) if (m.nodos[i].place) return m.nodos[i].place;
  return '';
};

/** misma ventana si es de la misma zona y sus tramos inicio→marcador se tocan */
const mismaVentana = (a: MarcadorZona, b: MarcadorZona) =>
  a.zona === b.zona && a.inicioMs <= b.marcadorMs && b.inicioMs <= a.marcadorMs;

export function fusionarRegistro(
  previo: VentanaSellada[],
  res: ResultadoZonas,
  contexto: (tMs: number) => string[]
): VentanaSellada[] {
  const ahora = res.actualizadoMs;
  // abiertas: se conservan siempre; resueltas: 90 días después de su liberación
  const lista: VentanaSellada[] = previo
    .filter((v) => !v.liberacionPosterior || ahora - v.liberacionPosterior.tMs <= REGLA.REGISTRO_DIAS * 86400000)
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
        seguimiento: []
      });
      continue;
    }
    // sellada: inicio, marcador y clave no se mueven; el estado solo avanza
    v.enSerie = true;
    if (m.nodos.length > v.nodos.length && m.nodos[0]?.tMs === v.nodos[0]?.tMs) v.nodos = m.nodos;
    v.frenoMs = v.frenoMs ?? m.frenoMs;
    v.liberacionPosterior = v.liberacionPosterior ?? m.liberacionPosterior;
    v.liberacionTrasFreno = null;
  }
  for (const v of lista) {
    v.enCurso = !v.liberacionPosterior;
    if (!v.enCurso) continue; // resuelta: el seguimiento termina en su liberación
    const ult = v.nodos[v.nodos.length - 1];
    const snap: Seguimiento = {
      desdeMs: ahora,
      hastaMs: ahora,
      refrescos: 1,
      nodos: v.nodos.length,
      sigma: ult?.sigma ?? null,
      tauC: ult?.tauC ?? null,
      magMax: magMaxVentana(v),
      contexto: contexto(ahora)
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

/**
 * Falso negativo: liberación evaluable en una zona donde ninguna ventana sellada
 * estaba abierta antes de ella (marcador anterior y aún sin su liberación).
 */
export function falsosNegativos(reg: VentanaSellada[], libs: Liberacion[]): FalsoNegativo[] {
  return libs.filter(
    (l) =>
      !reg.some(
        (v) =>
          v.zona === l.zona &&
          v.marcadorMs < l.tMs &&
          (!v.liberacionPosterior || v.liberacionPosterior.tMs >= l.tMs)
      )
  );
}
