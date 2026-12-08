// Zonas · LBCU sobre la serie USGS. Refresco cada 10 minutos.
import React, { useEffect, useState } from 'react';
import {
  calcularZonas,
  fetchUsgsUnion,
  fusionarRegistro,
  falsosNegativos,
  magMaxVentana,
  lugarVentana,
  REGLA,
  ResultadoZonas,
  MarcadorZona,
  EvaluacionMatchTCDS,
  VentanaSellada
} from '../tcdsZonas';

const CLAVE_REGISTRO = 'geosigma_registro_ventanas_v1';
function leerRegistro(): VentanaSellada[] {
  try {
    const raw = localStorage.getItem(CLAVE_REGISTRO);
    return raw
      ? (JSON.parse(raw) as VentanaSellada[]).filter((v) => Boolean(v && v.proyeccionSellada && v.evaluacionMatch))
      : [];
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
        const registro =
          eventos.length > 0 ? fusionarRegistro(leerRegistro(), calc, (t) => contexto(c, t)) : leerRegistro();
        if (eventos.length > 0) guardarRegistro(registro);
        const r: ResultadoZonas = {
          ...calc,
          marcadores: registro,
          falsosPositivos: registro.filter((v) => v.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO'),
          falsosNegativos: falsosNegativos(registro, calc.liberaciones ?? [])
        };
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
  const v = m as VentanaSellada;
  const ult = m.nodos[m.nodos.length - 1];
  const ps = m.proyeccionSellada;
  const ev = m.evaluacionMatch;
  const etiqueta: Record<EvaluacionMatchTCDS['estado'], string> = {
    PENDIENTE_EN_VENTANA: 'Ventana abierta · sellada',
    MATCH_VERIFICADO: 'Match verificado (VP)',
    LIBERACION_FUERA_DE_HORIZONTE: 'Liberación fuera de horizonte',
    EXPIRADA_FALSO_POSITIVO: 'Expirada sin liberación (FP)'
  };
  const colorEstado: Record<EvaluacionMatchTCDS['estado'], string> = {
    PENDIENTE_EN_VENTANA: 'text-sky-400',
    MATCH_VERIFICADO: 'text-teal-400',
    LIBERACION_FUERA_DE_HORIZONTE: 'text-amber-400',
    EXPIRADA_FALSO_POSITIVO: 'text-rose-400'
  };
  return (
    <div
      className="px-3 py-2 border-b border-[var(--border)] space-y-1 cursor-pointer hover:bg-[var(--panel-muted)]"
      onClick={() => onLocate?.(m.proyeccionSellada.latProj, m.proyeccionSellada.lonProj)}
    >
      <div className="flex justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-main)]">{lugarVentana(m) || m.zona}</span>
        <span className={`text-[10px] font-semibold shrink-0 ${colorEstado[ev.estado]}`}>{etiqueta[ev.estado]}</span>
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div>{m.zona}</div>
        <div className="text-[var(--text-main)]">
          {m.liberacionPosterior
            ? `Abierta ${dur(m.liberacionPosterior.tMs - m.marcadorMs)} hasta su liberación · `
            : ev.estado === 'EXPIRADA_FALSO_POSITIVO'
              ? `Cerrada por vencimiento tras ${dur(ps.ventanaVencimientoMs - m.marcadorMs)} · venció ${utc(ps.ventanaVencimientoMs)} · `
              : m.enCurso === true
                ? `Abierta desde hace ${dur(nowMs - m.marcadorMs)} · `
                : ''}
          M máxima registrada en la ventana hasta el último refresco: {magMaxVentana(m).toFixed(1)}
        </div>
        {'origen' in m && (
          <div>
            Sellada {utc(v.selloMs)} ·{' '}
            {v.origen === 'prospectivo' ? 'vista abierta por la app (prospectiva)' : 'encontrada ya resuelta en la serie (retrospectiva)'}
            {v.enSerie ? '' : ' · la serie revisada de USGS ya no la reproduce; se conserva sellada'}
          </div>
        )}
        <div>
          Inicio de la caída {utc(m.inicioMs)} · marcador {utc(m.marcadorMs)}
        </div>
        <div>
          {ps.regimen} · sello {ps.sha256Sello.slice(0, 12)}
        </div>
        <div>
          Proyección {ps.latProj.toFixed(3)}°, {ps.lonProj.toFixed(3)}° · ±{ps.radioGrados.toFixed(2)}°
        </div>
        <div>
          M_proj {ps.mProj.toFixed(2)} · M₀ {ps.m0Anclaje.toFixed(1)} · |ΔH| {ps.deltaHColapso.toFixed(4)} · techo{' '}
          {ps.mTecho.toFixed(2)}
        </div>
        <div>
          Horizonte +{ps.anticipaMinHoras} h a +{ps.anticipaMaxHoras} h · vence {utc(ps.ventanaVencimientoMs)} · {ev.estado}
        </div>
        {ev.horasAnticipacionReal !== null && (
          <div>
            Anticipación real {ev.horasAnticipacionReal} h · error Chebyshev {ev.errorGradosChebyshev}° · error M{' '}
            {ev.errorMagnitud}
          </div>
        )}
        {m.frenoMs && (
          <div>
            Freno (τC ≤ 0) {utc(m.frenoMs)} · la caída duró {dur(m.frenoMs - m.inicioMs)} · la ventana sigue sellada
          </div>
        )}
        <div>
          Último nodo {ult ? utc(ult.tMs) : '—'} · Σ {f6(ult?.sigma ?? null)} · τC {f6(ult?.tauC ?? null)} · {m.nodos.length} nodos
        </div>
        {m.liberacionPosterior && (
          <div className="text-teal-400">
            Liberación M {m.liberacionPosterior.mag.toFixed(1)} · {utc(m.liberacionPosterior.tMs)} ·{' '}
            {m.liberacionPosterior.place} · {dur(m.liberacionPosterior.tMs - m.inicioMs)} desde el inicio de la caída
          </div>
        )}
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] border-l border-[var(--border)] pl-2 space-y-0.5">
        <div>En el marcador · registro, no entra al cálculo:</div>
        {contexto(clima, m.marcadorMs).map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
      {v.seguimiento && v.seguimiento.length > 0 && (
        <details className="text-[10px]" onClick={(e) => e.stopPropagation()}>
          <summary className="cursor-pointer text-[var(--text-dim)]">
            Seguimiento por refresco ({v.seguimiento.reduce((a, x) => a + x.refrescos, 0)} refrescos)
          </summary>
          <div className="font-mono text-[10px] text-[var(--text-dim)] mt-1 space-y-1">
            {v.seguimiento.map((x, i) => (
              <div key={i}>
                <div>
                  {utc(x.desdeMs)}
                  {x.refrescos > 1 ? ` → ${utc(x.hastaMs)} (${x.refrescos} refrescos iguales)` : ''} · {x.nodos} nodos · Σ{' '}
                  {f6(x.sigma)} · τC {f6(x.tauC)} · M máx {x.magMax.toFixed(1)}
                </div>
                {x.contexto.map((l, k) => (
                  <div key={k} className="pl-2">
                    {l}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
      <details className="text-[10px]" onClick={(e) => e.stopPropagation()}>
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
  // clasificación mutuamente excluyente por evaluacionMatch.estado
  const cola = (res?.marcadores.filter((m) => m.evaluacionMatch.estado === 'PENDIENTE_EN_VENTANA') ?? []).slice().sort((a, b) => a.marcadorMs - b.marcadorMs);
  const vp = (res?.marcadores.filter((m) => m.evaluacionMatch.estado === 'MATCH_VERIFICADO') ?? [])
    .slice()
    .sort((a, b) => (b.liberacionPosterior?.tMs ?? 0) - (a.liberacionPosterior?.tMs ?? 0));
  const fueraDeHorizonte = (
    res?.marcadores.filter((m) => m.evaluacionMatch.estado === 'LIBERACION_FUERA_DE_HORIZONTE') ?? []
  )
    .slice()
    .sort((a, b) => (b.liberacionPosterior?.tMs ?? 0) - (a.liberacionPosterior?.tMs ?? 0));
  const vpProsp = vp.filter((m) => (m as VentanaSellada).origen === 'prospectivo').length;
  const fp = (res?.marcadores.filter((m) => m.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO') ?? [])
    .slice()
    .sort((a, b) => b.proyeccionSellada.ventanaVencimientoMs - a.proyeccionSellada.ventanaVencimientoMs);
  const fn = (res?.falsosNegativos ?? []).slice().sort((a, b) => b.tMs - a.tMs);
  const proceso = res?.enProceso ?? [];
  return (
    <div>
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">
        Ventanas de fragilidad tectónica · USGS M ≥ 2.5 · 90 d de arranque + 30 d / 7 d en vivo
      </div>
      <div className="px-3 py-2 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div>Σn = 1 − H_norm (magnitudes desde la última liberación) · τCn = Σn − Σn−1</div>
        <div>
          Liberación: M ≥ {REGLA.MAG_LIBERACION} · marcador: {REGLA.NODOS_MARCADOR} nodos seguidos con τC &gt; 0 · cada
          ventana vence en su ventanaVencimientoMs sellado
        </div>
        {res ? (
          <>
            <div>
              Actualizado {utc(res.actualizadoMs)} · {res.eventos} nodos únicos consolidados
              {res.eventosCrudos !== undefined ? ` de ${res.eventosCrudos} registros leídos` : ''} ·{' '}
              {res.zonasConNodos} zonas · refresco 10 min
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
      <div className="grid grid-cols-3 sm:grid-cols-6 text-center border-b border-[var(--border)] py-1.5 gap-y-1">
        <div>
          <div className="font-mono text-base text-sky-400">{cola.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Abiertas</div>
        </div>
        <div>
          <div className="font-mono text-base text-teal-400">{vp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Match VP ({vpProsp} prosp.)</div>
        </div>
        <div>
          <div className="font-mono text-base text-amber-400">{fueraDeHorizonte.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Fuera de radio</div>
        </div>
        <div>
          <div className="font-mono text-base text-rose-400">{fp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Expiradas FP</div>
        </div>
        <div>
          <div className="font-mono text-base text-orange-400">{fn.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Falsos negativos</div>
        </div>
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">{proceso.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">En proceso</div>
        </div>
      </div>
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-sky-400">
        Cola de ventanas abiertas · orden de apertura ({cola.length})
      </div>
      {cola.map((m, i) => (
        <Marcador key={`c${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-[var(--text-dim)]">
        En proceso · caída de 1–{REGLA.NODOS_MARCADOR - 1} nodos, sin marcador ({proceso.length})
      </div>
      {proceso.map((p, i) => (
        <div
          key={`pr${i}`}
          className="px-3 py-1.5 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] cursor-pointer hover:bg-[var(--panel-muted)]"
          onClick={() => onLocate?.((p.latMin + p.latMax) / 2, (p.lonMin + p.lonMax) / 2)}
        >
          {(p.nodos[p.nodos.length - 1]?.place || p.zona) + ' · '}
          {p.zona} · {p.nodos.length} nodo{p.nodos.length > 1 ? 's' : ''} con τC &gt; 0 desde {utc(p.inicioMs)}
        </div>
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-teal-400">
        Match verificado · verdaderos positivos ({vp.length})
      </div>
      {vp.map((m, i) => (
        <Marcador key={`v${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-amber-400">
        Liberación fuera de horizonte · M ≥ {REGLA.MAG_LIBERACION} en la celda, fuera de la proyección ± radio (
        {fueraDeHorizonte.length})
      </div>
      {fueraDeHorizonte.map((m, i) => (
        <Marcador key={`fh${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-rose-400">
        Expiradas sin liberación · falsos positivos ({fp.length})
      </div>
      {fp.map((m, i) => (
        <Marcador key={`fp${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-orange-400">
        Falsos negativos · M ≥ {REGLA.MAG_LIBERACION} sin ventana abierta antes en su zona ({fn.length})
      </div>
      {fn.map((l, i) => (
        <div
          key={`fn${i}`}
          className="px-3 py-1.5 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] cursor-pointer hover:bg-[var(--panel-muted)]"
          onClick={() => onLocate?.((l.latMin + l.latMax) / 2, (l.lonMin + l.lonMax) / 2)}
        >
          M {l.mag.toFixed(1)} · {utc(l.tMs)} · {l.place} · {l.zona}
        </div>
      ))}
    </div>
  );
}
