// Serie de arranque: USGS FDSN, últimos 90 días, M ≥ 2.5, en GeoJSON, CSV y QuakeML.
// Se conservan todos los registros de los tres formatos (sin descartar).
// Salida: public/serie_usgs.json  (columnas + filas, compacto)
import { writeFileSync, mkdirSync } from 'node:fs';

const DIAS = 90;
const now = new Date();
const desde = new Date(now.getTime() - DIAS * 86400000).toISOString().slice(0, 10);
const base = `https://earthquake.usgs.gov/fdsnws/event/1/query?starttime=${desde}&minmagnitude=2.5&orderby=time-asc&limit=20000`;

async function get(fmt) {
  const r = await fetch(`${base}&format=${fmt}`);
  if (!r.ok) throw new Error(`${fmt} HTTP ${r.status}`);
  return r.text();
}

const filas = [];
const fuentes = {};

function csvSplit(line) {
  const out = []; let cur = ''; let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

try {
  const j = JSON.parse(await get('geojson'));
  let n = 0;
  for (const f of j.features) {
    const p = f.properties, c = f.geometry?.coordinates || [];
    if (typeof p.mag !== 'number' || c.length < 2) continue;
    filas.push([f.id, 'Serie 90 d · GeoJSON', p.time, p.mag, c[1], c[0], p.place || '']); n++;
  }
  fuentes['Serie 90 d · GeoJSON'] = n;
} catch (e) { fuentes['Serie 90 d · GeoJSON'] = 'sin respuesta'; }

try {
  const L = (await get('csv')).trim().split('\n');
  const h = csvSplit(L[0]); const ix = (k) => h.indexOf(k);
  let n = 0;
  for (const line of L.slice(1)) {
    const c = csvSplit(line); const m = parseFloat(c[ix('mag')]);
    if (!Number.isFinite(m)) continue;
    filas.push([c[ix('id')], 'Serie 90 d · CSV', Date.parse(c[ix('time')]), m, +c[ix('latitude')], +c[ix('longitude')], c[ix('place')] || '']); n++;
  }
  fuentes['Serie 90 d · CSV'] = n;
} catch (e) { fuentes['Serie 90 d · CSV'] = 'sin respuesta'; }

try {
  const q = await get('quakeml');
  let n = 0;
  for (const b of q.split('<event ').slice(1)) {
    const id = (b.match(/eventid=([^&"]+)/) || [])[1];
    const v = (t) => (b.match(new RegExp('<' + t + '>\\s*<value>([^<]+)')) || [])[1];
    const m = parseFloat(v('mag'));
    if (!id || !Number.isFinite(m)) continue;
    const place = (b.match(/<text>([^<]*)<\/text>/) || [])[1] || '';
    filas.push([id, 'Serie 90 d · QuakeML', Date.parse(v('time')), m, +v('latitude'), +v('longitude'), place]); n++;
  }
  fuentes['Serie 90 d · QuakeML'] = n;
} catch (e) { fuentes['Serie 90 d · QuakeML'] = 'sin respuesta'; }

filas.sort((a, b) => a[2] - b[2]);
mkdirSync('public', { recursive: true });
writeFileSync('public/serie_usgs.json', JSON.stringify({
  generadoUtc: now.toISOString(), desde, dias: DIAS, fuentes,
  columnas: ['id', 'fuente', 'tMs', 'mag', 'lat', 'lon', 'place'], filas
}));
console.log('serie_usgs.json', filas.length, 'registros', fuentes);
