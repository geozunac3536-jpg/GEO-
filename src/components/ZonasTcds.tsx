// Zonas · LBCU sobre la serie USGS. Refresco cada 10 minutos.
import React, { useEffect, useState } from 'react';
import {
  calcularZonas,
  fetchUsgsUnion,
  fusionarRegistro,
  extraerMatchesSellados,
  emitirVeredictoRefresh,
  magMaxVentana,
  lugarVentana,
  REGLA,
  ResultadoZonas,
  MarcadorZona,
  EstadoEvaluacionTCDS,
  VentanaSellada,
  VeredictoRefreshTCDS,
  ClimaRegistro
} from '../tcdsZonas';

// Registro de clima espacial y efemérides: contexto, no entra al cálculo.
export type { ClimaRegistro } from '../tcdsZonas';

// Arranque limpio v2: registro sellado, inicio de monitoreo y cola acotada de veredictos.
const CLAVE_REGISTRO = 'geosigma_registro_ventanas_v2';
const CLAVE_INICIO = 'geosigma_inicio_monitoreo_v2';
const CLAVE_VEREDICTOS = 'geosigma_veredictos_refresh_v2';
const MAX_VEREDICTOS = 50;

function leerRegistro(): VentanaSellada[] {
  try {
    const raw = localStorage.getItem(CLAVE_REGISTRO);
    return raw
      ? (JSON.parse(raw) as VentanaSellada[]).filter((v) =>
          Boolean(v && v.proyeccionSellada && v.evaluacionMatch && v.evaluacionMatch.ordenEntropico)
        )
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
function leerInicioMonitoreo(): number | null {
  try {
    const raw = localStorage.getItem(CLAVE_INICIO);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}
function guardarInicioMonitoreo(ms: number) {
  try {
    localStorage.setItem(CLAVE_INICIO, String(ms));
  } catch {
    /* almacenamiento no disponible */
  }
}
function leerVeredictos(): VeredictoRefreshTCDS[] {
  try {
    const raw = localStorage.getItem(CLAVE_VEREDICTOS);
    const lista = raw ? (JSON.parse(raw) as VeredictoRefreshTCDS[]) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}
function guardarVeredictos(lista: VeredictoRefreshTCDS[]) {
  try {
    localStorage.setItem(CLAVE_VEREDICTOS, JSON.stringify(lista.slice(-MAX_VEREDICTOS)));
  } catch {
    /* almacenamiento no disponible */
  }
}
// huella por ventana: estado y acta sellada (para saber si cambió algo entre refrescos)
const huellaRegistro = (reg: VentanaSellada[]) =>
  new Map(reg.map((v) => [v.clave, `${v.evaluacionMatch.estado}|${v.actaMatchSellada?.sha256Match ?? ''}`]));
function registroCambio(a: VentanaSellada[], b: VentanaSellada[]): boolean {
  const ha = huellaRegistro(a);
  const hb = huellaRegistro(b);
  if (ha.size !== hb.size) return true;
  for (const [k, x] of hb) if (ha.get(k) !== x) return true;
  return false;
}
import { avisarCambios } from '../avisos';
import {
  procesarRefreshCotejoNodos,
  type EstadoPersistenciaNodosTCDS,
  type ResultadoCotejoNodos
} from '../tcdsNodos';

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
  // Cotejo transversal por nodo (src/tcdsNodos.ts): estado persistido aparte del registro de ventanas.
  const CLAVE_NODOS = 'geosigma_cotejo_nodos_v1';
  const leerEstadoNodos = (): EstadoPersistenciaNodosTCDS | null => {
    try {
      const raw = localStorage.getItem(CLAVE_NODOS);
      const parsed = raw ? (JSON.parse(raw) as EstadoPersistenciaNodosTCDS) : null;
      return parsed?.version === 1 ? parsed : null;
    } catch {
      return null;
    }
  };
  const guardarEstadoNodos = (estado: EstadoPersistenciaNodosTCDS) => {
    try {
      localStorage.setItem(CLAVE_NODOS, JSON.stringify(estado));
    } catch {
      /* almacenamiento no disponible */
    }
  };
  const [cotejoNodos, setCotejoNodos] = useState<ResultadoCotejoNodos | null>(null);
  const [res, setRes] = useState<ResultadoZonas | null>(null);
  const [clima, setClima] = useState<ClimaRegistro | null>(null);
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    let vivo = true;
    const correr = async () => {
      setCargando(true);
      const now = Date.now();
      const [{ eventos, eventosCrudos, fuentes }, c] = await Promise.all([fetchUsgsUnion(now), cargarClima(now)]);
      if (vivo) {
        setClima(c);
        const calc = calcularZonas(eventos, fuentes, now, eventosCrudos);
        const fronteraHistoricaMs = calc.fronteraHistoricaMs ?? now - REGLA.REGISTRO_DIAS * 86400000;
        const anclaDia30Ms = calc.anclaDia30Ms ?? fronteraHistoricaMs + 30 * 86400000;
        const previo = leerRegistro();
        const veredictos = leerVeredictos();
        const ultimoVeredictoPrevio = veredictos.length > 0 ? veredictos[veredictos.length - 1] : null;
        let inicioMonitoreoMs = leerInicioMonitoreo();
        let registro = previo;
        let veredictoGlobal: VeredictoRefreshTCDS | undefined = ultimoVeredictoPrevio ?? undefined;
        // sin datos de USGS no se toca el registro sellado ni se emite veredicto
        if (eventos.length > 0) {
          if (inicioMonitoreoMs === null) {
            inicioMonitoreoMs = now;
            guardarInicioMonitoreo(now);
          }
          registro = fusionarRegistro(previo, calc, (t) => contexto(c, t), c);
          guardarRegistro(registro);
          const ultimoEventoUsgsMs = eventos.reduce((x, e) => Math.max(x, e.tMs), 0);
          const emitir =
            ultimoVeredictoPrevio === null ||
            ultimoEventoUsgsMs > ultimoVeredictoPrevio.ultimoEventoUsgsMs ||
            registroCambio(previo, registro);
          if (emitir) {
            veredictoGlobal = emitirVeredictoRefresh(
              previo,
              registro,
              ultimoVeredictoPrevio,
              now,
              fronteraHistoricaMs,
              anclaDia30Ms,
              inicioMonitoreoMs,
              ultimoEventoUsgsMs
            );
            guardarVeredictos([...veredictos, veredictoGlobal]);
          }
        }
        const r: ResultadoZonas = {
          ...calc,
          marcadores: registro,
          fronteraHistoricaMs,
          anclaDia30Ms,
          inicioMonitoreoMs: inicioMonitoreoMs ?? undefined,
          veredictoGlobal,
          matchesSellados: extraerMatchesSellados(registro),
          frenadasDisipadas: registro.filter((v) => v.evaluacionMatch.estado === 'FRENADA_DISIPADA'),
          falsosPositivos: registro.filter((v) => v.evaluacionMatch.estado === 'EXPIRADA_FALSO_POSITIVO'),
          falsosNegativos: []
        };
        setRes(r);
        if (eventos.length > 0) void avisarCambios(r);
        // mismo arreglo `eventos` y misma marca `now` del refresh: sin segunda descarga a USGS
        if (eventos.length > 0) {
          const resNodos = procesarRefreshCotejoNodos(leerEstadoNodos(), eventos, now);
          guardarEstadoNodos(resNodos.estado);
          setCotejoNodos(resNodos);
        }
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
  return { res, cargando, clima, cotejoNodos };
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
  const acta = m.actaMatchSellada ?? null;
  const etiqueta: Record<EstadoEvaluacionTCDS, string> = {
    PENDIENTE_EN_VENTANA: 'Activa · irreversible (en seguimiento)',
    MATCH_VERIFICADO: 'Match positivo · sellado (VP)',
    FRENADA_DISIPADA: 'Orden de frenado · disipada (no FP)',
    LIBERACION_FUERA_DE_HORIZONTE: 'Liberación fuera de radio',
    EXPIRADA_FALSO_POSITIVO: 'Match de falso positivo · sellado (FP)'
  };
  const colorEstado: Record<EstadoEvaluacionTCDS, string> = {
    PENDIENTE_EN_VENTANA: 'text-sky-400',
    MATCH_VERIFICADO: 'text-teal-400',
    FRENADA_DISIPADA: 'text-violet-400',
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
        {ev.estado === 'FRENADA_DISIPADA' ? (
          <div className="text-violet-400">
            Orden de frenado · frenó (τC ≤ 0) {m.frenoMs !== null ? utc(m.frenoMs) : '—'}
            {m.frenoMs !== null ? ` · la caída duró ${dur(m.frenoMs - m.inicioMs)}` : ''}
            {ev.disipacionExterna &&
              ` · liberación concomitante en otra zona: ${ev.disipacionExterna.zonaExterna} · M ${ev.disipacionExterna.mag.toFixed(1)} · ${utc(ev.disipacionExterna.tMs)} · ${ev.disipacionExterna.place}`}
          </div>
        ) : (
          m.frenoMs !== null && (
            <div>
              Freno (τC ≤ 0) {utc(m.frenoMs)} · la caída duró {dur(m.frenoMs - m.inicioMs)}
            </div>
          )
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
      {acta && (
        <div
          className={`font-mono text-[10px] border-l pl-2 space-y-0.5 ${
            acta.tipoMatch === 'MATCH_POSITIVO_VERIFICADO' ? 'border-teal-400' : 'border-rose-400'
          } text-[var(--text-dim)]`}
        >
          <div className="text-[var(--text-main)] font-semibold">Acta de Match Sellada · {acta.tipoMatch}</div>
          <div>
            Resolución {acta.tResolucionUtc} · sha256Match {acta.sha256Match.slice(0, 16)} · prerregistro{' '}
            {acta.sha256Prerregistro.slice(0, 16)}
          </div>
          {acta.tipoMatch === 'MATCH_POSITIVO_VERIFICADO' && acta.certezaMatch !== null && (
            <div>
              Certeza del match: {(acta.certezaMatch * 100).toFixed(1)}%
              {ev.conformidadesMatch &&
                ` · espacial ${ev.conformidadesMatch.espacial} · magnitud ${ev.conformidadesMatch.magnitud} · temporal ${ev.conformidadesMatch.temporal}`}
            </div>
          )}
          {acta.tipoMatch === 'MATCH_FALSO_POSITIVO' && (
            <div>Ventana abierta e irreversible vencida sin sismo liberador</div>
          )}
          <div>Clima espacial sellado en la resolución (no influye en el cálculo):</div>
          {acta.climaEspacialEnResolucion.disponible ? (
            <>
              <div>
                Kp {acta.climaEspacialEnResolucion.kp ? acta.climaEspacialEnResolucion.kp.valor : '—'} · Dst (nT){' '}
                {acta.climaEspacialEnResolucion.dstNt ? acta.climaEspacialEnResolucion.dstNt.valor : '—'}
              </div>
              <div>
                Viento solar (km/s · p/cm³){' '}
                {acta.climaEspacialEnResolucion.vientoSolar
                  ? `${acta.climaEspacialEnResolucion.vientoSolar.velocidadKms} · ${acta.climaEspacialEnResolucion.vientoSolar.densidadProtonesCm3}`
                  : '—'}
              </div>
              <div>
                Ciclos J2000 (sinódico · anomalístico · solar){' '}
                {acta.climaEspacialEnResolucion.ciclosJ2000Dias
                  ? `${acta.climaEspacialEnResolucion.ciclosJ2000Dias.sinodico} · ${acta.climaEspacialEnResolucion.ciclosJ2000Dias.anomalistico} · ${acta.climaEspacialEnResolucion.ciclosJ2000Dias.solar}`
                  : '—'}
              </div>
            </>
          ) : (
            <div>Sin registro de clima espacial disponible en {acta.climaEspacialEnResolucion.tReferenciaUtc}</div>
          )}
        </div>
      )}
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
  // clasificación mutuamente excluyente por evaluacionMatch.estado: 5 listas = res.marcadores.length
  const deEstado = (e: EstadoEvaluacionTCDS) => res?.marcadores.filter((m) => m.evaluacionMatch.estado === e) ?? [];
  // cola: en el orden en que se abrieron (marcador más antiguo primero)
  const cola = deEstado('PENDIENTE_EN_VENTANA').slice().sort((a, b) => a.marcadorMs - b.marcadorMs);
  const vp = deEstado('MATCH_VERIFICADO')
    .slice()
    .sort((a, b) => (b.liberacionPosterior?.tMs ?? 0) - (a.liberacionPosterior?.tMs ?? 0));
  const vpProsp = vp.filter((m) => (m as VentanaSellada).origen === 'prospectivo').length;
  const vpRetro = vp.filter((m) => (m as VentanaSellada).origen === 'retrospectivo').length;
  const frenadas = deEstado('FRENADA_DISIPADA')
    .slice()
    .sort((a, b) => (b.frenoMs ?? 0) - (a.frenoMs ?? 0));
  const fueraDeHorizonte = deEstado('LIBERACION_FUERA_DE_HORIZONTE')
    .slice()
    .sort((a, b) => (b.liberacionPosterior?.tMs ?? 0) - (a.liberacionPosterior?.tMs ?? 0));
  const fp = deEstado('EXPIRADA_FALSO_POSITIVO')
    .slice()
    .sort((a, b) => b.proyeccionSellada.ventanaVencimientoMs - a.proyeccionSellada.ventanaVencimientoMs);
  const vg = res?.veredictoGlobal;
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
      <div className="px-3 py-2 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] space-y-0.5 bg-[var(--panel-muted)]">
        <div className="text-[var(--text-main)] font-semibold">Veredicto Global Sellado del Refresh</div>
        {vg ? (
          <>
            <div>
              Ciclo #{vg.cicloRefresh} · ventana deslizante activa {vg.fronteraHistoricaUtc} → {vg.corteRefreshUtc} · corte
              basal móvil {vg.anclaDia30Utc}
            </div>
            <div>
              sha256VeredictoGlobal {vg.sha256VeredictoGlobal.slice(0, 16)} · encadenado a{' '}
              {vg.sha256VeredictoPrevio ? vg.sha256VeredictoPrevio.slice(0, 16) : '— (primer veredicto)'}
            </div>
            <div>
              Cambios en este refresh: {vg.cambiosEnEsteRefresh.nuevasIrreversibles.length} nuevas irreversibles ·{' '}
              {vg.cambiosEnEsteRefresh.pasaronAFrenadoDisipado.length} pasaron a frenado disipado ·{' '}
              {vg.cambiosEnEsteRefresh.nuevosMatchesPositivosSellados.length} nuevos match positivo sellados ·{' '}
              {vg.cambiosEnEsteRefresh.nuevosMatchesFalsoPositivoSellados.length} nuevos match falso positivo sellados
            </div>
          </>
        ) : (
          <div>Sin veredicto emitido todavía</div>
        )}
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 text-center border-b border-[var(--border)] py-1.5 gap-y-1">
        <div>
          <div className="font-mono text-base text-sky-400">{cola.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Activas irreversibles</div>
        </div>
        <div>
          <div className="font-mono text-base text-teal-400">{vp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">
            Match positivo ({`${vpProsp} prosp. · ${vpRetro} hist.`})
          </div>
        </div>
        <div>
          <div className="font-mono text-base text-violet-400">{frenadas.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Orden de frenado (no FP)</div>
        </div>
        <div>
          <div className="font-mono text-base text-amber-400">{fueraDeHorizonte.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Fuera de radio</div>
        </div>
        <div>
          <div className="font-mono text-base text-rose-400">{fp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Match falso positivo</div>
        </div>
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">{proceso.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">En proceso (1–{REGLA.NODOS_MARCADOR - 1} nodos)</div>
        </div>
      </div>
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-sky-400">
        Activas irreversibles · orden de apertura ({cola.length})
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
        Match positivo · sellado (VP) ({vp.length})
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
        Match de falso positivo · sellado (FP) ({fp.length})
      </div>
      {fp.map((m, i) => (
        <Marcador key={`fp${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] text-violet-400">
        Orden de frenado · disipadas (FRENADA_DISIPADA) · no FP ({frenadas.length})
      </div>
      {frenadas.map((m, i) => (
        <Marcador key={`fd${i}`} m={m} nowMs={nowMs} clima={clima} onLocate={onLocate} />
      ))}
    </div>
  );
}
