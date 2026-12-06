// =====================================================================
// Ingesta USGS en orden de actualización · registros sin etiquetas
// Solo campos de USGS: hora UTC, magnitud, profundidad, lugar, id.
// =====================================================================
import React, { useMemo } from 'react';
import type { Region } from '../omnikernel';

interface Ev {
  key: string;
  tMs: number;
  iso: string;
  mag: number;
  depth: number;
  place: string;
  url?: string;
  lat?: number;
  lng?: number;
}

export function UsgsFeed({
  regions,
  title,
  onClose,
  onLocate
}: {
  regions: Region[];
  title: string;
  onClose: () => void;
  onLocate: (lat: number, lng: number) => void;
}) {
  const events = useMemo<Ev[]>(() => {
    const seen = new Set<string>();
    const out: Ev[] = [];
    regions.forEach((z) => {
      (z.historial || []).forEach((h) => {
        const tMs = Date.parse(h.timestamp);
        if (!Number.isFinite(tMs)) return;
        const key = h.id || `${h.timestamp}|${h.magnitud}|${z.nombre}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({
          key,
          tMs,
          iso: new Date(tMs).toISOString().replace('T', ' ').slice(0, 19),
          mag: Number(h.magnitud),
          depth: Number(h.profundidad),
          place: h.titulo || z.nombre,
          url: h.url,
          lat: z.lat,
          lng: z.lng
        });
      });
    });
    return out.sort((a, b) => b.tMs - a.tMs);
  }, [regions]);

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex justify-between items-center px-3.5 py-2.5 border-b border-[var(--border)] shrink-0">
        <div className="min-w-0">
          <div className="font-semibold text-sm truncate text-[var(--text-main)]">{title}</div>
          <p className="text-[10px] text-[var(--text-dim)]">Orden de actualización · UTC · registros</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">{events.length}</span>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] text-xs"
            aria-label="Cerrar registros USGS"
          >
            ✕
          </button>
        </div>
      </div>
      <div className="overflow-y-auto flex-1">
        {events.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-dim)]">Sin registros cargados.</div>
        ) : (
          events.map((ev) => (
            <button
              key={ev.key}
              onClick={() => {
                if (ev.lat !== undefined && ev.lng !== undefined) onLocate(ev.lat, ev.lng);
              }}
              className="w-full text-left px-3.5 py-2 border-b border-[var(--border)] hover:bg-[var(--panel-muted)] transition-colors"
            >
              <div className="flex justify-between items-baseline gap-2">
                <span className="text-xs text-[var(--text-main)] truncate">{ev.place}</span>
                <span className="font-mono text-xs text-[var(--text-main)] shrink-0">M {ev.mag.toFixed(1)}</span>
              </div>
              <div className="flex justify-between gap-2 font-mono text-[10px] text-[var(--text-dim)]">
                <span>{ev.iso}</span>
                <span>{Number.isFinite(ev.depth) ? `${ev.depth.toFixed(1)} km` : ''}</span>
              </div>
              {ev.key && <div className="font-mono text-[9px] text-[var(--text-dim)] truncate">{ev.key}</div>}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export default UsgsFeed;
