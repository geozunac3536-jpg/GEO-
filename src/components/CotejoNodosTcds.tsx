// Cotejo transversal por nodo · franja superior del panel TCDS.
// Renderiza literalmente lo que entrega procesarRefreshCotejoNodos() (src/tcdsNodos.ts);
// aquí no se recalcula ninguna fórmula: solo se da formato de presentación a los valores.
import React from 'react';
import type { ResultadoCotejoNodos } from '../tcdsNodos';

const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const n6 = (x: number | null) => (x === null ? '—' : x.toFixed(6));
const n2 = (x: number | null) => (x === null ? '—' : x.toFixed(2));

export function CotejoNodosTcds({
  data,
  cargando = false,
  onLocate
}: {
  data: ResultadoCotejoNodos | null;
  cargando?: boolean;
  onLocate?: (lat: number, lon: number) => void;
}) {
  if (!data) {
    return (
      <div className="px-3 py-2 border-b border-[var(--border)] bg-[var(--panel-muted)] font-mono text-[10px] text-[var(--text-dim)]">
        Cotejo transversal por nodo · esperando primer corte USGS…{cargando ? ' (cargando)' : ''}
      </div>
    );
  }

  const vt = data.veredicto;
  const g = vt.tiroGlobalActual;
  const rg = vt.ultimaResolucionGlobal;
  const c = vt.conteoAcumuladoEnVivo;

  return (
    <div className="border-b-2 border-[var(--border)] bg-[var(--panel)]">
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-main)] bg-[var(--panel-muted)]">
        Cotejo transversal por nodo · n → n + 1 · serie global G → G + 1 · un solo tiro por refresh
      </div>

      {/* 1. Veredicto transversal de la serie temporal */}
      <div className="px-3 py-2 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div className="text-[var(--text-main)] font-semibold">Veredicto transversal de la serie temporal</div>
        <div>
          Ciclo #{vt.cicloRefresh} · corte {vt.corteUtc} · {vt.nodosUnicosEvaluados} nodos únicos evaluados ·{' '}
          {vt.celdasConTiroActivo} celdas con tiro activo esperando el próximo refresh
        </div>
        <div>
          sha256VeredictoTransversal {vt.sha256VeredictoTransversal.slice(0, 16)}
          {vt.sha256VeredictoPrevio ? ` · encadenado a ${vt.sha256VeredictoPrevio.slice(0, 16)}` : ' · primer veredicto'}
        </div>
      </div>

      {/* 2. Tiro global de la serie */}
      <div className="px-3 py-2 border-b border-[var(--border)] font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div className="text-[var(--text-main)] font-semibold">Tiro global de la serie · G → G + 1</div>
        {g ? (
          <>
            <div>
              Σ_G {n6(g.sigmaGlobal)} · τC_G {n6(g.tauCGlobal)} · ΔτC_G {n6(g.deltaTauCGlobal)} · S_Σ{' '}
              {n6(g.sSigmaGlobalResiduo)}
            </div>
            <div>
              Corredor sellado para el próximo evento global USGS: Σ_proj {n6(g.sigmaGlobalProj)} ± {n6(g.tolSigmaGlobal)} ·
              M_proj {n2(g.magGlobalProj)} ± {n2(g.tolMagGlobal)} · sello {g.sha256SerieGlobal.slice(0, 12)}
            </div>
          </>
        ) : (
          <div>Sin tiro global sellado</div>
        )}
        {rg && (
          <div className={rg.resultado === 'VALIDADO_UN_TIRO' ? 'text-teal-400' : 'text-rose-400'}>
            Último tiro global: {rg.resultado} · M_proj {n2(rg.magProj)} ± {n2(rg.tolMag)} vs M real {n2(rg.magReal)} en{' '}
            {rg.eventoRealPlace}
          </div>
        )}
        <div>
          Marcador global acumulado: {c.tirosGlobalesValidados} validados / {c.tirosGlobalesRefutados} refutados
        </div>
      </div>

      {/* 3. Marcador en vivo de cotejo por nodo */}
      <div className="px-3 pt-1.5 text-[10px] font-semibold text-[var(--text-main)]">
        Marcador en vivo · cotejo por nodo n → n + 1 (un solo tiro)
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 text-center border-b border-[var(--border)] py-1.5 gap-y-1">
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">{c.tirosNodalesEvaluados}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Tiros evaluados</div>
        </div>
        <div>
          <div className="font-mono text-base text-teal-400">{c.matchesUnTiro}</div>
          <div className="text-[9px] text-[var(--text-dim)]">
            Match (1 tiro){c.certezaMediaMatchesPct !== null ? ` · certeza media ${c.certezaMediaMatchesPct.toFixed(1)}%` : ''}
          </div>
        </div>
        <div>
          <div className="font-mono text-base text-rose-400">{c.falsosPositivosUnTiro}</div>
          <div className="text-[9px] text-[var(--text-dim)]">
            Falso positivo (1 tiro) · {`${c.fpPorDesvioNumerico} desvío · ${c.fpPorCadenciaVencida} cadencia`}
          </div>
        </div>
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">
            {c.tasaValidacionNodalPct !== null ? `${c.tasaValidacionNodalPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-[9px] text-[var(--text-dim)]">Tasa validación</div>
        </div>
        <div>
          <div className="font-mono text-base text-sky-400">{vt.celdasConTiroActivo}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Esperando refresh</div>
        </div>
      </div>

      {/* 4. Desplegables */}
      <details className="text-[10px] border-b border-[var(--border)]">
        <summary className="px-3 py-1.5 cursor-pointer text-[var(--text-dim)]">
          Historial de tiros resueltos ({data.historialResoluciones.length})
        </summary>
        <div className="font-mono text-[10px] text-[var(--text-dim)]">
          {data.historialResoluciones.map((r) => (
            <div key={r.sha256Resolucion} className="px-3 py-1 border-t border-[var(--border)] space-y-0.5">
              <div className={r.resultado === 'MATCH_UN_TIRO' ? 'text-teal-400' : 'text-rose-400'}>
                {r.resultado} · {r.motivo} · {r.zona} · {r.tResolucionUtc}
              </div>
              <div>
                M_proj {n2(r.proyeccionEvaluada.magProj)} ± {n2(r.proyeccionEvaluada.tolMag)} vs M real{' '}
                {r.realidadObservada ? `${n2(r.realidadObservada.mag)} · ${r.realidadObservada.place}` : '— (sin nodo nuevo)'}
              </div>
              <div>
                error {r.erroresAbsolutos.errGradosChebyshev !== null ? `${r.erroresAbsolutos.errGradosChebyshev}°` : '—'} ·
                certeza {r.certezaTiro !== null ? `${(r.certezaTiro * 100).toFixed(1)}%` : '—'} · sello{' '}
                {r.sha256Resolucion.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </details>
      <details className="text-[10px] border-b border-[var(--border)]">
        <summary className="px-3 py-1.5 cursor-pointer text-[var(--text-dim)]">
          Tiros nodales sellados esperando próximo refresh ({data.tirosActivos.length})
        </summary>
        <div className="font-mono text-[10px] text-[var(--text-dim)]">
          {data.tirosActivos.map((t) => (
            <div
              key={t.claveTiro}
              className="px-3 py-1 border-t border-[var(--border)] space-y-0.5 cursor-pointer hover:bg-[var(--panel-muted)]"
              onClick={() => onLocate?.(t.latProj, t.lonProj)}
            >
              <div className="text-[var(--text-main)]">
                {t.zona} · nodo ancla #{t.nodoAnclaOrden} · {t.nodoAnclaPlace}
              </div>
              <div>
                M_proj {n2(t.magProj)} ± {n2(t.tolMag)} · {t.latProj.toFixed(3)}°, {t.lonProj.toFixed(3)}° ±{' '}
                {t.radioGrados.toFixed(2)}°
              </div>
              <div>
                {t.tLimiteCadenciaMs !== null
                  ? `Cadencia obligatoria hasta ${utc(t.tLimiteCadenciaMs)}`
                  : 'Sin límite de cadencia obligatorio'}{' '}
                · sello {t.sha256Tiro.slice(0, 12)}
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
