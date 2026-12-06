/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  Globe,
  RefreshCw,
  ShieldCheck,
  Waves,
  Sun,
  Moon,
  X,
  TrendingUp,
  Bell,
  FileDown,
  FileJson,
  Navigation,
  Clock,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  BarChart3,
  Table2,
  Radar,
  Plus,
  Minus,
  RotateCcw,
  Gauge,
  Database,
  Radio,
  Crosshair,
  Lock,
  Phone,
  Languages,
  CalendarClock,
  Sigma
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Globe3D, Globe3DHandle, ProspectiveQuadrantMarker } from './Globe3D';
import {
  FRAGILIDAD_CONFIG,
  EMPTY_FIELD,
  FragilityField,
  FragilityCell,
  CatalogEvent,
  stepFragilityField,
  baseRateP0,
  sealOf,
  certaintyStats
} from './fragilidad';
import {
  DataSourceMode,
  OmniLang,
  OMNI_LABELS,
  OMNIKERNEL_CONFIG,
  ProspectiveLiveMatch,
  ProspectiveProjection,
  Region,
  TectonicData,
  Serie7dPoint,
  computeProspectiveProjection,
  fetchOmniKernelLive,
  fetchOmniKernelFirebase,
  haversineKm
} from './omnikernel';
import {
  GitHubAutoUpdater,
  OfflineIndicator,
  PWAInstallButton
} from './components/GitHubAutoUpdate';

// --- Componentes de Apoyo ---

const StatusBadge = ({ status, muted = false }: { status: string; muted?: boolean }) => {
  let colorVar = '--accent-green';
  let pulseClass = 'pulse-green';

  if (status === 'En Observación' || status === 'Watch' || status === 'EN OBSERVACIÓN') {
    colorVar = '--accent-yellow';
    pulseClass = 'pulse-yellow';
  } else if (status === 'Crítico' || status === 'Nucleación' || status === 'CRÍTICO') {
    colorVar = '--accent-red';
    pulseClass = 'pulse-red';
  }

  if (muted) {
    return (
      <div
        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium tracking-wide whitespace-nowrap shrink-0 opacity-65"
        style={{
          background: 'color-mix(in srgb, var(--text-dim) 10%, transparent)',
          color: 'var(--text-dim)',
          border: '1px solid color-mix(in srgb, var(--text-dim) 28%, transparent)'
        }}
      >
        <span className="w-2 h-2 rounded-full bg-[var(--text-dim)]/60 shrink-0" />
        <span>{status} · Pasado (&gt;24h)</span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide whitespace-nowrap shrink-0"
      style={{
        background: `color-mix(in srgb, var(${colorVar}) 12%, transparent)`,
        color: `var(${colorVar})`,
        border: `1px solid color-mix(in srgb, var(${colorVar}) 40%, transparent)`
      }}
    >
      <div className={pulseClass} />
      <span>{status}</span>
    </div>
  );
};

// --- Componente: Sismograma Visual Sintético ---
const SeismicWaveform = ({ zone }: { zone: Region }) => {
  const color =
    zone.estado === 'Crítico'
      ? 'var(--accent-red)'
      : zone.estado === 'En Observación'
      ? 'var(--accent-yellow)'
      : 'var(--accent-green)';

  const pathData = useMemo(() => {
    const points = 300;
    const height = 40;
    const midY = height / 2;
    let d = `M 0 ${midY}`;

    const shockPoints: { center: number; mag: number }[] = [];
    if (zone.historial && zone.historial.length > 0) {
      const slice = zone.historial.slice(0, 12);
      const count = slice.length;
      slice.forEach((ev, i) => {
        const xProg = count === 1 ? 0.5 : 0.85 - 0.7 * (i / (count - 1));
        shockPoints.push({ center: xProg, mag: Math.max(0.5, Number(ev.magnitud) || 0) });
      });
    } else {
      shockPoints.push({ center: 0.5, mag: Math.max(0.5, Number(zone.mag_max) || 0) });
    }

    for (let i = 1; i <= points; i++) {
      const x = (i / points) * 300;
      const progress = i / points;

      let amplitude = 0.5 + Math.random() * 1.5;

      shockPoints.forEach((sp) => {
        const dist = progress - sp.center;

        if (dist >= -0.05 && dist < 0) {
          amplitude += 1 + sp.mag * 0.8 * Math.random();
        } else if (dist >= 0 && dist < 0.1) {
          const peak = 1 - dist / 0.1;
          amplitude += peak * sp.mag * 3.5 * Math.random();
        } else if (dist >= 0.1 && dist < 0.25) {
          const decay = Math.max(0, 1 - (dist - 0.1) / 0.15);
          amplitude += sp.mag * 1.8 * decay * Math.random();
        }
      });

      const y = midY + (Math.random() > 0.5 ? 1 : -1) * Math.min(midY, amplitude);
      d += ` L ${x} ${y}`;
    }
    return d;
  }, [zone]);

  return (
    <div className="w-full h-[54px] bg-[var(--bg)] border border-[var(--border)] rounded-lg overflow-hidden relative flex flex-col justify-end">
      <svg viewBox="0 0 300 40" preserveAspectRatio="none" className="w-full h-full absolute inset-0 opacity-85">
        <path d={pathData} fill="none" stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <div className="absolute top-1 left-2 text-[10px] font-mono text-[var(--text-dim)]">
        Visualización Sísmica SINTÉTICA — no es un sismograma real
      </div>
      <motion.div
        animate={{ left: ['0%', '100%'] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'linear' }}
        className="absolute top-0 bottom-0 w-[1px] bg-[var(--text-main)]/60 shadow-[0_0_8px_rgba(255,255,255,0.6)] z-10"
      />
    </div>
  );
};

// --- Gráfica SVG: Serie 7 Días (VFT & b-value) ---
const Serie7dChart = ({ serie }: { serie: Serie7dPoint[] }) => {
  if (!serie || serie.length === 0) return null;
  const w = 420;
  const h = 150;
  const padL = 32;
  const padR = 32;
  const padT = 14;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xAt = (idx: number) =>
    serie.length === 1 ? padL + plotW / 2 : padL + (idx / (serie.length - 1)) * plotW;
  const yVft = (v: number) => padT + (1 - Math.min(1, Math.max(0, v))) * plotH;
  const yBval = (b: number) => padT + (1 - Math.min(2.0, Math.max(0, b)) / 2.0) * plotH;

  const vftPoints = serie.map((s, i) => `${xAt(i).toFixed(1)},${yVft(s.vft).toFixed(1)}`).join(' ');
  const bPoints = serie.map((s, i) => `${xAt(i).toFixed(1)},${yBval(s.b).toFixed(1)}`).join(' ');
  const vftArea = `${xAt(0).toFixed(1)},${padT + plotH} ${vftPoints} ${xAt(serie.length - 1).toFixed(1)},${padT + plotH}`;

  const yWatch = yVft(OMNIKERNEL_CONFIG.VFT_WATCH);
  const yAlert = yVft(OMNIKERNEL_CONFIG.VFT_ALERTA);

  return (
    <div className="w-full bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-2.5">
      <div className="flex items-center justify-between text-[11px] mb-1.5">
        <span className="font-semibold text-[var(--text-main)]">Evolución 7 días — VFT &amp; b-value</span>
        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1 text-[var(--accent-green)]">
            <span className="w-2.5 h-0.5 bg-[var(--accent-green)] inline-block" /> VFT
          </span>
          <span className="flex items-center gap-1 text-blue-500">
            <span className="w-2.5 h-0.5 bg-blue-500 inline-block" /> b-value
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[145px] overflow-visible">
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={Math.max(0, yAlert - padT)}
          fill="rgba(239,68,68,0.08)"
        />
        <rect
          x={padL}
          y={yAlert}
          width={plotW}
          height={Math.max(0, yWatch - yAlert)}
          fill="rgba(245,158,11,0.07)"
        />
        <line x1={padL} y1={yAlert} x2={padL + plotW} y2={yAlert} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity="0.55" strokeWidth="1" />
        <line x1={padL} y1={yWatch} x2={padL + plotW} y2={yWatch} stroke="#f59e0b" strokeDasharray="3 3" strokeOpacity="0.45" strokeWidth="1" />

        <polygon points={vftArea} fill="rgba(16,185,129,0.12)" />
        <polyline fill="none" stroke="#10b981" strokeWidth="2" points={vftPoints} />
        <polyline fill="none" stroke="#3b82f6" strokeWidth="1.6" strokeDasharray="4 3" points={bPoints} />

        {serie.map((s, i) => (
          <g key={s.date || i}>
            <circle cx={xAt(i)} cy={yVft(s.vft)} r="3" fill="#10b981" />
            <circle cx={xAt(i)} cy={yBval(s.b)} r="2.5" fill="#3b82f6" />
            <text
              x={xAt(i)}
              y={h - 5}
              textAnchor="middle"
              className="fill-[var(--text-dim)] text-[9px] font-mono"
            >
              {s.date.slice(5)}
            </text>
          </g>
        ))}

        <text x={4} y={yVft(1) + 4} className="fill-[var(--text-dim)] text-[9px] font-mono">1.0</text>
        <text x={4} y={yVft(0.5) + 3} className="fill-[var(--text-dim)] text-[9px] font-mono">0.5</text>
        <text x={4} y={yVft(0) + 2} className="fill-[var(--text-dim)] text-[9px] font-mono">0.0</text>
        <text x={w - 24} y={yBval(2.0) + 4} className="fill-blue-500 text-[9px] font-mono">2.0</text>
        <text x={w - 24} y={yBval(1.0) + 3} className="fill-blue-500 text-[9px] font-mono">1.0</text>
        <text x={w - 24} y={yBval(0) + 2} className="fill-blue-500 text-[9px] font-mono">0.0</text>
      </svg>
    </div>
  );
};

// --- Velocímetro SVG: Gauge Semicircular VFT (réplica de fig_gauge en app.py) ---
const VftGauge = ({ vft, psi }: { vft: number; psi: number }) => {
  const clamped = Math.min(1, Math.max(0, vft));
  const nivel =
    clamped >= OMNIKERNEL_CONFIG.VFT_ALERTA
      ? 'CRÍTICO'
      : clamped >= OMNIKERNEL_CONFIG.VFT_WATCH
      ? 'WATCH'
      : 'OPERACIONAL';
  const col =
    nivel === 'CRÍTICO' ? '#ef4444' : nivel === 'WATCH' ? '#f59e0b' : '#10b981';

  const cx = 110;
  const cy = 96;
  const r = 72;
  const polar = (tNorm: number, rad = r) => {
    const ang = Math.PI * (1 - tNorm); // 0 -> PI (left), 1 -> 0 (right)
    return {
      x: cx + rad * Math.cos(ang),
      y: cy - rad * Math.sin(ang)
    };
  };
  const arcPath = (t0: number, t1: number, rad = r) => {
    const p0 = polar(t0, rad);
    const p1 = polar(t1, rad);
    const large = t1 - t0 > 0.5 ? 1 : 0;
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${rad} ${rad} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  };
  const threshIn = polar(OMNIKERNEL_CONFIG.VFT_ALERTA, r - 9);
  const threshOut = polar(OMNIKERNEL_CONFIG.VFT_ALERTA, r + 9);
  const needleTip = polar(clamped, r - 6);

  return (
    <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 flex flex-col items-center">
      <div className="text-[11px] font-semibold text-[var(--text-main)] mb-1">
        VFT — Fragilidad Tectónica
      </div>
      <svg viewBox="0 0 220 116" className="w-full max-w-[230px] h-[112px] overflow-visible">
        <path d={arcPath(0, 0.45)} fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="14" />
        <path d={arcPath(0.45, 0.70)} fill="none" stroke="rgba(245,158,11,0.24)" strokeWidth="14" />
        <path d={arcPath(0.70, 1.0)} fill="none" stroke="rgba(239,68,68,0.26)" strokeWidth="14" />
        {clamped > 0.005 && (
          <path d={arcPath(0, clamped)} fill="none" stroke={col} strokeWidth="7" strokeLinecap="round" />
        )}
        <line
          x1={threshIn.x}
          y1={threshIn.y}
          x2={threshOut.x}
          y2={threshOut.y}
          stroke="#ef4444"
          strokeWidth="2.2"
        />
        <line
          x1={cx}
          y1={cy}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={col}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="3.5" fill={col} />
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          className="font-mono font-bold text-[18px]"
          fill={col}
        >
          {clamped.toFixed(4)}
        </text>
        <text
          x={cx}
          y={cy + 14}
          textAnchor="middle"
          className="font-mono text-[9.5px]"
          fill="#0284c7"
        >
          {`Ψ = ${psi.toFixed(4)} | ${nivel}`}
        </text>
        <text x={24} y={cy + 12} className="fill-[var(--text-dim)] font-mono text-[8px]">0.0</text>
        <text x={186} y={cy + 12} className="fill-[var(--text-dim)] font-mono text-[8px]">1.0</text>
      </svg>
    </div>
  );
};

// --- Aplicación Principal ---

export default function App() {
  const [data, setData] = useState<TectonicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false); // Modo claro predeterminado
  const [selectedZone, setSelectedZone] = useState<Region | null>(null);
  const [isPlayingAlarm, setIsPlayingAlarm] = useState(false);
  const [isSosHolding, setIsSosHolding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [userLoc, setUserLoc] = useState<[number, number] | null>(null);
  const [reportMeta, setReportMeta] = useState<{ type: 'critical' | 'info'; visible: boolean } | null>(null);

  // --- Integración OmniKernel Unified (Fuente Dual + Idioma) ---
  const [sourceMode, setSourceMode] = useState<DataSourceMode>('live');
  const [omniLang, setOmniLang] = useState<OmniLang>('es');
  const tOmni = OMNI_LABELS[omniLang];

  // --- Estado de Pestañas / Pantallas Desplegables (Ocultas por defecto) ---
  const [isRadarOpen, setIsRadarOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isMetricsOpen, setIsMetricsOpen] = useState(false);
  const [metricsTab, setMetricsTab] = useState<
    'tcds' | 'space' | 'eveto' | 'serie7d' | 'zones' | 'focal' | 'forensic'
  >('tcds');
  const [isTableOpen, setIsTableOpen] = useState(false);
  const [isProspectiveOpen, setIsProspectiveOpen] = useState(false);
  const [prospectiveTab, setProspectiveTab] = useState<'critical' | 'all' | 'log'>('critical');

  // --- Registro Matemático Prospectivo (Observacional, NO interviene en alarmas) ---
  interface ZoneSnapshot {
    n_eventos: number;
    mag_max: number;
    score_tcds: number;
  }
  interface ProspectiveLogEntry {
    id: string;
    timestamp: string;
    nombre: string;
    riskLevel: string;
    tier: 1 | 2 | 3 | 4;
    mag_max: number;
    score_tcds: number;
    ventana: string;
    fechaProbable: string;
    rangoFechas: string;
    horizonLabel: string;
    magProyectada: string;
    formulaResumen: string;
    deltaEventos: number;
    deltaMag: number;
    motivo: string;
  }
  const prevSnapshotsRef = useRef<Map<string, ZoneSnapshot>>(new Map());
  const [zoneDeltas, setZoneDeltas] = useState<Record<string, { deltaEventos: number; deltaMag: number; deltaTcds: number }>>({});
  const [prospectiveLog, setProspectiveLog] = useState<ProspectiveLogEntry[]>([]);

  // --- Filtros de Mapa ---
  const [filterMagMin, setFilterMagMin] = useState<number>(0);
  const [filterMagMax, setFilterMagMax] = useState<number>(10);
  const [filterDepth, setFilterDepth] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterTime, setFilterTime] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filterMagMin > 0 || filterMagMax < 10) count++;
    if (filterDepth !== 'all') count++;
    if (filterStatus !== 'all') count++;
    if (filterTime !== 'all') count++;
    if (searchTerm.trim() !== '') count++;
    return count;
  }, [filterMagMin, filterMagMax, filterDepth, filterStatus, filterTime, searchTerm]);

  const resetFilters = () => {
    setFilterMagMin(0);
    setFilterMagMax(10);
    setFilterDepth('all');
    setFilterStatus('all');
    setFilterTime('all');
    setSearchTerm('');
  };

  const filteredData = useMemo(() => {
    if (!data) return [];
    const now = new Date();

    return data.mapa_global.filter((zone) => {
      if (searchTerm.trim() !== '') {
        const keyword = searchTerm.toLowerCase();
        if (!zone.nombre.toLowerCase().includes(keyword)) return false;
      }

      if (zone.mag_max < filterMagMin || zone.mag_max > filterMagMax) return false;
      if (filterStatus !== 'all' && zone.estado !== filterStatus) return false;
      if (filterDepth === 'shallow' && zone.profundidad_media_km >= 70) return false;
      if (filterDepth === 'deep' && zone.profundidad_media_km < 70) return false;

      if (filterTime !== 'all') {
        if (!zone.historial || zone.historial.length === 0) return false;

        const hasRecentEvents = zone.historial.some((ev) => {
          const evDate = new Date(ev.timestamp);
          const diffMs = now.getTime() - evDate.getTime();
          const diffHours = diffMs / (1000 * 60 * 60);

          if (filterTime === '24h') return diffHours <= 24;
          if (filterTime === '7d') return diffHours <= 24 * 7;
          return true;
        });

        if (!hasRecentEvents) return false;
      }

      return true;
    });
  }, [data, filterMagMin, filterMagMax, filterDepth, filterStatus, filterTime, searchTerm]);

  const alertedZonesRef = useRef<Set<string>>(new Set());
  const dashboardRef = useRef<HTMLDivElement>(null);

  const isZoneInTemporalWindow = (zone: Region, windowHours = 24): boolean => {
    const latestIso = zone.latest_timestamp_utc || zone.historial?.[0]?.timestamp;
    if (!latestIso) return true;
    const ms = new Date(latestIso).getTime();
    if (Number.isNaN(ms)) return true;
    return (Date.now() - ms) / 3600000 <= windowHours;
  };

  const evaluateProspectiveRisk = (zone: Region): ProspectiveProjection => {
    return computeProspectiveProjection({
      score_tcds: zone.score_tcds,
      mag_max: zone.mag_max,
      profundidad_media_km: zone.profundidad_media_km,
      n_eventos: zone.n_eventos,
      estado: zone.estado,
      psi: zone.psi,
      b_local: zone.b_local,
      latest_timestamp_utc: zone.latest_timestamp_utc,
      historial: zone.historial,
      globalB: data?.metricas.b_value
    });
  };

  // --- Cola Forward de Preregistros Prospectivos (Preregistro -> Minuto Cero -> Match en Lista USGS) ---
  interface ProspectivePreregMatch {
    liveEventId: string;
    liveRegion: string;
    liveMag: number;
    liveTimestampMs: number;
    liveTimestampIso: string;
    distKm: number;
    deltaFromPreregMin: number;
    deltaToZeroMin: number;
    matchedAtIso: string;
  }
  interface ProspectivePreregEntry {
    id: string;
    quadrantKey: string;
    quadrantLabel: string;
    lat: number;
    lng: number;
    regionName: string;
    tier: 1 | 2 | 3 | 4;
    riskLevel: string;
    preregistroMs: number;
    preregistroIso: string;
    anchorMs: number;
    anchorIso: string;
    minutoCeroMs: number;
    minutoCeroIso: string;
    windowEndMs: number;
    fechaProbable: string;
    rangoFechas: string;
    horizonLabel: string;
    magProyectada: string;
    magMinMatch: number;
    scoreTcds: number;
    psiLocal: number;
    bLocal: number;
    vftLocal: number;
    energyJoules: number;
    ratePerHour: number;
    formulaResumen: string;
    gExtAtPrereg: number;
    aVecAtPrereg: number;
    match?: ProspectivePreregMatch;
    /** Probabilidad base por azar (tasa de fondo USGS) en la ventana y radio. */
    p0?: number;
    /** Sello FNV-1a de los parámetros al momento del prerregistro. */
    sealHash?: string;
    /** Prerregistro previo cercano del que migró la certeza (cadena). */
    parentId?: string;
    /** Momento en que la celda pasó a disipación antes del cierre. */
    retiredIso?: string;
    /** Radio de evaluación usado (km). */
    radioKm?: number;
  }

  const PREREG_STORAGE_KEY = 'geosigma_prospective_prereg_v1';
  const [preregQueue, setPreregQueue] = useState<ProspectivePreregEntry[]>(() => {
    try {
      const raw = localStorage.getItem(PREREG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
    return [];
  });

  // --- Campo de Fragilidad TCDS (evoluciona por ciclo USGS, no por reloj) ---
  const FRAGILITY_STORAGE_KEY = 'geosigma_fragility_field_v1';
  const [fragilityField, setFragilityField] = useState<FragilityField>(() => {
    try {
      const raw = localStorage.getItem(FRAGILITY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.cells) return parsed as FragilityField;
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
    return EMPTY_FIELD;
  });
  const fragilityRef = useRef<FragilityField>(fragilityField);

  const [clockTickMs, setClockTickMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setClockTickMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const formatCountdownToZero = (targetMs: number, nowRefMs: number): string => {
    const diffMin = Math.round((targetMs - nowRefMs) / 60000);
    if (diffMin > 0) {
      const days = Math.floor(diffMin / 1440);
      const hrs = Math.floor((diffMin % 1440) / 60);
      const mins = diffMin % 60;
      if (days > 0) return `T- ${days}d ${hrs}h para minuto cero`;
      return `T- ${hrs}h ${mins}m para minuto cero`;
    }
    const elapsedMin = Math.abs(diffMin);
    const hrs = Math.floor(elapsedMin / 60);
    const mins = elapsedMin % 60;
    return hrs > 0 ? `Minuto cero (+${hrs}h ${mins}m)` : `Minuto cero (+${mins}m)`;
  };

  useEffect(() => {
    if (!data) return;
    let queue: ProspectivePreregEntry[] = [];
    try {
      const raw = localStorage.getItem(PREREG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) queue = parsed;
      }
    } catch {
      queue = [...preregQueue];
    }

    const nowMs = Date.now();
    const isUsgsLiveUpdate = data.omnikernel?.source_mode === 'live';

    if (isUsgsLiveUpdate) {
      // Construir pool de eventos reales actuales en la cola izquierda (USGS)
      const liveEvents: Array<{
        id: string;
        region: string;
        lat: number;
        lng: number;
        qKey: string;
        mag: number;
        tMs: number;
        tIso: string;
      }> = [];

      data.mapa_global.forEach((zone) => {
        if (zone.lat === undefined || zone.lng === undefined) return;
        const qlat = Math.round(zone.lat / 5) * 5;
        const qlng = Math.round(zone.lng / 5) * 5;
        const qKey = `${qlat},${qlng}`;
        if (zone.historial && zone.historial.length > 0) {
          zone.historial.forEach((ev, idx) => {
            const tMs = Date.parse(ev.timestamp);
            if (Number.isNaN(tMs)) return;
            liveEvents.push({
              id: ev.id || `${zone.nombre}_${tMs}_${idx}`,
              region: zone.nombre,
              lat: zone.lat!,
              lng: zone.lng!,
              qKey,
              mag: Number(ev.magnitud ?? zone.mag_max),
              tMs,
              tIso: ev.timestamp
            });
          });
        } else {
          const latestIso = zone.latest_timestamp_utc;
          if (!latestIso) return;
          const tMs = Date.parse(latestIso);
          if (Number.isNaN(tMs)) return;
          liveEvents.push({
            id: `${zone.nombre}_${tMs}`,
            region: zone.nombre,
            lat: zone.lat,
            lng: zone.lng,
            qKey,
            mag: zone.mag_max,
            tMs,
            tIso: latestIso
          });
        }
      });

      // Paso 1 (Directo / Forward): solo hay MATCH si ya existía preregistro previo en la lista derecha
      // y posteriormente llega en la lista izquierda USGS un evento en esa zona dentro de [preregistroMs, windowEndMs].
      queue = queue.map((entry) => {
        if (entry.match || nowMs > entry.windowEndMs) return entry;

        let bestEv: (typeof liveEvents)[number] | null = null;
        let bestDist = 0;

        liveEvents.forEach((ev) => {
          if (ev.tMs <= entry.preregistroMs || ev.tMs <= entry.anchorMs) return;
          if (ev.tMs > entry.windowEndMs) return;
          if (ev.mag < entry.magMinMatch) return;
          const distKm = Math.round(haversineKm(ev.lat, ev.lng, entry.lat, entry.lng));
          if (distKm > (entry.radioKm ?? FRAGILIDAD_CONFIG.RADIO_KM)) return;

          if (!bestEv || ev.mag > bestEv.mag || (ev.mag === bestEv.mag && ev.tMs > bestEv.tMs)) {
            bestEv = ev;
            bestDist = distKm;
          }
        });

        if (!bestEv) return entry;
        const matchedEv = bestEv as (typeof liveEvents)[number];
        return {
          ...entry,
          match: {
            liveEventId: matchedEv.id,
            liveRegion: matchedEv.region,
            liveMag: Number(matchedEv.mag.toFixed(1)),
            liveTimestampMs: matchedEv.tMs,
            liveTimestampIso: matchedEv.tIso,
            distKm: bestDist,
            deltaFromPreregMin: Math.max(1, Math.round((matchedEv.tMs - entry.preregistroMs) / 60000)),
            deltaToZeroMin: Math.round((matchedEv.tMs - entry.minutoCeroMs) / 60000),
            matchedAtIso: new Date(nowMs).toISOString()
          }
        };
      });

      // Paso 1b: avanzar el campo de fragilidad un ciclo USGS (solo si USGS cambió)
      const nextField = stepFragilityField(fragilityRef.current, data.mapa_global, nowMs);
      if (nextField !== fragilityRef.current) {
        fragilityRef.current = nextField;
        setFragilityField(nextField);
        try {
          localStorage.setItem(FRAGILITY_STORAGE_KEY, JSON.stringify(nextField));
        } catch {
          // Ignorar si localStorage está restringido
        }
        // Marcar retiro por disipación (no altera el conteo estricto: sin evento = posible FP)
        queue = queue.map((entry) => {
          if (entry.match || entry.retiredIso || nowMs > entry.windowEndMs) return entry;
          const cell = nextField.cells[entry.quadrantKey];
          if (cell && cell.state === 'disipando') {
            return { ...entry, retiredIso: new Date(nowMs).toISOString() };
          }
          return entry;
        });
      }

      const catalog: CatalogEvent[] = liveEvents.map((ev) => ({
        lat: ev.lat,
        lng: ev.lng,
        mag: ev.mag,
        tMs: ev.tMs
      }));

      // Paso 2: Preregistrar nuevos cálculos prospectivos nacidos de las actualizaciones USGS actuales
      // (sin sobrescribir preregistros activos en espera para conservar su fecha de preregistro y minuto cero).
      data.mapa_global.forEach((zone) => {
        if (zone.lat === undefined || zone.lng === undefined) return;
        const info = evaluateProspectiveRisk(zone);
        if (!info.isThresholdMet) return;

        const qlat = Math.round(zone.lat / 5) * 5;
        const qlng = Math.round(zone.lng / 5) * 5;
        const qKey = `${qlat},${qlng}`;
        const anchorMs = Date.parse(info.anchorIso);
        const minutoCeroMs = Date.parse(info.probableIso);
        if (Number.isNaN(anchorMs) || Number.isNaN(minutoCeroMs)) return;

        const hasActiveOrSameAnchor = queue.some(
          (e) =>
            e.quadrantKey === qKey &&
            ((!e.match && e.windowEndMs >= nowMs) || e.anchorMs === anchorMs)
        );
        if (hasActiveOrSameAnchor) return;

        const windowEndMs = minutoCeroMs + (info.uncertaintyHours + 24) * 3600000;
        const magMinMatch = Math.max(2.5, Number((zone.mag_max - 0.5).toFixed(1)));
        const preregistroIso = new Date(nowMs).toISOString();
        const parent = queue.find(
          (e) =>
            !e.match &&
            e.preregistroMs < nowMs &&
            nowMs - e.windowEndMs <= 72 * 3600000 &&
            haversineKm(e.lat, e.lng, qlat, qlng) <= FRAGILIDAD_CONFIG.RADIO_KM * 2
        );

        queue.unshift({
          id: `${qKey}__${anchorMs}`,
          radioKm: FRAGILIDAD_CONFIG.RADIO_KM,
          p0: baseRateP0(catalog, qlat, qlng, magMinMatch, windowEndMs - nowMs),
          sealHash: sealOf({
            qKey,
            preregistroIso,
            minutoCeroIso: info.probableIso,
            windowEndMs,
            magMinMatch,
            psi: info.psiLocal,
            b: info.bLocal,
            vft: info.vftLocal,
            radio: FRAGILIDAD_CONFIG.RADIO_KM
          }),
          parentId: parent?.id,
          quadrantKey: qKey,
          quadrantLabel: `${Math.abs(qlat)}°${qlat >= 0 ? 'N' : 'S'}, ${Math.abs(qlng)}°${qlng >= 0 ? 'E' : 'W'}`,
          lat: qlat,
          lng: qlng,
          regionName: zone.nombre,
          tier: info.tier,
          riskLevel: info.riskLevel,
          preregistroMs: nowMs,
          preregistroIso,
          anchorMs,
          anchorIso: info.anchorIso,
          minutoCeroMs,
          minutoCeroIso: info.probableIso,
          windowEndMs,
          fechaProbable: info.fechaProbable,
          rangoFechas: info.rangoFechas,
          horizonLabel: info.horizonLabel,
          magProyectada: info.magProyectada,
          magMinMatch,
          scoreTcds: zone.score_tcds,
          psiLocal: info.psiLocal,
          bLocal: info.bLocal,
          vftLocal: info.vftLocal,
          energyJoules: info.energyJoules,
          ratePerHour: info.ratePerHour,
          formulaResumen: info.formulaResumen,
          gExtAtPrereg: data.omnikernel?.gext?.G_ext ?? 0.15,
          aVecAtPrereg: data.omnikernel?.avec?.A_vec ?? 0
        });
      });
    }

    // Bitácora permanente: se conservan VP y posibles FP (sin borrar fallos).
    queue = queue.slice(0, 2000);

    try {
      localStorage.setItem(PREREG_STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // Ignorar si localStorage está restringido
    }

    setPreregQueue(queue);
  }, [data]);

  const matchedQuadrantMap = useMemo<Map<string, ProspectiveLiveMatch>>(() => {
    const map = new Map<string, ProspectiveLiveMatch>();
    preregQueue.forEach((entry) => {
      if (!entry.match) return;
      map.set(entry.quadrantKey, {
        quadrantKey: entry.quadrantKey,
        quadrantLabel: entry.quadrantLabel,
        priorAnchorIso: entry.preregistroIso,
        priorFechaProbable: entry.fechaProbable,
        priorMagProyectada: entry.magProyectada,
        liveEventId: entry.match.liveEventId,
        liveRegion: entry.match.liveRegion,
        liveMag: entry.match.liveMag,
        liveTimestampIso: entry.match.liveTimestampIso,
        distKm: entry.match.distKm
      });
    });
    return map;
  }, [preregQueue]);

  const matchedList = useMemo<ProspectiveLiveMatch[]>(() => {
    const out: ProspectiveLiveMatch[] = [];
    matchedQuadrantMap.forEach((v) => out.push(v));
    return out;
  }, [matchedQuadrantMap]);

  const certeza = useMemo(
    () =>
      certaintyStats(
        preregQueue.map((e) => ({
          matched: Boolean(e.match),
          windowEndMs: e.windowEndMs,
          p0: e.p0,
          retiredIso: e.retiredIso
        })),
        clockTickMs
      ),
    [preregQueue, clockTickMs]
  );

  const fragilityCells = useMemo(
    () => (Object.values(fragilityField.cells) as FragilityCell[]).filter((c) => c.state !== 'basal'),
    [fragilityField]
  );

  const findZoneMatch = (zone: Region): ProspectiveLiveMatch | undefined => {
    if (zone.lat !== undefined && zone.lng !== undefined) {
      const qlat = Math.round(zone.lat / 5) * 5;
      const qlng = Math.round(zone.lng / 5) * 5;
      const byQuad = matchedQuadrantMap.get(`${qlat},${qlng}`);
      if (byQuad) return byQuad;
    }
    const lower = zone.nombre.toLowerCase();
    for (const m of matchedQuadrantMap.values()) {
      if (m.liveRegion.toLowerCase() === lower) return m;
    }
    return undefined;
  };

  // Marcadores prospectivos por cuadrante (5°x5°) en tonos LED azul con fecha probable calculada
  const prospectiveQuadrants = useMemo<ProspectiveQuadrantMarker[]>(() => {
    const byQuad = new Map<string, ProspectiveQuadrantMarker>();
    const formatQuadLabel = (lat: number, lon: number) =>
      `${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon)}°${lon >= 0 ? 'E' : 'W'}`;

    filteredData.forEach((zone) => {
      if (
        zone.lat === undefined ||
        zone.lng === undefined ||
        Number.isNaN(zone.lat) ||
        Number.isNaN(zone.lng)
      ) {
        return;
      }
      const qlat = Math.round(zone.lat / 5) * 5;
      const qlng = Math.round(zone.lng / 5) * 5;
      const key = `${qlat},${qlng}`;
      const info = evaluateProspectiveRisk(zone);
      const existing = byQuad.get(key);
      const liveMatch = matchedQuadrantMap.get(key);

      if (!existing || info.tier > existing.tier || zone.mag_max > existing.mag_max) {
        byQuad.set(key, {
          id: `Q_${key}`,
          lat: qlat,
          lng: qlng,
          quadrantLabel: formatQuadLabel(qlat, qlng),
          nombre: zone.nombre,
          mag_max: zone.mag_max,
          score_tcds: zone.score_tcds,
          psi: info.psiLocal,
          tier: info.tier,
          riskLevel: info.riskLevel,
          ventana: info.ventana,
          probableIso: info.probableIso,
          fechaProbable: info.fechaProbable,
          rangoFechas: info.rangoFechas,
          horizonLabel: info.horizonLabel,
          vftLocal: info.vftLocal,
          bLocal: info.bLocal,
          magProyectada: info.magProyectada,
          isRecalculatedCycle: info.isRecalculatedCycle,
          inWindow: existing ? existing.inWindow || info.inWindow : info.inWindow,
          matchedLive: liveMatch
            ? {
                liveMag: liveMatch.liveMag,
                liveRegion: liveMatch.liveRegion,
                liveTimestampIso: liveMatch.liveTimestampIso,
                priorFechaProbable: liveMatch.priorFechaProbable
              }
            : undefined,
          sourceZone: zone
        });
      }
    });

    (data?.omnikernel?.top_zonas_tcds || []).forEach((tz) => {
      if (tz.lat === undefined || tz.lon === undefined) return;
      const qlat = Math.round(tz.lat / 5) * 5;
      const qlng = Math.round(tz.lon / 5) * 5;
      const key = `${qlat},${qlng}`;
      if (byQuad.has(key)) return;

      const info = computeProspectiveProjection({
        score_tcds: tz.score,
        mag_max: tz.mag,
        profundidad_media_km: 10,
        n_eventos: tz.count,
        estado: tz.state,
        psi: tz.psi,
        latest_timestamp_utc: tz.latest_timestamp_utc,
        globalB: data?.metricas.b_value
      });
      const liveMatch = matchedQuadrantMap.get(key);

      byQuad.set(key, {
        id: `Q_${key}`,
        lat: qlat,
        lng: qlng,
        quadrantLabel: formatQuadLabel(qlat, qlng),
        nombre: tz.name,
        mag_max: tz.mag,
        score_tcds: tz.score,
        psi: info.psiLocal,
        tier: info.tier,
        riskLevel: info.riskLevel,
        ventana: info.ventana,
        probableIso: info.probableIso,
        fechaProbable: info.fechaProbable,
        rangoFechas: info.rangoFechas,
        horizonLabel: info.horizonLabel,
        vftLocal: info.vftLocal,
        bLocal: info.bLocal,
        magProyectada: info.magProyectada,
        isRecalculatedCycle: info.isRecalculatedCycle,
        inWindow: info.inWindow,
        matchedLive: liveMatch
          ? {
              liveMag: liveMatch.liveMag,
              liveRegion: liveMatch.liveRegion,
              liveTimestampIso: liveMatch.liveTimestampIso,
              priorFechaProbable: liveMatch.priorFechaProbable
            }
          : undefined
      });
    });

    return Array.from(byQuad.values());
  }, [filteredData, data, matchedQuadrantMap]);

  const formatEnergy = (joules: number) => {
    if (joules >= 1e15) return `${(joules / 1e15).toFixed(2)} PJ`;
    if (joules >= 1e12) return `${(joules / 1e12).toFixed(2)} TJ`;
    if (joules >= 1e9) return `${(joules / 1e9).toFixed(2)} GJ`;
    return `${(joules / 1e6).toFixed(1)} MJ`;
  };

  // Registro pasivo conforme llegan actualizaciones reales del USGS (sin activar alarmas)
  useEffect(() => {
    if (!data) return;
    const prevMap = prevSnapshotsRef.current;
    const nextMap = new Map<string, ZoneSnapshot>();
    const nextDeltas: Record<string, { deltaEventos: number; deltaMag: number; deltaTcds: number }> = {};
    const newEntries: ProspectiveLogEntry[] = [];
    const syncIso = data.timestamp_utc || new Date().toISOString();

    data.mapa_global.forEach((zone) => {
      const prev = prevMap.get(zone.nombre);
      const deltaEventos = prev ? zone.n_eventos - prev.n_eventos : 0;
      const deltaMag = prev ? Number((zone.mag_max - prev.mag_max).toFixed(1)) : 0;
      const deltaTcds = prev ? Number((zone.score_tcds - prev.score_tcds).toFixed(1)) : 0;

      nextMap.set(zone.nombre, {
        n_eventos: zone.n_eventos,
        mag_max: zone.mag_max,
        score_tcds: zone.score_tcds
      });

      if (deltaEventos !== 0 || deltaMag !== 0 || deltaTcds !== 0) {
        nextDeltas[zone.nombre] = { deltaEventos, deltaMag, deltaTcds };
      }

      const evalInfo = evaluateProspectiveRisk(zone);
      const hasAdvance = prev && (deltaEventos > 0 || deltaMag > 0 || deltaTcds > 0);
      if (evalInfo.isThresholdMet || hasAdvance) {
        let motivo = 'Lectura inicial bajo umbral';
        if (hasAdvance) {
          const parts: string[] = [];
          if (deltaEventos > 0) parts.push(`+${deltaEventos} ev`);
          if (deltaMag > 0) parts.push(`+${deltaMag.toFixed(1)} Mw`);
          if (deltaTcds > 0) parts.push(`+${deltaTcds.toFixed(1)} TCDS`);
          motivo = `Avance registrado (${parts.join(', ')})`;
        } else if (evalInfo.isMag6Plus) {
          motivo = 'Magnitud ≥ 6.0 Mw medida en USGS';
        } else {
          motivo = 'Supera umbral crítico TCDS / profundidad';
        }

        newEntries.push({
          id: `${zone.nombre}-${syncIso}-${zone.n_eventos}`,
          timestamp: syncIso,
          nombre: zone.nombre,
          riskLevel: evalInfo.riskLevel,
          tier: evalInfo.tier,
          mag_max: zone.mag_max,
          score_tcds: zone.score_tcds,
          ventana: evalInfo.ventana,
          fechaProbable: evalInfo.fechaProbable,
          rangoFechas: evalInfo.rangoFechas,
          horizonLabel: evalInfo.horizonLabel,
          magProyectada: evalInfo.magProyectada,
          formulaResumen: evalInfo.formulaResumen,
          deltaEventos,
          deltaMag,
          motivo
        });
      }
    });

    prevSnapshotsRef.current = nextMap;
    if (Object.keys(nextDeltas).length > 0) {
      setZoneDeltas((prev) => ({ ...prev, ...nextDeltas }));
    }
    if (newEntries.length > 0) {
      newEntries.sort((a, b) => b.tier - a.tier || b.mag_max - a.mag_max);
      setProspectiveLog((prev) => [...newEntries, ...prev].slice(0, 60));
    }
  }, [data]);

  const globeRef = useRef<Globe3DHandle>(null);
  const [autoRotate, setAutoRotate] = useState(false);

  // --- Control de Alarma Sonora ---
  const oscRef = useRef<OscillatorNode | null>(null);
  const sweepIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const toggleAlarm = () => {
    if (isPlayingAlarm) {
      if (sweepIntervalRef.current !== null) {
        window.clearInterval(sweepIntervalRef.current);
        sweepIntervalRef.current = null;
      }
      if (oscRef.current) {
        oscRef.current.stop();
        oscRef.current.disconnect();
        oscRef.current = null;
      }
      setIsPlayingAlarm(false);
      return;
    }

    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    const sweepDuration = 0.5;
    sweepIntervalRef.current = window.setInterval(() => {
      if (oscRef.current && audioCtxRef.current) {
        osc.frequency.setValueAtTime(800, audioCtxRef.current.currentTime);
        osc.frequency.linearRampToValueAtTime(1200, audioCtxRef.current.currentTime + sweepDuration / 2);
        osc.frequency.linearRampToValueAtTime(800, audioCtxRef.current.currentTime + sweepDuration);
      }
    }, sweepDuration * 1000);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    gainNode.gain.setValueAtTime(0.05, ctx.currentTime);
    osc.start();

    oscRef.current = osc;
    setIsPlayingAlarm(true);
  };

  const startSosHold = () => {
    if (isSosHolding) return;
    setIsSosHolding(true);
    if (navigator.vibrate) {
      navigator.vibrate([300, 100, 300, 100, 300]);
    }
    if (!isPlayingAlarm) {
      toggleAlarm();
    }
  };

  const stopSosHold = () => {
    if (!isSosHolding) return;
    setIsSosHolding(false);
    if (navigator.vibrate) {
      navigator.vibrate(0);
    }
    if (isPlayingAlarm) {
      toggleAlarm();
    }
  };

  // --- Exportación a PDF ---
  const exportPDF = async () => {
    if (!dashboardRef.current || isExporting) return;
    setIsExporting(true);
    globeRef.current?.renderNow();

    const resolveCssColorToRgba = (() => {
      const helper = document.createElement('canvas');
      helper.width = 1;
      helper.height = 1;
      const ctx = helper.getContext('2d', { willReadFrequently: true });

      return (colorToken: string): string => {
        if (!ctx || !colorToken) return 'rgba(100, 116, 139, 0.5)';
        try {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = 'rgba(0, 0, 0, 0)';
          ctx.fillStyle = colorToken;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
          const alpha = Number((a / 255).toFixed(3));
          return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
        } catch {
          return 'rgba(100, 116, 139, 0.5)';
        }
      };
    })();

    const replaceUnsupportedColorFns = (rawValue: string, stripGradientColorSpace = true): string => {
      const fnNames = ['color-mix(', 'oklch(', 'oklab(', 'color(', 'lch(', 'lab('];
      let out = rawValue;

      for (const fn of fnNames) {
        let lower = out.toLowerCase();
        let idx = lower.indexOf(fn);
        let guard = 0;
        const maxPasses = Math.max(200, out.length);
        while (idx !== -1 && guard < maxPasses) {
          guard++;
          const prevChar = idx > 0 ? out[idx - 1] : '';
          if (/[a-z0-9_-]/i.test(prevChar)) {
            idx = lower.indexOf(fn, idx + fn.length);
            continue;
          }
          let depth = 0;
          let end = -1;
          for (let i = idx + fn.length - 1; i < out.length; i++) {
            if (out[i] === '(') depth++;
            else if (out[i] === ')') {
              depth--;
              if (depth === 0) {
                end = i;
                break;
              }
            }
          }
          if (end === -1) break;
          const token = out.slice(idx, end + 1);
          if (/var\(/i.test(token)) {
            idx = lower.indexOf(fn, idx + fn.length);
            continue;
          }
          const replacement = resolveCssColorToRgba(token);
          out = out.slice(0, idx) + replacement + out.slice(end + 1);
          lower = out.toLowerCase();
          idx = lower.indexOf(fn, idx + replacement.length);
        }
      }

      if (stripGradientColorSpace) {
        out = out.replace(/\s+in\s+(oklab|oklch|srgb-linear|srgb|hsl|hwb|lab|lch)\b/gi, '');
      } else {
        out = out.replace(
          /((?:linear|radial|conic)-gradient\([^;{}]*?)\s+in\s+(?:oklab|oklch|srgb-linear|srgb|hsl|hwb|lab|lch)\b/gi,
          '$1'
        );
      }
      return out;
    };

    try {
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: isDark ? '#080a0f' : '#f4f6f8',
        onclone: (clonedDoc) => {
          const view = clonedDoc.defaultView || window;
          const unsupportedRe = /(oklab|oklch|color-mix|color\(|lch\(|lab\()/i;

          // 1. Sanitize <style> rules completely (no 40-token cap)
          clonedDoc.querySelectorAll('style').forEach((styleTag) => {
            if (styleTag.textContent && unsupportedRe.test(styleTag.textContent)) {
              styleTag.textContent = replaceUnsupportedColorFns(styleTag.textContent, false);
            }
          });

          // 2. Resolve any CSS custom properties (--*) on :root that still contain oklch/oklab/color-mix
          const rootEl = clonedDoc.documentElement;
          const rootCs = view.getComputedStyle(rootEl);
          for (let i = 0; i < rootCs.length; i++) {
            const propName = rootCs[i];
            if (!propName.startsWith('--')) continue;
            const rawVal = rootCs.getPropertyValue(propName).trim();
            if (rawVal && unsupportedRe.test(rawVal)) {
              rootEl.style.setProperty(propName, replaceUnsupportedColorFns(rawVal, true), 'important');
            }
          }

          // 3. Patch every computed property parsed by html2canvas (including -webkit-text-stroke-color)
          const colorProps = [
            'color',
            '-webkit-text-stroke-color',
            '-webkit-text-fill-color',
            'background-color',
            'border-top-color',
            'border-right-color',
            'border-bottom-color',
            'border-left-color',
            'outline-color',
            'text-decoration-color',
            'caret-color',
            'column-rule-color',
            'accent-color',
            'fill',
            'stroke',
            'stop-color',
            'flood-color',
            'lighting-color'
          ];
          const compositeProps = [
            'background-image',
            'box-shadow',
            'text-shadow',
            'text-decoration',
            'list-style-image',
            'border-image-source'
          ];

          const allElements = [
            clonedDoc.documentElement,
            clonedDoc.body,
            ...Array.from(clonedDoc.querySelectorAll('*'))
          ].filter(Boolean) as Array<HTMLElement | SVGElement>;

          const patches: Array<{ el: HTMLElement | SVGElement; prop: string; val: string }> = [];

          allElements.forEach((el) => {
            const cs = view.getComputedStyle(el);
            for (const prop of colorProps) {
              const val = cs.getPropertyValue(prop);
              if (val && unsupportedRe.test(val)) {
                patches.push({ el, prop, val: resolveCssColorToRgba(val) });
              }
            }
            for (const prop of compositeProps) {
              const val = cs.getPropertyValue(prop);
              if (val && val !== 'none' && (unsupportedRe.test(val) || /\s+in\s+ok/i.test(val))) {
                patches.push({ el, prop, val: replaceUnsupportedColorFns(val, true) });
              }
            }
            // Sanitize inline SVG presentation attributes if any
            if (el instanceof SVGElement) {
              for (const attr of ['fill', 'stroke', 'stop-color', 'flood-color']) {
                const attrVal = el.getAttribute(attr);
                if (attrVal && unsupportedRe.test(attrVal)) {
                  el.setAttribute(attr, resolveCssColorToRgba(attrVal));
                }
              }
            }
          });

          patches.forEach(({ el, prop, val }) => {
            if (el.style) {
              el.style.setProperty(prop, val, 'important');
            }
          });
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const pdf = new jsPDF('landscape', 'mm', 'a4');

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.text('GeoSigma - Reporte Forense Tectónico', 10, 10);
      pdf.text(`Fecha de extracción: ${new Date().toISOString()}`, 10, 15);

      pdf.addImage(imgData, 'JPEG', 0, 20, pdfWidth, pdfHeight);
      pdf.save(`GeoSigma_Reporte_${new Date().getTime()}.pdf`);
    } catch (e) {
      console.error('Error al exportar PDF:', e);
      setError('No se pudo generar el PDF en este navegador. Intente nuevamente.');
    } finally {
      setIsExporting(false);
    }
  };

  // --- Exportación de Informe Técnico + Telemetría en Vivo (.JSON) ---
  const exportJSON = () => {
    const activeZones24h = (data?.mapa_global || []).filter((z) => isZoneInTemporalWindow(z, 24));
    const expiredZones = (data?.mapa_global || []).filter((z) => !isZoneInTemporalWindow(z, 24));

    const reportPayload = {
      informe_version: '1.0.0',
      generado_utc: new Date().toISOString(),
      aplicacion: {
        nombre: 'GeoSigma',
        subtitulo: tOmni.subtitle,
        idioma: omniLang,
        fuente_datos_activa: sourceMode,
        intervalo_actualizacion_minutos: 30,
        ventana_temporal_activa_horas: 24,
        modelo: {
          nombre: 'Teoría Cromodinámica Sincrónica (TCDS)',
          autor: 'Genaro Carrasco Ozuna',
          orcid: '0009-0005-6358-9910',
          doi: '10.5281/zenodo.18712553'
        }
      },
      telemetria_actual: {
        timestamp_datos_utc: data?.timestamp_utc || null,
        estado_global: data?.estado_global || null,
        fuente: data?.fuente || null,
        metricas_globales: data?.metricas || null,
        omnikernel: data?.omnikernel || null
      },
      resumen_zonas: {
        total_zonas_monitoreadas: data?.mapa_global.length || 0,
        zonas_en_ventana_24h: activeZones24h.length,
        zonas_fuera_de_ventana_24h: expiredZones.length,
        cuadrantes_prospectivos_led: prospectiveQuadrants.map((q) => ({
          id: q.id,
          cuadrante: q.quadrantLabel,
          lat: q.lat,
          lng: q.lng,
          nombre_referencia: q.nombre,
          tier: q.tier,
          nivel_riesgo: q.riskLevel,
          fecha_probable_utc: q.probableIso,
          fecha_probable: q.fechaProbable,
          rango_fechas: q.rangoFechas,
          horizonte: q.horizonLabel,
          magnitud_proyectada: q.magProyectada,
          vft_local: q.vftLocal,
          b_local: q.bLocal,
          mag_max: q.mag_max,
          score_tcds: q.score_tcds,
          psi: q.psi ?? null,
          ventana: q.ventana,
          en_ventana_24h: q.inWindow,
          match_en_vivo: q.matchedLive || null
        })),
        matches_prospectivos_en_vivo: matchedList,
        cola_preregistros_prospectivos: preregQueue
      },
      zonas_activas_24h: activeZones24h.map((z) => ({
        ...z,
        proyeccion_matematica: evaluateProspectiveRisk(z)
      })),
      registros_pasados_fuera_ventana: expiredZones,
      bitacora_prospectiva_deltas: prospectiveLog
    };

    const blob = new Blob([JSON.stringify(reportPayload, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `GeoSigma_Informe_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- Geolocalización de Usuario ---
  const locateUser = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLoc([latitude, longitude]);
          globeRef.current?.flyTo(latitude, longitude, 1.95);
        },
        (err) => {
          console.error('Error obteniendo ubicación:', err);
          setError('No se pudo obtener la ubicación. Verifique los permisos del navegador.');
        }
      );
    }
  };

  // Tema claro/oscuro
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // --- Componente de Audio (Sirena Tectónica Crítica) ---
  const playCriticalAlertSound = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const startTime = ctx.currentTime + i * 0.4;

      osc.frequency.setValueAtTime(1000, startTime);
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.1, startTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, startTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.3);
    }
  };

  useEffect(() => {
    if (data) {
      const newCriticals = data.mapa_global.filter((z) => {
        // Solo eventos dentro de ventana temporal activa (24h) disparan alarma crítica
        if (!isZoneInTemporalWindow(z, 24)) return false;
        const isHighMag = z.mag_max >= 6.0;
        const isHighRisk = z.score_tcds >= 8.0;
        const isShallowDangerous = z.mag_max >= 5.0 && z.profundidad_media_km < 10;
        const isCriticalState = z.estado === 'Crítico';

        return (
          (isHighMag || isHighRisk || isShallowDangerous || isCriticalState) &&
          !alertedZonesRef.current.has(z.nombre)
        );
      });

      if (newCriticals.length > 0) {
        newCriticals.forEach((z) => alertedZonesRef.current.add(z.nombre));
        try {
          playCriticalAlertSound();
        } catch {
          console.warn('Audio Context blocked by browser auto-play policy');
        }
        setReportMeta({ type: 'critical', visible: true });
      }
    }
  }, [data]);

  // Datos iniciales de respaldo
  const mockData: TectonicData = useMemo(
    () => ({
      estado_global: 'OPERACIONAL',
      timestamp_utc: new Date().toISOString(),
      metricas: {
        vft: 0.42,
        b_value: 0.98
      },
      mapa_global: [
        {
          nombre: 'Cinturón de Fuego del Pacífico',
          estado: 'Crítico',
          score_tcds: 8.5,
          mag_max: 6.2,
          profundidad_media_km: 15,
          n_eventos: 124,
          lat: 35.6762,
          lng: 139.6503
        },
        {
          nombre: 'Falla de San Andrés',
          estado: 'En Observación',
          score_tcds: 5.2,
          mag_max: 4.1,
          profundidad_media_km: 10,
          n_eventos: 45,
          lat: 34.0522,
          lng: -118.2437
        },
        {
          nombre: 'Dorsal Mesoatlántica',
          estado: 'Normal',
          score_tcds: 2.1,
          mag_max: 3.4,
          profundidad_media_km: 8,
          n_eventos: 12,
          lat: 0,
          lng: -30
        },
        {
          nombre: 'Zona de Subducción Andina',
          estado: 'En Observación',
          score_tcds: 6.8,
          mag_max: 5.5,
          profundidad_media_km: 45,
          n_eventos: 89,
          lat: -33.4489,
          lng: -70.6693
        }
      ]
    }),
    []
  );

  const fetchData = async (mode: DataSourceMode = sourceMode) => {
    try {
      const payload =
        mode === 'firebase' ? await fetchOmniKernelFirebase() : await fetchOmniKernelLive();
      setData(payload);
      setError(null);
    } catch (err) {
      console.error(err);
      setError(
        mode === 'firebase'
          ? 'Falla al conectar con el backend Firebase remoto. Reintentando enlace...'
          : 'Falla en la recepción desde USGS / NOAA. Reintentando enlace...'
      );
      setData((prev) => prev || mockData);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    prevSnapshotsRef.current = new Map();
    setLoading(true);
    fetchData(sourceMode);
    const interval = setInterval(() => fetchData(sourceMode), 30 * 60 * 1000); // Actualizar cada 30 minutos
    return () => clearInterval(interval);
  }, [sourceMode]);

  // Limpieza de alarma sonora al desmontar la app
  useEffect(() => {
    return () => {
      if (sweepIntervalRef.current !== null) {
        window.clearInterval(sweepIntervalRef.current);
      }
    };
  }, []);

  const handleSelectZone = (zone: Region) => {
    setSelectedZone(zone);
    if (
      zone.lat !== undefined &&
      zone.lng !== undefined &&
      !Number.isNaN(zone.lat) &&
      !Number.isNaN(zone.lng)
    ) {
      globeRef.current?.flyTo(zone.lat, zone.lng, 1.9);
    }
  };

  const vftPercent = data ? Math.min(100, Math.max(0, data.metricas.vft * 100)) : 0;
  const hasMappedZones = Boolean(
    data?.mapa_global.some(
      (z) => z.lat !== undefined && z.lng !== undefined && !Number.isNaN(z.lat) && !Number.isNaN(z.lng)
    )
  );

  return (
    <div
      ref={dashboardRef}
      className="flex flex-col h-screen w-full bg-[var(--bg)] text-[var(--text-main)] font-sans selection:bg-[var(--accent-green)]/30 overflow-hidden"
    >
      {/* HEADER COMPACTO */}
      <header className="h-14 px-3 sm:px-5 shrink-0 flex justify-between items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] z-[1100]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="text-lg sm:text-xl tracking-tight font-bold text-[var(--text-main)] whitespace-nowrap">
              GeoSigma
            </h1>
            <span className="hidden xl:inline text-xs text-[var(--text-dim)] whitespace-nowrap truncate max-w-[280px]">
              {tOmni.subtitle}
            </span>
          </div>
          <span className="hidden lg:inline text-[11px] text-[var(--text-dim)] border-l border-[var(--border)] pl-3 whitespace-nowrap font-mono tabular-nums">
            {data?.fuente ? `${data.fuente} · ` : ''}
            {data
              ? new Date(data.timestamp_utc).toLocaleString('es-ES', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })
              : 'Sincronizando...'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Selector dual de fuente OmniKernel */}
          <div
            className="hidden sm:flex items-center bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-0.5 text-[11px] font-semibold"
            role="group"
            aria-label="Fuente de datos OmniKernel"
          >
            <button
              onClick={() => setSourceMode('live')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                sourceMode === 'live'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
              }`}
              title={tOmni.liveMode}
            >
              <Radio className="w-3 h-3" />
              <span>En Vivo</span>
            </button>
            <button
              onClick={() => setSourceMode('firebase')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                sourceMode === 'firebase'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
              }`}
              title={tOmni.firebaseMode}
            >
              <Database className="w-3 h-3" />
              <span>Firebase</span>
            </button>
          </div>

          <PWAInstallButton />

          <StatusBadge status={data?.estado_global || 'SINCRONIZANDO'} />

          <div className="h-5 w-px bg-[var(--border)] hidden sm:block" />

          <button
            onClick={() =>
              setOmniLang((prev) => (prev === 'es' ? 'en' : prev === 'en' ? 'ja' : 'es'))
            }
            className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors whitespace-nowrap"
            title="Idioma OmniKernel (ES / EN / JA)"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{omniLang.toUpperCase()}</span>
          </button>

          <button
            onClick={locateUser}
            className={`p-2 rounded-lg transition-colors border ${
              userLoc
                ? 'bg-blue-500/15 border-blue-500/50 text-blue-500'
                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]'
            }`}
            title="Centrar en mi ubicación"
          >
            <Navigation className="w-4 h-4" />
          </button>

          <button
            onClick={toggleAlarm}
            className={`p-2 rounded-lg transition-colors border ${
              isPlayingAlarm
                ? 'bg-rose-500/15 border-rose-500/50 text-rose-500'
                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]'
            }`}
            title="Alarma de Prueba"
          >
            <Bell className={`w-4 h-4 ${isPlayingAlarm ? 'animate-bounce' : ''}`} />
          </button>

          <button
            onClick={exportPDF}
            disabled={isExporting}
            className={`p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] ${
              isExporting ? 'opacity-50 cursor-wait' : ''
            }`}
            title="Exportar a PDF"
          >
            {isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
          </button>

          <button
            onClick={exportJSON}
            className="p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-blue-500"
            title="Generar Informe JSON"
          >
            <FileJson className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsDark(!isDark)}
            className="p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]"
            title="Alternar Tema"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => {
              setLoading(true);
              fetchData(sourceMode);
            }}
            className="p-2 rounded-lg transition-colors border border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]"
            title="Refrescar Datos"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-500' : ''}`} />
          </button>
        </div>
      </header>

      {/* ESPACIO PRINCIPAL: GLOBO 3D TRASLÚCIDO PROTAGONISTA 100% + MENÚS DESPLEGABLES */}
      <main className="flex-1 relative overflow-hidden bg-[var(--map-bg)]">
        {/* GLOBO TERRÁQUEO 3D TRASLÚCIDO CON DIVISIONES POLÍTICAS Y FALLAS TECTÓNICAS */}
        <Globe3D
          ref={globeRef}
          zones={filteredData}
          prospectiveQuadrants={prospectiveQuadrants}
          fragilityCells={fragilityCells}
          selectedZone={selectedZone}
          userLoc={userLoc}
          isDark={isDark}
          focalCount={data?.omnikernel?.focal_zonas.length ?? 0}
          autoRotate={autoRotate}
          activeWindowHours={24}
          onSelectZone={handleSelectZone}
          onSelectQuadrant={(q) => {
            globeRef.current?.flyTo(q.lat, q.lng, 1.95);
            if (q.sourceZone) {
              setSelectedZone(q.sourceZone);
            }
          }}
          onSelectFocal={() => {
            setIsMetricsOpen(true);
            setMetricsTab('focal');
            setIsFiltersOpen(false);
          }}
        />

        {/* Overlay ligero solo mientras carga por primera vez */}
        <AnimatePresence>
          {loading && !data && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[1050] bg-[var(--bg)]/85 flex flex-col items-center justify-center"
            >
              <RefreshCw className="w-10 h-10 text-blue-500 animate-spin mb-3" />
              <p className="text-sm font-medium text-[var(--text-dim)]">Sincronizando con GeoSigma Global...</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Aviso discreto si el feed remoto no trae coordenadas */}
        {data && !hasMappedZones && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[900] bg-[var(--panel)]/95 border border-[var(--border)] px-3 py-1.5 rounded-lg text-xs text-[var(--text-dim)] shadow-md flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-blue-500" />
            <span>Sin coordenadas geográficas activas en la lectura actual</span>
          </div>
        )}

        {/* --- PESTAÑA DESPLEGABLE IZQUIERDA: FEED VIVO DE RADAR / DETALLE --- */}
        <div className="absolute top-3 left-3 bottom-3 z-[1000] flex items-start pointer-events-none">
          <AnimatePresence initial={false}>
            {isRadarOpen && (
              <motion.aside
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto w-[310px] sm:w-[330px] max-w-[calc(100vw-56px)] h-full max-h-[calc(100vh-124px)] bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-xl flex flex-col overflow-hidden"
              >
                <AnimatePresence mode="wait">
                  {!selectedZone ? (
                    <motion.div
                      key="global-feed"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      transition={{ duration: 0.16 }}
                      className="flex flex-col h-full w-full"
                    >
                      <div className="flex justify-between items-center px-3.5 py-2.5 border-b border-[var(--border)] shrink-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Radar className="w-4 h-4 text-[var(--accent-green)] shrink-0" />
                            <span className="font-semibold text-sm truncate">
                              {sourceMode === 'live' ? 'Histórico Real · USGS' : 'Registros · Firebase'}
                            </span>
                          </div>
                          <p className="text-[10px] text-[var(--text-dim)] truncate">
                            Eventos sísmicos medidos · Sin cálculo prospectivo
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                            {filteredData.length}
                          </span>
                          <button
                            onClick={() => setIsRadarOpen(false)}
                            className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
                            title="Contraer panel histórico"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-y-auto flex-1">
                        {filteredData.length === 0 ? (
                          <div className="p-6 text-center text-xs text-[var(--text-dim)]">
                            No hay registros históricos que coincidan con los filtros activos.
                          </div>
                        ) : (
                          filteredData
                            .slice()
                            .sort((a, b) => {
                              const ta = new Date(a.latest_timestamp_utc || a.historial?.[0]?.timestamp || 0).getTime();
                              const tb = new Date(b.latest_timestamp_utc || b.historial?.[0]?.timestamp || 0).getTime();
                              return tb - ta;
                            })
                            .map((zone, idx) => {
                              const inWin = isZoneInTemporalWindow(zone, 24);
                              const liveMatch = inWin ? findZoneMatch(zone) : undefined;
                              const latestIso = zone.latest_timestamp_utc || zone.historial?.[0]?.timestamp;
                              const latestLabel = latestIso
                                ? new Date(latestIso).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : null;
                              return (
                                <div
                                  key={`${zone.nombre}-${idx}`}
                                  onClick={() => handleSelectZone(zone)}
                                  className={`px-3.5 py-2.5 border-b border-[var(--border)] text-[13px] hover:bg-[var(--panel-muted)] cursor-pointer transition-colors ${
                                    inWin ? '' : 'opacity-55'
                                  }`}
                                >
                                  <div className="flex justify-between items-start gap-2 mb-1">
                                    <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-[var(--text-main)] leading-snug">
                                        {zone.nombre}
                                      </span>
                                      {liveMatch && (
                                        <span
                                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35 shrink-0"
                                          title={`Coincide con proyección previa (${liveMatch.priorFechaProbable})`}
                                        >
                                          ✓ Match Prospectivo
                                        </span>
                                      )}
                                    </div>
                                    <span
                                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                                        !inWin
                                          ? 'text-[var(--text-dim)]'
                                          : zone.estado === 'Crítico'
                                          ? 'text-[var(--accent-red)]'
                                          : zone.estado === 'En Observación'
                                          ? 'text-[var(--accent-yellow)]'
                                          : 'text-[var(--accent-green)]'
                                      }`}
                                    >
                                      {zone.mag_max.toFixed(1)} Mw
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center flex-wrap gap-x-2 gap-y-0.5">
                                    <span>Prof: {zone.profundidad_media_km} km</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{zone.n_eventos} ev</span>
                                    {latestLabel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{latestLabel}</span>
                                      </>
                                    )}
                                    {!inWin && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>Pasado (&gt;24h)</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="zone-detail"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12 }}
                      transition={{ duration: 0.16 }}
                      className="flex flex-col h-full w-full bg-[var(--panel)]"
                    >
                      <div className="p-3.5 border-b border-[var(--border)] flex justify-between items-start gap-2 shrink-0">
                        <div className="min-w-0">
                          <button
                            onClick={() => setSelectedZone(null)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-dim)] hover:text-[var(--text-main)] mb-1.5 transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Volver al Radar</span>
                          </button>
                          <h3 className="font-bold text-sm text-[var(--text-main)] mb-1.5 leading-tight">
                            {selectedZone.nombre}
                          </h3>
                          <StatusBadge
                            status={selectedZone.estado}
                            muted={!isZoneInTemporalWindow(selectedZone, 24)}
                          />
                        </div>
                        <button
                          onClick={() => setIsRadarOpen(false)}
                          className="p-1.5 hover:bg-[var(--panel-muted)] rounded-md text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors shrink-0"
                          title="Contraer panel"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-3.5 space-y-4 overflow-y-auto flex-1">
                        <SeismicWaveform zone={selectedZone} />

                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-[var(--panel-muted)] p-3 rounded-lg border border-[var(--border)]">
                            <div className="text-[var(--text-dim)] flex items-center gap-1 mb-1">
                              <TrendingUp className="w-3.5 h-3.5" /> Mag Máxima
                            </div>
                            <div
                              className={`font-mono tabular-nums text-lg font-bold ${
                                isZoneInTemporalWindow(selectedZone, 24)
                                  ? 'text-[var(--accent-red)]'
                                  : 'text-[var(--text-dim)]'
                              }`}
                            >
                              {selectedZone.mag_max.toFixed(1)}{' '}
                              <span className="text-[11px] font-normal text-[var(--text-dim)]">Mw</span>
                            </div>
                          </div>
                          <div className="bg-[var(--panel-muted)] p-3 rounded-lg border border-[var(--border)]">
                            <div className="text-[var(--text-dim)] flex items-center gap-1 mb-1">
                              <Waves className="w-3.5 h-3.5" /> Profundidad
                            </div>
                            <div className="font-mono tabular-nums text-lg font-bold text-blue-500">
                              {selectedZone.profundidad_media_km}{' '}
                              <span className="text-[11px] font-normal text-[var(--text-dim)]">km</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-xs">
                          <div className="flex justify-between items-center border-b border-[var(--border)] pb-2 mb-3">
                            <span className="flex items-center gap-1.5 text-[var(--text-main)] font-semibold">
                              <Clock className="w-3.5 h-3.5 text-blue-500" /> Histórico Real USGS
                            </span>
                            <span className="font-mono tabular-nums text-[var(--text-dim)] font-semibold">
                              {selectedZone.n_eventos} eventos
                            </span>
                          </div>

                          <div className="space-y-3 pl-1">
                            {selectedZone.historial && selectedZone.historial.length > 0 ? (
                              selectedZone.historial.slice(0, 20).map((ev, i) => {
                                const evAgeH = (Date.now() - new Date(ev.timestamp).getTime()) / 3600000;
                                const evInWin = Number.isNaN(evAgeH) || evAgeH <= 24;
                                return (
                                  <div
                                    key={ev.id || i}
                                    className={`p-2.5 rounded-lg bg-[var(--panel-muted)] border border-[var(--border)] ${
                                      evInWin ? '' : 'opacity-60'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2 mb-1">
                                      <p className="text-[var(--text-main)] font-medium text-xs leading-tight">
                                        {ev.titulo || `Evento USGS #${i + 1}`}
                                      </p>
                                      {ev.url && (
                                        <a
                                          href={ev.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] font-semibold text-blue-500 hover:underline shrink-0"
                                        >
                                          USGS
                                        </a>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums flex items-center gap-2">
                                      <span className={i === 0 && evInWin ? 'text-[var(--accent-red)] font-bold' : ''}>
                                        {Number(ev.magnitud).toFixed(1)} Mw
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{ev.profundidad} km</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {new Date(ev.timestamp).toLocaleString([], {
                                          month: 'short',
                                          day: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit'
                                        })}
                                      </span>
                                    </p>
                                  </div>
                                );
                              })
                            ) : (
                              <div className="p-3 rounded-lg bg-[var(--panel-muted)] border border-[var(--border)] text-[11px] text-[var(--text-dim)]">
                                Sin eventos individuales adjuntos en la fuente remota actual. Cambie a &quot;En Vivo&quot; para consultar el histórico directo del USGS.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.aside>
            )}
          </AnimatePresence>

          {/* Pestaña colapsada para volver a abrir el Radar */}
          {!isRadarOpen && (
            <button
              onClick={() => setIsRadarOpen(true)}
              className="pointer-events-auto flex items-center gap-2 px-3 py-2 bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--panel-muted)] transition-colors whitespace-nowrap"
            >
              <Radar className="w-4 h-4 text-[var(--accent-green)]" />
              <span>Radar</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                ({filteredData.length})
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-dim)]" />
            </button>
          )}
        </div>

        {/* --- BARRA SUPERIOR DERECHA: MENÚS DESPLEGABLES DE MÉTRICAS Y FILTROS --- */}
        <div
          className="absolute top-3 right-3 z-[1000] flex flex-col items-end gap-2 pointer-events-none max-w-[calc(100vw-24px)]"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          {/* Fila de pestañas desplegables + búsqueda rápida */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {/* Buscador rápido */}
            <div className="bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl px-3 py-1.5 shadow-lg flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[var(--text-dim)] shrink-0" />
              <input
                type="text"
                placeholder="Buscar región o falla..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none outline-none text-xs font-medium text-[var(--text-main)] w-36 sm:w-48 placeholder:text-[var(--text-dim)]"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-[var(--text-dim)] hover:text-[var(--text-main)]"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Botón desplegable: Métricas Globales */}
            <button
              onClick={() => {
                setIsMetricsOpen((v) => !v);
                setIsFiltersOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg transition-colors whitespace-nowrap ${
                isMetricsOpen
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-[var(--border)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Métricas</span>
              {isMetricsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Botón desplegable: Filtros */}
            <button
              onClick={() => {
                setIsFiltersOpen((v) => !v);
                setIsMetricsOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg transition-colors whitespace-nowrap ${
                isFiltersOpen || activeFiltersCount > 0
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-[var(--border)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
              {isFiltersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Botón desplegable: Cálculos Prospectivos */}
            <button
              onClick={() => setIsProspectiveOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-lg transition-colors whitespace-nowrap ${
                isProspectiveOpen
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--panel)]/95 text-[var(--text-main)] border-sky-500/40 hover:bg-[var(--panel-muted)]'
              }`}
              title="Abrir cálculos prospectivos matemáticos y cola de preregistros"
            >
              <span className={`w-2 h-2 rotate-45 shrink-0 ${isProspectiveOpen ? 'bg-cyan-300' : 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'}`} />
              <CalendarClock className="w-3.5 h-3.5 text-sky-500" />
              <span>Prospectiva</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  isProspectiveOpen ? 'text-blue-100' : 'text-blue-500'
                }`}
              >
                ({preregQueue.length})
              </span>
            </button>
          </div>

          {/* Panel Desplegable: Métricas Tectónicas & OmniKernel TCDS Unified */}
          <AnimatePresence>
            {isMetricsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto relative z-[1030] w-full sm:w-[470px] max-h-[calc(100vh-120px)] bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-2xl flex flex-col overflow-hidden"
              >
                {/* Selector móvil de fuente + cabecera OmniKernel */}
                <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--panel-muted)]/70">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-main)] truncate">
                      GeoSigma TCDS · OmniKernel Unified
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-dim)] truncate">
                      DOI 10.5281/zenodo.18712553 · ORCID 0009-0005-6358-9910
                    </div>
                  </div>
                  <div className="flex sm:hidden items-center gap-1">
                    <button
                      onClick={() => setSourceMode('live')}
                      className={`px-2 py-1 rounded text-[10px] font-semibold ${
                        sourceMode === 'live' ? 'bg-blue-600 text-white' : 'bg-[var(--bg)] text-[var(--text-dim)]'
                      }`}
                    >
                      Live
                    </button>
                    <button
                      onClick={() => setSourceMode('firebase')}
                      className={`px-2 py-1 rounded text-[10px] font-semibold ${
                        sourceMode === 'firebase' ? 'bg-blue-600 text-white' : 'bg-[var(--bg)] text-[var(--text-dim)]'
                      }`}
                    >
                      Firebase
                    </button>
                  </div>
                </div>

                {/* Sub-pestañas OmniKernel (paridad completa con app.py + Clima Espacial) */}
                <div className="flex items-center gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--bg)]/50 overflow-x-auto shrink-0">
                  {[
                    { id: 'tcds', label: 'TCDS' },
                    { id: 'space', label: 'Clima Espacial' },
                    { id: 'eveto', label: 'E-Veto' },
                    { id: 'serie7d', label: 'Serie 7D' },
                    { id: 'zones', label: `Zonas (${data?.omnikernel?.top_zonas_tcds?.length ?? 0})` },
                    { id: 'focal', label: `Focal (${data?.omnikernel?.focal_zonas.length ?? 0})` },
                    { id: 'forensic', label: 'Forense & SOS' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setMetricsTab(tab.id as any)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        metricsTab === tab.id
                          ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                          : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="p-3.5 overflow-y-auto space-y-3">
                  {metricsTab === 'tcds' && (
                    <>
                      {data?.omnikernel && (
                        <VftGauge vft={data.omnikernel.vft} psi={data.omnikernel.psi} />
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3">
                          <div className="text-[11px] text-[var(--text-dim)]">{tOmni.vft}</div>
                          <div className="flex items-baseline justify-between gap-2 mt-0.5">
                            <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-main)]">
                              {data?.omnikernel ? data.omnikernel.vft.toFixed(4) : `${vftPercent.toFixed(1)}%`}
                            </div>
                            <span className="text-[10px] font-mono text-[var(--text-dim)]">
                              {vftPercent.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-[var(--bg)] rounded mt-2 overflow-hidden border border-[var(--border)] relative">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${vftPercent}%` }}
                              className="h-full bg-gradient-to-r from-[var(--accent-green)] via-[var(--accent-yellow)] to-[var(--accent-red)] rounded"
                            />
                          </div>
                          <div className="text-[10px] font-mono text-[var(--text-dim)] mt-1">
                            alert ≥ {OMNIKERNEL_CONFIG.VFT_ALERTA.toFixed(2)} · watch ≥ {OMNIKERNEL_CONFIG.VFT_WATCH.toFixed(2)}
                          </div>
                        </div>

                        <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3">
                          <div className="text-[11px] text-[var(--text-dim)]">{tOmni.bvalue}</div>
                          <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-main)] mt-0.5">
                            {data?.metricas.b_value.toFixed(4) || '---'}
                          </div>
                          <div
                            className={`text-[10px] mt-1.5 font-medium ${
                              data && data.metricas.b_value > OMNIKERNEL_CONFIG.BVALUE_CRITICO
                                ? 'text-[var(--accent-green)]'
                                : 'text-[var(--accent-red)]'
                            }`}
                          >
                            {data && data.metricas.b_value > OMNIKERNEL_CONFIG.BVALUE_CRITICO
                              ? `✓ Umbral seguro (crit < ${OMNIKERNEL_CONFIG.BVALUE_CRITICO})`
                              : `⚠ Bloqueo de energía (< ${OMNIKERNEL_CONFIG.BVALUE_CRITICO})`}
                          </div>
                        </div>
                      </div>

                      {data?.omnikernel && (
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-2.5">
                            <div className="text-[10px] text-[var(--text-dim)]">{tOmni.psi}</div>
                            <div
                              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                                data.omnikernel.psi >= OMNIKERNEL_CONFIG.PSI_NUCLEACION
                                  ? 'text-[var(--accent-red)]'
                                  : data.omnikernel.psi >= OMNIKERNEL_CONFIG.PSI_DISIPACION
                                  ? 'text-[var(--accent-yellow)]'
                                  : 'text-[var(--accent-green)]'
                              }`}
                            >
                              {data.omnikernel.psi.toFixed(4)}
                            </div>
                            <div className="text-[9px] font-mono text-[var(--text-dim)]">G·(1+A)/(H+ε)</div>
                          </div>

                          <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-2.5">
                            <div className="text-[10px] text-[var(--text-dim)]">{tOmni.gext}</div>
                            <div
                              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                                data.omnikernel.gext.G_ext > 0.4
                                  ? 'text-[var(--accent-yellow)]'
                                  : 'text-[var(--accent-green)]'
                              }`}
                            >
                              {data.omnikernel.gext.G_ext.toFixed(4)}
                            </div>
                            <div className="text-[9px] font-mono text-[var(--text-dim)] truncate">
                              Kp {data.omnikernel.gext.Kp ?? '—'} · Dst {data.omnikernel.gext.Dst ?? '—'}
                            </div>
                          </div>

                          <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-2.5">
                            <div className="text-[10px] text-[var(--text-dim)]">{tOmni.avec}</div>
                            <div
                              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                                data.omnikernel.avec.es_syzygy
                                  ? 'text-[var(--accent-yellow)]'
                                  : 'text-[var(--accent-green)]'
                              }`}
                            >
                              {data.omnikernel.avec.A_vec.toFixed(4)}
                            </div>
                            <div className="text-[9px] font-mono text-[var(--text-dim)]">
                              {data.omnikernel.avec.fase_deg.toFixed(1)}° · {data.omnikernel.avec.es_syzygy ? 'SYZYGY' : 'normal'}
                            </div>
                          </div>
                        </div>
                      )}

                      {data?.omnikernel && (
                        <div className="flex items-center justify-between text-[11px] font-mono bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--text-dim)]">
                          <span>ICG: <strong className="text-[var(--text-main)]">{data.omnikernel.hmag.ICG.toFixed(4)}</strong></span>
                          <span>n={data.omnikernel.hmag.n}</span>
                          <span>conf: <strong className="text-[var(--text-main)]">{data.omnikernel.hmag.conf}</strong></span>
                        </div>
                      )}
                    </>
                  )}

                  {metricsTab === 'space' && data?.omnikernel && (
                    <div className="space-y-3">
                      {/* Clima Espacial NOAA SWPC (G_ext) */}
                      <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)]">
                            <Sun className="w-4 h-4 text-amber-500" />
                            <span>Clima Espacial · NOAA SWPC (G_ext)</span>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/12 text-blue-500 border border-blue-500/30">
                            {data.omnikernel.gext.kp_scale || 'G0'}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">Índice Kp</div>
                            <div className="text-sm font-bold text-amber-500">
                              {data.omnikernel.gext.Kp !== null ? data.omnikernel.gext.Kp.toFixed(2) : '—'}
                            </div>
                          </div>
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">Dst (nT)</div>
                            <div className="text-sm font-bold text-rose-500">
                              {data.omnikernel.gext.Dst !== null ? `${data.omnikernel.gext.Dst}` : '—'}
                            </div>
                          </div>
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">P_sw (nPa)</div>
                            <div className="text-sm font-bold text-sky-500">
                              {data.omnikernel.gext.P_sw !== null ? data.omnikernel.gext.P_sw.toFixed(3) : '—'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">Viento Solar</div>
                            <div className="text-xs font-semibold text-[var(--text-main)]">
                              {data.omnikernel.gext.solar_wind_speed !== undefined && data.omnikernel.gext.solar_wind_speed !== null
                                ? `${data.omnikernel.gext.solar_wind_speed} km/s`
                                : '—'}
                            </div>
                          </div>
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">Protones</div>
                            <div className="text-xs font-semibold text-[var(--text-main)]">
                              {data.omnikernel.gext.proton_density !== undefined && data.omnikernel.gext.proton_density !== null
                                ? `${data.omnikernel.gext.proton_density} p/cm³`
                                : '—'}
                            </div>
                          </div>
                          <div className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <div className="text-[9px] text-[var(--text-dim)]">IMF Bz / Bt</div>
                            <div className="text-xs font-semibold text-[var(--text-main)]">
                              {data.omnikernel.gext.bz_gsm !== undefined && data.omnikernel.gext.bz_gsm !== null
                                ? `${data.omnikernel.gext.bz_gsm} / ${data.omnikernel.gext.bt ?? '—'} nT`
                                : '—'}
                            </div>
                          </div>
                        </div>

                        {[
                          {
                            label: 'Kp normalizado (peso 50%)',
                            raw: data.omnikernel.gext.Kp !== null ? `${data.omnikernel.gext.Kp}` : null,
                            norm: data.omnikernel.gext.Kp !== null ? Math.min(1, data.omnikernel.gext.Kp / 9) : 0,
                            color: 'bg-amber-500'
                          },
                          {
                            label: '|Dst| normalizado (peso 35%)',
                            raw: data.omnikernel.gext.Dst !== null ? `${data.omnikernel.gext.Dst} nT` : null,
                            norm: data.omnikernel.gext.Dst !== null ? Math.min(1, Math.abs(data.omnikernel.gext.Dst) / 150) : 0,
                            color: 'bg-rose-500'
                          },
                          {
                            label: 'P_sw normalizado (peso 15%)',
                            raw: data.omnikernel.gext.P_sw !== null ? `${data.omnikernel.gext.P_sw} nPa` : null,
                            norm: data.omnikernel.gext.P_sw !== null ? Math.min(1, data.omnikernel.gext.P_sw / 25) : 0,
                            color: 'bg-sky-500'
                          }
                        ].map((comp) => (
                          <div key={comp.label} className="space-y-1">
                            <div className="flex justify-between text-[11px] font-mono">
                              <span className="text-[var(--text-dim)]">{comp.label}</span>
                              <span className="text-[var(--text-main)]">
                                {comp.raw ?? 'Sin desglose'} ({comp.norm.toFixed(3)})
                              </span>
                            </div>
                            <div className="h-1.5 bg-[var(--bg)] rounded overflow-hidden border border-[var(--border)]">
                              <div
                                className={`h-full ${comp.color} rounded transition-all`}
                                style={{ width: `${Math.round(comp.norm * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}

                        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-dim)] pt-1 border-t border-[var(--border)]">
                          <span>G_ext = <strong className="text-[var(--text-main)]">{data.omnikernel.gext.G_ext.toFixed(4)}</strong></span>
                          <span>Fuente: {data.omnikernel.gext.fuente}</span>
                        </div>
                      </div>

                      {/* Efemérides Astronómicas (A_vec + Syzygy) */}
                      <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--text-main)]">
                            Efemérides Astronómicas (A_vec)
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                              data.omnikernel.avec.es_syzygy
                                ? 'bg-amber-500/15 text-amber-500 border-amber-500/40'
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            }`}
                          >
                            {data.omnikernel.avec.es_syzygy ? 'SYZYGY ACTIVO' : 'Fase Normal'}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
                          <div className="p-1.5 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <span className="block text-[9px] text-[var(--text-dim)]">A_vec</span>
                            <strong>{data.omnikernel.avec.A_vec.toFixed(4)}</strong>
                          </div>
                          <div className="p-1.5 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <span className="block text-[9px] text-[var(--text-dim)]">Fase</span>
                            <strong>{data.omnikernel.avec.fase_deg.toFixed(1)}°</strong>
                          </div>
                          <div className="p-1.5 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <span className="block text-[9px] text-[var(--text-dim)]">Dist. Lunar</span>
                            <strong>{data.omnikernel.avec.sd.toFixed(3)}</strong>
                          </div>
                          <div className="p-1.5 rounded bg-[var(--bg)] border border-[var(--border)]">
                            <span className="block text-[9px] text-[var(--text-dim)]">Factor Sol</span>
                            <strong>{data.omnikernel.avec.ss.toFixed(3)}</strong>
                          </div>
                        </div>
                        <div className="text-[10px] text-[var(--text-dim)] leading-relaxed">
                          G_ext y A_vec modulan directamente el tensor cortical global y local Ψ = G·(1 + A) / (H + ε).
                        </div>
                      </div>
                    </div>
                  )}

                  {metricsTab === 'eveto' && data?.omnikernel && (
                    <div className="space-y-3">
                      <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[var(--text-main)]">Compuerta E-Veto</span>
                          <span
                            className={`text-xs font-bold ${
                              data.omnikernel.eveto.ok ? 'text-[var(--accent-green)]' : 'text-[var(--accent-red)]'
                            }`}
                          >
                            {data.omnikernel.eveto.ok ? tOmni.evetoOk : tOmni.evetoFail}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                          <div>
                            <span className="text-[var(--text-dim)]">ΔH: </span>
                            <span className={data.omnikernel.eveto.ok ? 'text-[var(--accent-green)]' : 'text-[var(--accent-red)]'}>
                              {data.omnikernel.eveto.dH >= 0 ? `+${data.omnikernel.eveto.dH.toFixed(6)}` : data.omnikernel.eveto.dH.toFixed(6)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--text-dim)]">H: </span>
                            <span className="text-[var(--text-main)]">{data.omnikernel.eveto.H.toFixed(6)}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[var(--text-dim)]">Penalizaciones: </span>
                            <span className="text-[var(--accent-yellow)]">
                              {data.omnikernel.eveto.pen.length > 0 ? data.omnikernel.eveto.pen.join(', ') : '—'}
                            </span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[var(--text-dim)]">Bonificaciones: </span>
                            <span className="text-[var(--accent-green)]">
                              {data.omnikernel.eveto.bon.length > 0 ? data.omnikernel.eveto.bon.join(', ') : '—'}
                            </span>
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-dim)] pt-1 border-t border-[var(--border)]">
                          SILENCIO &gt; FALSA ALARMA &gt; FALSO NEGATIVO
                        </div>
                      </div>
                    </div>
                  )}

                  {metricsTab === 'serie7d' && data?.omnikernel && (
                    <div className="space-y-3">
                      <Serie7dChart serie={data.omnikernel.serie_7d} />
                      <div className="border border-[var(--border)] rounded-lg overflow-hidden">
                        <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                          <thead className="bg-[var(--panel-muted)] text-[var(--text-dim)] border-b border-[var(--border)]">
                            <tr>
                              <th className="px-2.5 py-1.5 text-left">Fecha</th>
                              <th className="px-2.5 py-1.5 text-right">VFT</th>
                              <th className="px-2.5 py-1.5 text-right">b-val</th>
                              <th className="px-2.5 py-1.5 text-right">ICG</th>
                              <th className="px-2.5 py-1.5 text-right">n</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.omnikernel.serie_7d.map((row) => (
                              <tr key={row.date} className="border-b border-[var(--border)] last:border-b-0">
                                <td className="px-2.5 py-1.5">{row.date}</td>
                                <td className="px-2.5 py-1.5 text-right">{row.vft.toFixed(4)}</td>
                                <td className="px-2.5 py-1.5 text-right">{row.b.toFixed(4)}</td>
                                <td className="px-2.5 py-1.5 text-right">{row.ICG.toFixed(4)}</td>
                                <td className="px-2.5 py-1.5 text-right">{row.n}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {metricsTab === 'zones' && data?.omnikernel && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-[var(--text-main)]">
                        Zonas Activas TCDS (Top {OMNIKERNEL_CONFIG.TOP_ZONAS} · Grilla 5°×5°)
                      </div>
                      {data.omnikernel.top_zonas_tcds.length === 0 ? (
                        <div className="p-3 rounded-lg bg-[var(--panel-muted)] border border-[var(--border)] text-xs text-[var(--text-dim)]">
                          Sin anomalías globales detectadas.
                        </div>
                      ) : (
                        <div className="border border-[var(--border)] rounded-lg overflow-hidden">
                          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                            <thead className="bg-[var(--panel-muted)] text-[var(--text-dim)] border-b border-[var(--border)]">
                              <tr>
                                <th className="px-2 py-1.5 text-left">Zona</th>
                                <th className="px-2 py-1.5 text-left">Estado</th>
                                <th className="px-2 py-1.5 text-right">Score</th>
                                <th className="px-2 py-1.5 text-right">Mw</th>
                                <th className="px-2 py-1.5 text-right">Ev</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.omnikernel.top_zonas_tcds.map((tz, i) => (
                                <tr
                                  key={`${tz.name}-${i}`}
                                  onClick={() => {
                                    if (tz.lat !== undefined && tz.lon !== undefined) {
                                      globeRef.current?.flyTo(tz.lat, tz.lon, 1.9);
                                    }
                                  }}
                                  className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--panel-muted)] cursor-pointer"
                                >
                                  <td className="px-2 py-1.5 font-sans font-medium text-[var(--text-main)] truncate max-w-[140px]">
                                    {tz.focal ? '★ ' : ''}{tz.name}
                                  </td>
                                  <td
                                    className={`px-2 py-1.5 text-[10px] font-bold ${
                                      tz.state === 'NUCLEACIÓN'
                                        ? 'text-[var(--accent-red)]'
                                        : tz.state === 'DISIPACIÓN'
                                        ? 'text-[var(--accent-yellow)]'
                                        : 'text-sky-500'
                                    }`}
                                  >
                                    {tz.state}
                                  </td>
                                  <td className="px-2 py-1.5 text-right">{tz.score.toFixed(1)}</td>
                                  <td className="px-2 py-1.5 text-right font-bold">{tz.mag.toFixed(1)}</td>
                                  <td className="px-2 py-1.5 text-right">{tz.count}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {metricsTab === 'focal' && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-2.5">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-main)] truncate">
                            {tOmni.focalTitle}
                          </div>
                          <div className="text-[10px] font-mono text-[var(--text-dim)]">
                            {OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT}°N, {OMNIKERNEL_CONFIG.ZONA_FOCAL_LON}°W · Radio {OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM} km
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            globeRef.current?.flyTo(
                              OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT,
                              OMNIKERNEL_CONFIG.ZONA_FOCAL_LON,
                              1.95
                            )
                          }
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-400 text-[11px] font-semibold whitespace-nowrap hover:bg-amber-500/25 transition-colors"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Centrar</span>
                        </button>
                      </div>

                      {data?.omnikernel && data.omnikernel.focal_zonas.length > 0 ? (
                        <div className="space-y-2">
                          {data.omnikernel.focal_zonas.slice(0, 6).map((fz, i) => (
                            <div
                              key={`${fz.name}-${i}`}
                              onClick={() => {
                                if (fz.lat !== undefined && fz.lon !== undefined) {
                                  globeRef.current?.flyTo(fz.lat, fz.lon, 1.9);
                                }
                              }}
                              className="p-2.5 rounded-lg bg-[var(--panel-muted)] border border-amber-500/30 hover:border-amber-500/60 cursor-pointer transition-colors"
                            >
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 truncate">
                                  {fz.name}
                                </span>
                                <span className="font-mono text-xs font-bold text-[var(--text-main)] shrink-0">
                                  {fz.mag.toFixed(1)} Mw
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-[var(--text-dim)] mt-1 flex items-center justify-between">
                                <span>{fz.state} · Ψ={fz.psi} · Score={fz.score}</span>
                                <span>{fz.dist_km} km</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
                          {tOmni.focalEmpty}
                        </div>
                      )}
                    </div>
                  )}

                  {metricsTab === 'forensic' && (
                    <div className="space-y-3">
                      {data?.omnikernel && (
                        <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 space-y-1 text-[11px] font-mono">
                          <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-[var(--text-main)] mb-1.5">
                            <Lock className="w-3.5 h-3.5 text-blue-500" />
                            <span>{tOmni.trace}</span>
                          </div>
                          <div><span className="text-[var(--text-dim)]">session_id:</span> {data.omnikernel.session_id}</div>
                          <div className="break-all"><span className="text-[var(--text-dim)]">config_hash:</span> {data.omnikernel.config_hash.slice(0, 36)}...</div>
                          <div><span className="text-[var(--text-dim)]">timestamp_utc:</span> {data.timestamp_utc}</div>
                          <div><span className="text-[var(--text-dim)]">source_mode:</span> {data.omnikernel.source_label}</div>
                          <div><span className="text-[var(--text-dim)]">doi:</span> 10.5281/zenodo.18712553</div>
                        </div>
                      )}

                      <button
                        onClick={exportJSON}
                        className="w-full py-2 px-3 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                      >
                        <FileJson className="w-3.5 h-3.5" />
                        <span>Descargar Informe Completo (.JSON)</span>
                      </button>

                      <div className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)]">
                          <Phone className="w-3.5 h-3.5 text-rose-500" />
                          <span>{tOmni.emergency}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                          <div>América: <strong>911</strong></div>
                          <div>Europa: <strong>112</strong></div>
                          <div>Japón: <strong>119</strong></div>
                          <div>México: <strong>800-713-4147</strong></div>
                        </div>
                        <button
                          onPointerDown={startSosHold}
                          onPointerUp={stopSosHold}
                          onPointerLeave={stopSosHold}
                          onContextMenu={(e) => e.preventDefault()}
                          className={`w-full py-2.5 px-3 rounded-lg font-bold text-xs text-white transition-colors select-none touch-manipulation ${
                            isSosHolding
                              ? 'bg-rose-700 shadow-inner'
                              : 'bg-rose-600 hover:bg-rose-500 shadow'
                          }`}
                        >
                          {isSosHolding ? '¡SISTEMA EN GUARDIA!' : 'MANTENER PRESIONADO (PRUEBA SOS)'}
                        </button>
                      </div>

                      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[10px] leading-relaxed text-[var(--text-dim)]">
                        Este panel unifica cálculo TCDS en vivo (USGS + NOAA + efemérides) y backend Firebase remoto. Es una visualización experimental de apoyo y no sustituye alertas institucionales oficiales.
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Panel Desplegable: Filtros Avanzados */}
          <AnimatePresence>
            {isFiltersOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto w-full sm:w-[380px] bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl p-3.5 shadow-xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <span className="text-xs font-semibold text-[var(--text-main)]">Filtros del Mapa</span>
                  {activeFiltersCount > 0 && (
                    <button
                      onClick={resetFilters}
                      className="text-[11px] font-medium text-blue-500 hover:underline"
                    >
                      Restablecer
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Magnitud Mínima</span>
                    <select
                      value={filterMagMin}
                      onChange={(e) => setFilterMagMin(Number(e.target.value))}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value={0}>0.0 Mw</option>
                      <option value={4.0}>≥ 4.0 Mw</option>
                      <option value={6.0}>≥ 6.0 Mw</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Magnitud Máxima</span>
                    <select
                      value={filterMagMax}
                      onChange={(e) => setFilterMagMax(Number(e.target.value))}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value={10}>10.0 Mw</option>
                      <option value={8.0}>≤ 8.0 Mw</option>
                      <option value={6.0}>≤ 6.0 Mw</option>
                      <option value={4.0}>≤ 4.0 Mw</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Profundidad</span>
                    <select
                      value={filterDepth}
                      onChange={(e) => setFilterDepth(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Todas</option>
                      <option value="shallow">Superficiales (&lt;70km)</option>
                      <option value="deep">Profundos (≥70km)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-[var(--text-dim)]">Estado de Riesgo</span>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Cualquier Estado</option>
                      <option value="Crítico">Solo Críticos</option>
                      <option value="En Observación">En Observación</option>
                      <option value="Normal">Normales</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 col-span-2">
                    <span className="text-[11px] text-[var(--text-dim)]">Ventana Temporal</span>
                    <select
                      value={filterTime}
                      onChange={(e) => setFilterTime(e.target.value)}
                      className="bg-[var(--panel-muted)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-main)] outline-none cursor-pointer"
                    >
                      <option value="all">Todo el Historial</option>
                      <option value="24h">Últimas 24 horas</option>
                      <option value="7d">Últimos 7 días</option>
                    </select>
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* --- PANTALLA LATERAL DERECHA: REGISTRO PROSPECTIVO MATEMÁTICO (NO INTERVIENE EN ALARMA) --- */}
        <AnimatePresence>
          {isProspectiveOpen && (
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.2 }}
              className="absolute top-[56px] right-3 bottom-3 z-[990] w-[320px] sm:w-[360px] max-w-[calc(100vw-24px)] bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-xl flex flex-col overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sigma className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="font-semibold text-sm text-[var(--text-main)] truncate">
                      Cálculos Prospectivos TCDS
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-500 font-medium truncate">
                    Proyección matemática + Fecha probable · Sin alarma
                  </p>
                </div>
                <button
                  onClick={() => setIsProspectiveOpen(false)}
                  className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors shrink-0"
                  title="Contraer registro prospectivo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Control de certeza: VP / posible FP sobre ventanas cerradas, frente a p₀ (azar) */}
              <div className="border-b border-[var(--border)] bg-[var(--panel-muted)]/60 shrink-0 px-3 py-2 space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-semibold text-[var(--text-main)]">Control de certeza</span>
                  <span className="text-[10px] font-mono text-[var(--text-dim)]">
                    n={certeza.cerradas} cerradas · radio {FRAGILIDAD_CONFIG.RADIO_KM} km
                  </span>
                </div>
                <div className="grid grid-cols-4 text-center">
                  <div>
                    <div className="font-mono tabular-nums text-base font-bold text-teal-500">{certeza.vp}</div>
                    <div className="text-[9px] text-[var(--text-dim)] leading-tight">Verdadero positivo</div>
                  </div>
                  <div>
                    <div className="font-mono tabular-nums text-base font-bold text-orange-400">{certeza.fp}</div>
                    <div className="text-[9px] text-[var(--text-dim)] leading-tight">
                      Posible falso positivo{certeza.retirados > 0 ? ` (${certeza.retirados} disip.)` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono tabular-nums text-base font-bold text-sky-400">{certeza.pendientes}</div>
                    <div className="text-[9px] text-[var(--text-dim)] leading-tight">En espera</div>
                  </div>
                  <div>
                    <div className="font-mono tabular-nums text-base font-bold text-[var(--text-main)]">
                      {certeza.tasa === null ? '—' : `${Math.round(certeza.tasa * 100)}%`}
                    </div>
                    <div className="text-[9px] text-[var(--text-dim)] leading-tight">Tasa VP</div>
                  </div>
                </div>
                {certeza.cerradas > 0 && (
                  <div className="flex h-1.5 rounded-full overflow-hidden bg-[var(--border)]">
                    <div className="bg-teal-500" style={{ width: `${(certeza.vp / certeza.cerradas) * 100}%` }} />
                    <div className="bg-orange-400" style={{ width: `${(certeza.fp / certeza.cerradas) * 100}%` }} />
                  </div>
                )}
                <div className="flex justify-between text-[10px] font-mono text-[var(--text-dim)]">
                  <span>p₀ medio (azar): {certeza.p0Medio === null ? '—' : `${Math.round(certeza.p0Medio * 100)}%`}</span>
                  <span>
                    Ganancia: <strong className="text-[var(--text-main)]">{certeza.ganancia === null ? '—' : `${certeza.ganancia.toFixed(2)}×`}</strong>
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[var(--text-dim)]">
                  Ciclo USGS #{fragilityField.cycleCount} · celdas acumulando:{' '}
                  {fragilityCells.filter((c) => c.state === 'acumulando').length} · irreversibles:{' '}
                  {fragilityCells.filter((c) => c.state === 'irreversible').length}
                </div>
              </div>

              {/* Barra de fórmula matemática activa + Clima Espacial NOAA */}
              <div className="px-3 py-1.5 border-b border-[var(--border)] bg-blue-500/10 text-[10px] font-mono text-blue-600 dark:text-blue-400 space-y-0.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span>t_prob = t₀(USGS) + Δt(Ψ, b, VFT, λ)</span>
                  {data?.omnikernel && (
                    <span className="font-bold">
                      Ψ={data.omnikernel.psi.toFixed(2)} · b={data.omnikernel.b_value.toFixed(2)}
                    </span>
                  )}
                </div>
                {data?.omnikernel && (
                  <div className="flex items-center justify-between gap-2 text-[9px] text-[var(--text-main)]/85">
                    <span>
                      Clima Esp.: Kp {data.omnikernel.gext.Kp ?? '—'} · Dst {data.omnikernel.gext.Dst ?? '—'}nT · Psw {data.omnikernel.gext.P_sw ?? '—'}nPa
                    </span>
                    <span className={data.omnikernel.avec.es_syzygy ? 'text-amber-500 font-bold' : 'text-sky-500'}>
                      A_vec {data.omnikernel.avec.A_vec.toFixed(2)} {data.omnikernel.avec.es_syzygy ? '· SYZYGY' : ''}
                    </span>
                  </div>
                )}
                {data?.omnikernel?.ingestion && (
                  <div className="flex items-center justify-between gap-2 text-[9px] text-[var(--text-dim)]">
                    <span>
                      Base {data.omnikernel.ingestion.scope_days}d: CSV({data.omnikernel.ingestion.counts_30d.csv}) · QML({data.omnikernel.ingestion.counts_30d.quakeml}) · XML({data.omnikernel.ingestion.counts_30d.xml})
                    </span>
                    <span className="text-sky-500 font-semibold shrink-0">
                      {data.omnikernel.ingestion.cycle_type === 'global_30d_triple' ? 'Renovación 24h' : 'Ciclo 30m (caché 30d)'}
                    </span>
                  </div>
                )}
              </div>

              {/* Zona en seguimiento si hay una seleccionada */}
              {selectedZone && (() => {
                const info = evaluateProspectiveRisk(selectedZone);
                const delta = zoneDeltas[selectedZone.nombre];
                const zoneMatch = findZoneMatch(selectedZone);
                return (
                  <div className={`p-3 border-b border-[var(--border)] bg-[var(--panel-muted)] shrink-0 space-y-2 ${info.inWindow ? '' : 'opacity-70'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-blue-500 flex items-center gap-1.5 flex-wrap">
                          <span className={`w-2 h-2 rotate-45 shrink-0 ${zoneMatch ? 'bg-emerald-500' : 'bg-sky-400'}`} />
                          <span>Cálculo Prospectivo Seleccionado</span>
                          {zoneMatch && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35 text-[9px] font-bold">
                              ✓ MATCH EN VIVO
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-[var(--text-main)] truncate">
                          {selectedZone.nombre}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold font-mono tabular-nums shrink-0 text-blue-500">
                        TCDS {selectedZone.score_tcds.toFixed(1)}
                      </span>
                    </div>

                    <div className="text-[11px] font-semibold text-sky-500">
                      {info.riskLevel} {!info.inWindow && '· Ancla >24h'}
                    </div>

                    <div
                      className={`p-2 rounded-lg border space-y-1 ${
                        zoneMatch
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : 'border-sky-500/40 bg-sky-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span
                          className={`font-bold uppercase tracking-wide flex items-center gap-1 ${
                            zoneMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-500'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {zoneMatch
                            ? 'Proyección cumplida en vivo'
                            : info.isRecalculatedCycle
                            ? 'Fecha probable (Próx. ciclo)'
                            : 'Fecha probable'}
                        </span>
                        <span className={`font-mono font-semibold ${zoneMatch ? 'line-through opacity-75 text-[var(--text-dim)]' : 'text-sky-500'}`}>
                          {info.horizonLabel}
                        </span>
                      </div>
                      <div
                        className={`font-mono text-xs font-bold text-[var(--text-main)] ${
                          zoneMatch ? 'line-through opacity-70' : ''
                        }`}
                      >
                        {zoneMatch?.priorFechaProbable || info.fechaProbable}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-dim)] flex items-center justify-between">
                        <span className={zoneMatch ? 'line-through opacity-75' : ''}>Rango: {info.rangoFechas}</span>
                        <span className={`font-semibold ${zoneMatch ? 'line-through opacity-75 text-[var(--text-dim)]' : 'text-blue-500'}`}>
                          {zoneMatch?.priorMagProyectada || info.magProyectada}
                        </span>
                      </div>
                      {zoneMatch && (
                        <div className="pt-1 border-t border-emerald-500/25 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          ✓ En vivo: M {zoneMatch.liveMag.toFixed(1)} · {zoneMatch.liveRegion} ·{' '}
                          {new Date(zoneMatch.liveTimestampIso).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px] font-mono tabular-nums pt-0.5">
                      <div>
                        <span className="block text-[9px] font-sans text-[var(--text-dim)]">Ψ / b_loc</span>
                        <span className="font-semibold text-[var(--text-main)]">{info.psiLocal.toFixed(2)} / {info.bLocal.toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-sans text-[var(--text-dim)]">VFT / Energía</span>
                        <span className="font-semibold text-[var(--text-main)]">{Math.round(info.vftLocal * 100)}% · {formatEnergy(info.energyJoules)}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-sans text-[var(--text-dim)]">Tasa</span>
                        <span className="font-semibold text-[var(--text-main)]">
                          {info.ratePerHour > 0 ? `${info.ratePerHour} ev/h` : `${selectedZone.n_eventos} ev`}
                        </span>
                      </div>
                    </div>

                    {delta && (
                      <div className="text-[10px] font-mono tabular-nums text-blue-500 pt-0.5">
                        Δ última lectura: {delta.deltaEventos >= 0 ? `+${delta.deltaEventos}` : delta.deltaEventos} ev ·{' '}
                        {delta.deltaMag >= 0 ? `+${delta.deltaMag}` : delta.deltaMag} Mw ·{' '}
                        {delta.deltaTcds >= 0 ? `+${delta.deltaTcds}` : delta.deltaTcds} TCDS
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Pestañas internas del Registro Prospectivo */}
              <div className="flex items-center gap-1 p-1.5 border-b border-[var(--border)] bg-[var(--bg)]/60 shrink-0">
                <button
                  onClick={() => setProspectiveTab('critical')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'critical'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Cola Prereg. ({preregQueue.length})
                </button>
                <button
                  onClick={() => setProspectiveTab('all')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'all'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Todas ({filteredData.length})
                </button>
                <button
                  onClick={() => setProspectiveTab('log')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    prospectiveTab === 'log'
                      ? 'bg-[var(--panel)] text-[var(--text-main)] shadow-sm border border-[var(--border)]'
                      : 'text-[var(--text-dim)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Bitácora Δ
                </button>
              </div>

              {/* Contenido scrollable */}
              <div className="overflow-y-auto flex-1">
                {prospectiveTab === 'log' ? (
                  prospectiveLog.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-dim)]">
                      Sin avances registrados todavía. Se registrarán conforme lleguen nuevas lecturas del USGS.
                    </div>
                  ) : (
                    prospectiveLog.map((entry) => {
                      const entryMatch = matchedList.find(
                        (m) => m.liveRegion.toLowerCase() === entry.nombre.toLowerCase()
                      );
                      return (
                        <div
                          key={entry.id}
                          className="px-3.5 py-2.5 border-b border-[var(--border)] text-xs space-y-1.5"
                        >
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-semibold text-[var(--text-main)] leading-snug flex items-center gap-1.5 flex-wrap">
                              <span className={`w-2 h-2 rotate-45 shrink-0 ${entryMatch ? 'bg-emerald-500' : 'bg-blue-500'}`} />
                              <span>{entry.nombre}</span>
                              {entryMatch && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35 text-[9px] font-bold">
                                  ✓ MATCH EN VIVO
                                </span>
                              )}
                            </span>
                            <span className="font-mono tabular-nums text-[10px] text-[var(--text-dim)] shrink-0">
                              {new Date(entry.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-sky-500">
                            {entry.riskLevel}
                          </div>
                          <div
                            className={`px-2 py-1 rounded border font-mono text-[10px] flex items-center justify-between gap-2 ${
                              entryMatch
                                ? 'bg-emerald-500/10 border-emerald-500/35'
                                : 'bg-sky-500/10 border-sky-500/30'
                            }`}
                          >
                            <span
                              className={`font-bold ${
                                entryMatch
                                  ? 'line-through opacity-75 text-[var(--text-dim)]'
                                  : 'text-blue-500'
                              }`}
                            >
                              Fecha probable: {entry.fechaProbable}
                            </span>
                            <span className={`text-[var(--text-dim)] ${entryMatch ? 'line-through opacity-75' : ''}`}>
                              {entry.horizonLabel}
                            </span>
                          </div>
                          {entryMatch && (
                            <div className="text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              ✓ Confirmado en vivo: M {entryMatch.liveMag.toFixed(1)} ·{' '}
                              {new Date(entryMatch.liveTimestampIso).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                          )}
                          <div className="text-[11px] text-[var(--text-dim)] flex items-center justify-between gap-2">
                            <span className="truncate">{entry.motivo}</span>
                            <span className={`font-mono tabular-nums shrink-0 ${entryMatch ? 'line-through opacity-75' : 'text-blue-500'}`}>
                              {entry.magProyectada}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : prospectiveTab === 'critical' ? (
                  preregQueue.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-dim)] space-y-1">
                      <p className="font-medium text-[var(--text-main)]">
                        Sin preregistros prospectivos activos en cola
                      </p>
                      <p>
                        Conforme USGS actualice eventos críticos, se abrirán preregistros con su conteo hacia el minuto cero para validar matches reales.
                      </p>
                    </div>
                  ) : (
                    preregQueue
                      .slice()
                      .sort((a, b) => {
                        const aMatched = a.match ? 1 : 0;
                        const bMatched = b.match ? 1 : 0;
                        if (aMatched !== bMatched) return bMatched - aMatched;
                        const aActive = clockTickMs <= a.windowEndMs ? 1 : 0;
                        const bActive = clockTickMs <= b.windowEndMs ? 1 : 0;
                        if (aActive !== bActive) return bActive - aActive;
                        return a.minutoCeroMs - b.minutoCeroMs;
                      })
                      .map((entry) => {
                        const isMatched = Boolean(entry.match);
                        const isExpired = !isMatched && clockTickMs > entry.windowEndMs;
                        const countdownText = formatCountdownToZero(entry.minutoCeroMs, clockTickMs);
                        const preregFormatted = new Date(entry.preregistroMs).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        });
                        return (
                          <div
                            key={entry.id}
                            onClick={() => {
                              globeRef.current?.flyTo(entry.lat, entry.lng, 1.95);
                              const liveZone = data?.mapa_global.find(
                                (z) => z.nombre.toLowerCase() === entry.regionName.toLowerCase()
                              );
                              if (liveZone) setSelectedZone(liveZone);
                            }}
                            className={`px-3.5 py-2.5 border-b border-[var(--border)] hover:bg-[var(--panel-muted)] cursor-pointer transition-colors space-y-1.5 ${
                              isExpired ? 'opacity-55' : ''
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <span className="font-semibold text-xs text-[var(--text-main)] leading-snug flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`w-2 h-2 rotate-45 shrink-0 ${
                                    isMatched
                                      ? 'bg-emerald-500'
                                      : isExpired
                                      ? 'bg-slate-400'
                                      : entry.tier >= 4
                                      ? 'bg-cyan-400'
                                      : 'bg-blue-600'
                                  }`}
                                />
                                <span>{entry.regionName}</span>
                                {isMatched ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35 text-[9px] font-bold">
                                    Verdadero positivo
                                  </span>
                                ) : isExpired ? (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-500/12 text-orange-500 border border-orange-500/35 text-[9px] font-semibold">
                                    Posible falso positivo{entry.retiredIso ? ' · disipado' : ''}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/12 text-sky-500 border border-sky-500/35 text-[9px] font-semibold">
                                    En cola (Espera)
                                  </span>
                                )}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-dim)] shrink-0">
                                Q({entry.quadrantLabel})
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-dim)]">
                              <span>
                                Preregistro: <strong className="text-[var(--text-main)]">{preregFormatted}</strong>
                                {entry.sealHash ? ` · sello ${entry.sealHash}` : ''}
                                {entry.p0 !== undefined ? ` · p₀ ${Math.round(entry.p0 * 100)}%` : ''}
                                {entry.parentId ? ' · migrado' : ''}
                              </span>
                              <span className={isMatched ? 'text-emerald-500 font-semibold' : 'text-sky-500 font-semibold'}>
                                {isMatched ? 'Cumplido en ventana' : countdownText}
                              </span>
                            </div>

                            <div
                              className={`px-2.5 py-1.5 rounded-lg border space-y-0.5 ${
                                isMatched
                                  ? 'border-emerald-500/40 bg-emerald-500/10'
                                  : 'border-sky-500/35 bg-sky-500/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span
                                  className={`font-semibold flex items-center gap-1 ${
                                    isMatched ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-500'
                                  }`}
                                >
                                  <CalendarClock className="w-3 h-3 shrink-0" />
                                  <span>{isMatched ? 'Minuto Cero (Cumplido):' : 'Minuto Cero:'}</span>
                                </span>
                                <span
                                  className={`font-mono font-bold text-[var(--text-main)] ${
                                    isMatched ? 'line-through opacity-75' : ''
                                  }`}
                                >
                                  {entry.fechaProbable}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[var(--text-dim)]">
                                <span className={isMatched ? 'line-through opacity-75' : ''}>
                                  Rango: {entry.rangoFechas} ({entry.horizonLabel})
                                </span>
                                <span className={`font-semibold ${isMatched ? 'line-through opacity-75 text-[var(--text-dim)]' : 'text-blue-500'}`}>
                                  {entry.magProyectada}
                                </span>
                              </div>
                              {entry.match && (
                                <div className="pt-1 border-t border-emerald-500/25 space-y-0.5 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                  <div>
                                    ✓ Lista USGS: M {entry.match.liveMag.toFixed(1)} · {entry.match.liveRegion} ·{' '}
                                    {new Date(entry.match.liveTimestampIso).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </div>
                                  <div className="text-[9px]">
                                    +{Math.round(entry.match.deltaFromPreregMin / 60)}h {entry.match.deltaFromPreregMin % 60}m desde preregistro ·{' '}
                                    {entry.match.deltaToZeroMin <= 0
                                      ? `${Math.abs(Math.round(entry.match.deltaToZeroMin / 60))}h antes de minuto cero`
                                      : `+${Math.round(entry.match.deltaToZeroMin / 60)}h dentro de tolerancia`}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="text-[10px] text-[var(--text-dim)] font-mono tabular-nums flex items-center justify-between gap-2">
                              <span>{entry.formulaResumen} · {formatEnergy(entry.energyJoules)}</span>
                              <span>TCDS {entry.scoreTcds.toFixed(1)}</span>
                            </div>
                          </div>
                        );
                      })
                  )
                ) : (
                  (() => {
                    const list = filteredData
                      .slice()
                      .sort((a, b) => b.mag_max - a.mag_max || b.score_tcds - a.score_tcds);

                    if (list.length === 0) {
                      return (
                        <div className="p-6 text-center text-xs text-[var(--text-dim)] space-y-1">
                          <p className="font-medium text-[var(--text-main)]">
                            Sin registros en el catálogo actual
                          </p>
                        </div>
                      );
                    }

                    return list.map((zone, idx) => {
                      const info = evaluateProspectiveRisk(zone);
                      const delta = zoneDeltas[zone.nombre];
                      const qlat = zone.lat !== undefined ? Math.round(zone.lat / 5) * 5 : null;
                      const qlng = zone.lng !== undefined ? Math.round(zone.lng / 5) * 5 : null;
                      const zoneMatch = findZoneMatch(zone);
                      return (
                        <div
                          key={`${zone.nombre}-${idx}`}
                          onClick={() => handleSelectZone(zone)}
                          className={`px-3.5 py-2.5 border-b border-[var(--border)] hover:bg-[var(--panel-muted)] cursor-pointer transition-colors space-y-1.5 ${
                            info.inWindow ? '' : 'opacity-65'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-semibold text-xs text-[var(--text-main)] leading-snug flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`w-2 h-2 rotate-45 shrink-0 ${
                                  zoneMatch
                                    ? 'bg-emerald-500'
                                    : !info.inWindow
                                    ? 'bg-slate-400'
                                    : info.isMag6Plus
                                    ? 'bg-cyan-400'
                                    : info.tier >= 3
                                    ? 'bg-blue-600'
                                    : 'bg-sky-400'
                                }`}
                              />
                              <span>{zone.nombre}</span>
                              {zoneMatch && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/35 text-[9px] font-bold">
                                  ✓ MATCH EN VIVO
                                </span>
                              )}
                            </span>
                            <span className="font-mono tabular-nums text-xs font-bold shrink-0 text-blue-500">
                              {zone.mag_max.toFixed(1)} Mw
                            </span>
                          </div>

                          <div className="text-[11px] font-medium text-sky-500 flex items-center justify-between gap-2">
                            <span>{info.riskLevel}</span>
                            {qlat !== null && qlng !== null && (
                              <span className="font-mono text-[10px] text-[var(--text-dim)]">
                                Q({qlat}°, {qlng}°)
                              </span>
                            )}
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg border space-y-0.5 ${
                              zoneMatch
                                ? 'border-emerald-500/40 bg-emerald-500/10'
                                : 'border-sky-500/35 bg-sky-500/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={`font-semibold flex items-center gap-1 ${
                                  zoneMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-500'
                                }`}
                              >
                                <CalendarClock className="w-3 h-3 shrink-0" />
                                <span>
                                  {zoneMatch
                                    ? 'Cumplido:'
                                    : info.isRecalculatedCycle
                                    ? 'Próx. ciclo:'
                                    : 'Fecha probable:'}
                                </span>
                              </span>
                              <span
                                className={`font-mono font-bold text-[var(--text-main)] ${
                                  zoneMatch ? 'line-through opacity-75' : ''
                                }`}
                              >
                                {zoneMatch?.priorFechaProbable || info.fechaProbable}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[var(--text-dim)]">
                              <span className={zoneMatch ? 'line-through opacity-75' : ''}>
                                Rango: {info.rangoFechas} ({info.horizonLabel})
                              </span>
                              <span className={`font-semibold ${zoneMatch ? 'line-through opacity-75 text-[var(--text-dim)]' : 'text-blue-500'}`}>
                                {zoneMatch?.priorMagProyectada || info.magProyectada}
                              </span>
                            </div>
                            {zoneMatch && (
                              <div className="pt-0.5 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                ✓ En vivo: M {zoneMatch.liveMag.toFixed(1)} · {zoneMatch.liveRegion} ·{' '}
                                {new Date(zoneMatch.liveTimestampIso).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            )}
                          </div>

                          <div className="text-[10px] text-[var(--text-dim)] font-mono tabular-nums flex items-center justify-between gap-2">
                            <span>
                              {info.formulaResumen} · {formatEnergy(info.energyJoules)}
                              {!info.inWindow ? ' · >24h' : ''}
                            </span>
                            <span>
                              {delta && delta.deltaEventos > 0 ? `+${delta.deltaEventos} ev · ` : ''}
                              TCDS {zone.score_tcds.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* --- CONTROLES DEL GLOBO 3D (Abajo a la derecha) --- */}
        <div
          className={`absolute bottom-3 z-[1000] flex flex-col gap-1.5 bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl p-1 shadow-lg transition-all duration-200 ${
            isProspectiveOpen ? 'right-[384px] hidden sm:flex' : 'right-3'
          }`}
        >
          <button
            onClick={() => globeRef.current?.zoomIn()}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-main)] transition-colors"
            title="Acercar globo"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => globeRef.current?.zoomOut()}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-main)] transition-colors"
            title="Alejar globo"
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="h-px bg-[var(--border)] mx-1" />
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className={`p-2 rounded-lg transition-colors ${
              autoRotate
                ? 'bg-blue-600 text-white'
                : 'hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)]'
            }`}
            title={autoRotate ? 'Detener rotación' : 'Rotación automática'}
          >
            <Globe className="w-4 h-4" />
          </button>
          <button
            onClick={() => globeRef.current?.resetView()}
            className="p-2 rounded-lg hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] transition-colors"
            title="Vista global"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* --- PESTAÑA DESPLEGABLE INFERIOR: TABLA DE DATOS (DATA GRID) --- */}
        <div
          className={`absolute bottom-3 z-[1000] transition-all duration-200 pointer-events-none ${
            isRadarOpen ? 'left-[356px]' : 'left-3'
          } ${isProspectiveOpen ? 'right-[440px]' : 'right-16'} hidden md:flex flex-col items-center`}
        >
          <div className="w-full max-w-4xl flex flex-col items-center">
            <AnimatePresence>
              {isTableOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  transition={{ duration: 0.2 }}
                  className="pointer-events-auto w-full mb-2 bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[230px]"
                >
                  <div className="overflow-auto flex-1">
                    <table className="w-full border-collapse text-[13px]">
                      <thead className="bg-[var(--panel-muted)] border-b border-[var(--border)] sticky top-0 z-10 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wide">
                        <tr>
                          <th className="px-3.5 py-2.5">Zona / Región</th>
                          <th className="px-3.5 py-2.5">Estado</th>
                          <th className="px-3.5 py-2.5 text-sky-500">Fecha Probable (TCDS)</th>
                          <th className="px-3.5 py-2.5 text-center">Riesgo (1-10)</th>
                          <th className="px-3.5 py-2.5 text-right">Eventos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredData.map((zone, idx) => {
                          const inWin = isZoneInTemporalWindow(zone, 24);
                          const proj = evaluateProspectiveRisk(zone);
                          return (
                            <tr
                              key={idx}
                              onClick={() => handleSelectZone(zone)}
                              className={`border-b border-[var(--border)] hover:bg-[var(--panel-muted)] transition-colors cursor-pointer ${
                                inWin ? '' : 'opacity-55'
                              }`}
                            >
                              <td className="px-3.5 py-2.5 font-semibold text-[var(--text-main)]">
                                {zone.nombre}
                                <div className="text-[11px] text-[var(--text-dim)] font-mono tabular-nums font-normal mt-0.5">
                                  M_MAX: {zone.mag_max.toFixed(1)} · {zone.profundidad_media_km} km
                                  {!inWin ? ' · Pasado (>24h)' : ''}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span
                                  className={`font-medium flex items-center gap-1.5 ${
                                    !inWin
                                      ? 'text-[var(--text-dim)]'
                                      : zone.estado === 'Crítico'
                                      ? 'text-[var(--accent-red)]'
                                      : zone.estado === 'En Observación'
                                      ? 'text-[var(--accent-yellow)]'
                                      : 'text-[var(--accent-green)]'
                                  }`}
                                >
                                  {zone.estado === 'Crítico' && <Activity className="w-3.5 h-3.5" />}
                                  {zone.estado === 'En Observación' && <AlertTriangle className="w-3.5 h-3.5" />}
                                  {zone.estado === 'Normal' && <ShieldCheck className="w-3.5 h-3.5" />}
                                  {zone.estado}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <div className="font-mono text-xs font-bold text-blue-500">
                                  {proj.fechaProbable}
                                </div>
                                <div className="font-mono text-[10px] text-[var(--text-dim)]">
                                  {proj.horizonLabel} · {proj.magProyectada}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 text-center font-mono tabular-nums text-[var(--text-dim)]">
                                {zone.score_tcds.toFixed(1)}/10
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--text-dim)]">
                                {zone.n_eventos}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Botón pestaña de Tabla de Datos */}
            <button
              onClick={() => setIsTableOpen((v) => !v)}
              className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--panel-muted)] transition-colors whitespace-nowrap"
            >
              <Table2 className="w-4 h-4 text-blue-500" />
              <span>Tabla de Datos</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-dim)]">
                ({filteredData.length})
              </span>
              {isTableOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-dim)]" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-dim)]" />
              )}
            </button>
          </div>
        </div>

        {/* Botón móvil para abrir Tabla de Datos */}
        <div className="md:hidden absolute bottom-3 left-3 z-[1000]">
          <button
            onClick={() => setIsTableOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[var(--panel)]/95 border border-[var(--border)] rounded-xl shadow-lg text-xs font-semibold text-[var(--text-main)]"
          >
            <Table2 className="w-4 h-4 text-blue-500" />
            <span>Tabla ({filteredData.length})</span>
          </button>
        </div>

        {/* Modal de Tabla en pantallas móviles */}
        <AnimatePresence>
          {isTableOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="md:hidden fixed inset-x-3 bottom-14 z-[1050] bg-[var(--panel)] border border-[var(--border)] rounded-xl shadow-2xl max-h-[45vh] overflow-auto"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--border)] sticky top-0 bg-[var(--panel)]">
                <span className="text-xs font-semibold">Tabla de Datos ({filteredData.length})</span>
                <button onClick={() => setIsTableOpen(false)} className="p-1 text-[var(--text-dim)]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <table className="w-full border-collapse text-xs">
                <tbody>
                  {filteredData.map((zone, idx) => {
                    const inWin = isZoneInTemporalWindow(zone, 24);
                    return (
                      <tr
                        key={idx}
                        onClick={() => {
                          handleSelectZone(zone);
                          setIsTableOpen(false);
                        }}
                        className={`border-b border-[var(--border)] ${inWin ? '' : 'opacity-55'}`}
                      >
                        <td className="p-3 font-semibold">
                          {zone.nombre}
                          {!inWin && <span className="block text-[10px] text-[var(--text-dim)] font-normal">Pasado (&gt;24h)</span>}
                        </td>
                        <td className="p-3 font-mono tabular-nums">{zone.mag_max.toFixed(1)} Mw</td>
                        <td className="p-3 text-right font-mono tabular-nums">{zone.score_tcds.toFixed(1)}/10</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FOOTER DISCRETO */}
      <footer className="h-7 shrink-0 px-6 flex items-center justify-center text-[11px] text-[var(--text-dim)] bg-[var(--panel)] border-t border-[var(--border)]">
        GeoSigma — Modelo estadístico de monitoreo. No constituye alerta oficial. Consulte Protección Civil.
      </footer>

      {/* ERROR OVERLAY */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, bottom: -100 }}
            animate={{ opacity: 1, bottom: 20 }}
            exit={{ opacity: 0, bottom: -100 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[2000] bg-rose-950/95 border border-rose-500/50 p-4 rounded-2xl flex items-center gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
          >
            <div className="p-2 bg-rose-500 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Interrupción de Enlace</p>
              <p className="text-rose-200 text-xs font-medium">{error}</p>
            </div>
            <button
              onClick={() => {
                setError(null);
                fetchData(sourceMode);
              }}
              className="ml-4 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold rounded-xl transition-colors shadow-lg"
            >
              Reintentar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REPORTE AUTOMÁTICO Y ALERTAS */}
      <AnimatePresence>
        {reportMeta?.visible && data && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40, scale: 0.95 }}
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[3000] w-[92%] max-w-lg border rounded-2xl overflow-hidden shadow-2xl ${
              reportMeta.type === 'critical'
                ? 'bg-rose-950/95 border-rose-500 shadow-[0_10px_40px_rgba(244,63,94,0.4)]'
                : 'bg-[var(--panel)] border-[var(--border)] shadow-[0_10px_35px_rgba(0,0,0,0.25)]'
            }`}
          >
            <div
              className={`text-white font-bold text-sm px-4 py-2 flex items-center justify-between ${
                reportMeta.type === 'critical' ? 'bg-rose-500' : 'bg-blue-600'
              }`}
            >
              <span className="flex items-center gap-2 tracking-wide">
                {reportMeta.type === 'critical' ? (
                  <>
                    <AlertTriangle className="animate-pulse w-4 h-4" /> ALERTA SÍSMICA MAYOR DETECTADA
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> REPORTE DE ESTATUS SÍNCRONO
                  </>
                )}
              </span>
              <button
                onClick={() => setReportMeta((prev) => (prev ? { ...prev, visible: false } : null))}
                className="hover:bg-black/20 p-1 rounded transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {data.mapa_global
                .slice()
                .sort((a, b) => b.score_tcds - a.score_tcds)
                .slice(0, reportMeta.type === 'critical' ? undefined : 3)
                .map((al, idx) => {
                  const isItemCritical =
                    al.score_tcds >= 8.0 ||
                    al.mag_max >= 6.0 ||
                    al.estado === 'Crítico' ||
                    (al.mag_max >= 5.0 && al.profundidad_media_km < 10);
                  return (
                    <div
                      key={idx}
                      className={`flex justify-between items-center p-3 rounded-lg border ${
                        isItemCritical
                          ? 'bg-rose-900/40 border-rose-500/30'
                          : 'bg-[var(--panel-muted)] border-[var(--border)]'
                      }`}
                    >
                      <div>
                        <div className={`font-bold text-sm ${isItemCritical ? 'text-rose-100' : 'text-[var(--text-main)]'}`}>
                          {al.nombre}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 uppercase tracking-wide flex items-center gap-2 ${
                            isItemCritical ? 'text-rose-300' : 'text-[var(--text-dim)]'
                          }`}
                        >
                          <span className="font-mono tabular-nums">TCDS: {al.score_tcds.toFixed(1)}</span>
                          <span
                            className={`font-bold flex items-center gap-1 px-1.5 py-0.5 rounded ${
                              isItemCritical
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-[var(--panel)] border border-[var(--border)]'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {evaluateProspectiveRisk(al).ventana}
                          </span>
                        </div>
                      </div>
                      <div className="text-right flex flex-col justify-center">
                        <div
                          className={`font-mono tabular-nums font-bold text-lg leading-tight ${
                            isItemCritical ? 'text-rose-400' : 'text-blue-500'
                          }`}
                        >
                          {al.mag_max.toFixed(1)} Mw
                        </div>
                        <div
                          className={`text-[10px] font-mono tabular-nums ${
                            isItemCritical ? 'text-rose-400/80' : 'text-[var(--text-dim)]'
                          }`}
                        >
                          Prof: {al.profundidad_media_km} km
                        </div>
                      </div>
                    </div>
                  );
                })}
              {reportMeta.type === 'critical' && (
                <button
                  onClick={() => setReportMeta((prev) => (prev ? { ...prev, visible: false } : null))}
                  className="w-full mt-2 py-2 bg-rose-500/20 hover:bg-rose-500/40 text-rose-100 text-xs font-bold rounded-lg transition-colors"
                >
                  RECONOCER ADVERTENCIA
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
      <GitHubAutoUpdater />
    </div>
  );
}
