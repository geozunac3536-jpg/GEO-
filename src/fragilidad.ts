// =====================================================================
// Campo de Fragilidad TCDS · evolución por ciclo USGS
// ---------------------------------------------------------------------
// Módulo de LECTURA del protocolo: no modifica Ψ, b, VFT ni alertas.
// Toma el Ψ y b por región que ya calcula omnikernel.ts, los agrega por
// celda de 5°×5° y lleva su trayectoria entre ciclos de actualización USGS:
//   · acumulando   → Ψ ≥ PSI_NUCLEACION, sin liberación y sin descenso
//   · irreversible → acumulación sostenida N ciclos seguidos con b < b_crítico
//   · disipando    → Ψ desciende o hubo liberación ≥ MAG_LIBERACION
//   · basal        → resto
// Determinista: mismos datos USGS ⇒ mismo campo.
// =====================================================================
import { OMNIKERNEL_CONFIG, Region, haversineKm } from './omnikernel';

export const FRAGILIDAD_CONFIG = {
  /** Radio de iluminación y de evaluación de match (km). */
  RADIO_KM: 350,
  /** Ciclos USGS seguidos de acumulación para declarar estado irreversible. */
  CICLOS_IRREVERSIBLE: 3,
  /** Magnitud mínima que cuenta como liberación de energía en la celda. */
  MAG_LIBERACION: 4.5,
  /** Ciclos de trayectoria que se conservan por celda. */
  HISTORIAL_MAX: 24,
} as const;

export type FragilityState = 'basal' | 'acumulando' | 'disipando' | 'irreversible';

export interface FragilityPoint {
  cycleId: string;
  tMs: number;
  psi: number;
  b: number;
}

export interface FragilityCell {
  key: string;
  lat: number;
  lng: number;
  label: string;
  psi: number;
  vft: number;
  b: number;
  nEventos: number;
  /** Ciclos USGS consecutivos acumulando sin respiro. */
  racha: number;
  state: FragilityState;
  lastRelease?: { mag: number; tMs: number };
  history: FragilityPoint[];
}

export interface FragilityField {
  /** Identificador del ciclo USGS = marca de tiempo del evento más reciente. */
  cycleId: string;
  cycleCount: number;
  updatedMs: number;
  cells: Record<string, FragilityCell>;
}

export const EMPTY_FIELD: FragilityField = { cycleId: '', cycleCount: 0, updatedMs: 0, cells: {} };

export const cellKeyOf = (lat: number, lng: number) =>
  `${Math.round(lat / 5) * 5},${Math.round(lng / 5) * 5}`;

export const formatCellLabel = (lat: number, lng: number) =>
  `${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng)}°${lng >= 0 ? 'E' : 'W'}`;

const vftOf = (psi: number) => 1.0 / (1.0 + Math.exp(-0.8 * (psi - 3.0)));

/** Ciclo USGS vigente: evento más reciente del catálogo cargado. */
export function usgsCycleId(regions: Region[]): string {
  let maxMs = 0;
  regions.forEach((z) => {
    const cand = [z.latest_timestamp_utc, ...(z.historial || []).map((h) => h.timestamp)];
    cand.forEach((iso) => {
      const t = iso ? Date.parse(iso) : NaN;
      if (Number.isFinite(t) && t > maxMs) maxMs = t;
    });
  });
  return maxMs > 0 ? new Date(maxMs).toISOString() : '';
}

/**
 * Avanza el campo un ciclo. Si el catálogo USGS no cambió (mismo cycleId),
 * devuelve el campo previo sin tocarlo: los ciclos los marca USGS, no el reloj.
 */
export function stepFragilityField(
  prev: FragilityField,
  regions: Region[],
  nowMs = Date.now()
): FragilityField {
  const cycleId = usgsCycleId(regions);
  if (!cycleId || cycleId === prev.cycleId) return prev;
  const prevCycleMs = prev.cycleId ? Date.parse(prev.cycleId) : 0;

  // 1. Agregar regiones por celda: Ψ máximo y b mínimo (criterio conservador).
  const agg = new Map<
    string,
    { lat: number; lng: number; psi: number; b: number; n: number; release?: { mag: number; tMs: number } }
  >();
  regions.forEach((z) => {
    if (z.lat === undefined || z.lng === undefined || !Number.isFinite(z.lat) || !Number.isFinite(z.lng)) return;
    const qlat = Math.round(z.lat / 5) * 5;
    const qlng = Math.round(z.lng / 5) * 5;
    const key = `${qlat},${qlng}`;
    const psi = Number.isFinite(z.psi) ? Number(z.psi) : Math.max(0.25, z.score_tcds / 1.2);
    const b = Number.isFinite(z.b_local) ? Number(z.b_local) : 1.0;
    const cell = agg.get(key) || { lat: qlat, lng: qlng, psi: 0, b: 2.5, n: 0 };
    cell.psi = Math.max(cell.psi, psi);
    cell.b = Math.min(cell.b, b);
    cell.n += z.n_eventos || 0;

    // Liberación: evento ≥ MAG_LIBERACION llegado después del ciclo previo.
    (z.historial || []).forEach((h) => {
      const t = Date.parse(h.timestamp);
      const m = Number(h.magnitud);
      if (!Number.isFinite(t) || !Number.isFinite(m)) return;
      if (t > prevCycleMs && m >= FRAGILIDAD_CONFIG.MAG_LIBERACION) {
        if (!cell.release || m > cell.release.mag) cell.release = { mag: m, tMs: t };
      }
    });
    agg.set(key, cell);
  });

  // 2. Transición de estado por celda.
  const cells: Record<string, FragilityCell> = {};
  agg.forEach((c, key) => {
    const old = prev.cells[key];
    const psiPrev = old ? old.psi : 0;
    const huboLiberacion = Boolean(c.release) && prevCycleMs > 0;
    const sobreUmbral = c.psi >= OMNIKERNEL_CONFIG.PSI_NUCLEACION;
    const noDesciende = c.psi >= psiPrev - 1e-9;

    let racha = 0;
    if (sobreUmbral && !huboLiberacion && noDesciende) racha = (old?.racha || 0) + 1;

    let state: FragilityState = 'basal';
    if (racha >= FRAGILIDAD_CONFIG.CICLOS_IRREVERSIBLE && c.b < OMNIKERNEL_CONFIG.BVALUE_CRITICO) {
      state = 'irreversible';
    } else if (racha > 0) {
      state = 'acumulando';
    } else if (old && (old.state !== 'basal' || huboLiberacion) && (huboLiberacion || c.psi < psiPrev)) {
      state = 'disipando';
    }

    const history = [
      ...(old?.history || []),
      { cycleId, tMs: Date.parse(cycleId), psi: Number(c.psi.toFixed(4)), b: Number(c.b.toFixed(4)) },
    ].slice(-FRAGILIDAD_CONFIG.HISTORIAL_MAX);

    cells[key] = {
      key,
      lat: c.lat,
      lng: c.lng,
      label: formatCellLabel(c.lat, c.lng),
      psi: Number(c.psi.toFixed(4)),
      vft: Number(vftOf(c.psi).toFixed(4)),
      b: Number(c.b.toFixed(4)),
      nEventos: c.n,
      racha,
      state,
      lastRelease: c.release || old?.lastRelease,
      history,
    };
  });

  return { cycleId, cycleCount: prev.cycleCount + 1, updatedMs: nowMs, cells };
}

// ---------------------------------------------------------------------
// Probabilidad base p₀ (azar) para evaluar la ganancia del protocolo
// ---------------------------------------------------------------------
export interface CatalogEvent {
  lat: number;
  lng: number;
  mag: number;
  tMs: number;
}

/**
 * p₀ = 1 − e^(−λ·Δt): probabilidad de que, por tasa de fondo, ocurra al menos
 * un evento ≥ magMin a ≤ RADIO_KM del centro dentro de la ventana Δt.
 * λ se estima del catálogo USGS cargado (eventos/día en ese radio).
 */
export function baseRateP0(
  events: CatalogEvent[],
  lat: number,
  lng: number,
  magMin: number,
  windowMs: number
): number {
  if (events.length === 0 || windowMs <= 0) return 0;
  let tMin = Infinity;
  let tMax = -Infinity;
  events.forEach((e) => {
    if (e.tMs < tMin) tMin = e.tMs;
    if (e.tMs > tMax) tMax = e.tMs;
  });
  const spanDays = Math.max(1, (tMax - tMin) / 86400000);
  const k = events.filter(
    (e) => e.mag >= magMin && haversineKm(e.lat, e.lng, lat, lng) <= FRAGILIDAD_CONFIG.RADIO_KM
  ).length;
  const lambdaPerDay = k / spanDays;
  return Number((1 - Math.exp(-lambdaPerDay * (windowMs / 86400000))).toFixed(4));
}

/** Sello FNV-1a (32 bits) de los parámetros del prerregistro: detecta alteraciones. */
export function sealOf(payload: unknown): string {
  const s = JSON.stringify(payload);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// ---------------------------------------------------------------------
// Control de certeza: VP / posible FP sobre ventanas cerradas
// ---------------------------------------------------------------------
export interface CertaintyInput {
  matched: boolean;
  windowEndMs: number;
  p0?: number;
  retiredIso?: string;
}

export interface CertaintyStats {
  vp: number;
  fp: number;
  retirados: number;
  pendientes: number;
  cerradas: number;
  tasa: number | null;
  p0Medio: number | null;
  ganancia: number | null;
}

export function certaintyStats(entries: CertaintyInput[], nowMs: number): CertaintyStats {
  let vp = 0;
  let fp = 0;
  let retirados = 0;
  let pendientes = 0;
  let p0Sum = 0;
  let p0N = 0;
  entries.forEach((e) => {
    if (e.matched) vp++;
    else if (nowMs > e.windowEndMs) {
      fp++;
      if (e.retiredIso) retirados++;
    } else {
      pendientes++;
      return;
    }
    if (Number.isFinite(e.p0) && (e.p0 as number) > 0) {
      p0Sum += e.p0 as number;
      p0N++;
    }
  });
  const cerradas = vp + fp;
  const tasa = cerradas > 0 ? vp / cerradas : null;
  const p0Medio = p0N > 0 ? p0Sum / p0N : null;
  const ganancia = tasa !== null && p0Medio ? tasa / p0Medio : null;
  return { vp, fp, retirados, pendientes, cerradas, tasa, p0Medio, ganancia };
}
