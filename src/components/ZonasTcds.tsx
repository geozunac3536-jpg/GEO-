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

const Marcador: React.FC<{ m: MarcadorZona; nowMs: number }> = ({ m, nowMs }) => {
  return (
    <div className="px-3 py-2 border-b border-[var(--border)] space-y-1">
      <div className="flex justify-between gap-2 text-[11px]">
        <span className="font-mono text-[var(--text-main)]">{m.zona}</span>
        <span className={`text-[10px] font-semibold shrink-0 ${m.enCurso ? 'text-sky-400' : 'text-[var(--text-dim)]'}`}>
          {m.enCurso ? 'Caída en curso' : m.frenoMs ? 'Freno registrado' : 'Cerrada por liberación'}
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
          Después del marcador:{' '}
          {m.liberacionPosterior
            ? `M ${m.liberacionPosterior.mag.toFixed(1)} · ${utc(m.liberacionPosterior.tMs)} · ${m.liberacionPosterior.place}`
            : `sin M ≥ ${REGLA.MAG_LIBERACION} en la zona hasta ahora`}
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

export function ZonasTcds({ res, cargando }: { res: ResultadoZonas | null; cargando: boolean }) {
  const nowMs = res?.actualizadoMs ?? Date.now();
  const enCurso = res?.marcadores.filter((m) => m.enCurso) ?? [];
  const previos = res?.marcadores.filter((m) => !m.enCurso) ?? [];
  return (
    <div>
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">
        Zonas · serie USGS 30 d / 7 d · M ≥ 2.5 · GeoJSON + CSV + QuakeML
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
      <div className="px-3 py-1.5 text-[10px] font-semibold text-sky-400 bg-[var(--panel-muted)]">
        En curso ahora ({enCurso.length})
      </div>
      {enCurso.map((m, i) => (
        <Marcador key={`c${i}`} m={m} nowMs={nowMs} />
      ))}
      <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">
        Registrados en la ventana ({previos.length})
      </div>
      {previos.map((m, i) => (
        <Marcador key={`p${i}`} m={m} nowMs={nowMs} />
      ))}
    </div>
  );
}
