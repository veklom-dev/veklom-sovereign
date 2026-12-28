import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Gauge,
  OctagonAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  compileSekedState,
  hillFilter,
  SEKED_PRESETS,
  SekedActionBand,
  SekedSensorInputs,
} from '../engine/sekedCompiler';
import { sha256Hex } from '../engine/cryptoGovernance';

type InnerTab = 'compiler' | 'hill' | 'sensors';

interface BindingReceipt {
  id: string;
  ts: string;
  stateCode: string;
  directive: string;
  band: SekedActionBand;
  sigma: number;
  ci: number;
  si: number;
  permitId: string | null;
  digest: string;
}

interface SekedCompilerCapsuleProps {
  slotMode: 'A' | 'B';
  runId: string;
  systemEpoch: number;
  eStopActive: boolean;
}

const BAND_STYLE: Record<SekedActionBand, string> = {
  HALT_SCALE_BACK: 'border-red-500/45 bg-red-950/30 text-red-200',
  CLARIFY_WAIT: 'border-amber-500/45 bg-amber-950/30 text-amber-200',
  EXECUTE_EXPAND: 'border-emerald-500/45 bg-emerald-950/30 text-emerald-200',
};

const BAND_LABEL: Record<SekedActionBand, string> = {
  HALT_SCALE_BACK: 'HALT / SCALE BACK',
  CLARIFY_WAIT: 'CLARIFY / WAIT',
  EXECUTE_EXPAND: 'EXECUTE / EXPAND',
};

const PRIMITIVE_LABELS = ['E', 'R', 'C', 'D', 'S'] as const;
const PRIMITIVE_NAMES = ['Energy', 'Resistance', 'Clarity', 'Drive', 'Stability'] as const;

export const SekedCompilerCapsule: React.FC<SekedCompilerCapsuleProps> = ({
  slotMode,
  runId,
  systemEpoch,
  eStopActive,
}) => {
  const [tab, setTab] = useState<InnerTab>('compiler');
  const [activePresetId, setActivePresetId] = useState<string>('nominal');
  const [inputs, setInputs] = useState<SekedSensorInputs>(() => SEKED_PRESETS[0].inputs);
  const [receipts, setReceipts] = useState<BindingReceipt[]>([]);

  const result = useMemo(
    () => compileSekedState(inputs, eStopActive),
    [inputs, eStopActive]
  );

  const hillCurveData = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 20; i += 1) {
      const x = Number((i * 0.05).toFixed(2));
      pts.push({
        x,
        y: Number(hillFilter(x, inputs.hillExponentN, inputs.hillThresholdTheta).toFixed(3)),
      });
    }
    return pts;
  }, [inputs.hillExponentN, inputs.hillThresholdTheta]);

  const effectiveRawX = Math.max(
    0,
    Math.min(1, inputs.rawClaritySignal - Math.min(0.45, result.noiseCovarianceBound * 1.2))
  );
  const snappedHillX = Number((Math.round(effectiveRawX * 20) / 20).toFixed(2));
  const snappedHillY = Number(
    hillFilter(snappedHillX, inputs.hillExponentN, inputs.hillThresholdTheta).toFixed(3)
  );

  const updateField = <K extends keyof SekedSensorInputs>(key: K, value: SekedSensorInputs[K]) => {
    setActivePresetId('custom');
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (id: string) => {
    const found = SEKED_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActivePresetId(found.id);
    setInputs({ ...found.inputs });
  };

  const handleBindDirective = async () => {
    const permitId = result.permitAllowed
      ? `CAPPO-${runId.slice(-4).toUpperCase()}-E${systemEpoch}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`
      : null;
    const digest = (
      await sha256Hex(
        `${runId}|${systemEpoch}|${result.stateCode}|${result.directive}|${result.sigma}|${result.clarityIndex}|${result.stabilityIndex}|${permitId || 'NONE'}`
      )
    )
      .slice(0, 16)
      .toUpperCase();
    const rec: BindingReceipt = {
      id: `sk_${Date.now()}`,
      ts: new Date().toISOString().slice(11, 19),
      stateCode: result.stateCode,
      directive: result.directive,
      band: result.band,
      sigma: result.sigma,
      ci: result.clarityIndex,
      si: result.stabilityIndex,
      permitId,
      digest,
    };
    setReceipts((prev) => [rec, ...prev].slice(0, 8));
  };

  if (slotMode === 'B') {
    return (
      <div className="p-4 bg-[#090d14] text-slate-200 font-mono space-y-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#FF6B00]" />
            SEKED State Compiler
          </span>
          <span className="text-slate-500">Sim · Slot B</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">[E][R][C][D][S]</div>
            <div className="text-base font-bold text-white tracking-[0.18em] tabular-nums mt-0.5">
              {result.stateCode}
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">σ / CI / SI</div>
            <div className="text-xs font-bold tabular-nums text-sky-300 mt-1">
              {result.sigma.toFixed(2)} · {result.clarityIndex.toFixed(2)} · {result.stabilityIndex.toFixed(2)}
            </div>
          </div>
          <div className={`col-span-2 rounded border p-2.5 flex flex-col justify-center ${BAND_STYLE[result.band]}`}>
            <div className="text-[9px] uppercase opacity-75">{BAND_LABEL[result.band]}</div>
            <div className="text-xs font-bold mt-0.5">{result.directiveLabel}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3.5 bg-[#090d14] text-slate-200 font-mono text-[11px] space-y-3">
      {/* Header tabs + honesty label */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'compiler' as InnerTab, label: 'Compiler', icon: Cpu },
            { id: 'hill' as InnerTab, label: 'Hill & Probes', icon: Sparkles },
            { id: 'sensors' as InnerTab, label: 'Sensors', icon: Sliders },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1 rounded border flex items-center gap-1.5 text-[10px] cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-[#ffb074] font-bold'
                    : 'border-slate-800 bg-[#06090e] text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[9px] text-slate-500 uppercase tracking-wider">
          Local Sensor Sim
        </span>
      </div>

      {/* Preset strip */}
      <div className="flex flex-wrap gap-1.5">
        {SEKED_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => applyPreset(p.id)}
            title={p.description}
            className={`px-2 py-1 rounded border text-[9px] cursor-pointer transition-colors ${
              activePresetId === p.id
                ? 'border-sky-400/70 bg-sky-950/40 text-sky-200 font-bold'
                : 'border-slate-800 bg-[#06090e] text-slate-400 hover:text-slate-200 hover:border-slate-600'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Compiler */}
      {tab === 'compiler' && (
        <div className="space-y-3">
          {/* 5-digit [E][R][C][D][S] display */}
          <div className="grid grid-cols-5 gap-1.5">
            {PRIMITIVE_LABELS.map((letter, idx) => {
              const digit = result.digits[idx];
              const isResistance = letter === 'R';
              const tone = isResistance
                ? digit >= 6
                  ? 'text-red-300 border-red-500/35'
                  : digit >= 3
                    ? 'text-amber-300 border-amber-500/30'
                    : 'text-emerald-300 border-emerald-500/30'
                : digit <= 3
                  ? 'text-red-300 border-red-500/35'
                  : digit <= 5
                    ? 'text-amber-300 border-amber-500/30'
                    : 'text-emerald-300 border-emerald-500/30';
              return (
                <div key={letter} className={`rounded border bg-[#06090e] p-2 text-center ${tone}`}>
                  <div className="text-[9px] text-slate-500 uppercase">[{letter}]</div>
                  <div className="text-xl font-bold tabular-nums leading-tight">{digit}</div>
                  <div className="text-[8px] text-slate-500 truncate">{PRIMITIVE_NAMES[idx]}</div>
                </div>
              );
            })}
          </div>

          {/* Metrics: sigma, CI, SI */}
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Action Ratio σ</div>
              <div className={`text-sm font-bold tabular-nums ${
                result.sigma < 1.0 || result.sigma >= 6.0 ? 'text-red-300' : 'text-emerald-300'
              }`}>
                {result.sigma.toFixed(2)}
              </div>
              <div className="text-[8px] text-slate-500">Target [2.0, 6.0)</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Clarity CI</div>
              <div className={`text-sm font-bold tabular-nums ${
                result.clarityIndex < 0.5 ? 'text-amber-300' : 'text-emerald-300'
              }`}>
                {result.clarityIndex.toFixed(3)}
              </div>
              <div className="text-[8px] text-slate-500">NoisyCoconut {inputs.noisyCoconutAgree}/5</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Stability SI</div>
              <div className={`text-sm font-bold tabular-nums ${
                result.stabilityIndex < 0.45 ? 'text-red-300' : 'text-sky-300'
              }`}>
                {result.stabilityIndex.toFixed(3)}
              </div>
              <div className="text-[8px] text-slate-500">|log|det J|| {inputs.jacobianLogDetAbs.toFixed(2)}</div>
            </div>
          </div>

          {/* Compiled Directive Banner */}
          <div className={`rounded border p-3 space-y-2 ${BAND_STYLE[result.band]}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {result.band === 'EXECUTE_EXPAND' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : result.band === 'CLARIFY_WAIT' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <OctagonAlert className="w-4 h-4 shrink-0" />
                )}
                <div>
                  <div className="text-[9px] uppercase tracking-wider opacity-80">
                    {BAND_LABEL[result.band]} · STATE {result.stateCode}
                  </div>
                  <div className="text-xs font-bold">{result.directiveLabel}</div>
                </div>
              </div>
              <button
                onClick={handleBindDirective}
                className="px-2.5 py-1.5 rounded border border-current/40 bg-black/30 hover:bg-black/50 text-[10px] font-bold uppercase cursor-pointer"
              >
                {result.permitAllowed ? 'Issue CAPPO Permit' : 'Log Gate Binding'}
              </button>
            </div>
            <p className="text-[10px] opacity-90 leading-relaxed">{result.runtimeAction}</p>
          </div>

          {/* Active Sentinel Flags */}
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400 uppercase flex items-center gap-1.5">
                <Activity className="w-3 h-3 text-[#FF6B00]" />
                Objective Sentinels ({result.sentinels.length})
              </span>
              <span className="text-[9px] text-slate-500 tabular-nums">
                σ²√(d/T) = {result.noiseCovarianceBound.toFixed(3)} · Err {result.noisyCoconutErrorEstimate}
              </span>
            </div>
            {result.sentinels.length === 0 ? (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                All objective probes, DDR5 roofline, optical fringe, and Z3 sentinels nominal.
              </div>
            ) : (
              <div className="space-y-1">
                {result.sentinels.map((s) => (
                  <div
                    key={s.id}
                    className={`px-2 py-1 rounded border text-[9px] flex flex-wrap items-center justify-between gap-1 ${
                      s.severity === 'critical'
                        ? 'border-red-500/40 bg-red-950/25 text-red-200'
                        : 'border-amber-500/35 bg-amber-950/20 text-amber-200'
                    }`}
                  >
                    <span className="font-bold">{s.label}</span>
                    <span className="opacity-85 tabular-nums">{s.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent directive binding receipts */}
          {receipts.length > 0 && (
            <div className="rounded border border-slate-800 bg-[#06090e] max-h-32 overflow-y-auto divide-y divide-slate-800/70">
              {receipts.map((r) => (
                <div key={r.id} className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[9px]">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 tabular-nums">{r.ts}</span>
                    <span className="font-bold text-white tracking-wider">{r.stateCode}</span>
                    <span className="text-slate-300">{r.directive}</span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    {r.permitId ? (
                      <span className="text-emerald-300 font-bold">{r.permitId}</span>
                    ) : (
                      <span className="text-red-300">NO PERMIT</span>
                    )}
                    <span className="text-slate-500">#{r.digest.slice(0, 8)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Hill Function Denoiser & Signal Collapse Probes */}
      {tab === 'hill' && (
        <div className="space-y-3">
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between text-[10px]">
              <span className="text-slate-200 font-bold">
                Hill Filter φ(x) = xᴺ / (xᴺ + θᴺ)
              </span>
              <span className="text-amber-300 tabular-nums">
                Raw {effectiveRawX.toFixed(2)} → Filtered {result.hillFilteredC.toFixed(3)}
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hillCurveData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="x" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#334155' }} />
                  <YAxis domain={[0, 1]} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#334155' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d14',
                      borderColor: '#334155',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Line type="monotone" dataKey="y" name="φ(x)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                  <ReferenceDot x={snappedHillX} y={snappedHillY} r={5} fill="#FF6B00" stroke="#fff" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Raw Clarity Signal</span>
                <span className="text-white tabular-nums">{inputs.rawClaritySignal.toFixed(2)}</span>
              </div>
              <input
                type="range" min={0} max={1} step={0.01}
                value={inputs.rawClaritySignal}
                onChange={(e) => updateField('rawClaritySignal', Number(e.target.value))}
                className="w-full accent-[#FF6B00]"
              />
            </label>
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Hill Exponent N / Threshold θ</span>
                <span className="text-white tabular-nums">N={inputs.hillExponentN} · θ={inputs.hillThresholdTheta.toFixed(2)}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="range" min={1} max={8} step={1}
                  value={inputs.hillExponentN}
                  onChange={(e) => updateField('hillExponentN', Number(e.target.value))}
                  className="w-1/2 accent-sky-400"
                />
                <input
                  type="range" min={0.1} max={0.8} step={0.02}
                  value={inputs.hillThresholdTheta}
                  onChange={(e) => updateField('hillThresholdTheta', Number(e.target.value))}
                  className="w-1/2 accent-amber-400"
                />
              </div>
            </label>
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Held-Out Probe R² (collapse &lt; 0.45)</span>
                <span className={`tabular-nums ${inputs.linearProbeR2 < 0.45 ? 'text-red-300 font-bold' : 'text-emerald-300'}`}>
                  {inputs.linearProbeR2.toFixed(2)}
                </span>
              </div>
              <input
                type="range" min={0} max={1} step={0.01}
                value={inputs.linearProbeR2}
                onChange={(e) => updateField('linearProbeR2', Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">NoisyCoconut Agreement (5 paths)</span>
                <span className="text-sky-300 tabular-nums">{inputs.noisyCoconutAgree}/5 ({result.noisyCoconutErrorEstimate})</span>
              </div>
              <input
                type="range" min={0} max={5} step={1}
                value={inputs.noisyCoconutAgree}
                onChange={(e) => updateField('noisyCoconutAgree', Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Spectral Drift σ₁ (&gt; 0.03 alert)</span>
                <span className={`tabular-nums ${inputs.spectralSigma1 > 0.03 ? 'text-amber-300 font-bold' : 'text-slate-200'}`}>
                  {inputs.spectralSigma1.toFixed(3)}
                </span>
              </div>
              <input
                type="range" min={0} max={0.12} step={0.002}
                value={inputs.spectralSigma1}
                onChange={(e) => updateField('spectralSigma1', Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
            <label className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">MMD Drift</span>
                <span className="text-slate-200 tabular-nums">{inputs.mmdDrift.toFixed(2)}</span>
              </div>
              <input
                type="range" min={0} max={1} step={0.01}
                value={inputs.mmdDrift}
                onChange={(e) => updateField('mmdDrift', Number(e.target.value))}
                className="w-full accent-red-400"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 3: Full Objective Sensor Controls */}
      {tab === 'sensors' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2 text-[10px]">
            <div className="text-emerald-300 font-bold uppercase">[E] Energy · Roofline & Budget</div>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">DDR5-5600 BW (76/80 GB/s)</span><span className="tabular-nums">{inputs.memoryBwGbs.toFixed(1)}</span></div>
              <input type="range" min={10} max={82} step={0.5} value={inputs.memoryBwGbs} onChange={(e) => updateField('memoryBwGbs', Number(e.target.value))} className="w-full accent-[#FF6B00]" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">EDP Headroom</span><span className="tabular-nums">{inputs.edpHeadroom.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.edpHeadroom} onChange={(e) => updateField('edpHeadroom', Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">CO2 / Water Headroom</span><span className="tabular-nums">{inputs.carbonWaterHeadroom.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.carbonWaterHeadroom} onChange={(e) => updateField('carbonWaterHeadroom', Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Green SARC Budget Left</span><span className="tabular-nums">{inputs.sarcBudgetRemaining.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.sarcBudgetRemaining} onChange={(e) => updateField('sarcBudgetRemaining', Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>

          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2 text-[10px]">
            <div className="text-amber-300 font-bold uppercase">[R] Resistance · Surprise & Drag</div>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">JEPA Surprise</span><span className="tabular-nums">{inputs.jepaSurprise.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.jepaSurprise} onChange={(e) => updateField('jepaSurprise', Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Z3 Latency (15ms max)</span><span className="tabular-nums">{inputs.z3LatencyMs.toFixed(1)} ms</span></div>
              <input type="range" min={0.5} max={18} step={0.1} value={inputs.z3LatencyMs} onChange={(e) => updateField('z3LatencyMs', Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Burst Drops / Discard D⁰</span><span className="tabular-nums">{inputs.burstPacketDrops} / {inputs.discardPortAnomalies}</span></div>
              <div className="flex gap-2">
                <input type="range" min={0} max={6} step={1} value={inputs.burstPacketDrops} onChange={(e) => updateField('burstPacketDrops', Number(e.target.value))} className="w-1/2 accent-red-400" />
                <input type="range" min={0} max={4} step={1} value={inputs.discardPortAnomalies} onChange={(e) => updateField('discardPortAnomalies', Number(e.target.value))} className="w-1/2 accent-red-400" />
              </div>
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Optical Fringe V (≤ 0.98)</span><span className="tabular-nums">{inputs.opticalVisibility.toFixed(3)}</span></div>
              <input type="range" min={0.9} max={1.0} step={0.002} value={inputs.opticalVisibility} onChange={(e) => updateField('opticalVisibility', Number(e.target.value))} className="w-full accent-sky-400" />
            </label>
          </div>

          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2 text-[10px]">
            <div className="text-sky-300 font-bold uppercase">[D] Drive · Momentum & Verifier</div>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Savitzky–Golay p_t</span><span className="tabular-nums">{inputs.momentumPt.toFixed(2)}</span></div>
              <input type="range" min={-1} max={1} step={0.02} value={inputs.momentumPt} onChange={(e) => updateField('momentumPt', Number(e.target.value))} className="w-full accent-sky-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">BiJEPA X↔Y Consistency</span><span className="tabular-nums">{inputs.bijepaConsistency.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.bijepaConsistency} onChange={(e) => updateField('bijepaConsistency', Number(e.target.value))} className="w-full accent-sky-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">KV-PRM Score (4.6ms @ 8B)</span><span className="tabular-nums">{inputs.kvPrmScore.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.kvPrmScore} onChange={(e) => updateField('kvPrmScore', Number(e.target.value))} className="w-full accent-sky-400" />
            </label>
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-slate-300">Programmatic Verifier V_P(x,d)</span>
              <input
                type="checkbox"
                checked={inputs.verifierPass}
                onChange={(e) => updateField('verifierPass', e.target.checked)}
                className="accent-emerald-400"
              />
            </label>
          </div>

          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2 text-[10px]">
            <div className="text-purple-300 font-bold uppercase">[S] Stability · Symplectic Integrity</div>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">|log|det J|| (ideal 0.00)</span><span className="tabular-nums">{inputs.jacobianLogDetAbs.toFixed(2)}</span></div>
              <input type="range" min={0} max={0.8} step={0.01} value={inputs.jacobianLogDetAbs} onChange={(e) => updateField('jacobianLogDetAbs', Number(e.target.value))} className="w-full accent-[#FF6B00]" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Thermal / Load Margin</span><span className="tabular-nums">{inputs.thermalLoadMargin.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.thermalLoadMargin} onChange={(e) => updateField('thermalLoadMargin', Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Structural Coherence</span><span className="tabular-nums">{inputs.structuralCoherence.toFixed(2)}</span></div>
              <input type="range" min={0} max={1} step={0.02} value={inputs.structuralCoherence} onChange={(e) => updateField('structuralCoherence', Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between"><span className="text-slate-400">Proofreading Drag Λ</span><span className="tabular-nums">{inputs.lambdaResetRate.toFixed(2)}</span></div>
              <input type="range" min={0} max={2.5} step={0.05} value={inputs.lambdaResetRate} onChange={(e) => updateField('lambdaResetRate', Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
