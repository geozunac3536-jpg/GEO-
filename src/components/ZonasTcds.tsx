// Zonas · LBCU sobre la serie USGS. Refresco cada 10 minutos.
import React, { useEffect, useState } from 'react';
import {
  calcularZonas,
  fetchUsgsUnion,
  fusionarRegistro,
  REGLA,
  ResultadoZonas,
  MarcadorZona,
  VentanaSellada
} from '../tcdsZonas';

const CLAVE_REGISTRO = 'geosigma_registro_ventanas_v1';
function leerRegistro(): VentanaSellada[] {
  try {
    const raw = localStorage.getItem(CLAVE_REGISTRO);
    return raw ? (JSON.parse(raw) as VentanaSellada[]) : [];
  } catch {
    return [];
  }
}
function guardarRegistro(v: VentanaSellada[]) {
  try {
    localStorage.setItem(CLAVE_REGISTRO, JSON.stringify(v));
  } catch {
    /* almacenamiento no disponible */
  }
}
import { avisarCambios } from '../avisos';

// Registro de clima espacial y efemérides: contexto, no entra al cálculo.
export interface ClimaRegistro {
  generadoUtc: string;
  fuentes: Record<string, number | string>;
  efemerides: { epoca: string; periodos_dias: { sinodico: number; anomalistico: number; solar: number } };
  kp: [number, number][];
  dst: [number, number][];
  viento: [number, number, number][];
}

let climaCache: ClimaRegistro | null = null;
async function cargarClima(nowMs: number): Promise<ClimaRegistro | null> {
  try {
    const r = await fetch(`./clima_espacial.json?v=${nowMs}`, { cache: 'no-store' });
    if (r.ok) climaCache = await r.json();
  } catch {
    /* sin respuesta: se conserva el último registro cargado */
  }
  return climaCache;
}

// último valor registrado en o antes de t (sin interpolar ni promediar)
function enOAntes<T extends number[]>(serie: T[], t: number): T | null {
  let lo = 0;
  let hi = serie.length - 1;
  let ans: T | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (serie[mid][0] <= t) {
      ans = serie[mid];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

function contexto(c: ClimaRegistro | null, t: number): string[] {
  if (!c) return ['Clima espacial: sin registro cargado'];
  const kp = enOAntes(c.kp, t);
  const dst = enOAntes(c.dst, t);
  const w = enOAntes(c.viento, t);
  const ep = Date.parse(c.efemerides.epoca);
  const d = (t - ep) / 86400000;
  const P = c.efemerides.periodos_dias;
  const md = (x: number, p: number) => (((x % p) + p) % p).toFixed(2);
  const hora = (x: number[] | null) => (x ? new Date(x[0]).toISOString().slice(5, 16).replace('T', ' ') : '');
  return [
    `Kp ${kp ? kp[1].toFixed(2) : '—'} (${hora(kp)}) · Dst ${dst ? `${dst[1]} nT` : '—'} (${hora(dst)})`,
    `Viento solar ${w ? `${w[1]} km/s · ${w[2]} p/cm³` : '— (registro desde ' + (c.viento[0] ? hora(c.viento[0]) : 'hoy') + ')'}`,
    `Días desde J2000 mod sinódico ${md(d, P.sinodico)} / ${P.sinodico} · anomalístico ${md(d, P.anomalistico)} / ${P.anomalistico} · solar ${md(d, P.solar)} / ${P.solar}`
  ];
}

const REFRESCO_MS = 10 * 60 * 1000;

export function useZonasTcds() {
  const [res, setRes] = useState<ResultadoZonas | null>(null);
  const [clima, setClima] = useState<ClimaRegistro | null>(null);
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    let vivo = true;
    const correr = async () => {
      setCargando(true);
      const now = Date.now();
      const [{ eventos, fuentes }, c] = await Promise.all([fetchUsgsUnion(now), cargarClima(now)]);
      if (vivo) {
        setClima(c);
        const calc = calcularZonas(eventos, fuentes, now);
        // sin datos de USGS no se toca el registro sellado
        const registro = eventos.length > 0 ? fusionarRegistro(leerRegistro(), calc) : leerRegistro();
        if (eventos.length > 0) guardarRegistro(registro);
        const r: ResultadoZonas = { ...calc, marcadores: registro };
        setRes(r);
        if (eventos.length > 0) void avisarCambios(r);
        setCargando(false);
      }
    };
    correr();
    const id = window.setInterval(correr, REFRESCO_MS);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, []);
  return { res, cargando, clima };
}

const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const dur = (ms: number) => {
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  return d > 0 ? `${d} d ${h % 24} h` : `${h} h ${Math.floor((ms % 3600000) / 60000)} min`;
};
const f6 = (x: number | null) => (x === null ? '—' : x.toFixed(6));

const Marcador: React.FC<{
  m: MarcadorZona;
  nowMs: number;
  clima: ClimaRegistro | null;
  onLocate?: (lat: number, lon: number) => void;
}> = ({ m, nowMs, clima, onLocate }) => {
  return (
    <div
      className="px-3 py-2 border-b border-[var(--border)] space-y-1 cursor-pointer hover:bg-[var(--panel-muted)]"
      onClick={() => onLocate?.((m.latMin + m.latMax) / 2, (m.lonMin + m.lonMax) / 2)}
    >
      <div className="flex justify-between gap-2 text-[11px]">
        <span className="font-mono text-[var(--text-main)]">{m.zona}</span>
        <span
          className={`text-[10px] font-semibold shrink-0 ${
            m.liberacionPosterior ? 'text-teal-400' : m.enCurso ? 'text-sky-400' : 'text-[var(--text-dim)]'
          }`}
        >
          {m.liberacionPosterior ? 'Verdadero positivo' : m.enCurso ? 'Ventana abierta · en cola' : `Sin confirmación en ${REGLA.VIGENCIA_DIAS} d`}
        </span>
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        {'origen' in m && (
          <div>
            Sellada {utc((m as VentanaSellada).selloMs)} ·{' '}
            {(m as VentanaSellada).origen === 'prospectivo'
              ? 'vista abierta por la app (prospectiva)'
              : 'encontrada ya resuelta en la serie (retrospectiva)'}
            {(m as VentanaSellada).enSerie ? '' : ' · la serie revisada de USGS ya no la reproduce; se conserva su último estado'}
          </div>
        )}
        <div>Inicio de la caída: {utc(m.inicioMs)}</div>
        <div>Marcador (3.er nodo τC &gt; 0): {utc(m.marcadorMs)}</div>
        {m.frenoMs && (
          <div>
            Freno (τC ≤ 0): {utc(m.frenoMs)} · la caída duró {dur(m.frenoMs - m.inicioMs)} · la ventana sigue abierta
          </div>
        )}
        {m.liberacionPosterior ? (
          <>
            <div className="text-teal-400">
              Verdadero positivo: M {m.liberacionPosterior.mag.toFixed(1)} · {utc(m.liberacionPosterior.tMs)} ·{' '}
              {m.liberacionPosterior.place}
            </div>
            <div>
              Ventana abierta {dur(m.liberacionPosterior.tMs - m.marcadorMs)} (marcador → liberación) ·{' '}
              {dur(m.liberacionPosterior.tMs - m.inicioMs)} desde el inicio de la caída · cálculo ciego: cada nodo usó
              solo registros previos
            </div>
          </>
        ) : m.enCurso ? (
          <div>
            Abierta desde el marcador: {dur(nowMs - m.marcadorMs)} · vigencia hasta{' '}
            {utc(m.marcadorMs + REGLA.VIGENCIA_DIAS * 86400000)}
          </div>
        ) : (
          <div>
            Cumplió {REGLA.VIGENCIA_DIAS} días sin M ≥ {REGLA.MAG_LIBERACION} en la zona
          </div>
        )}
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] border-l border-[var(--border)] pl-2 space-y-0.5">
        <div>En el marcador · registro, no entra al cálculo:</div>
        {contexto(clima, m.marcadorMs).map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
      <details className="text-[10px]">
        <summary className="cursor-pointer text-[var(--text-dim)]">Nodos ({m.nodos.length})</summary>
        <div className="font-mono text-[10px] text-[var(--text-dim)] mt-1 space-y-0.5">
          {m.nodos.map((n, i) => (
            <div key={i}>
              {utc(n.tMs)} · {n.fuente} · M {n.mag.toFixed(1)} · Σ {f6(n.sigma)} · τC {f6(n.tauC)}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
};

export function ZonasTcds({
  res,
  cargando,
  clima = null,
  onLocate
}: {
  res: ResultadoZonas | null;
  cargando: boolean;
  clima?: ClimaRegistro | null;
  onLocate?: (lat: number, lon: number) => void;
}) {
  const nowMs = res?.actualizadoMs ?? Date.now();
  // cola: en el orden en que se abrieron (marcador más antiguo primero)
  const enCurso = (res?.marcadores.filter((m) => m.enCurso && !m.liberacionPosterior) ?? [])
    .slice()
    .sort((a, b) => a.marcadorMs - b.marcadorMs);
  const freno = res?.marcadores.filter((m) => !m.enCurso && !m.liberacionPosterior) ?? [];
  const proceso = res?.enProceso ?? [];
  const vp = res?.marcadores.filter((m) => m.liberacionPosterior) ?? [];
  const vpProsp = vp.filter((m) => (m as VentanaSellada).origen === 'prospectivo').length;
  return (
    <div>
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">
        Ventanas de fragilidad tectónica · USGS M ≥ 2.5 · 90 d de arranque + 30 d / 7 d en vivo
      </div>
      <div className="px-3 py-2 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div>Σn = 1 − H_norm (magnitudes desde la última liberación) · τCn = Σn − Σn−1</div>
        <div>
          Liberación: M ≥ {REGLA.MAG_LIBERACION} · marcador: {REGLA.NODOS_MARCADOR} nodos seguidos con τC &gt; 0 · freno: τC ≤ 0
        </div>
        {res ? (
          <>
            <div>
              Actualizado {utc(res.actualizadoMs)} · {res.eventos} registros (todas las fuentes, sin descartar) · {res.zonasConNodos} zonas · refresco 10 min
            </div>
            <div>Ahora · registro, no entra al cálculo:</div>
            {contexto(clima, res.actualizadoMs).map((l, i) => (
              <div key={`ctx${i}`}>{l}</div>
            ))}
            {clima && (
              <div>
                {Object.entries(clima.fuentes)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(' · ')}
              </div>
            )}
            <div>
              {Object.entries(res.fuentes)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' · ')}
            </div>
          </>
        ) : (
          <div>{cargando ? 'Cargando USGS…' : 'Sin datos'}</div>
        )}
      </div>
      <div className="grid grid-cols-3 text-center border-b border-[var(--border)] py-1.5">
        <div>
          <div className="font-mono text-base text-sky-400">{enCurso.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Ventanas abiertas en cola</div>
        </div>
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">{freno.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Sin confirmación en {REGLA.VIGENCIA_DIAS} d</div>
        </div>
        <div>
          <div className="font-mono text-base text-teal-400">{vp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">
            Verdaderos positivos (M ≥ {REGLA.MAG_LIBERACION} en la zona tras el marcador) · {vpProsp} prospectivos ·{' '}
            {vp.length - vpProsp} retrospectivos
          </div>
        </div>
      </div>
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-[var(--text-dim)]">
        En proceso · caída de 1–{REGLA.NODOS_MARCADOR - 1} nodos, sin marcador ({proceso.length})
      </div>
      {proceso.map((p, i) => (
        <div
          key={`pr${i}`}
          className="px-3 py-1.5 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] cursor-pointer hover:bg-[var(--panel-muted)]"
          onClick={() => onLocate?.((p.latMin + p.latMax) / 2, (p.lonMin + p.lonMax) / 2)}
        >
          {p.zona} · {p.nodos.length} nodo{p.nodos.length > 1 ? 's' : ''} con τC &gt; 0 desde {utc(p.inicioMs)}
        </div>
      ))}
      {(
        [
          ['Cola de ventanas abiertas (orden de apertura)', enCurso, 'text-sky-400'],
          ['Verdaderos positivos', vp, 'text-teal-400'],
          [`Sin confirmación en ${REGLA.VIGENCIA_DIAS} días`, freno, 'text-[var(--text-dim)]']
        ] as const
      ).map(([t, arr, cls]) => (
        <div key={t}>
          <div className={`px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] ${cls}`}>
            {t} ({arr.length})
          </div>
          {arr.map((m, i) => (
            <Marcador key={i} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
          ))}
        </div>
      ))}
    </div>
  );
}
