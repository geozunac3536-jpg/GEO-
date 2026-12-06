// =====================================================================
// Panel TCDS · cálculo directo del marco LBCU, aritmética de 80 dígitos
// Fuentes: TCDS_ES_RMF (pipeline H–LI), RMxAA (P1–P16), reporte (M02–M17).
// No contiene probabilidades, rangos, fechas probables ni ajustes.
// Cada línea muestra la expresión, los valores sustituidos y el resultado.
// =====================================================================
import React, { useMemo, useState } from 'react';
import Decimal from 'decimal.js';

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

export function TcdsPanel({ onClose }: { onClose: () => void }) {
  const [hIn, setHIn] = useState('69.8');
  const [zIn, setZIn] = useState('1.5');

  const base = useMemo<Row[]>(() => {
    const s5 = new D(5).sqrt();
    const phi = new D(1).plus(s5).div(2);
    const inv = phi.minus(1);
    const qeq = new D(1).minus(inv);
    const Q = new D(1).div(phi);
    const c = new D(299792458);
    const lmin = new D('1e-15');
    const krate = c.div(lmin);
    return [
      { expr: 'φ = (1 + √5)/2', sust: '(1 + 2.2360679775…)/2', val: fmt(phi, 40), src: 'RMxAA P2' },
      { expr: 'φ − 1 = 1/φ', sust: `${fmt(phi, 20)} − 1`, val: fmt(inv, 40), src: 'π_3 §2' },
      { expr: '(3 − √5)/2 = 1 − (φ − 1)', sust: `1 − ${fmt(inv, 20)}`, val: fmt(qeq, 40), src: 'reporte M05' },
      { expr: '√5 − 2 = (3 − √5)/2 · (φ − 1)', sust: `${fmt(qeq, 20)} · ${fmt(inv, 20)}`, val: fmt(qeq.times(inv), 40), src: 'reporte M06' },
      { expr: 'Q = φ − 1', sust: '§8.1', val: fmt(Q, 40), src: 'RMxAA §8.1' },
      { expr: 'κbase = −Q·ϕ', sust: `−${fmt(Q, 20)} · ${fmt(phi, 20)}`, val: fmt(Q.times(phi).neg(), 40), src: 'RMxAA P4' },
      { expr: 'n = 9·Q·ϕ', sust: `9 · ${fmt(Q, 20)} · ${fmt(phi, 20)}`, val: fmt(Q.times(phi).times(9), 40), src: 'RMxAA P5' },
      { expr: 'K_RATE = c / Lmin', sust: '299 792 458 / 1×10⁻¹⁵', val: `${fmt(krate, 12)} s⁻¹`, src: 'RMxAA P10, P13' },
      { expr: 'Δt = Lmin / c', sust: '1×10⁻¹⁵ / 299 792 458', val: `${fmt(lmin.div(c), 12)} s`, src: 'RMxAA P16' },
      { expr: 'a_max = c · K_RATE', sust: `299 792 458 · ${fmt(krate, 12)}`, val: `${fmt(c.times(krate), 12)} m·s⁻²`, src: 'RMxAA P15' }
    ];
  }, []);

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
          <p className="text-[10px] text-[var(--text-dim)]">Q · Σ · τC = ϕ · 80 dígitos · cada cálculo visible</p>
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
        <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-dim)] bg-[var(--panel-muted)]">Valores del marco</div>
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
          Los eventos USGS se muestran como registros. Este panel no les asigna Q, Σ ni τC: el marco no define
          esa asignación para datos sísmicos, y aquí no se agrega ninguna.
        </p>
      </div>
    </div>
  );
}

export default TcdsPanel;
