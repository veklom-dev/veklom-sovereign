import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Copy, Check, Globe2 } from 'lucide-react';
import { RiskLevel } from '../types';

interface WorkforceRelayCapsuleProps {
  slotMode: 'A' | 'B';
  runId: string;
  riskLevel: RiskLevel;
  findingsCount: number;
  auditHash: string;
  systemEpoch: number;
  scansCompletedCount: number;
  decisionsLoggedCount: number;
  eStopTested: boolean;
}

const REGIONS = [
  { id: 'APAC', label: 'APAC Relay', utcStart: 0, utcEnd: 8, focus: 'Tokyo / Singapore · 4–6h peak' },
  { id: 'EMEA', label: 'EMEA Relay', utcStart: 8, utcEnd: 16, focus: 'London / Frankfurt · 4–6h peak' },
  { id: 'AMER', label: 'AMER Relay', utcStart: 16, utcEnd: 24, focus: 'Toronto / New York · 4–6h peak' },
];

export const WorkforceRelayCapsule: React.FC<WorkforceRelayCapsuleProps> = ({
  slotMode,
  runId,
  riskLevel,
  findingsCount,
  auditHash,
  systemEpoch,
  scansCompletedCount,
  decisionsLoggedCount,
  eStopTested,
}) => {
  const [monthlyEvents, setMonthlyEvents] = useState(25000);
  const [baselineExRate, setBaselineExRate] = useState(18);
  const [targetExRate, setTargetExRate] = useState(6);
  const [reviewMinutes, setReviewMinutes] = useState(4);
  const [hourlyRateUsd, setHourlyRateUsd] = useState(48);
  const [platformFeeUsd, setPlatformFeeUsd] = useState(6500);
  const [copiedDigest, setCopiedDigest] = useState(false);

  const utcHour = new Date().getUTCHours();
  const activeRegion = REGIONS.find((r) => utcHour >= r.utcStart && utcHour < r.utcEnd) || REGIONS[0];

  const roi = useMemo(() => {
    const baseHours = (monthlyEvents * (baselineExRate / 100) * reviewMinutes) / 60;
    const targetHours = (monthlyEvents * (targetExRate / 100) * reviewMinutes) / 60;
    const savedHours = Math.max(0, baseHours - targetHours);
    const monthlySavings = savedHours * hourlyRateUsd;
    const netMonthlyValue = monthlySavings - platformFeeUsd;
    const paybackMonths = monthlySavings > 0 ? platformFeeUsd / monthlySavings : 99;
    return { savedHours, monthlySavings, netMonthlyValue, paybackMonths };
  }, [monthlyEvents, baselineExRate, targetExRate, reviewMinutes, hourlyRateUsd, platformFeeUsd]);

  const handoverDigest = `HANDOVER [${activeRegion.id}] UTC ${String(utcHour).padStart(2, '0')}:00 | RUN ${runId} | RISK ${riskLevel} | FINDINGS ${findingsCount} | E_SYS ${systemEpoch} | SHA256 ${auditHash.slice(0, 16)}...`;

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(handoverDigest);
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 1800);
    } catch {}
  };

  const tier1Ready = scansCompletedCount >= 1;
  const tier2Ready = decisionsLoggedCount >= 1;
  const tier3Ready = eStopTested;

  if (slotMode === 'B') {
    return (
      <div className="p-4 space-y-3 font-mono">
        <div className="border border-sky-500/35 bg-sky-950/15 rounded-md p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-sky-300 uppercase">Slot B · Active Baton</div>
            <div className="text-base font-bold text-white mt-0.5">
              {activeRegion.label} ({String(utcHour).padStart(2, '0')}:00 UTC)
            </div>
          </div>
          <Globe2 className="w-6 h-6 text-sky-400 shrink-0" />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">NET VALUE/MO</div>
            <div className={`font-semibold tabular-nums mt-0.5 ${roi.netMonthlyValue >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              ${Math.round(roi.netMonthlyValue).toLocaleString()}
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">HOURS SAVED</div>
            <div className="text-white font-semibold tabular-nums mt-0.5">
              {Math.round(roi.savedHours)}h
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">PAYBACK</div>
            <div className="text-amber-300 font-semibold tabular-nums mt-0.5">
              {roi.paybackMonths < 24 ? `${roi.paybackMonths.toFixed(1)}m` : '—'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 text-xs">
      {/* Follow-the-Sun 4-6h Relay */}
      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
          <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            Follow-the-Sun 4–6h Relay
          </span>
          <span className="tabular-nums">UTC {String(utcHour).padStart(2, '0')}:00</span>
        </div>
        <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
          {REGIONS.map((r) => {
            const isNow = r.id === activeRegion.id;
            return (
              <div
                key={r.id}
                className={`p-2 rounded border ${
                  isNow
                    ? 'border-sky-400/60 bg-sky-500/12 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400'
                }`}
              >
                <div className="font-bold flex items-center justify-between">
                  <span>{r.id}</span>
                  {isNow && <span className="text-sky-300 text-[9px]">ACTIVE</span>}
                </div>
                <div className="text-[9px] tabular-nums mt-0.5">
                  {String(r.utcStart).padStart(2, '0')}–{String(r.utcEnd).padStart(2, '0')} UTC
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border border-slate-800 bg-[#06090e] rounded p-2 font-mono text-[10px]">
          <span className="truncate text-slate-300" title={handoverDigest}>
            {handoverDigest}
          </span>
          <button
            onClick={handleCopyDigest}
            className="px-2 py-1 rounded border border-slate-700 hover:border-[#FF6B00] text-slate-200 shrink-0 flex items-center gap-1 cursor-pointer"
          >
            {copiedDigest ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedDigest ? 'Copied' : 'Baton'}</span>
          </button>
        </div>
      </div>

      {/* Session-verified certification tiers */}
      <div className="border-t border-slate-800 pt-3 space-y-2">
        <div className="font-mono text-[10px] font-semibold text-slate-200 flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-[#FF6B00]" />
          Operator Credentialing (Session Progress)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10px]">
          <div className={`p-2 rounded border ${tier1Ready ? 'border-emerald-500/40 bg-emerald-950/15' : 'border-slate-800 bg-slate-950/50'}`}>
            <div className="flex items-center justify-between">
              <span className="text-slate-100 font-semibold">Tier 1 · Triage</span>
              {tier1Ready && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </div>
            <div className="text-slate-400 mt-0.5">Complete 1 repo scan ({scansCompletedCount}/1)</div>
          </div>
          <div className={`p-2 rounded border ${tier2Ready ? 'border-emerald-500/40 bg-emerald-950/15' : 'border-slate-800 bg-slate-950/50'}`}>
            <div className="flex items-center justify-between">
              <span className="text-slate-100 font-semibold">Tier 2 · Specialist</span>
              {tier2Ready && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </div>
            <div className="text-slate-400 mt-0.5">Log 1 gate override ({decisionsLoggedCount}/1)</div>
          </div>
          <div className={`p-2 rounded border ${tier3Ready ? 'border-emerald-500/40 bg-emerald-950/15' : 'border-slate-800 bg-slate-950/50'}`}>
            <div className="flex items-center justify-between">
              <span className="text-slate-100 font-semibold">Tier 3 · Sign-Off</span>
              {tier3Ready && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </div>
            <div className="text-slate-400 mt-0.5">Verify HTTP 423 E-STOP</div>
          </div>
        </div>
      </div>

      {/* CFO Net Monthly Economic Value Calculator */}
      <div className="border-t border-slate-800 pt-3 space-y-2.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="text-slate-200 font-semibold">Net Monthly Economic Value (Estimator)</span>
          <span className="text-slate-500">Editable inputs</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[10px]">
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Events / mo</span>
            <input
              type="number"
              value={monthlyEvents}
              onChange={(e) => setMonthlyEvents(Math.max(0, Number(e.target.value)))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Base Ex. Rate %</span>
            <input
              type="number"
              value={baselineExRate}
              onChange={(e) => setBaselineExRate(Math.max(0, Math.min(100, Number(e.target.value))))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Target Ex. Rate %</span>
            <input
              type="number"
              value={targetExRate}
              onChange={(e) => setTargetExRate(Math.max(0, Math.min(100, Number(e.target.value))))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Min / Review</span>
            <input
              type="number"
              value={reviewMinutes}
              onChange={(e) => setReviewMinutes(Math.max(0.5, Number(e.target.value)))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Loaded $/hr</span>
            <input
              type="number"
              value={hourlyRateUsd}
              onChange={(e) => setHourlyRateUsd(Math.max(0, Number(e.target.value)))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 block">Platform $/mo</span>
            <input
              type="number"
              value={platformFeeUsd}
              onChange={(e) => setPlatformFeeUsd(Math.max(0, Number(e.target.value)))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white tabular-nums outline-none focus:border-[#FF6B00]"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-center">
          <div className="border border-slate-800 bg-slate-950/70 rounded p-2">
            <div className="text-[9px] text-slate-400">SAVED / MO</div>
            <div className="text-sm font-bold text-emerald-400 tabular-nums mt-0.5">
              ${Math.round(roi.monthlySavings).toLocaleString()}
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/70 rounded p-2">
            <div className="text-[9px] text-slate-400">NET VALUE / MO</div>
            <div className={`text-sm font-bold tabular-nums mt-0.5 ${roi.netMonthlyValue >= 0 ? 'text-white' : 'text-red-400'}`}>
              ${Math.round(roi.netMonthlyValue).toLocaleString()}
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/70 rounded p-2">
            <div className="text-[9px] text-slate-400">HOURS / MO</div>
            <div className="text-sm font-bold text-sky-300 tabular-nums mt-0.5">
              {Math.round(roi.savedHours)}h
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
