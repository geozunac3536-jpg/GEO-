/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GeoSigma TCDS · OmniKernel Unified Engine
 * Teoría Cromodinámica Sincrónica — Genaro Carrasco Ozuna
 * ORCID: 0009-0005-6358-9910 · DOI: 10.5281/zenodo.18712553
 */

export const USGS_DAY_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
export const USGS_WEEK_25_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";
export const USGS_MONTH_25_CSV_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.csv";
export const USGS_MONTH_25_ATOM_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.atom";

export const OMNIKERNEL_CONFIG = {
  USGS_DIAS_BVALUE: 30,
  USGS_DIAS_ALERTAS: 30,
  USGS_DIAS_PROSPECTIVA: 30,
  USGS_RENEWAL_HOURS: 24,
  MAG_MIN_BVALUE: 2.5,
  MAG_MIN_ALERTAS: 4.5,
  TOP_ZONAS: 12,
  PSI_NUCLEACION: 3.5,
  PSI_DISIPACION: 1.5,
  BVALUE_CRITICO: 0.7,
  VFT_ALERTA: 0.70,
  VFT_WATCH: 0.45,
  EPSILON: 1e-4,
  UMBRAL_EVETO: -0.05,
  MIN_EVENTOS_BVALUE: 15,
  ZONA_FOCAL_LAT: 18.85,
  ZONA_FOCAL_LON: -97.10,
  ZONA_FOCAL_RADIO_KM: 300,
  TIMEOUT_MS: 18000,
  FIREBASE_URL: "https://geozigma-964d1-default-rtdb.firebaseio.com/omnikernel_status.json",
} as const;

export type DataSourceMode = "live" | "firebase";
export type OmniLang = "es" | "en" | "ja";

export interface EventoHistorico {
  id?: string;
  timestamp: string;
  magnitud: number;
  profundidad: number;
  titulo?: string;
  url?: string;
}

export interface Region {
  id?: string;
  nombre: string;
  estado: "Normal" | "En Observación" | "Crítico";
  tcds_state?: "NUCLEACIÓN" | "DISIPACIÓN" | "NORMAL";
  score_tcds: number; // 1-10
  psi?: number;
  b_local?: number;
  mag_max: number;
  profundidad_media_km: number;
  n_eventos: number;
  lat?: number;
  lng?: number;
  focal?: boolean;
  dist_km?: number;
  latest_timestamp_utc?: string;
  historial?: EventoHistorico[];
}

export interface GextMetrics {
  Kp: number | null;
  Dst: number | null;
  P_sw: number | null;
  G_ext: number;
  fuente: string;
}

export interface AvecMetrics {
  A_vec: number;
  fase_deg: number;
  es_syzygy: boolean;
  sf: number;
  sd: number;
  ss: number;
}

export interface HmagMetrics {
  b_value: number;
  H_mag: number;
  ICG: number;
  n: number;
  conf: "alta" | "media" | "baja" | "sin_datos" | "remota";
}

export interface EvetoResult {
  ok: boolean;
  dH: number;
  H: number;
  pen: string[];
  bon: string[];
}

export interface Serie7dPoint {
  date: string;
  vft: number;
  b: number;
  ICG: number;
  n: number;
}

export interface FocalZoneItem {
  name: string;
  state: string;
  score: number;
  psi: number;
  mag: number;
  count: number;
  lat?: number;
  lon?: number;
  dist_km: number;
  focal: boolean;
  latest_timestamp_utc?: string;
}

export interface ProspectiveProjection {
  tier: 1 | 2 | 3 | 4;
  riskLevel: string;
  isThresholdMet: boolean;
  isMag6Plus: boolean;
  inWindow: boolean;
  anchorIso: string;
  probableIso: string;
  fechaProbable: string;
  fechaProbableCorta: string;
  rangoFechas: string;
  horizonHours: number;
  uncertaintyHours: number;
  horizonLabel: string;
  isRecalculatedCycle: boolean;
  psiLocal: number;
  bLocal: number;
  vftLocal: number;
  energyJoules: number;
  ratePerHour: number;
  magProyectada: string;
  ventana: string;
  formulaResumen: string;
}

export interface UsgsIngestionInfo {
  scope_days: number;
  cycle_type: "global_30d_triple" | "intraday_30m_cache";
  formats_fetched: Array<"QuakeML" | "CSV" | "XML" | "GeoJSON">;
  counts_30d: {
    csv: number;
    quakeml: number;
    xml: number;
    consolidated: number;
  };
  counts_intraday_24h: number;
  last_global_30d_utc: string;
  next_global_30d_utc: string;
}

export interface ProspectiveLiveMatch {
  quadrantKey: string; // `${qlat},${qlng}`
  quadrantLabel: string;
  priorAnchorIso: string;
  priorFechaProbable: string;
  priorMagProyectada: string;
  liveEventId: string;
  liveRegion: string;
  liveMag: number;
  liveTimestampIso: string;
  distKm: number;
}

export interface OmniKernelMetrics {
  source_mode: DataSourceMode;
  source_label: string;
  estado_tcds: "OPERACIONAL" | "WATCH" | "CRÍTICO";
  nivel: 1 | 2 | 3;
  vft: number;
  psi: number;
  b_value: number;
  gext: GextMetrics;
  avec: AvecMetrics;
  hmag: HmagMetrics;
  eveto: EvetoResult;
  serie_7d: Serie7dPoint[];
  focal_zonas: FocalZoneItem[];
  top_zonas_tcds: FocalZoneItem[];
  prospective_matches?: ProspectiveLiveMatch[];
  ingestion?: UsgsIngestionInfo;
  session_id: string;
  config_hash: string;
}

export interface TectonicData {
  estado_global: string;
  timestamp_utc: string;
  fuente?: string;
  metricas: {
    vft: number;
    b_value: number;
  };
  mapa_global: Region[];
  omnikernel?: OmniKernelMetrics;
}

export const OMNI_LABELS: Record<
  OmniLang,
  {
    subtitle: string;
    liveMode: string;
    firebaseMode: string;
    operacional: string;
    watch: string;
    critical: string;
    vft: string;
    psi: string;
    bvalue: string;
    gext: string;
    avec: string;
    evetoOk: string;
    evetoFail: string;
    focalTitle: string;
    focalEmpty: string;
    trace: string;
    emergency: string;
  }
> = {
  es: {
    subtitle: "Sistema de Dinámica Cortical · OmniKernel Unified",
    liveMode: "Motor en vivo (USGS + NOAA + efemérides)",
    firebaseMode: "Backend Firebase remoto",
    operacional: "OPERACIONAL",
    watch: "WATCH",
    critical: "CRÍTICO",
    vft: "VFT — Fragilidad",
    psi: "Ψ — Ecuación TCDS",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "Señal validada por E-Veto",
    evetoFail: "Silencio por E-Veto",
    focalTitle: "Zona focal · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "Sin actividad focal detectada en el radio de 300 km.",
    trace: "Trazabilidad forense",
    emergency: "Números de emergencia",
  },
  en: {
    subtitle: "Tectonic Cortical Dynamics System · OmniKernel Unified",
    liveMode: "Live engine (USGS + NOAA + ephemerides)",
    firebaseMode: "Remote Firebase backend",
    operacional: "OPERATIONAL",
    watch: "WATCH",
    critical: "CRITICAL",
    vft: "VFT — Vulnerability",
    psi: "Ψ — TCDS Equation",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "Signal validated by E-Veto",
    evetoFail: "Silence by E-Veto",
    focalTitle: "Focal zone · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "No focal activity detected inside the 300 km radius.",
    trace: "Forensic traceability",
    emergency: "Emergency numbers",
  },
  ja: {
    subtitle: "地殻変動システム · OmniKernel Unified",
    liveMode: "ライブ解析 (USGS + NOAA + 天文要素)",
    firebaseMode: "Firebase リモート",
    operacional: "稼働中",
    watch: "監視中",
    critical: "危険",
    vft: "VFT — 脆弱性",
    psi: "Ψ — TCDS 式",
    bvalue: "b-value G-R",
    gext: "G_ext",
    avec: "A_vec",
    evetoOk: "E-Veto により信号確認済み",
    evetoFail: "E-Veto により沈黙",
    focalTitle: "焦点ゾーン · Orizaba-Córdoba-Ixtaczoquitlán",
    focalEmpty: "半径300km以内で焦点活動は検出されませんでした。",
    trace: "フォレンジック追跡性",
    emergency: "緊急連絡先",
  },
};

function safeNumber(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(Math.max(0, a)));
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback hash if subtle crypto is unavailable
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return (part1 + part2).repeat(4);
}

export async function getConfigHash(): Promise<string> {
  const sortedKeys = Object.keys(OMNIKERNEL_CONFIG).sort();
  const canonical: Record<string, unknown> = {};
  sortedKeys.forEach((k) => {
    canonical[k] = (OMNIKERNEL_CONFIG as Record<string, unknown>)[k];
  });
  return sha256Hex(JSON.stringify(canonical));
}

export function calcAvec(nowDate = new Date()): AvecMetrics {
  const epochJ2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  const jd = (nowDate.getTime() - epochJ2000) / 86400000.0;
  const modPos = (val: number, period: number) => ((val % period) + period) % period;

  const fase = (2 * Math.PI * modPos(jd, 29.53059)) / 29.53059;
  const anom = (2 * Math.PI * modPos(jd, 27.5545)) / 27.5545;
  const elon = (2 * Math.PI * (modPos(jd, 365.25) - 3.0)) / 365.25;

  const sf = Math.sqrt(Math.max(0, 1.0 - Math.abs(Math.cos(fase))));
  const sd = 1.0 - 0.5 * (1.0 - Math.cos(anom));
  const ss = 0.5 * (1.0 + Math.cos(elon));
  const A_vec = Number((0.45 * sf + 0.25 * sd + 0.30 * ss).toFixed(4));
  const deg = modPos((fase * 180) / Math.PI, 360);
  const es_syzygy = deg < 15 || deg > 345 || (deg > 165 && deg < 195);

  return {
    A_vec,
    fase_deg: Number(deg.toFixed(1)),
    es_syzygy,
    sf: Number(sf.toFixed(4)),
    sd: Number(sd.toFixed(4)),
    ss: Number(ss.toFixed(4)),
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 9000): Promise<any | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 15000): Promise<string | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchGext(): Promise<GextMetrics> {
  const res: GextMetrics = {
    Kp: null,
    Dst: null,
    P_sw: null,
    G_ext: 0.15,
    fuente: "fallback",
  };

  const [kpData, dstData, swData] = await Promise.all([
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", 7000),
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/geospace/geospace_dst_1-hour.json", 7000),
    fetchJsonWithTimeout("https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json", 7000),
  ]);

  if (Array.isArray(kpData) && kpData.length > 0) {
    const vals = kpData
      .slice(-3)
      .map((x: any) => safeNullableNumber(x?.kp_index))
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      res.Kp = Number(mean.toFixed(2));
    }
  }

  if (Array.isArray(dstData) && dstData.length > 0) {
    const vals = dstData
      .slice(-3)
      .map((x: any) => safeNullableNumber(x?.dst))
      .filter((v): v is number => v !== null);
    if (vals.length > 0) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      res.Dst = Number(mean.toFixed(2));
    }
  }

  if (Array.isArray(swData) && swData.length > 0) {
    const ps: number[] = [];
    swData.slice(-5).forEach((x: any) => {
      const pd = safeNullableNumber(x?.proton_density);
      const pv = safeNullableNumber(x?.proton_speed);
      if (pd !== null && pv !== null) {
        ps.push(pd * pv * pv * 1.67e-6);
      }
    });
    if (ps.length > 0) {
      const mean = ps.reduce((a, b) => a + b, 0) / ps.length;
      res.P_sw = Number(mean.toFixed(3));
    }
  }

  const comps: Array<[number, number]> = [];
  if (res.Kp !== null) comps.push([Math.min(1.0, res.Kp / 9.0), 0.50]);
  if (res.Dst !== null) comps.push([Math.min(1.0, Math.abs(res.Dst) / 150.0), 0.35]);
  if (res.P_sw !== null) comps.push([Math.min(1.0, res.P_sw / 25.0), 0.15]);

  if (comps.length > 0) {
    const weightSum = comps.reduce((acc, [, w]) => acc + w, 0);
    const weighted = comps.reduce((acc, [v, w]) => acc + v * w, 0) / weightSum;
    res.G_ext = Number(Math.max(0.05, weighted).toFixed(4));
    res.fuente = "NOAA_SWPC";
  }

  return res;
}

export function calcHmag(features: any[]): HmagMetrics {
  if (!features || features.length === 0) {
    return { b_value: 1.0, H_mag: 0.5, ICG: 1.0, n: 0, conf: "sin_datos" };
  }

  const mags: number[] = [];
  features.forEach((f) => {
    const mag = safeNullableNumber(f?.properties?.mag);
    if (mag !== null && mag >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE) {
      mags.push(mag);
    }
  });

  const n = mags.length;
  if (n < OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
    return { b_value: 1.0, H_mag: 0.5, ICG: 1.0, n, conf: "baja" };
  }

  const conf: HmagMetrics["conf"] = n >= 100 ? "alta" : n >= 30 ? "media" : "baja";
  const mp = mags.reduce((a, b) => a + b, 0) / n;
  const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_BVALUE - 0.05);
  const rawB = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
  const b_value = Number(rawB.toFixed(4));
  const H_mag = Number(Math.min(1.0, Math.max(0.05, b_value)).toFixed(4));
  const ICG =
    b_value < OMNIKERNEL_CONFIG.BVALUE_CRITICO
      ? Number(Math.min(1.0, b_value / OMNIKERNEL_CONFIG.BVALUE_CRITICO).toFixed(4))
      : 1.0;

  return { b_value, H_mag, ICG, n, conf };
}

export function calcPsi(
  G: number,
  A: number,
  H: number
): { psi: number; vft: number; estado: "OPERACIONAL" | "WATCH" | "CRÍTICO"; nivel: 1 | 2 | 3 } {
  const psi = Number(((G * (1.0 + A)) / (H + OMNIKERNEL_CONFIG.EPSILON)).toFixed(4));
  const vft = Number((1.0 / (1.0 + Math.exp(-0.8 * (psi - 3.0)))).toFixed(4));

  let estado: "OPERACIONAL" | "WATCH" | "CRÍTICO" = "OPERACIONAL";
  let nivel: 1 | 2 | 3 = 1;

  if (vft >= OMNIKERNEL_CONFIG.VFT_ALERTA) {
    estado = "CRÍTICO";
    nivel = 3;
  } else if (vft >= OMNIKERNEL_CONFIG.VFT_WATCH) {
    estado = "WATCH";
    nivel = 2;
  }

  return { psi, vft, estado, nivel };
}

export function calcEveto(vft: number, b: number, n: number, syz: boolean): EvetoResult {
  const pn = Math.min(0.95, Math.max(0.01, vft));
  const pd = Math.min(0.95, Math.max(0.01, 1.0 - vft)) * 0.7;
  const pN = Math.max(0.01, 1.0 - pn - pd);
  const tot = pn + pd + pN;
  const probs = [pn / tot, pd / tot, pN / tot];
  const H = -probs.reduce((acc, p) => (p > 0 ? acc + p * Math.log2(p) : acc), 0);
  let dH = H - Math.log2(3);

  const pen: string[] = [];
  const bon: string[] = [];

  if (n < OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
    dH += 0.15;
    pen.push("datos_insuf");
  }
  if (b === 1.0 && n < 10) {
    dH += 0.10;
    pen.push("bvalue_fallback");
  }
  if (syz) {
    dH -= 0.08;
    bon.push("syzygy");
  }
  if (b < OMNIKERNEL_CONFIG.BVALUE_CRITICO) {
    dH -= 0.05;
    bon.push("bvalue_critico");
  }

  return {
    ok: dH <= OMNIKERNEL_CONFIG.UMBRAL_EVETO,
    dH: Number(dH.toFixed(6)),
    H: Number(H.toFixed(6)),
    pen,
    bon,
  };
}

export function calcSerie7d(features: any[]): Serie7dPoint[] {
  const now = new Date();
  const serie: Serie7dPoint[] = [];

  for (let i = 6; i >= 0; i--) {
    const target = new Date(now.getTime() - i * 86400000);
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth();
    const d = target.getUTCDate();
    const ini = Date.UTC(y, m, d, 0, 0, 0);
    const fin = ini + 86400000;
    const fd = new Date(ini).toISOString().slice(0, 10);

    const mags: number[] = [];
    features.forEach((f) => {
      const t = safeNumber(f?.properties?.time, 0);
      const mag = safeNullableNumber(f?.properties?.mag);
      if (t >= ini && t < fin && mag !== null && mag >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE) {
        mags.push(mag);
      }
    });

    const n = mags.length;
    let b = 1.0;
    if (n >= OMNIKERNEL_CONFIG.MIN_EVENTOS_BVALUE) {
      const mean = mags.reduce((a, x) => a + x, 0) / n;
      const den = mean - (OMNIKERNEL_CONFIG.MAG_MIN_BVALUE - 0.05);
      b = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }

    const H = Math.min(1.0, Math.max(0.05, b));
    const vft = Number(
      (1.0 / (1.0 + Math.exp(-0.8 * ((0.15 * 1.3) / (H + OMNIKERNEL_CONFIG.EPSILON) - 3.0)))).toFixed(4)
    );
    const ICG =
      b < OMNIKERNEL_CONFIG.BVALUE_CRITICO
        ? Number(Math.min(1.0, b / OMNIKERNEL_CONFIG.BVALUE_CRITICO).toFixed(4))
        : 1.0;

    serie.push({ date: fd, vft, b: Number(b.toFixed(4)), ICG, n });
  }

  return serie;
}

const ES_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function formatEsDate(ms: number, includeYear: boolean, includeTime: boolean): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const mon = ES_MONTHS[d.getMonth()] || "ene";
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const datePart = includeYear ? `${day} ${mon} ${year}` : `${day} ${mon}`;
  return includeTime ? `${datePart} · ${hh}:${mm}` : datePart;
}

export function computeProspectiveProjection(
  input: {
    score_tcds: number;
    mag_max: number;
    profundidad_media_km?: number;
    n_eventos?: number;
    estado?: string;
    psi?: number;
    b_local?: number;
    latest_timestamp_utc?: string;
    historial?: EventoHistorico[];
    globalB?: number;
  },
  nowMs = Date.now()
): ProspectiveProjection {
  const score = Number.isFinite(input.score_tcds) ? input.score_tcds : 1.0;
  const magMax = Number.isFinite(input.mag_max) ? input.mag_max : 0;
  const depthKm = Number.isFinite(input.profundidad_media_km) ? Number(input.profundidad_media_km) : 10;
  const nEvents = Math.max(1, Number(input.n_eventos ?? input.historial?.length ?? 1));

  const isMag6Plus = magMax >= 6.0;
  const isCriticalThreshold =
    score >= 8.0 ||
    input.estado === "Crítico" ||
    input.estado === "NUCLEACIÓN" ||
    (magMax >= 5.0 && depthKm < 10);
  const isWatchThreshold =
    input.estado === "En Observación" ||
    input.estado === "DISIPACIÓN" ||
    magMax >= 4.5 ||
    score >= 5.5;

  let tier: 1 | 2 | 3 | 4 = 1;
  let riskLevel = "Nivel I · Basal";
  if (isMag6Plus) {
    tier = 4;
    riskLevel = "Nivel IV · Crítico Mayor (≥ 6.0 Mw)";
  } else if (isCriticalThreshold) {
    tier = 3;
    riskLevel = "Nivel III · Umbral Crítico";
  } else if (isWatchThreshold) {
    tier = 2;
    riskLevel = "Nivel II · Observación Activa";
  }

  const anchorIso =
    input.latest_timestamp_utc ||
    input.historial?.[0]?.timestamp ||
    new Date(nowMs).toISOString();
  const parsedAnchor = new Date(anchorIso).getTime();
  const t0Ms = Number.isNaN(parsedAnchor) ? nowMs : parsedAnchor;
  const inWindow = (nowMs - t0Ms) / 3600000 <= 24;

  const events =
    input.historial && input.historial.length > 0
      ? input.historial
      : [{ magnitud: magMax, timestamp: anchorIso, profundidad: depthKm }];

  const energyJoules = events.reduce(
    (acc, ev) => acc + Math.pow(10, 4.8 + 1.5 * Math.max(0, Number(ev.magnitud) || 0)),
    0
  );

  let ratePerHour = 0;
  if (events.length > 1) {
    const times = events
      .map((e) => new Date(e.timestamp).getTime())
      .filter((t) => !Number.isNaN(t));
    if (times.length > 1) {
      const spanHours = Math.max(1, (Math.max(...times) - Math.min(...times)) / 3600000);
      ratePerHour = Number((nEvents / spanHours).toFixed(2));
    }
  }

  const psiLocal =
    input.psi !== undefined && Number.isFinite(input.psi)
      ? Number(input.psi.toFixed(3))
      : Number(Math.max(0.25, score / 1.8).toFixed(3));
  const bLocal =
    input.b_local !== undefined && Number.isFinite(input.b_local)
      ? Number(input.b_local.toFixed(3))
      : Number((input.globalB ?? 1.0).toFixed(3));

  const psiVft = 1.0 / (1.0 + Math.exp(-0.8 * (psiLocal - 3.0)));
  const scoreNorm = Math.min(1, Math.max(0, (score - 1.0) / 9.0));
  const vftLocal = Number(Math.min(0.999, Math.max(0.02, 0.55 * psiVft + 0.45 * scoreNorm)).toFixed(4));

  // Horizonte matemático Δt (horas) desde el ancla medida t₀ en función de Ψ, b, profundidad y tasa
  const bFactor = bLocal < OMNIKERNEL_CONFIG.BVALUE_CRITICO ? 0.72 : bLocal < 0.9 ? 0.88 : 1.0;
  const depthFactor = depthKm < 15 && magMax >= 4.5 ? 0.80 : depthKm < 35 ? 0.92 : 1.0;
  const rateFactor = ratePerHour >= 1.0 ? 0.75 : ratePerHour >= 0.25 ? 0.88 : 1.0;
  const stressFactor = Math.max(0.55, bFactor * depthFactor * rateFactor);

  let baseHours = 144;
  let uncertaintyHours = 48;
  if (score >= 9.5 || magMax >= 7.0) {
    baseHours = Math.max(2, (10 - Math.min(10, score)) * 8 + 2);
    uncertaintyHours = 3;
  } else if (score >= 8.0 || magMax >= 6.0 || input.estado === "Crítico" || input.estado === "NUCLEACIÓN") {
    baseHours = 8 + Math.max(0, 9.5 - score) * 10;
    uncertaintyHours = 6;
  } else if (score >= 5.5 || magMax >= 4.5 || input.estado === "En Observación" || input.estado === "DISIPACIÓN") {
    baseHours = 26 + Math.max(0, 8.0 - score) * 26;
    uncertaintyHours = 18;
  } else {
    baseHours = 120 + Math.max(0, 5.5 - score) * 60;
    uncertaintyHours = 48;
  }

  const horizonHours = Math.max(1, Math.round(baseHours * stressFactor));
  const rawTargetMs = t0Ms + horizonHours * 3600000;
  const isRecalculatedCycle = rawTargetMs < nowMs;
  const probableMs = isRecalculatedCycle ? nowMs + horizonHours * 3600000 : rawTargetMs;

  const includeTime = horizonHours < 72;
  const fechaProbable = formatEsDate(probableMs, true, includeTime);
  const fechaProbableCorta = formatEsDate(probableMs, false, includeTime);

  const minMs = probableMs - uncertaintyHours * 3600000;
  const maxMs = probableMs + uncertaintyHours * 3600000;
  const rangoFechas = `${formatEsDate(minMs, false, false)} – ${formatEsDate(maxMs, false, false)}`;

  const uncLabel = uncertaintyHours >= 24 ? `±${Math.round(uncertaintyHours / 24)}d` : `±${uncertaintyHours}h`;
  const horizonLabel =
    horizonHours < 48
      ? `+${horizonHours} h (${uncLabel})`
      : `+${(horizonHours / 24).toFixed(1)} d (${uncLabel})`;

  const deltaM = vftLocal >= 0.7 ? 0.5 : vftLocal >= 0.45 ? 0.4 : 0.3;
  const bBoost = bLocal < OMNIKERNEL_CONFIG.BVALUE_CRITICO ? 0.3 : 0;
  const magLow = Math.max(2.0, magMax - 0.3);
  const magHigh = Math.min(9.2, magMax + deltaM + bBoost);
  const magProyectada = `${magLow.toFixed(1)}–${magHigh.toFixed(1)} Mw`;

  const deltaShort = horizonHours < 48 ? `+${horizonHours}h` : `+${Math.round(horizonHours / 24)}d`;
  const ventana = `${fechaProbableCorta} (${deltaShort})`;
  const formulaResumen = `Ψ=${psiLocal.toFixed(2)} · b=${bLocal.toFixed(2)} · VFT=${Math.round(vftLocal * 100)}%`;

  return {
    tier,
    riskLevel,
    isThresholdMet: isMag6Plus || isCriticalThreshold,
    isMag6Plus,
    inWindow,
    anchorIso,
    probableIso: new Date(probableMs).toISOString(),
    fechaProbable,
    fechaProbableCorta,
    rangoFechas,
    horizonHours,
    uncertaintyHours,
    horizonLabel,
    isRecalculatedCycle,
    psiLocal,
    bLocal,
    vftLocal,
    energyJoules,
    ratePerHour,
    magProyectada,
    ventana,
    formulaResumen,
  };
}

export function clasificarZonasTcds(features: any[], G: number, A: number): FocalZoneItem[] {
  if (!features || features.length === 0) return [];
  const celdas = new Map<
    string,
    { lc: number; oc: number; mags: number[]; places: string[]; deps: number[]; latestMs: number }
  >();

  features.forEach((f) => {
    const p = f?.properties || {};
    const c = f?.geometry?.coordinates;
    const mag = safeNullableNumber(p.mag);
    if (mag === null || !Array.isArray(c) || c.length < 2) return;

    const lat = Number(c[1]);
    const lon = Number(c[0]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    const timeMs = safeNumber(p.time, 0);
    const lc = Math.round(lat / 5) * 5;
    const oc = Math.round(lon / 5) * 5;
    const k = `${lc},${oc}`;
    let cell = celdas.get(k);
    if (!cell) {
      cell = { lc, oc, mags: [], places: [], deps: [], latestMs: timeMs };
      celdas.set(k, cell);
    } else if (timeMs > cell.latestMs) {
      cell.latestMs = timeMs;
    }
    cell.mags.push(mag);
    if (p.place) cell.places.push(String(p.place));
    cell.deps.push(c.length > 2 ? Math.max(0, safeNumber(c[2], 0)) : 0);
  });

  const zonas: FocalZoneItem[] = [];
  celdas.forEach((d) => {
    const n = d.mags.length;
    if (n < 1) return;
    const mp = d.mags.reduce((a, b) => a + b, 0) / n;
    let bl = 1.0;
    if (n >= 5) {
      const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS - 0.05);
      bl = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }
    const Hl = Math.min(1.0, Math.max(0.05, bl));
    const psi = Number(((G * (1.0 + A)) / (Hl + OMNIKERNEL_CONFIG.EPSILON)).toFixed(3));
    const score = Number(Math.min(10.0, psi * 1.2).toFixed(1));

    let state = "NORMAL";
    if (psi >= OMNIKERNEL_CONFIG.PSI_NUCLEACION) state = "NUCLEACIÓN";
    else if (psi >= OMNIKERNEL_CONFIG.PSI_DISIPACION) state = "DISIPACIÓN";

    const rawName = d.places.length > 0 ? d.places[d.places.length - 1] : "";
    const parts = rawName.split(/\s+of\s+/i);
    const nom = rawName ? (parts[parts.length - 1] || rawName).trim() : `Zona ${d.lc},${d.oc}`;
    const dist = haversineKm(
      d.lc,
      d.oc,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT,
      OMNIKERNEL_CONFIG.ZONA_FOCAL_LON
    );

    zonas.push({
      name: nom.slice(0, 60),
      state,
      score,
      psi,
      mag: Number(Math.max(...d.mags).toFixed(1)),
      count: n,
      lat: d.lc,
      lon: d.oc,
      dist_km: Math.round(dist),
      focal: dist <= OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM,
      latest_timestamp_utc: d.latestMs > 0 ? new Date(d.latestMs).toISOString() : undefined,
    });
  });

  zonas.sort((a, b) => Number(b.focal) - Number(a.focal) || b.score - a.score);
  return zonas;
}

const extractRegionName = (place: string | null | undefined): string => {
  if (!place) return "Zona Oceánica Remota";
  const parts = place.split(/\s+of\s+/i);
  const rawName = parts.length > 1 ? parts[parts.length - 1] : place;
  return rawName.trim() || place.trim();
};

export function transformUsgsFeaturesToRegions(
  features: any[],
  G_ext: number,
  A_vec: number
): Region[] {
  const byRegion = new Map<
    string,
    {
      nombre: string;
      eventos: EventoHistorico[];
      lat: number;
      lng: number;
      magMax: number;
      depthSum: number;
      maxSig: number;
      hasTsunami: boolean;
      alertLevel: string | null;
      latestTime: number;
    }
  >();

  features.forEach((f) => {
    const props = f?.properties || {};
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return;

    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    const depth = Math.max(0, Number(coords[2] ?? 10));
    const mag = Number(props.mag ?? 0);
    const timeMs = Number(props.time ?? Date.now());
    if (Number.isNaN(lat) || Number.isNaN(lng) || Number.isNaN(mag)) return;

    const regionName = extractRegionName(props.place);
    const evento: EventoHistorico = {
      id: f.id,
      timestamp: new Date(timeMs).toISOString(),
      magnitud: Number(mag.toFixed(1)),
      profundidad: Number(depth.toFixed(1)),
      titulo: props.title,
      url: props.url,
    };

    const existing = byRegion.get(regionName);
    if (!existing) {
      byRegion.set(regionName, {
        nombre: regionName,
        eventos: [evento],
        lat,
        lng,
        magMax: mag,
        depthSum: depth,
        maxSig: Number(props.sig ?? 0),
        hasTsunami: Number(props.tsunami ?? 0) === 1,
        alertLevel: props.alert || null,
        latestTime: timeMs,
      });
    } else {
      existing.eventos.push(evento);
      existing.depthSum += depth;
      existing.maxSig = Math.max(existing.maxSig, Number(props.sig ?? 0));
      existing.hasTsunami = existing.hasTsunami || Number(props.tsunami ?? 0) === 1;
      if (props.alert === "red" || (props.alert === "orange" && existing.alertLevel !== "red")) {
        existing.alertLevel = props.alert;
      } else if (!existing.alertLevel && props.alert) {
        existing.alertLevel = props.alert;
      }
      if (mag > existing.magMax || (mag === existing.magMax && timeMs > existing.latestTime)) {
        existing.magMax = mag;
        existing.lat = lat;
        existing.lng = lng;
        existing.latestTime = timeMs;
      }
    }
  });

  const regions: Region[] = Array.from(byRegion.values()).map((r) => {
    const nEventos = r.eventos.length;
    const avgDepth = Number((r.depthSum / nEventos).toFixed(1));
    const sortedHist = r.eventos
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // GeoSigma TCDS score (1-10)
    const shallowBonus = avgDepth < 15 && r.magMax >= 4.5 ? 1.2 : avgDepth < 35 ? 0.5 : 0;
    const swarmBonus = Math.min(1.5, Math.log10(nEventos + 1) * 0.9);
    const tsunamiBonus = r.hasTsunami ? 1.5 : 0;
    const rawScore = r.magMax * 1.15 + shallowBonus + swarmBonus + tsunamiBonus;
    const scoreTcds = Number(Math.min(10, Math.max(1, rawScore)).toFixed(1));

    // OmniKernel regional Psi & b_local
    const mags = r.eventos.map((e) => e.magnitud);
    const mp = mags.reduce((a, b) => a + b, 0) / mags.length;
    let bLocal = 1.0;
    if (nEventos >= 5) {
      const den = mp - (OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS - 0.05);
      bLocal = den > 0 ? Math.max(0.2, Math.min(2.5, Math.LOG10E / den)) : 1.0;
    }
    const Hl = Math.min(1.0, Math.max(0.05, bLocal));
    const psiLocal = Number(((G_ext * (1.0 + A_vec)) / (Hl + OMNIKERNEL_CONFIG.EPSILON)).toFixed(3));
    const tcds_state: Region["tcds_state"] =
      psiLocal >= OMNIKERNEL_CONFIG.PSI_NUCLEACION
        ? "NUCLEACIÓN"
        : psiLocal >= OMNIKERNEL_CONFIG.PSI_DISIPACION
        ? "DISIPACIÓN"
        : "NORMAL";

    let estado: Region["estado"] = "Normal";
    if (
      r.magMax >= 6.0 ||
      scoreTcds >= 8.0 ||
      r.alertLevel === "red" ||
      r.alertLevel === "orange" ||
      r.hasTsunami ||
      (r.magMax >= 5.0 && avgDepth < 10)
    ) {
      estado = "Crítico";
    } else if (
      r.magMax >= 4.5 ||
      scoreTcds >= 5.5 ||
      r.alertLevel === "yellow" ||
      nEventos >= 10
    ) {
      estado = "En Observación";
    }

    const distKm = Math.round(
      haversineKm(r.lat, r.lng, OMNIKERNEL_CONFIG.ZONA_FOCAL_LAT, OMNIKERNEL_CONFIG.ZONA_FOCAL_LON)
    );

    return {
      nombre: r.nombre,
      estado,
      tcds_state,
      score_tcds: scoreTcds,
      psi: psiLocal,
      b_local: Number(bLocal.toFixed(3)),
      mag_max: Number(r.magMax.toFixed(1)),
      profundidad_media_km: avgDepth,
      n_eventos: nEventos,
      lat: r.lat,
      lng: r.lng,
      dist_km: distKm,
      focal: distKm <= OMNIKERNEL_CONFIG.ZONA_FOCAL_RADIO_KM,
      latest_timestamp_utc: sortedHist[0]?.timestamp,
      historial: sortedHist,
    };
  });

  regions.sort((a, b) => a.score_tcds - b.score_tcds);
  return regions;
}

interface SlimUsgsEvent {
  id: string;
  t: number; // epoch ms
  lat: number;
  lon: number;
  d: number; // depth km
  m: number; // magnitude
  p: string; // place
  u?: string; // url
}

interface Usgs30dCachePayload {
  fetchedAt: number;
  nextRenewalAt: number;
  counts: {
    csv: number;
    quakeml: number;
    xml: number;
    consolidated: number;
  };
  events: SlimUsgsEvent[];
}

const USGS_30D_CACHE_KEY = "geosigma_usgs_30d_cache_v1";
const USGS_30D_RENEWAL_MS = OMNIKERNEL_CONFIG.USGS_RENEWAL_HOURS * 3600000;
let memory30dCache: Usgs30dCachePayload | null = null;

function slimToGeoJsonFeature(ev: SlimUsgsEvent): any {
  return {
    type: "Feature",
    id: ev.id,
    properties: {
      mag: ev.m,
      place: ev.p,
      time: ev.t,
      title: `M ${ev.m.toFixed(1)} - ${ev.p}`,
      url: ev.u || `https://earthquake.usgs.gov/earthquakes/eventpage/${ev.id}`,
      sig: Math.round(ev.m * 100),
      tsunami: 0,
      alert: null,
    },
    geometry: {
      type: "Point",
      coordinates: [ev.lon, ev.lat, ev.d],
    },
  };
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseUsgsCsvToEvents(csvText: string): SlimUsgsEvent[] {
  if (!csvText) return [];
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const iTime = idx("time");
  const iLat = idx("latitude");
  const iLon = idx("longitude");
  const iDepth = idx("depth");
  const iMag = idx("mag");
  const iId = idx("id");
  const iPlace = idx("place");
  if (iTime < 0 || iLat < 0 || iLon < 0 || iMag < 0 || iId < 0) return [];

  const events: SlimUsgsEvent[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r]);
    if (cols.length < 5) continue;
    const id = (cols[iId] || "").trim();
    const t = Date.parse(cols[iTime] || "");
    const lat = Number(cols[iLat]);
    const lon = Number(cols[iLon]);
    const m = Number(cols[iMag]);
    const d = iDepth >= 0 ? Math.max(0, safeNumber(cols[iDepth], 10)) : 10;
    const p = iPlace >= 0 ? (cols[iPlace] || "Zona Sísmica").trim() : "Zona Sísmica";
    if (!id || Number.isNaN(t) || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(m)) {
      continue;
    }
    events.push({
      id,
      t,
      lat,
      lon,
      d: Number(d.toFixed(1)),
      m: Number(m.toFixed(1)),
      p,
      u: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
    });
  }
  return events;
}

function getFirstTagText(parent: Element, localTag: string): string | null {
  const nsNodes = parent.getElementsByTagNameNS("*", localTag);
  if (nsNodes.length > 0 && nsNodes[0].textContent) return nsNodes[0].textContent.trim();
  const plainNodes = parent.getElementsByTagName(localTag);
  if (plainNodes.length > 0 && plainNodes[0].textContent) return plainNodes[0].textContent.trim();
  return null;
}

export function parseUsgsQuakeMlToEvents(xmlText: string): SlimUsgsEvent[] {
  if (!xmlText || typeof DOMParser === "undefined") return [];
  try {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const nodes = doc.getElementsByTagNameNS("*", "event");
    const list = nodes.length > 0 ? nodes : doc.getElementsByTagName("event");
    const events: SlimUsgsEvent[] = [];

    for (let i = 0; i < list.length; i++) {
      const evEl = list[i];
      const origin =
        evEl.getElementsByTagNameNS("*", "origin")[0] || evEl.getElementsByTagName("origin")[0];
      const magEl =
        evEl.getElementsByTagNameNS("*", "magnitude")[0] || evEl.getElementsByTagName("magnitude")[0];
      if (!origin || !magEl) continue;

      const timeEl =
        origin.getElementsByTagNameNS("*", "time")[0] || origin.getElementsByTagName("time")[0];
      const latEl =
        origin.getElementsByTagNameNS("*", "latitude")[0] || origin.getElementsByTagName("latitude")[0];
      const lonEl =
        origin.getElementsByTagNameNS("*", "longitude")[0] || origin.getElementsByTagName("longitude")[0];
      const depthEl =
        origin.getElementsByTagNameNS("*", "depth")[0] || origin.getElementsByTagName("depth")[0];

      const timeStr = timeEl ? getFirstTagText(timeEl, "value") : null;
      const latStr = latEl ? getFirstTagText(latEl, "value") : null;
      const lonStr = lonEl ? getFirstTagText(lonEl, "value") : null;
      const depthStr = depthEl ? getFirstTagText(depthEl, "value") : null;
      const magValEl =
        magEl.getElementsByTagNameNS("*", "mag")[0] || magEl.getElementsByTagName("mag")[0];
      const magStr = magValEl ? getFirstTagText(magValEl, "value") : null;

      const t = timeStr ? Date.parse(timeStr) : NaN;
      const lat = latStr ? Number(latStr) : NaN;
      const lon = lonStr ? Number(lonStr) : NaN;
      const m = magStr ? Number(magStr) : NaN;
      if (Number.isNaN(t) || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(m)) {
        continue;
      }

      const depthKm = depthStr && Number.isFinite(Number(depthStr)) ? Math.max(0, Number(depthStr) / 1000) : 10;
      const src = evEl.getAttribute("catalog:eventsource") || "";
      const cid = evEl.getAttribute("catalog:eventid") || "";
      const pubId = evEl.getAttribute("publicID") || "";
      const matchId = pubId.match(/eventid=([^&]+)/i);
      const id = (src && cid ? `${src}${cid}` : matchId?.[1] || `qml_${i}_${t}`).trim();

      const descEl =
        evEl.getElementsByTagNameNS("*", "description")[0] ||
        evEl.getElementsByTagName("description")[0];
      const place = (descEl ? getFirstTagText(descEl, "text") : null) || "Zona Sísmica";

      events.push({
        id,
        t,
        lat,
        lon,
        d: Number(depthKm.toFixed(1)),
        m: Number(m.toFixed(1)),
        p: place,
        u: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
      });
    }
    return events;
  } catch {
    return [];
  }
}

export function parseUsgsAtomXmlToEvents(xmlText: string): SlimUsgsEvent[] {
  if (!xmlText || typeof DOMParser === "undefined") return [];
  try {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const entries = doc.getElementsByTagNameNS("*", "entry");
    const list = entries.length > 0 ? entries : doc.getElementsByTagName("entry");
    const events: SlimUsgsEvent[] = [];

    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      const title = getFirstTagText(entry, "title") || "";
      const rawId = getFirstTagText(entry, "id") || "";
      const updated = getFirstTagText(entry, "updated") || "";
      const pointStr = getFirstTagText(entry, "point") || "";
      const elevStr = getFirstTagText(entry, "elev") || "";
      const summary = getFirstTagText(entry, "summary") || "";
      const linkEl = entry.getElementsByTagName("link")[0];
      const href = linkEl?.getAttribute("href") || undefined;

      const ptParts = pointStr.trim().split(/\s+/);
      if (ptParts.length < 2) continue;
      const lat = Number(ptParts[0]);
      const lon = Number(ptParts[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const magMatch = title.match(/M\s*([0-9]+(?:\.[0-9]+)?)/i);
      const m = magMatch ? Number(magMatch[1]) : NaN;
      if (!Number.isFinite(m)) continue;

      const place = title.replace(/^M\s*[0-9.]+\s*-\s*/i, "").trim() || "Zona Sísmica";

      const summaryTimeMatch = summary.match(/(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s+UTC/i);
      const t = summaryTimeMatch
        ? Date.parse(summaryTimeMatch[1].replace(" ", "T") + "Z")
        : Date.parse(updated);
      if (Number.isNaN(t)) continue;

      const elevMeters = Number(elevStr);
      const depthKm = Number.isFinite(elevMeters) ? Math.max(0, -elevMeters / 1000) : 10;

      // urn:earthquake-usgs-gov:us:6000ufin -> us6000ufin
      const urnParts = rawId.split(":");
      const id =
        urnParts.length >= 4
          ? `${urnParts[urnParts.length - 2]}${urnParts[urnParts.length - 1]}`
          : href?.split("/").pop() || `atom_${i}_${t}`;

      events.push({
        id,
        t,
        lat,
        lon,
        d: Number(depthKm.toFixed(1)),
        m: Number(m.toFixed(1)),
        p: place,
        u: href || `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
      });
    }
    return events;
  } catch {
    return [];
  }
}

function read30dCache(nowMs: number): Usgs30dCachePayload | null {
  if (memory30dCache && nowMs < memory30dCache.nextRenewalAt && memory30dCache.events.length > 0) {
    return memory30dCache;
  }
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(USGS_30D_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Usgs30dCachePayload;
    if (
      parsed &&
      Array.isArray(parsed.events) &&
      parsed.events.length > 0 &&
      typeof parsed.nextRenewalAt === "number" &&
      nowMs < parsed.nextRenewalAt
    ) {
      memory30dCache = parsed;
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function write30dCache(payload: Usgs30dCachePayload): void {
  memory30dCache = payload;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(USGS_30D_CACHE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Quota exceeded or private mode: memory30dCache remains active
  }
}

async function fetchGlobal30dTripleBundle(now: Date): Promise<Usgs30dCachePayload | null> {
  const start = new Date(now.getTime() - OMNIKERNEL_CONFIG.USGS_DIAS_PROSPECTIVA * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 19);
  const quakemlUrl =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=quakeml` +
    `&starttime=${fmt(start)}&endtime=${fmt(now)}&minmagnitude=${OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS}&orderby=time&limit=2500`;

  // Primera ingesta / renovación cada 24h: CSV + QuakeML + Atom XML globales (alcance 30 días)
  const [csvText, quakemlText, atomXmlText] = await Promise.all([
    fetchTextWithTimeout(USGS_MONTH_25_CSV_URL, OMNIKERNEL_CONFIG.TIMEOUT_MS),
    fetchTextWithTimeout(quakemlUrl, OMNIKERNEL_CONFIG.TIMEOUT_MS),
    fetchTextWithTimeout(USGS_MONTH_25_ATOM_URL, OMNIKERNEL_CONFIG.TIMEOUT_MS),
  ]);

  const csvEvents = csvText ? parseUsgsCsvToEvents(csvText) : [];
  const quakemlEvents = quakemlText ? parseUsgsQuakeMlToEvents(quakemlText) : [];
  const atomEvents = atomXmlText ? parseUsgsAtomXmlToEvents(atomXmlText) : [];

  if (csvEvents.length === 0 && quakemlEvents.length === 0 && atomEvents.length === 0) {
    return null;
  }

  const cutoffMs = now.getTime() - OMNIKERNEL_CONFIG.USGS_DIAS_PROSPECTIVA * 86400000;
  const merged = new Map<string, SlimUsgsEvent>();
  // Prioridad de consolidación: QuakeML > Atom XML > CSV
  [...csvEvents, ...atomEvents, ...quakemlEvents].forEach((ev) => {
    if (ev.t >= cutoffMs) {
      merged.set(ev.id, ev);
    }
  });

  const events = Array.from(merged.values()).sort((a, b) => b.t - a.t);
  const payload: Usgs30dCachePayload = {
    fetchedAt: now.getTime(),
    nextRenewalAt: now.getTime() + USGS_30D_RENEWAL_MS,
    counts: {
      csv: csvEvents.length,
      quakeml: quakemlEvents.length,
      xml: atomEvents.length,
      consolidated: events.length,
    },
    events,
  };
  write30dCache(payload);
  return payload;
}

export async function fetchOmniKernelLive(options?: { force30d?: boolean }): Promise<TectonicData> {
  const now = new Date();
  const nowMs = now.getTime();
  const existing30dCache = options?.force30d ? null : read30dCache(nowMs);
  const needsGlobal30dRenewal = !existing30dCache;

  // Cada 30 minutos solo se llama al feed ligero all_day.geojson + NOAA.
  // Solo en la primera activación o cada 24 horas se renueva la ingesta triple global 30d (CSV + QuakeML + XML).
  const [dayFeed, renewed30dBundle, gext, configHash, sessionHash] = await Promise.all([
    fetchJsonWithTimeout(USGS_DAY_URL, 10000),
    needsGlobal30dRenewal ? fetchGlobal30dTripleBundle(now) : Promise.resolve(existing30dCache),
    fetchGext(),
    getConfigHash(),
    sha256Hex(`${now.toISOString()}_GeoSigma_TCDS_Unified`),
  ]);

  const active30dBundle = renewed30dBundle || memory30dCache;
  const dayFeats: any[] = Array.isArray(dayFeed?.features) ? dayFeed.features : [];
  const latestGenerated = Number(dayFeed?.metadata?.generated || 0);

  if (dayFeats.length === 0 && (!active30dBundle || active30dBundle.events.length === 0)) {
    throw new Error("No se pudo conectar con USGS");
  }

  // Fusionar los eventos intradiarios (últimas 24h) dentro del pool prospectivo de 30 días en memoria
  const pool30dMap = new Map<string, any>();
  const cutoff30dMs = nowMs - OMNIKERNEL_CONFIG.USGS_DIAS_PROSPECTIVA * 86400000;
  const cutoff7dMs = nowMs - 7 * 86400000;

  if (active30dBundle) {
    active30dBundle.events.forEach((ev) => {
      if (ev.t >= cutoff30dMs) {
        pool30dMap.set(ev.id, slimToGeoJsonFeature(ev));
      }
    });
  }

  dayFeats.forEach((f: any) => {
    if (f?.id) {
      pool30dMap.set(f.id, f);
    }
  });

  // Mapa interactivo e histórico izquierdo: últimas 24h completas (all_day) + sismos ≥2.5 de últimos 7 días del caché 30d
  const mapFeatureMap = new Map<string, any>();
  dayFeats.forEach((f: any) => {
    if (f?.id) mapFeatureMap.set(f.id, f);
  });
  pool30dMap.forEach((f, id) => {
    const t = safeNumber(f?.properties?.time, 0);
    const mag = safeNumber(f?.properties?.mag, 0);
    if (!mapFeatureMap.has(id) && t >= cutoff7dMs && mag >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE) {
      mapFeatureMap.set(id, f);
    }
  });

  const all30dFeatures = Array.from(pool30dMap.values());
  const mapFeatures = Array.from(mapFeatureMap.values());
  const bvalFeatures = all30dFeatures.filter(
    (f) => safeNumber(f?.properties?.mag, 0) >= OMNIKERNEL_CONFIG.MAG_MIN_BVALUE
  );
  const alertFeatures = all30dFeatures.filter(
    (f) => safeNumber(f?.properties?.mag, 0) >= OMNIKERNEL_CONFIG.MAG_MIN_ALERTAS
  );

  const avec = calcAvec(now);
  const hmag = calcHmag(bvalFeatures.length > 0 ? bvalFeatures : mapFeatures);
  const psiResult = calcPsi(gext.G_ext, avec.A_vec, hmag.H_mag);
  const evetoResult = calcEveto(psiResult.vft, hmag.b_value, hmag.n, avec.es_syzygy);
  const topZonasTcds = clasificarZonasTcds(
    alertFeatures.length > 0 ? alertFeatures : mapFeatures,
    gext.G_ext,
    avec.A_vec
  );
  const serie7d = calcSerie7d(bvalFeatures.length > 0 ? bvalFeatures : mapFeatures);

  const regions = transformUsgsFeaturesToRegions(mapFeatures, gext.G_ext, avec.A_vec);
  const criticalCount = regions.filter((z) => z.estado === "Crítico").length;
  const watchCount = regions.filter((z) => z.estado === "En Observación").length;

  // Focal detections from both regional clusters and OmniKernel M>=4.5 grid (30d prospective)
  const focalFromTcds = topZonasTcds.filter((z) => z.focal);
  const focalFromRegions: FocalZoneItem[] = regions
    .filter((z) => z.focal)
    .sort((a, b) => b.mag_max - a.mag_max)
    .map((z) => ({
      name: z.nombre,
      state: z.tcds_state || z.estado,
      score: z.score_tcds,
      psi: z.psi ?? 0,
      mag: z.mag_max,
      count: z.n_eventos,
      lat: z.lat,
      lon: z.lng,
      dist_km: z.dist_km ?? 0,
      focal: true,
      latest_timestamp_utc: z.latest_timestamp_utc,
    }));

  const focalMap = new Map<string, FocalZoneItem>();
  [...focalFromTcds, ...focalFromRegions].forEach((fz) => {
    if (!focalMap.has(fz.name)) focalMap.set(fz.name, fz);
  });

  const estadoGlobal =
    psiResult.estado === "CRÍTICO" || criticalCount > 0
      ? "CRÍTICO"
      : psiResult.estado === "WATCH" || watchCount > 0
      ? "EN OBSERVACIÓN"
      : "OPERACIONAL";

  const formatsFetched: UsgsIngestionInfo["formats_fetched"] = needsGlobal30dRenewal
    ? ["CSV", "QuakeML", "XML", "GeoJSON"]
    : ["GeoJSON"];

  const ingestion: UsgsIngestionInfo = {
    scope_days: OMNIKERNEL_CONFIG.USGS_DIAS_PROSPECTIVA,
    cycle_type: needsGlobal30dRenewal ? "global_30d_triple" : "intraday_30m_cache",
    formats_fetched: formatsFetched,
    counts_30d: active30dBundle?.counts || {
      csv: 0,
      quakeml: 0,
      xml: 0,
      consolidated: all30dFeatures.length,
    },
    counts_intraday_24h: dayFeats.length,
    last_global_30d_utc: active30dBundle
      ? new Date(active30dBundle.fetchedAt).toISOString()
      : now.toISOString(),
    next_global_30d_utc: active30dBundle
      ? new Date(active30dBundle.nextRenewalAt).toISOString()
      : new Date(nowMs + USGS_30D_RENEWAL_MS).toISOString(),
  };

  // Detectar matches entre cálculos prospectivos de base 30d (>24h) y eventos en vivo (<24h)
  const dayWindowCutoffMs = nowMs - 86400000;
  const priorByQuad = new Map<
    string,
    { qlat: number; qlng: number; mags: number[]; deps: number[]; latestMs: number; hist: EventoHistorico[] }
  >();
  all30dFeatures.forEach((f: any) => {
    const t = safeNumber(f?.properties?.time, 0);
    const mag = safeNullableNumber(f?.properties?.mag);
    const coords = f?.geometry?.coordinates;
    if (!t || t >= dayWindowCutoffMs || mag === null || !Array.isArray(coords) || coords.length < 2) return;
    const lat = Number(coords[1]);
    const lon = Number(coords[0]);
    const depth = Math.max(0, safeNumber(coords[2], 10));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const qlat = Math.round(lat / 5) * 5;
    const qlng = Math.round(lon / 5) * 5;
    const qKey = `${qlat},${qlng}`;
    let bucket = priorByQuad.get(qKey);
    if (!bucket) {
      bucket = { qlat, qlng, mags: [], deps: [], latestMs: t, hist: [] };
      priorByQuad.set(qKey, bucket);
    }
    if (t > bucket.latestMs) bucket.latestMs = t;
    bucket.mags.push(mag);
    bucket.deps.push(depth);
    bucket.hist.push({
      id: f.id,
      timestamp: new Date(t).toISOString(),
      magnitud: mag,
      profundidad: depth,
      titulo: f?.properties?.title,
    });
  });

  const prospectiveMatches: ProspectiveLiveMatch[] = [];
  priorByQuad.forEach((bucket, qKey) => {
    const nEv = bucket.mags.length;
    const magMax = Math.max(...bucket.mags);
    const avgDepth = bucket.deps.reduce((a, b) => a + b, 0) / nEv;
    const shallowBonus = avgDepth < 15 && magMax >= 4.5 ? 1.2 : avgDepth < 35 ? 0.5 : 0;
    const swarmBonus = Math.min(1.5, Math.log10(nEv + 1) * 0.9);
    const score = Number(Math.min(10, Math.max(1, magMax * 1.15 + shallowBonus + swarmBonus)).toFixed(1));

    const priorProj = computeProspectiveProjection(
      {
        score_tcds: score,
        mag_max: magMax,
        profundidad_media_km: avgDepth,
        n_eventos: nEv,
        latest_timestamp_utc: new Date(bucket.latestMs).toISOString(),
        historial: bucket.hist.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
        globalB: hmag.b_value,
      },
      nowMs
    );

    const priorMagLow = Math.max(2.5, magMax - 0.5);
    let bestLive: { id: string; place: string; mag: number; t: number; distKm: number } | null = null;

    dayFeats.forEach((lf: any) => {
      const lTime = safeNumber(lf?.properties?.time, 0);
      const lMag = safeNullableNumber(lf?.properties?.mag);
      const lCoords = lf?.geometry?.coordinates;
      if (!lTime || lTime <= bucket.latestMs || lMag === null || !Array.isArray(lCoords) || lCoords.length < 2) return;
      const lLat = Number(lCoords[1]);
      const lLon = Number(lCoords[0]);
      if (!Number.isFinite(lLat) || !Number.isFinite(lLon)) return;

      const lQKey = `${Math.round(lLat / 5) * 5},${Math.round(lLon / 5) * 5}`;
      const distKm = Math.round(haversineKm(lLat, lLon, bucket.qlat, bucket.qlng));
      if (lQKey !== qKey && distKm > 320) return;
      if (lMag < priorMagLow) return;

      const probMs = Date.parse(priorProj.probableIso);
      const windowEndMs = probMs + (priorProj.uncertaintyHours + 24) * 3600000;
      if (lTime > windowEndMs) return;

      if (!bestLive || lMag > bestLive.mag) {
        bestLive = {
          id: String(lf.id || `live_${lTime}`),
          place: extractRegionName(lf?.properties?.place),
          mag: Number(lMag.toFixed(1)),
          t: lTime,
          distKm,
        };
      }
    });

    if (bestLive) {
      const bLive = bestLive as { id: string; place: string; mag: number; t: number; distKm: number };
      const quadLabel = `${Math.abs(bucket.qlat)}°${bucket.qlat >= 0 ? "N" : "S"}, ${Math.abs(bucket.qlng)}°${bucket.qlng >= 0 ? "E" : "W"}`;
      prospectiveMatches.push({
        quadrantKey: qKey,
        quadrantLabel: quadLabel,
        priorAnchorIso: priorProj.anchorIso,
        priorFechaProbable: priorProj.fechaProbable,
        priorMagProyectada: priorProj.magProyectada,
        liveEventId: bLive.id,
        liveRegion: bLive.place,
        liveMag: bLive.mag,
        liveTimestampIso: new Date(bLive.t).toISOString(),
        distKm: bLive.distKm,
      });
    }
  });

  return {
    estado_global: estadoGlobal,
    timestamp_utc: new Date(latestGenerated || nowMs).toISOString(),
    fuente: needsGlobal30dRenewal
      ? `OmniKernel Live (USGS 30d CSV+QuakeML+XML + ${gext.fuente})`
      : `OmniKernel Live (USGS all_day + Caché 30d + ${gext.fuente})`,
    metricas: {
      vft: psiResult.vft,
      b_value: hmag.b_value,
    },
    mapa_global: regions,
    omnikernel: {
      source_mode: "live",
      source_label: "motor_en_vivo",
      estado_tcds: psiResult.estado,
      nivel: psiResult.nivel,
      vft: psiResult.vft,
      psi: psiResult.psi,
      b_value: hmag.b_value,
      gext,
      avec,
      hmag,
      eveto: evetoResult,
      serie_7d: serie7d,
      focal_zonas: Array.from(focalMap.values()),
      top_zonas_tcds: topZonasTcds.slice(0, OMNIKERNEL_CONFIG.TOP_ZONAS),
      prospective_matches: prospectiveMatches,
      ingestion,
      session_id: sessionHash.slice(0, 12),
      config_hash: configHash,
    },
  };
}

export async function fetchOmniKernelFirebase(): Promise<TectonicData> {
  const now = new Date();
  const [raw, configHash, sessionHash] = await Promise.all([
    fetchJsonWithTimeout(OMNIKERNEL_CONFIG.FIREBASE_URL, 10000),
    getConfigHash(),
    sha256Hex(`${now.toISOString()}_GeoSigma_TCDS_Unified`),
  ]);

  if (!raw || typeof raw !== "object") {
    throw new Error("No se pudo obtener datos del backend Firebase remoto");
  }

  const metricas = raw.metricas || {};
  const ev = raw.eveto || {};
  const mapaRaw = Array.isArray(raw.mapa_global) ? raw.mapa_global : [];
  const focalRaw = Array.isArray(raw.zona_focal_tcds?.zonas_detectadas)
    ? raw.zona_focal_tcds.zonas_detectadas
    : [];

  const estadoRaw = String(raw.estado_global || "OPERACIONAL");
  const upper = estadoRaw.toUpperCase();
  const estadoTcds: "OPERACIONAL" | "WATCH" | "CRÍTICO" = upper.includes("CRIT")
    ? "CRÍTICO"
    : upper.includes("WATCH") || upper.includes("OBSERV")
    ? "WATCH"
    : "OPERACIONAL";
  const nivel: 1 | 2 | 3 = estadoTcds === "CRÍTICO" ? 3 : estadoTcds === "WATCH" ? 2 : 1;

  const vft = safeNumber(metricas.vft, 0);
  const bValue = safeNumber(metricas.b_value, 1.0);
  const gextVal = safeNumber(metricas.g_ext, 0);
  const avecVal = safeNumber(metricas.a_vec, 0);
  const psiVal = safeNumber(metricas.psi, 0);

  const regions: Region[] = mapaRaw.map((z: any) => {
    const rawState = String(z.estado || z.state || "NORMAL").toUpperCase();
    const score = safeNumber(z.score_tcds ?? z.score, 1.0);
    const mag = safeNumber(z.mag_max ?? z.mag, 0);
    const estado: Region["estado"] =
      rawState.includes("CRIT") || rawState.includes("NUCLEA") || mag >= 6.0 || score >= 8.0
        ? "Crítico"
        : rawState.includes("WATCH") || rawState.includes("DISIP") || rawState.includes("OBSERV") || score >= 5.5
        ? "En Observación"
        : "Normal";
    const tcds_state: Region["tcds_state"] = rawState.includes("NUCLEA")
      ? "NUCLEACIÓN"
      : rawState.includes("DISIP")
      ? "DISIPACIÓN"
      : "NORMAL";
    const lat = safeNullableNumber(z.lat);
    const lng = safeNullableNumber(z.lon ?? z.lng);

    return {
      nombre: String(z.nombre || z.name || "Zona"),
      estado,
      tcds_state,
      score_tcds: Number(score.toFixed(1)),
      psi: safeNumber(z.psi, 0),
      mag_max: Number(mag.toFixed(1)),
      profundidad_media_km: safeNumber(z.profundidad_media_km ?? z.depth, 10),
      n_eventos: Math.max(1, Math.round(safeNumber(z.eventos ?? z.n_eventos ?? z.count, 1))),
      lat: lat ?? undefined,
      lng: lng ?? undefined,
      focal: Boolean(z.focal),
      dist_km: safeNumber(z.dist_km, 0),
    };
  });

  regions.sort((a, b) => a.score_tcds - b.score_tcds);

  const topZonasTcds: FocalZoneItem[] = mapaRaw.map((z: any) => ({
    name: String(z.nombre || z.name || "Zona"),
    state: String(z.estado || z.state || "NORMAL"),
    score: safeNumber(z.score_tcds ?? z.score, 0),
    psi: safeNumber(z.psi, 0),
    mag: safeNumber(z.mag_max ?? z.mag, 0),
    count: Math.round(safeNumber(z.eventos ?? z.count, 0)),
    lat: safeNullableNumber(z.lat) ?? undefined,
    lon: safeNullableNumber(z.lon ?? z.lng) ?? undefined,
    dist_km: safeNumber(z.dist_km, 0),
    focal: Boolean(z.focal),
  }));

  const focalZonas: FocalZoneItem[] = focalRaw.map((z: any) => ({
    name: String(z.nombre || z.name || "Zona focal"),
    state: String(z.estado || z.state || "WATCH"),
    score: safeNumber(z.score_tcds ?? z.score, 0),
    psi: safeNumber(z.psi, 0),
    mag: safeNumber(z.mag_max ?? z.mag, 0),
    count: Math.round(safeNumber(z.eventos ?? z.count, 0)),
    dist_km: safeNumber(z.dist_km, 0),
    focal: true,
  }));

  const serieRaw = Array.isArray(raw.serie_7d) ? raw.serie_7d : [];
  let serie7d: Serie7dPoint[] = serieRaw.map((s: any) => ({
    date: String(s.fecha || s.date || ""),
    vft: safeNumber(s.vft, 0),
    b: safeNumber(s.b_value ?? s.b, 1.0),
    ICG: safeNumber(s.icg ?? s.ICG, 1.0),
    n: Math.round(safeNumber(s.n_eventos ?? s.n, 0)),
  }));

  if (serie7d.length === 0) {
    serie7d = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(now.getTime() - (6 - idx) * 86400000);
      return {
        date: d.toISOString().slice(0, 10),
        vft,
        b: bValue,
        ICG: 1.0,
        n: 0,
      };
    });
  }

  return {
    estado_global:
      estadoTcds === "CRÍTICO"
        ? "CRÍTICO"
        : estadoTcds === "WATCH"
        ? "EN OBSERVACIÓN"
        : "OPERACIONAL",
    timestamp_utc: String(raw.timestamp_utc || now.toISOString()),
    fuente: "Firebase Remoto (OmniKernel RTDB)",
    metricas: {
      vft,
      b_value: bValue,
    },
    mapa_global: regions,
    omnikernel: {
      source_mode: "firebase",
      source_label: "firebase_remoto",
      estado_tcds: estadoTcds,
      nivel,
      vft,
      psi: psiVal,
      b_value: bValue,
      gext: {
        G_ext: gextVal,
        Kp: safeNullableNumber(raw.kp),
        Dst: safeNullableNumber(raw.dst),
        P_sw: safeNullableNumber(raw.p_sw),
        fuente: "Firebase",
      },
      avec: {
        A_vec: avecVal,
        fase_deg: safeNumber(metricas.fase_deg, 0),
        es_syzygy: Boolean(metricas.syzygy),
        sf: 0,
        sd: safeNumber(metricas.dist_lunar, 0),
        ss: safeNumber(metricas.factor_solar, 0),
      },
      hmag: {
        b_value: bValue,
        H_mag: safeNumber(metricas.h_mag, 0.5),
        ICG: safeNumber(metricas.icg, 1.0),
        n: Math.round(safeNumber(metricas.n_eventos, 0)),
        conf: "remota",
      },
      eveto: {
        ok: Boolean(ev.veredicto_aprobado),
        dH: safeNumber(ev.delta_h, 0),
        H: safeNumber(ev.h_actual, 0),
        pen: Array.isArray(ev.penalizaciones) ? ev.penalizaciones : [],
        bon: Array.isArray(ev.bonificaciones) ? ev.bonificaciones : [],
      },
      serie_7d: serie7d,
      focal_zonas: focalZonas.length > 0 ? focalZonas : topZonasTcds.filter((z) => z.focal),
      top_zonas_tcds: topZonasTcds,
      session_id: sessionHash.slice(0, 12),
      config_hash: configHash,
    },
  };
}
