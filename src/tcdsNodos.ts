// =====================================================================
// src/tcdsNodos.ts — Capa Superior de Cotejo Prospectivo Transversal por Nodo
// Contraste Teórico-Numérico de Un Solo Tiro (n → n + 1 y G → G + 1)
//
// NO modifica ni interfiere con src/tcdsZonas.ts.
// Opera corte por corte en cada refresh de USGS:
//   Acto 1: Juzga de un solo tiro los pronósticos sellados en el corte previo
//           contra los nuevos nodos reales ingresados (o cadencias vencidas).
//   Acto 2: Recalcula transversalmente estado LBCU (Q, Σ, τC, ΔτC, φ_norm) por nodo.
//   Acto 3: Sella con SHA-256 el nuevo Veredicto Global de la serie temporal y
//           los nuevos tiros nodales activos que esperan el siguiente refresh.
// =====================================================================

import {
  TCDS_CONST,
  REGLA,
  UsgsEvent,
  celda5Grados,
  consolidarEventosUnicos,
  normalizarLon180,
  sha256Sync,
} from './tcdsZonas';

const PHI_CUBO = 2 * TCDS_CONST.PHI + 1; // φ³ = 1 / α_puro = 4.23606797749979

export interface TiroNodalSellado {
  claveTiro: string;
  claveCelda: string;
  zona: string;
  corteSelloMs: number;
  nodoAnclaOrden: number;
  nodoAnclaId: string;
  nodoAnclaTms: number;
  nodoAnclaMag: number;
  nodoAnclaPlace: string;
  qAncla: number;
  sigmaAncla: number;
  tauCAncla: number;
  deltaTauCAncla: number;
  phiNormAncla: number;
  enCompresionAcelerada: boolean;
  tLimiteCadenciaMs: number | null;
  sigmaProj: number;
  tolSigma: number;
  magProj: number;
  tolMag: number;
  latProj: number;
  lonProj: number;
  radioGrados: number;
  sha256Tiro: string;
}

export type MotivoResolucionNodal =
  | 'VALIDADO_3_DE_3'
  | 'DESVIO_MAGNITUD'
  | 'DESVIO_ESPACIAL'
  | 'DESVIO_SIGMA'
  | 'CADENCIA_VENCIDA'
  | 'DESVIO_MULTIPLE';

export interface ResolucionTiroNodal {
  claveTiro: string;
  claveCelda: string;
  zona: string;
  cicloRefreshResolucion: number;
  tResolucionMs: number;
  tResolucionUtc: string;
  resultado: 'MATCH_UN_TIRO' | 'FALSO_POSITIVO_UN_TIRO';
  motivo: MotivoResolucionNodal;
  sha256TiroPrevio: string;
  proyeccionEvaluada: {
    sigmaProj: number;
    tolSigma: number;
    magProj: number;
    tolMag: number;
    latProj: number;
    lonProj: number;
    radioGrados: number;
    tLimiteCadenciaMs: number | null;
  };
  realidadObservada: {
    id: string;
    tMs: number;
    mag: number;
    lat: number;
    lon: number;
    sigmaReal: number;
    place: string;
  } | null;
  erroresAbsolutos: {
    errSigma: number | null;
    errMag: number | null;
    errGradosChebyshev: number | null;
  };
  certezaTiro: number | null;
  sha256Resolucion: string;
}

export interface TiroGlobalSerieSellado {
  corteSelloMs: number;
  totalNodosSerie: number;
  ultimoEventoId: string;
  ultimoEventoTms: number;
  ultimoEventoMag: number;
  sigmaGlobal: number;
  tauCGlobal: number;
  deltaTauCGlobal: number;
  sSigmaGlobalResiduo: number;
  sigmaGlobalProj: number;
  tolSigmaGlobal: number;
  magGlobalProj: number;
  tolMagGlobal: number;
  sha256SerieGlobal: string;
}

export interface ResolucionTiroGlobal {
  cicloRefresh: number;
  tResolucionMs: number;
  resultado: 'VALIDADO_UN_TIRO' | 'REFUTADO_UN_TIRO';
  sha256SeriePrevia: string;
  magProj: number;
  tolMag: number;
  magReal: number;
  sigmaProj: number;
  tolSigma: number;
  sigmaReal: number;
  eventoRealId: string;
  eventoRealPlace: string;
  sha256ResolucionGlobal: string;
}

export interface VeredictoTransversalSerie {
  cicloRefresh: number;
  corteMs: number;
  corteUtc: string;
  fronteraHistoricaMs: number;
  nodosUnicosEvaluados: number;
  celdasConTiroActivo: number;
  tiroGlobalActual: TiroGlobalSerieSellado | null;
  ultimaResolucionGlobal: ResolucionTiroGlobal | null;
  conteoAcumuladoEnVivo: {
    tirosGlobalesEvaluados: number;
    tirosGlobalesValidados: number;
    tirosGlobalesRefutados: number;
    tirosNodalesEvaluados: number;
    matchesUnTiro: number;
    falsosPositivosUnTiro: number;
    fpPorDesvioNumerico: number;
    fpPorCadenciaVencida: number;
    tasaValidacionNodalPct: number | null;
    certezaMediaMatchesPct: number | null;
  };
  cambiosUltimoRefresh: {
    nuevosMatchesUnTiro: number;
    nuevosFalsosPositivosUnTiro: number;
    resultadoTiroGlobal: 'SIN_EVENTO_NUEVO' | 'VALIDADO_UN_TIRO' | 'REFUTADO_UN_TIRO';
  };
  sha256VeredictoPrevio: string | null;
  sha256VeredictoTransversal: string;
}

export interface EstadoPersistenciaNodosTCDS {
  version: 1;
  inicioMonitoreoMs: number;
  cicloRefresh: number;
  tiroGlobalActivo: TiroGlobalSerieSellado | null;
  ultimaResolucionGlobal: ResolucionTiroGlobal | null;
  tirosGlobalesValidados: number;
  tirosGlobalesRefutados: number;
  tirosActivosPorCelda: Record<string, TiroNodalSellado>;
  clavesTirosCerrados: string[];
  matchesAcumulados: number;
  fpDesvioAcumulados: number;
  fpCadenciaAcumulados: number;
  sumaCertezasMatches: number;
  historialResoluciones: ResolucionTiroNodal[];
  ultimoVeredicto: VeredictoTransversalSerie | null;
}

export interface ResultadoCotejoNodos {
  estado: EstadoPersistenciaNodosTCDS;
  veredicto: VeredictoTransversalSerie;
  tirosActivos: TiroNodalSellado[];
  historialResoluciones: ResolucionTiroNodal[];
}

interface NodoCalculadoInterno extends UsgsEvent {
  orden: number;
  qNodal: number;
  sigma: number | null;
  tauC: number | null;
  deltaTauC: number | null;
  phiNorm: number | null;
}

function deltaLonMin(lonA: number, lonB: number): number {
  const d = Math.abs(normalizarLon180(lonA) - normalizarLon180(lonB));
  return d > 180 ? 360 - d : d;
}

function sigmaDeMapa(acc: Map<number, number>, total: number): number | null {
  const V = acc.size;
  if (V <= 1) return null;
  let h = 0;
  acc.forEach((c) => {
    const p = c / total;
    h -= p * Math.log(p);
  });
  return 1 - h / Math.log(V);
}

function calcularCadenaDiscreta(evsOrdenados: UsgsEvent[]): NodoCalculadoInterno[] {
  if (evsOrdenados.length === 0) return [];
  const acc = new Map<number, number>();
  let total = 0;
  let magTecho = REGLA.MAG_LIBERACION;
  for (const e of evsOrdenados) if (e.mag > magTecho) magTecho = e.mag;

  let sPrev: number | null = null;
  let tauPrev: number | null = null;
  const salida: NodoCalculadoInterno[] = [];

  for (const e of evsOrdenados) {
    const kMag = Math.round(e.mag / REGLA.PASO_MAG);
    acc.set(kMag, (acc.get(kMag) || 0) + 1);
    total++;
    const qNodal = Math.min(1, Math.max(0, e.mag / magTecho));
    const s = sigmaDeMapa(acc, total);
    const tau = s !== null && sPrev !== null ? s - sPrev : null;
    const dTau = tau !== null && tauPrev !== null ? tau - tauPrev : null;
    const phiNorm = s !== null && tau !== null ? qNodal * s * Math.abs(tau) : null;

    salida.push({
      ...e,
      orden: total,
      qNodal,
      sigma: s,
      tauC: tau,
      deltaTauC: dTau,
      phiNorm,
    });
    sPrev = s;
    if (tau !== null) tauPrev = tau;
  }
  return salida;
}

function sellarTiroGlobalSerie(cadenaGlobal: NodoCalculadoInterno[], corteMs: number): TiroGlobalSerieSellado | null {
  if (cadenaGlobal.length < 4) return null;
  const n1 = cadenaGlobal[cadenaGlobal.length - 3];
  const n2 = cadenaGlobal[cadenaGlobal.length - 2];
  const n3 = cadenaGlobal[cadenaGlobal.length - 1];
  if (
    n1.sigma === null ||
    n2.sigma === null ||
    n3.sigma === null ||
    n3.tauC === null ||
    n3.deltaTauC === null
  ) {
    return null;
  }

  const tauHat = Math.max(-1, Math.min(1, n3.tauC + TCDS_CONST.Q_EQ * n3.deltaTauC));
  const sigmaProj = Math.max(0, Math.min(1, n3.sigma + tauHat));
  const tolSigma = Math.max(TCDS_CONST.LI_0, Math.abs(tauHat) + TCDS_CONST.LI_0);

  const pesos = [n1, n2, n3].map((x) =>
    Math.max(1e-6, x.qNodal * Math.max(TCDS_CONST.LI_0, x.sigma ?? TCDS_CONST.LI_0))
  );
  const sp = pesos[0] + pesos[1] + pesos[2];
  const mBar = (n1.mag * pesos[0] + n2.mag * pesos[1] + n3.mag * pesos[2]) / sp;
  const deltaH = Math.abs(n3.sigma - n1.sigma);
  const signo = tauHat >= 0 ? 1 : -1;
  const magProj = Math.max(0, mBar + signo * deltaH * TCDS_CONST.RAIZ_PHI);
  const dispM = Math.max(Math.abs(n1.mag - mBar), Math.abs(n2.mag - mBar), Math.abs(n3.mag - mBar));
  const tolMag = Math.max(TCDS_CONST.ALPHA_PURO * TCDS_CONST.RAIZ_PHI, dispM + TCDS_CONST.ALPHA_PURO);

  let sSigmaGlobalResiduo = 0;
  for (const x of [n1, n2, n3]) {
    const qs = Math.max(1e-6, x.qNodal * Math.max(TCDS_CONST.LI_0, x.sigma ?? TCDS_CONST.LI_0));
    const kN = TCDS_CONST.PHI / qs;
    sSigmaGlobalResiduo += Math.abs(qs - TCDS_CONST.PHI / kN);
  }

  const cuerpo = {
    corteSelloMs: corteMs,
    totalNodosSerie: n3.orden,
    ultimoEventoId: n3.id,
    ultimoEventoTms: n3.tMs,
    ultimoEventoMag: Number(n3.mag.toFixed(3)),
    sigmaGlobal: Number(n3.sigma.toFixed(6)),
    tauCGlobal: Number(n3.tauC.toFixed(6)),
    deltaTauCGlobal: Number(n3.deltaTauC.toFixed(6)),
    sSigmaGlobalResiduo: Number(sSigmaGlobalResiduo.toFixed(16)),
    sigmaGlobalProj: Number(sigmaProj.toFixed(6)),
    tolSigmaGlobal: Number(tolSigma.toFixed(6)),
    magGlobalProj: Number(magProj.toFixed(3)),
    tolMagGlobal: Number(tolMag.toFixed(3)),
  };

  return {
    ...cuerpo,
    sha256SerieGlobal: sha256Sync(JSON.stringify(cuerpo)),
  };
}

function sellarTiroNodalCelda(
  claveCelda: string,
  nombreZona: string,
  limites: { latMin: number; latMax: number; lonMin: number; lonMax: number },
  cadenaCelda: NodoCalculadoInterno[],
  corteMs: number
): TiroNodalSellado | null {
  if (cadenaCelda.length < 4) return null;
  const n0 = cadenaCelda[cadenaCelda.length - 4];
  const n1 = cadenaCelda[cadenaCelda.length - 3];
  const n2 = cadenaCelda[cadenaCelda.length - 2];
  const n3 = cadenaCelda[cadenaCelda.length - 1];

  if (
    n1.sigma === null ||
    n2.sigma === null ||
    n3.sigma === null ||
    n3.tauC === null ||
    n3.deltaTauC === null ||
    n3.phiNorm === null
  ) {
    return null;
  }

  // Principio de convergencia cronológico-causal: si φ_norm = 0, no hay transición activa -> silencio
  if (n3.phiNorm <= 0) return null;

  const tauHat = Math.max(-1, Math.min(1, n3.tauC + TCDS_CONST.Q_EQ * n3.deltaTauC));
  const sigmaProj = Math.max(0, Math.min(1, n3.sigma + tauHat));
  const tolSigma = Math.max(TCDS_CONST.LI_0, Math.abs(tauHat) + TCDS_CONST.LI_0);

  const pesos = [n1, n2, n3].map((x) =>
    Math.max(1e-6, x.qNodal * Math.max(TCDS_CONST.LI_0, x.sigma ?? TCDS_CONST.LI_0))
  );
  const sp = pesos[0] + pesos[1] + pesos[2];
  const mBar = (n1.mag * pesos[0] + n2.mag * pesos[1] + n3.mag * pesos[2]) / sp;
  const deltaH = Math.abs(n3.sigma - n1.sigma);
  const signo = tauHat >= 0 ? 1 : -1;
  const magProj = Math.max(0, mBar + signo * deltaH * TCDS_CONST.RAIZ_PHI);
  const dispM = Math.max(Math.abs(n1.mag - mBar), Math.abs(n2.mag - mBar), Math.abs(n3.mag - mBar));
  const tolMag = Math.max(TCDS_CONST.ALPHA_PURO * TCDS_CONST.RAIZ_PHI, dispM + TCDS_CONST.ALPHA_PURO);

  const latBar = (n1.lat * pesos[0] + n2.lat * pesos[1] + n3.lat * pesos[2]) / sp;
  const lonRef = n1.lon;
  const dLon2 = ((n2.lon - lonRef + 540) % 360) - 180;
  const dLon3 = ((n3.lon - lonRef + 540) % 360) - 180;
  const lonBar = normalizarLon180(lonRef + (dLon2 * pesos[1] + dLon3 * pesos[2]) / sp);

  const derivaLat = (n3.lat - n1.lat) / 2;
  const derivaLon = dLon3 / 2;
  const latProj = Math.max(limites.latMin, Math.min(limites.latMax, latBar + derivaLat * TCDS_CONST.Q_EQ));
  const lonProj = normalizarLon180(lonBar + derivaLon * TCDS_CONST.Q_EQ);

  const dispPos = Math.max(
    ...[n1, n2, n3].map((x) => Math.max(Math.abs(x.lat - latBar), deltaLonMin(x.lon, lonBar)))
  );
  const radioGrados = Math.min(2.5, Math.max(0.5, dispPos + TCDS_CONST.Q_EQ * 2.5));

  const dtConvMs = Math.max(60_000, (n3.tMs - n0.tMs) / 3);
  const enCompresionAcelerada = n3.tauC >= TCDS_CONST.LI_0 && n3.deltaTauC >= 0;
  const tLimiteRaw = enCompresionAcelerada ? Math.round(n3.tMs + PHI_CUBO * dtConvMs) : null;

  // Blindaje prospectivo honesto: no se emite un tiro con plazo de cadencia ya vencido en el pasado
  if (tLimiteRaw !== null && tLimiteRaw <= corteMs) {
    return null;
  }

  const claveTiro = `${claveCelda}|${n3.id}|${n3.tMs}`;
  const cuerpo = {
    claveTiro,
    claveCelda,
    corteSelloMs: corteMs,
    nodoAnclaOrden: n3.orden,
    nodoAnclaId: n3.id,
    nodoAnclaTms: n3.tMs,
    tLimiteCadenciaMs: tLimiteRaw,
    sigmaProj: Number(sigmaProj.toFixed(6)),
    tolSigma: Number(tolSigma.toFixed(6)),
    magProj: Number(magProj.toFixed(3)),
    tolMag: Number(tolMag.toFixed(3)),
    latProj: Number(latProj.toFixed(5)),
    lonProj: Number(lonProj.toFixed(5)),
    radioGrados: Number(radioGrados.toFixed(4)),
  };

  return {
    ...cuerpo,
    zona: nombreZona,
    nodoAnclaMag: Number(n3.mag.toFixed(2)),
    nodoAnclaPlace: n3.place,
    qAncla: Number(n3.qNodal.toFixed(4)),
    sigmaAncla: Number(n3.sigma.toFixed(6)),
    tauCAncla: Number(n3.tauC.toFixed(6)),
    deltaTauCAncla: Number(n3.deltaTauC.toFixed(6)),
    phiNormAncla: Number(n3.phiNorm.toFixed(6)),
    enCompresionAcelerada,
    sha256Tiro: sha256Sync(JSON.stringify(cuerpo)),
  };
}

export function estadoInicialNodosTCDS(nowMs = Date.now()): EstadoPersistenciaNodosTCDS {
  return {
    version: 1,
    inicioMonitoreoMs: nowMs,
    cicloRefresh: 0,
    tiroGlobalActivo: null,
    ultimaResolucionGlobal: null,
    tirosGlobalesValidados: 0,
    tirosGlobalesRefutados: 0,
    tirosActivosPorCelda: {},
    clavesTirosCerrados: [],
    matchesAcumulados: 0,
    fpDesvioAcumulados: 0,
    fpCadenciaAcumulados: 0,
    sumaCertezasMatches: 0,
    historialResoluciones: [],
    ultimoVeredicto: null,
  };
}

/**
 * Ejecuta el ciclo completo de un refresh:
 * 1) Juzga de un solo tiro las predicciones selladas en el refresh previo.
 * 2) Recalcula por nodo toda la ventana móvil actual.
 * 3) Sella el nuevo Veredicto Transversal Global y los nuevos tiros activos para el siguiente refresh.
 */
export function procesarRefreshCotejoNodos(
  estadoPrevio: EstadoPersistenciaNodosTCDS | null,
  eventosEntrada: UsgsEvent[],
  nowMs = Date.now()
): ResultadoCotejoNodos {
  const base = estadoPrevio && estadoPrevio.version === 1 ? estadoPrevio : estadoInicialNodosTCDS(nowMs);
  const fronteraHistoricaMs = nowMs - REGLA.REGISTRO_DIAS * 86400000;
  const eventos = consolidarEventosUnicos(
    eventosEntrada.filter((e) => e.tMs >= fronteraHistoricaMs && e.tMs <= nowMs)
  );

  // Si no hay eventos cargados (error de red), se conserva intacto el estado sellado previo
  if (eventos.length === 0 && base.ultimoVeredicto) {
    return {
      estado: base,
      veredicto: base.ultimoVeredicto,
      tirosActivos: Object.values(base.tirosActivosPorCelda),
      historialResoluciones: base.historialResoluciones,
    };
  }

  const ultimoTmsActual = eventos.length > 0 ? eventos[eventos.length - 1].tMs : 0;
  const cadenaGlobal = calcularCadenaDiscreta(eventos);

  const porCelda = new Map<
    string,
    { meta: ReturnType<typeof celda5Grados>; nombre: string; evs: UsgsEvent[] }
  >();
  for (const e of eventos) {
    const meta = celda5Grados(e.lat, e.lon);
    const nombre = `${meta.latMin}°…${meta.latMax}° lat · ${meta.lonMin}°…${meta.lonMax}° lon`;
    const b = porCelda.get(meta.clave);
    if (b) b.evs.push(e);
    else porCelda.set(meta.clave, { meta, nombre, evs: [e] });
  }

  const cadenasPorCelda = new Map<
    string,
    { meta: ReturnType<typeof celda5Grados>; nombre: string; cadena: NodoCalculadoInterno[] }
  >();
  porCelda.forEach((val, clave) => {
    cadenasPorCelda.set(clave, {
      meta: val.meta,
      nombre: val.nombre,
      cadena: calcularCadenaDiscreta(val.evs),
    });
  });

  // Copia mutable limpia del estado
  const tirosActivos: Record<string, TiroNodalSellado> = { ...base.tirosActivosPorCelda };
  const cerradosSet = new Set<string>(base.clavesTirosCerrados);
  let matchesAcumulados = base.matchesAcumulados;
  let fpDesvioAcumulados = base.fpDesvioAcumulados;
  let fpCadenciaAcumulados = base.fpCadenciaAcumulados;
  let sumaCertezasMatches = base.sumaCertezasMatches;
  let tirosGlobalesValidados = base.tirosGlobalesValidados;
  let tirosGlobalesRefutados = base.tirosGlobalesRefutados;
  let ultimaResolucionGlobal = base.ultimaResolucionGlobal;
  const nuevasResoluciones: ResolucionTiroNodal[] = [];
  let nuevosMatchesUnTiro = 0;
  let nuevosFalsosPositivosUnTiro = 0;
  let resultadoTiroGlobal: 'SIN_EVENTO_NUEVO' | 'VALIDADO_UN_TIRO' | 'REFUTADO_UN_TIRO' = 'SIN_EVENTO_NUEVO';

  const proximoCiclo = base.cicloRefresh + 1;

  // ===================================================================
  // ACTO 1A: Cotejo de Un Solo Tiro de la Serie Global (G → G + 1)
  // ===================================================================
  let tiroGlobalActivo = base.tiroGlobalActivo;
  if (tiroGlobalActivo) {
    const idxNuevoG = cadenaGlobal.findIndex((n) => n.tMs > tiroGlobalActivo!.ultimoEventoTms);
    if (idxNuevoG >= 0) {
      const nRealG = cadenaGlobal[idxNuevoG];
      const sigmaRealG = nRealG.sigma ?? 0;
      const okSigmaG = Math.abs(sigmaRealG - tiroGlobalActivo.sigmaGlobalProj) <= tiroGlobalActivo.tolSigmaGlobal;
      const okMagG = Math.abs(nRealG.mag - tiroGlobalActivo.magGlobalProj) <= tiroGlobalActivo.tolMagGlobal;
      const validado = okSigmaG && okMagG;
      resultadoTiroGlobal = validado ? 'VALIDADO_UN_TIRO' : 'REFUTADO_UN_TIRO';
      if (validado) tirosGlobalesValidados++;
      else tirosGlobalesRefutados++;

      const cuerpoResG = {
        cicloRefresh: proximoCiclo,
        tResolucionMs: nRealG.tMs,
        resultado: resultadoTiroGlobal,
        sha256SeriePrevia: tiroGlobalActivo.sha256SerieGlobal,
        magProj: tiroGlobalActivo.magGlobalProj,
        tolMag: tiroGlobalActivo.tolMagGlobal,
        magReal: Number(nRealG.mag.toFixed(3)),
        sigmaProj: tiroGlobalActivo.sigmaGlobalProj,
        tolSigma: tiroGlobalActivo.tolSigmaGlobal,
        sigmaReal: Number(sigmaRealG.toFixed(6)),
        eventoRealId: nRealG.id,
        eventoRealPlace: nRealG.place,
      };
      ultimaResolucionGlobal = {
        ...cuerpoResG,
        sha256ResolucionGlobal: sha256Sync(JSON.stringify(cuerpoResG)),
      };
      tiroGlobalActivo = null;
    }
  }

  // ===================================================================
  // ACTO 1B: Cotejo de Un Solo Tiro por Nodo Regional (m_Z → m_Z + 1)
  // ===================================================================
  for (const claveCelda of Object.keys(tirosActivos)) {
    const tiro = tirosActivos[claveCelda];
    // Poda de tiros cuyo nodo ancla quedó atrás de la frontera deslizante de 90 d
    if (tiro.nodoAnclaTms < fronteraHistoricaMs) {
      delete tirosActivos[claveCelda];
      continue;
    }

    const infoCelda = cadenasPorCelda.get(claveCelda);
    const cadena = infoCelda?.cadena ?? [];
    const primerNuevo = cadena.find((n) => n.tMs > tiro.nodoAnclaTms);

    if (primerNuevo) {
      const sigmaReal = primerNuevo.sigma ?? 0;
      const errSigma = Math.abs(sigmaReal - tiro.sigmaProj);
      const errMag = Math.abs(primerNuevo.mag - tiro.magProj);
      const errPos = Math.max(
        Math.abs(primerNuevo.lat - tiro.latProj),
        deltaLonMin(primerNuevo.lon, tiro.lonProj)
      );

      const okTiempo = tiro.tLimiteCadenciaMs === null || primerNuevo.tMs <= tiro.tLimiteCadenciaMs;
      const okSigma = errSigma <= tiro.tolSigma;
      const okMag = errMag <= tiro.tolMag;
      const okPos = errPos <= tiro.radioGrados;
      const esMatch = okTiempo && okSigma && okMag && okPos;

      let motivo: MotivoResolucionNodal = 'VALIDADO_3_DE_3';
      if (!esMatch) {
        if (!okTiempo) motivo = 'CADENCIA_VENCIDA';
        else {
          const fallos = [!okMag, !okPos, !okSigma].filter(Boolean).length;
          if (fallos > 1) motivo = 'DESVIO_MULTIPLE';
          else if (!okMag) motivo = 'DESVIO_MAGNITUD';
          else if (!okPos) motivo = 'DESVIO_ESPACIAL';
          else motivo = 'DESVIO_SIGMA';
        }
      }

      let certezaTiro: number | null = null;
      if (esMatch) {
        const cEsp = Math.max(0, 1 - errPos / tiro.radioGrados);
        const cMag = Math.max(0, 1 - errMag / tiro.tolMag);
        const cSig = Math.max(0, 1 - errSigma / tiro.tolSigma);
        certezaTiro = Number(Math.cbrt(cEsp * cMag * cSig).toFixed(4));
        matchesAcumulados++;
        nuevosMatchesUnTiro++;
        sumaCertezasMatches += certezaTiro;
      } else {
        if (!okTiempo) fpCadenciaAcumulados++;
        else fpDesvioAcumulados++;
        nuevosFalsosPositivosUnTiro++;
      }

      const proyeccionEvaluada = {
        sigmaProj: tiro.sigmaProj,
        tolSigma: tiro.tolSigma,
        magProj: tiro.magProj,
        tolMag: tiro.tolMag,
        latProj: tiro.latProj,
        lonProj: tiro.lonProj,
        radioGrados: tiro.radioGrados,
        tLimiteCadenciaMs: tiro.tLimiteCadenciaMs,
      };
      const realidadObservada = {
        id: primerNuevo.id,
        tMs: primerNuevo.tMs,
        mag: Number(primerNuevo.mag.toFixed(3)),
        lat: Number(primerNuevo.lat.toFixed(5)),
        lon: Number(primerNuevo.lon.toFixed(5)),
        sigmaReal: Number(sigmaReal.toFixed(6)),
        place: primerNuevo.place,
      };
      const erroresAbsolutos = {
        errSigma: Number(errSigma.toFixed(6)),
        errMag: Number(errMag.toFixed(3)),
        errGradosChebyshev: Number(errPos.toFixed(4)),
      };
      const resultado = esMatch ? ('MATCH_UN_TIRO' as const) : ('FALSO_POSITIVO_UN_TIRO' as const);
      const cuerpoRes = {
        claveTiro: tiro.claveTiro,
        claveCelda,
        cicloRefreshResolucion: proximoCiclo,
        tResolucionMs: primerNuevo.tMs,
        resultado,
        motivo,
        sha256TiroPrevio: tiro.sha256Tiro,
        proyeccionEvaluada,
        realidadObservada,
        erroresAbsolutos,
        certezaTiro,
      };

      nuevasResoluciones.push({
        ...cuerpoRes,
        zona: tiro.zona,
        tResolucionUtc: new Date(primerNuevo.tMs).toISOString(),
        sha256Resolucion: sha256Sync(JSON.stringify(cuerpoRes)),
      });

      cerradosSet.add(tiro.claveTiro);
      delete tirosActivos[claveCelda];
    } else if (tiro.tLimiteCadenciaMs !== null && nowMs > tiro.tLimiteCadenciaMs) {
      // Venció la cadencia obligatoria sin que llegara el nodo m+1 -> Falso Positivo de un tiro
      fpCadenciaAcumulados++;
      nuevosFalsosPositivosUnTiro++;

      const proyeccionEvaluada = {
        sigmaProj: tiro.sigmaProj,
        tolSigma: tiro.tolSigma,
        magProj: tiro.magProj,
        tolMag: tiro.tolMag,
        latProj: tiro.latProj,
        lonProj: tiro.lonProj,
        radioGrados: tiro.radioGrados,
        tLimiteCadenciaMs: tiro.tLimiteCadenciaMs,
      };
      const resultado = 'FALSO_POSITIVO_UN_TIRO' as const;
      const motivo: MotivoResolucionNodal = 'CADENCIA_VENCIDA';
      const cuerpoRes = {
        claveTiro: tiro.claveTiro,
        claveCelda,
        cicloRefreshResolucion: proximoCiclo,
        tResolucionMs: tiro.tLimiteCadenciaMs,
        resultado,
        motivo,
        sha256TiroPrevio: tiro.sha256Tiro,
        proyeccionEvaluada,
        realidadObservada: null,
        erroresAbsolutos: { errSigma: null, errMag: null, errGradosChebyshev: null },
        certezaTiro: null,
      };

      nuevasResoluciones.push({
        ...cuerpoRes,
        zona: tiro.zona,
        tResolucionUtc: new Date(tiro.tLimiteCadenciaMs).toISOString(),
        sha256Resolucion: sha256Sync(JSON.stringify(cuerpoRes)),
      });

      cerradosSet.add(tiro.claveTiro);
      delete tirosActivos[claveCelda];
    }
  }

  // ===================================================================
  // ACTO 2: Recálculo en el nuevo presente y sellado de nuevos tiros
  // ===================================================================
  let nuevosTirosEmitidos = 0;
  if (!tiroGlobalActivo) {
    tiroGlobalActivo = sellarTiroGlobalSerie(cadenaGlobal, nowMs);
  }

  cadenasPorCelda.forEach(({ meta, nombre, cadena }, claveCelda) => {
    if (tirosActivos[claveCelda]) return; // Sigue esperando su único tiro pendiente
    const nuevoTiro = sellarTiroNodalCelda(claveCelda, nombre, meta, cadena, nowMs);
    if (nuevoTiro && !cerradosSet.has(nuevoTiro.claveTiro)) {
      tirosActivos[claveCelda] = nuevoTiro;
      nuevosTirosEmitidos++;
    }
  });

  // ¿Hubo actividad real en este refresh (primer arranque, nuevo evento USGS, resoluciones o nuevos tiros)?
  const huboCambioReal =
    base.cicloRefresh === 0 ||
    nuevasResoluciones.length > 0 ||
    resultadoTiroGlobal !== 'SIN_EVENTO_NUEVO' ||
    nuevosTirosEmitidos > 0 ||
    (base.tiroGlobalActivo?.ultimoEventoTms ?? 0) !== ultimoTmsActual;

  if (!huboCambioReal && base.ultimoVeredicto) {
    return {
      estado: base,
      veredicto: base.ultimoVeredicto,
      tirosActivos: Object.values(base.tirosActivosPorCelda).sort((a, b) => b.nodoAnclaTms - a.nodoAnclaTms),
      historialResoluciones: base.historialResoluciones,
    };
  }

  // ===================================================================
  // ACTO 3: Sello del Veredicto Transversal Global de la Serie Temporal
  // ===================================================================
  const historialActualizado = [...nuevasResoluciones, ...base.historialResoluciones].slice(0, 120);
  const clavesCerradasAcotadas = Array.from(cerradosSet).slice(-1500);
  const listaTirosActivos = Object.values(tirosActivos).sort((a, b) => b.nodoAnclaTms - a.nodoAnclaTms);

  const falsosPositivosUnTiro = fpDesvioAcumulados + fpCadenciaAcumulados;
  const tirosNodalesEvaluados = matchesAcumulados + falsosPositivosUnTiro;
  const tasaValidacionNodalPct =
    tirosNodalesEvaluados > 0 ? Number(((matchesAcumulados / tirosNodalesEvaluados) * 100).toFixed(2)) : null;
  const certezaMediaMatchesPct =
    matchesAcumulados > 0 ? Number(((sumaCertezasMatches / matchesAcumulados) * 100).toFixed(2)) : null;

  const tirosGlobalesEvaluados = tirosGlobalesValidados + tirosGlobalesRefutados;
  const sha256VeredictoPrevio = base.ultimoVeredicto?.sha256VeredictoTransversal ?? null;

  const conteoAcumuladoEnVivo = {
    tirosGlobalesEvaluados,
    tirosGlobalesValidados,
    tirosGlobalesRefutados,
    tirosNodalesEvaluados,
    matchesUnTiro: matchesAcumulados,
    falsosPositivosUnTiro,
    fpPorDesvioNumerico: fpDesvioAcumulados,
    fpPorCadenciaVencida: fpCadenciaAcumulados,
    tasaValidacionNodalPct,
    certezaMediaMatchesPct,
  };

  const cuerpoVeredicto = {
    cicloRefresh: proximoCiclo,
    corteMs: nowMs,
    fronteraHistoricaMs,
    nodosUnicosEvaluados: eventos.length,
    celdasConTiroActivo: listaTirosActivos.length,
    sha256SerieGlobalActiva: tiroGlobalActivo?.sha256SerieGlobal ?? null,
    conteoAcumuladoEnVivo,
    sha256VeredictoPrevio,
  };

  const veredicto: VeredictoTransversalSerie = {
    cicloRefresh: proximoCiclo,
    corteMs: nowMs,
    corteUtc: new Date(nowMs).toISOString(),
    fronteraHistoricaMs,
    nodosUnicosEvaluados: eventos.length,
    celdasConTiroActivo: listaTirosActivos.length,
    tiroGlobalActual: tiroGlobalActivo,
    ultimaResolucionGlobal,
    conteoAcumuladoEnVivo,
    cambiosUltimoRefresh: {
      nuevosMatchesUnTiro,
      nuevosFalsosPositivosUnTiro,
      resultadoTiroGlobal,
    },
    sha256VeredictoPrevio,
    sha256VeredictoTransversal: sha256Sync(JSON.stringify(cuerpoVeredicto)),
  };

  const nuevoEstado: EstadoPersistenciaNodosTCDS = {
    version: 1,
    inicioMonitoreoMs: base.inicioMonitoreoMs,
    cicloRefresh: proximoCiclo,
    tiroGlobalActivo,
    ultimaResolucionGlobal,
    tirosGlobalesValidados,
    tirosGlobalesRefutados,
    tirosActivosPorCelda: tirosActivos,
    clavesTirosCerrados: clavesCerradasAcotadas,
    matchesAcumulados,
    fpDesvioAcumulados,
    fpCadenciaAcumulados,
    sumaCertezasMatches,
    historialResoluciones: historialActualizado,
    ultimoVeredicto: veredicto,
  };

  return {
    estado: nuevoEstado,
    veredicto,
    tirosActivos: listaTirosActivos,
    historialResoluciones: historialActualizado,
  };
    }
