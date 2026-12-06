// Registro de clima espacial y efemérides para la ventana de 90 días.
// Solo registro: no entra al cálculo LBCU.
//   Kp   : GFZ (3 h) para los 90 días + NOAA SWPC 7 días
//   Dst  : NOAA SWPC kyoto-dst (1 h), acumulado día a día con el registro publicado
//   Viento solar: NOAA RTSW 1 min, tomado en cada hora exacta (sin promediar)
//   Efemérides: días desde J2000 módulo los períodos del protocolo (sin π)
// Salida: public/clima_espacial.json
import { writeFileSync, mkdirSync } from 'node:fs';

const DIAS = 90;
const now = Date.now();
const limite = now - DIAS * 86400000;
const PREVIO = 'https://geozunac3536-jpg.github.io/GEO-/clima_espacial.json';

const getJson = async (u) => {
  try {
    const r = await fetch(u);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
const iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';
const ts = (s) => Date.parse(s.endsWith('Z') ? s : s + 'Z');

const previo = (await getJson(PREVIO + '?v=' + now)) || { kp: [], dst: [], viento: [] };
const fuentes = {};

// --- Kp ---
const kp = new Map(previo.kp.map((r) => [r[0], r[1]]));
const gfz = await getJson(`https://kp.gfz.de/app/json/?start=${iso(limite)}&end=${iso(now)}&index=Kp`);
if (gfz?.datetime) {
  gfz.datetime.forEach((d, i) => kp.set(ts(d), gfz.Kp[i]));
  fuentes['Kp · GFZ'] = gfz.datetime.length;
} else fuentes['Kp · GFZ'] = 'sin respuesta';
const kpN = await getJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json');
if (Array.isArray(kpN)) {
  kpN.forEach((r) => kp.set(ts(r.time_tag), Number(r.Kp)));
  fuentes['Kp · NOAA 7 d'] = kpN.length;
} else fuentes['Kp · NOAA 7 d'] = 'sin respuesta';

// --- Dst ---
const dst = new Map(previo.dst.map((r) => [r[0], r[1]]));
const dstN = await getJson('https://services.swpc.noaa.gov/products/kyoto-dst.json');
if (Array.isArray(dstN)) {
  dstN.forEach((r) => dst.set(ts(r.time_tag), Number(r.dst)));
  fuentes['Dst · NOAA 7 d'] = dstN.length;
} else fuentes['Dst · NOAA 7 d'] = 'sin respuesta';

// --- Viento solar (valor en cada hora exacta) ---
const viento = new Map(previo.viento.map((r) => [r[0], [r[1], r[2]]]));
const w = await getJson('https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json');
if (Array.isArray(w)) {
  let n = 0;
  for (const r of w) {
    if (!r.active || !r.time_tag.endsWith(':00:00')) continue;
    if (r.proton_speed == null || r.proton_density == null) continue;
    viento.set(ts(r.time_tag), [r.proton_speed, r.proton_density]);
    n++;
  }
  fuentes['Viento solar · NOAA RTSW'] = n;
} else fuentes['Viento solar · NOAA RTSW'] = 'sin respuesta';

const recorta = (m) => [...m.entries()].filter(([t]) => t >= limite).sort((a, b) => a[0] - b[0]);
mkdirSync('public', { recursive: true });
const out = {
  generadoUtc: iso(now),
  dias: DIAS,
  fuentes,
  efemerides: { epoca: '2000-01-01T12:00:00Z', periodos_dias: { sinodico: 29.53059, anomalistico: 27.5545, solar: 365.25 } },
  kp: recorta(kp).map(([t, v]) => [t, v]),
  dst: recorta(dst).map(([t, v]) => [t, v]),
  viento: recorta(viento).map(([t, v]) => [t, v[0], v[1]])
};
writeFileSync('public/clima_espacial.json', JSON.stringify(out));
console.log('clima_espacial.json', { kp: out.kp.length, dst: out.dst.length, viento: out.viento.length }, fuentes);
