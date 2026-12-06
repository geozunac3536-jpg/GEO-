// Zonas · LBCU sobre la serie USGS. Refresco cada 15 minutos.
import React, { useEffect, useState } from 'react';
import { calcularZonas, fetchUsgsUnion, REGLA, ResultadoZonas, MarcadorZona } from '../tcdsZonas';

const REFRESCO_MS = 15 * 60 * 1000;

export function useZonasTcds() {
  const [res, setRes] = useState<ResultadoZonas | null>(null);
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    let vivo = true;
    const correr = async () => {
      setCargando(true);
      const now = Date.now();
      const { eventos, fuentes } = await fetchUsgsUnion(now);
      if (vivo) {
        setRes(calcularZonas(eventos, fuentes, now));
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
  return { res, cargando };
}

const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const dur = (ms: number) => {
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  return d > 0 ? `${d} d ${h % 24} h` : `${h} h ${Math.floor((ms % 3600000) / 60000)} min`;
};
const f6 = (x: number | null) => (x === null ? '—' : x.toFixed(6));

const Marcador: React.FC<{ m: MarcadorZona; nowMs: number; onLocate?: (lat: number, lon: number) => void }> = ({
  m,
  nowMs,
  onLocate
}) => {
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
          {m.liberacionPosterior ? 'Verdadero positivo' : m.enCurso ? 'Ventana abierta' : m.frenoMs ? 'Ventana con freno' : 'Ventana cerrada'}
        </span>
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] space-y-0.5">
        <div>Inicio de la caída: {utc(m.inicioMs)}</div>
        <div>Marcador (3.er nodo τC &gt; 0): {utc(m.marcadorMs)}</div>
        {m.frenoMs ? (
          <div>Freno (τC ≤ 0): {utc(m.frenoMs)} · duración {dur(m.frenoMs - m.inicioMs)}</div>
        ) : m.enCurso ? (
          <div>Tiempo en caída hasta ahora: {dur(nowMs - m.inicioMs)}</div>
        ) : null}
        <div>
          {m.liberacionPosterior
            ? `Verdadero positivo: M ${m.liberacionPosterior.mag.toFixed(1)} · ${utc(m.liberacionPosterior.tMs)} · ${dur(
                m.liberacionPosterior.tMs - m.marcadorMs
              )} después del marcador · ${m.liberacionPosterior.place}`
            : `Sin M ≥ ${REGLA.MAG_LIBERACION} en la zona hasta ahora`}
        </div>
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
  onLocate
}: {
  res: ResultadoZonas | null;
  cargando: boolean;
  onLocate?: (lat: number, lon: number) => void;
}) {
  const nowMs = res?.actualizadoMs ?? Date.now();
  const enCurso = res?.marcadores.filter((m) => m.enCurso && !m.liberacionPosterior) ?? [];
  const freno = res?.marcadores.filter((m) => !m.enCurso && !m.liberacionPosterior) ?? [];
  const vp = res?.marcadores.filter((m) => m.liberacionPosterior) ?? [];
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
              Actualizado {utc(res.actualizadoMs)} · {res.eventos} registros (todas las fuentes, sin descartar) · {res.zonasConNodos} zonas · refresco 15 min
            </div>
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
          <div className="text-[9px] text-[var(--text-dim)]">Ventanas abiertas</div>
        </div>
        <div>
          <div className="font-mono text-base text-[var(--text-main)]">{freno.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Con freno, sin M ≥ {REGLA.MAG_LIBERACION}</div>
        </div>
        <div>
          <div className="font-mono text-base text-teal-400">{vp.length}</div>
          <div className="text-[9px] text-[var(--text-dim)]">Verdaderos positivos</div>
        </div>
      </div>
      {(
        [
          ['Ventanas abiertas', enCurso, 'text-sky-400'],
          ['Ventanas con freno', freno, 'text-[var(--text-dim)]'],
          ['Verdaderos positivos', vp, 'text-teal-400']
        ] as const
      ).map(([t, arr, cls]) => (
        <div key={t}>
          <div className={`px-3 py-1.5 text-[10px] font-semibold bg-[var(--panel-muted)] ${cls}`}>
            {t} ({arr.length})
          </div>
          {arr.map((m, i) => (
            <Marcador key={i} m={m} nowMs={nowMs} onLocate={onLocate} />
          ))}
        </div>
      ))}
    </div>
  );
}
