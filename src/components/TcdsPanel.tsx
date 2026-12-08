// =====================================================================
// Panel TCDS · cálculo directo del marco LBCU, aritmética de 80 dígitos
// Fuente: TCDS_ES_RMF (LBCU §1–§5, pipeline H–LI §10–§19).
// φ es variable en [0, 1] (§1.2.4); no se le asigna valor fijo.
// No contiene probabilidades, rangos, fechas probables ni ajustes.
// Cada línea muestra la expresión, los valores sustituidos y el resultado.
// =====================================================================
import React, { useMemo, useState } from 'react';
import Decimal from 'decimal.js';
import { ZonasTcds } from './ZonasTcds';
import type { ResultadoZonas } from '../tcdsZonas';
import type { ClimaRegistro } from './ZonasTcds';
import { CotejoNodosTcds } from './CotejoNodosTcds';
import type { ResultadoCotejoNodos } from '../tcdsNodos';

const D = Decimal.clone({ precision: 80 });
const fmt = (x: Decimal, d = 20) => x.toSignificantDigits(d).toString();

interface Row {
  expr: string;
  sust: string;
  val: string;
  src: string;
}

const Fila: React.FC<{ r: Row }> = ({ r }) => {
  return (
    <div className="px-3 py-2 border-b border-[var(--border)] space-y-0.5">
      <div className="flex justify-between gap-2 text-[11px]">
        <span className="font-mono text-[var(--text-main)]">{r.expr}</span>
        <span className="text-[9px] text-[var(--text-dim)] shrink-0">{r.src}</span>
      </div>
      <div className="font-mono text-[10px] text-[var(--text-dim)] break-all">{r.sust}</div>
      <div className="font-mono text-[11px] text-[var(--text-main)] break-all">= {r.val}</div>
    </div>
  );
};

export function TcdsPanel({
  onClose,
  zonas,
  cargando,
  clima = null,
  onLocate,
  cotejoNodos = null
}: {
  onClose: () => void;
  zonas: ResultadoZonas | null;
  cargando: boolean;
  clima?: ClimaRegistro | null;
  onLocate?: (lat: number, lon: number) => void;
  cotejoNodos?: ResultadoCotejoNodos | null;
}) {
  const [hIn, setHIn] = useState('69.8');
  const [zIn, setZIn] = useState('1.5');

  const [qIn, setQIn] = useState('1');
  const [sIn, setSIn] = useState('1');
  const [fIn, setFIn] = useState('0.5');

  const base = useMemo<Row[]>(() => {
    const c = new D(299792458);
    const lmin = new D('1e-15');
    const krate = c.div(lmin);
    const dtmin = lmin.div(c);
    const rows: Row[] = [
      { expr: 'Q · Σ · τC = φ', sust: '0 ≤ Q, Σ, φ ≤ 1 ;  −1 ≤ τC ≤ +1', val: 'ecuación fundamental', src: 'RMF §1, §1.2.4' },
      { expr: 'K_RATE = c / Lmin', sust: '299 792 458 / 1×10⁻¹⁵', val: `${fmt(krate, 12)} s⁻¹`, src: 'RMF §5.1' },
      { expr: 'Δt_min = Lmin / c', sust: '1×10⁻¹⁵ / 299 792 458', val: `${fmt(dtmin, 12)} s`, src: 'RMF §5.1' }
    ];
    let Q: Decimal, S: Decimal, F: Decimal;
    try {
      Q = new D(qIn); S = new D(sIn); F = new D(fIn);
    } catch {
      rows.push({ expr: 'Despeje', sust: 'entrada no numérica', val: '—', src: '' });
      return rows;
    }
    const fuera = (x: Decimal, lo: number, hi: number) => x.lt(lo) || x.gt(hi);
    if (fuera(Q, 0, 1) || fuera(S, 0, 1) || fuera(F, 0, 1)) {
      rows.push({ expr: 'Rangos', sust: `Q = ${Q}, Σ = ${S}, φ = ${F}`, val: 'fuera de 0 ≤ Q, Σ, φ ≤ 1', src: 'RMF §1.2.4' });
      return rows;
    }
    if (Q.isZero() || S.isZero()) {
      rows.push({ expr: 'τC = φ / (Q·Σ)', sust: `Q·Σ = ${Q.times(S)}`, val: 'Q = 0 o Σ = 0: no hay manifestación (φ = 0)', src: 'RMF §1.2.1' });
      return rows;
    }
    const tau = F.div(Q.times(S));
    rows.push({ expr: 'τC = φ / (Q·Σ)', sust: `${F} / (${Q} · ${S})`, val: fmt(tau, 40), src: 'RMF §2' });
    if (tau.gt(1)) {
      rows.push({ expr: '−1 ≤ τC ≤ +1', sust: `τC = ${fmt(tau, 12)}`, val: 'fuera del rango: φ > Q·Σ', src: 'RMF §1.2.4' });
      return rows;
    }
    if (tau.isZero()) {
      rows.push({ expr: 'τC = 0', sust: 'φ = 0', val: 'equilibrio sincronizado: sin transición', src: 'RMF §1.2.1, §5.2' });
      return rows;
    }
    rows.push({ expr: 'Q = φ / (Σ·τC)', sust: `${F} / (${S} · ${fmt(tau, 12)})`, val: fmt(F.div(S.times(tau)), 40), src: 'RMF §2.4' });
    rows.push({ expr: 'Σ = φ / (Q·τC)', sust: `${F} / (${Q} · ${fmt(tau, 12)})`, val: fmt(F.div(Q.times(tau)), 40), src: 'RMF §2.4' });
    rows.push({ expr: 'tasa local = τC · K_RATE', sust: `${fmt(tau, 12)} · ${fmt(krate, 12)}`, val: `${fmt(tau.times(krate), 20)} s⁻¹`, src: 'RMF §5.2' });
    return rows;
  }, [qIn, sIn, fIn]);

  const hli = useMemo<Row[]>(() => {
    const Hb = new D('73.04');
    const k = new D('-5.682181');
    const n = new D('9.314138');
    const LI0 = new D('0.02');
    const zs = new D('1.5');
    const H = (li: Decimal) => (li.isZero() ? Hb : Hb.plus(k.times(li.pow(n))));
    const rows: Row[] = [
      { expr: 'H(1) = Hbase + κ', sust: '73.04 + (−5.682181)', val: fmt(H(new D(1))), src: 'RMF §12.1' },
      { expr: 'H(0) = Hbase', sust: '73.04', val: fmt(H(new D(0))), src: 'RMF §12.2' },
      { expr: 'ΔH = H(0) − H(1) = −κ', sust: '73.04 − 67.357819', val: fmt(H(new D(0)).minus(H(new D(1)))), src: 'RMF §13' }
    ];
    try {
      const Hv = new D(hIn);
      const x = Hv.minus(Hb).div(k);
      if (x.gte(0) && x.lte(1)) {
        const li = x.isZero() ? new D(0) : x.pow(new D(1).div(n));
        rows.push({
          expr: 'LI = ((H − Hbase)/κ)^(1/n)',
          sust: `((${Hv.toString()} − 73.04)/(−5.682181))^(1/9.314138)`,
          val: fmt(li),
          src: 'RMF §14'
        });
        rows.push({ expr: 'H(LI) reintegrado', sust: `73.04 + (−5.682181)·${fmt(li, 12)}^9.314138`, val: fmt(H(li)), src: 'RMF §19.3 (7)' });
      } else {
        rows.push({
          expr: 'LI = ((H − Hbase)/κ)^(1/n)',
          sust: `H = ${Hv.toString()}`,
          val: 'fuera del dominio Hbase + κ ≤ H ≤ Hbase',
          src: 'RMF G11'
        });
      }
    } catch {
      /* entrada no numérica */
    }
    try {
      const z = new D(zIn);
      const ez = z.div(zs).neg().exp();
      const li = LI0.plus(new D(1).minus(LI0).times(new D(1).minus(ez)));
      const Kz = new D(1).minus(LI0).div(zs).times(ez);
      rows.push({ expr: 'LI(z) = LI0 + (1 − LI0)(1 − e^(−z/z*))', sust: `LI0 = 0.02, z* = 1.5, z = ${z.toString()}`, val: fmt(li), src: 'RMF §8' });
      rows.push({ expr: 'K(z) = (1 − LI0)/z* · e^(−z/z*)', sust: `0.98/1.5 · e^(−${z.toString()}/1.5)`, val: fmt(Kz), src: 'RMF §8' });
      rows.push({ expr: 'H(LI(z))', sust: `73.04 + (−5.682181)·${fmt(li, 12)}^9.314138`, val: fmt(H(li)), src: 'RMF §8' });
    } catch {
      /* entrada no numérica */
    }
    return rows;
  }, [hIn, zIn]);

  return (
    <div className="flex flex-col h-full">
      <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="font-semibold text-sm text-[var(--text-main)]">Cálculos TCDS · LBCU</div>
          <p className="text-[10px] text-[var(--text-dim)]">Q · Σ · τC = φ · 80 dígitos · cada cálculo visible</p>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-[var(--panel-muted)] text-[var(--text-dim)] hover:text-[var(--text-main)] text-xs"
          aria-label="Cerrar cálculos TCDS"
        >
          ✕
        </button>
      </div>
      <div className="overflow-y-auto flex-1">
        <CotejoNodosTcds data={cotejoNodos ?? null} cargando={cargando} onLocate={onLocate} />
        <ZonasTcds res={zonas} cargando={cargando} clima={clima} onLocate={onLocate} />
        <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">LBCU · despejes</div>
        <div className="px-3 py-2 grid grid-cols-3 gap-2 border-b border-[var(--border)]">
          {([['Q', qIn, setQIn], ['Σ', sIn, setSIn], ['φ', fIn, setFIn]] as const).map(([lbl, v, set]) => (
            <label key={lbl} className="text-[10px] text-[var(--text-dim)] flex flex-col gap-1">
              {lbl}
              <input
                value={v}
                onChange={(e) => set(e.target.value)}
                inputMode="decimal"
                className="font-mono text-xs px-2 py-1.5 rounded border border-[var(--border)] bg-[var(--panel)] text-[var(--text-main)]"
              />
            </label>
          ))}
        </div>
        {base.map((r) => (
          <Fila key={r.expr} r={r} />
        ))}
        <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">Pipeline H–LI</div>
        <div className="px-3 py-2 grid grid-cols-2 gap-2 border-b border-[var(--border)]">
          <label className="text-[10px] text-[var(--text-dim)] flex flex-col gap-1">
            H (km/s/Mpc)
            <input
              value={hIn}
              onChange={(e) => setHIn(e.target.value)}
              inputMode="decimal"
              className="font-mono text-xs px-2 py-1.5 rounded border border-[var(--border)] bg-[var(--panel)] text-[var(--text-main)]"
            />
          </label>
          <label className="text-[10px] text-[var(--text-dim)] flex flex-col gap-1">
            z
            <input
              value={zIn}
              onChange={(e) => setZIn(e.target.value)}
              inputMode="decimal"
              className="font-mono text-xs px-2 py-1.5 rounded border border-[var(--border)] bg-[var(--panel)] text-[var(--text-main)]"
            />
          </label>
        </div>
        {hli.map((r, i) => (
          <Fila key={i} r={r} />
        ))}
        <p className="px-3 py-3 text-[10px] text-[var(--text-dim)] leading-relaxed">
          Los eventos USGS se muestran como registros. El despeje se calcula con los valores de Q, Σ y φ que se
          escriben arriba; aún no hay regla que los tome de cada sismo.
        </p>
      </div>
    </div>
  );
}

export default TcdsPanel;
