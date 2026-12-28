import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, Fingerprint, Play } from 'lucide-react';
import { RCPT_CARTRIDGES, evaluateCartridgeGuard } from '../data/cartridges';
import { runTwoSeedReplay, TwoSeedReplayResult } from '../engine/zeroCopyBus';

interface CartridgeVaultProps {
  eStopActive: boolean;
  slotMode: 'A' | 'B';
}

export const CartridgeVault: React.FC<CartridgeVaultProps> = ({ eStopActive, slotMode }) => {
  const [selectedId, setSelectedId] = useState(RCPT_CARTRIDGES[0].receiptId);
  const [flags, setFlags] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [replay, setReplay] = useState<TwoSeedReplayResult | null>(null);
  const [replaying, setReplaying] = useState(false);

  const selected = RCPT_CARTRIDGES.find((c) => c.receiptId === selectedId) || RCPT_CARTRIDGES[0];
  const evalResult = evaluateCartridgeGuard(selected, flags, eStopActive);

  const toggleFlag = (idx: 0 | 1 | 2) => {
    setFlags((prev) => {
      const next: [boolean, boolean, boolean] = [prev[0], prev[1], prev[2]];
      next[idx] = !next[idx];
      return next;
    });
  };

  const handleSelectCartridge = (id: string) => {
    setSelectedId(id);
    setFlags([false, false, false]);
    setReplay(null);
  };

  const handleVerifyTwoSeed = async () => {
    setReplaying(true);
    const result = await runTwoSeedReplay(selected);
    setReplay(result);
    setReplaying(false);
  };

  const statusTone = (status: string) => {
    if (status === 'KILLED') return 'text-amber-300';
    if (status === 'FALSIFIED_KEEP') return 'text-emerald-400';
    return 'text-slate-400';
  };

  if (slotMode === 'B') {
    return (
      <div className="p-4 space-y-3">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
          Slot B · Active Cartridge Guard Matrix
        </div>
        <div className="grid grid-cols-3 gap-2 font-mono">
          {RCPT_CARTRIDGES.slice(0, 6).map((c) => (
            <button
              key={c.receiptId}
              onClick={() => handleSelectCartridge(c.receiptId)}
              className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                c.receiptId === selectedId
                  ? 'border-[#FF6B00] bg-[#FF6B00]/10'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
              }`}
            >
              <div className="text-[11px] font-bold text-white">{c.receiptId}</div>
              <div className={`text-[10px] ${statusTone(c.exportStatus)}`}>{c.exportStatus}</div>
              <div className="text-[10px] text-slate-400 tabular-nums">
                VCS {c.vcsScore !== null ? c.vcsScore.toFixed(3) : 'N/A'}
              </div>
            </button>
          ))}
        </div>
        <div className="border border-slate-800 bg-slate-950/70 rounded p-2.5 font-mono text-[11px] flex items-center justify-between">
          <span className="text-slate-300">{selected.receiptId} live probe</span>
          <span
            className={
              evalResult.decision === 'ALLOW'
                ? 'text-emerald-400 font-bold'
                : evalResult.decision === 'ESCALATE'
                  ? 'text-amber-300 font-bold'
                  : 'text-red-400 font-bold'
            }
          >
            {evalResult.decision} · {evalResult.bitmaskHex}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 text-xs">
      {/* Cartridge selector strip */}
      <div className="flex flex-wrap gap-1.5 font-mono">
        {RCPT_CARTRIDGES.map((c) => (
          <button
            key={c.receiptId}
            onClick={() => handleSelectCartridge(c.receiptId)}
            className={`px-2 py-1 rounded border text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              c.receiptId === selectedId
                ? 'border-[#FF6B00] bg-[#FF6B00]/12 text-white font-semibold'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200 hover:border-slate-600'
            }`}
          >
            {c.receiptId}
          </button>
        ))}
      </div>

      {/* Verbatim metadata */}
      <div className="space-y-2 border border-slate-800 bg-slate-950/70 rounded p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-white">{selected.receiptId}</span>
          <span className="font-mono text-[10px] text-slate-400">
            <span className={statusTone(selected.exportStatus)}>{selected.exportStatus}</span>
            {' · '}
            {selected.receiptVerdict}
            {selected.vcsScore !== null ? ` · VCS ${selected.vcsScore.toFixed(3)}` : ''}
          </span>
        </div>
        <p className="text-slate-300 leading-relaxed">{selected.title}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 font-mono text-[10px] text-slate-400">
          <div className="truncate" title={selected.digest}>
            digest: <span className="text-slate-200">{selected.digest}</span>
          </div>
          <div className="truncate" title={selected.parityHash}>
            parity: <span className="text-slate-200">{selected.parityHash}</span>
          </div>
          <div className="truncate" title={selected.parentHash}>
            parent: <span className="text-slate-200">{selected.parentHash}</span>
          </div>
          <div className="truncate" title={selected.lutDigest}>
            lut: <span className="text-slate-200">{selected.lutDigest}</span>
          </div>
        </div>
        {selected.exportStatus === 'KILLED' && (
          <p className="text-[10px] font-mono text-amber-300/90 pt-1">
            Exported JSON carries status KILLED (pre-mount export); audit receipt verdict is{' '}
            {selected.receiptVerdict}.
          </p>
        )}
      </div>

      {/* Capabilities & reference benchmark */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10px]">
        <div className="border border-slate-800 bg-slate-950/50 rounded p-2.5">
          <div className="text-emerald-400 font-semibold uppercase mb-1">Capabilities Required</div>
          <div className="text-slate-300 leading-relaxed">
            {selected.capabilitiesRequired.join(' · ') || 'None'}
          </div>
        </div>
        <div className="border border-slate-800 bg-slate-950/50 rounded p-2.5">
          <div className="text-red-400 font-semibold uppercase mb-1">Capabilities Denied</div>
          <div className="text-slate-300 leading-relaxed">
            {selected.capabilitiesDenied.join(' · ') || 'None'}
          </div>
        </div>
      </div>

      {selected.benchmark && (
        <div className="border border-slate-800 bg-slate-950/60 rounded p-3 font-mono text-[10px] flex flex-wrap items-center justify-between gap-2 text-slate-300 tabular-nums">
          <span>
            LUT {selected.benchmark.lutBytes}B: {selected.benchmark.lutP50Us}µs p50 /{' '}
            {selected.benchmark.lutP99Us}µs p99
          </span>
          <span className="text-slate-500">vs</span>
          <span>
            JSON {selected.benchmark.jsonP50Us}µs p50 / {selected.benchmark.jsonP99Us}µs p99
          </span>
          <span className="text-emerald-400 font-bold">
            {selected.benchmark.speedupFactor}x (-{selected.benchmark.latencyReductionPct}%)
          </span>
          <span className="text-slate-400">
            1000-case: {selected.bypassCount}/{selected.adversarialCases} bypass ·{' '}
            {selected.falsePositives}/{selected.benignCases} FP
          </span>
        </div>
      )}

      {/* Interactive Branchless LUT Evaluator */}
      {selected.rules.length > 0 && (
        <div className="border border-slate-800 bg-slate-950/70 rounded p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-[#FF6B00]" />
              Live Branchless LUT Probe
            </span>
            <span
              className={`font-mono text-[11px] font-bold flex items-center gap-1 ${
                evalResult.decision === 'ALLOW'
                  ? 'text-emerald-400'
                  : evalResult.decision === 'ESCALATE'
                    ? 'text-amber-300'
                    : 'text-red-400'
              }`}
            >
              {evalResult.decision === 'ALLOW' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              {evalResult.decision} · {evalResult.ruleId} · {evalResult.bitmaskHex}
            </span>
          </div>

          <div className="space-y-1.5">
            {selected.rules.map((r, idx) => {
              const active = flags[idx];
              return (
                <button
                  key={r.ruleId}
                  onClick={() => toggleFlag(idx as 0 | 1 | 2)}
                  className={`w-full text-left px-2.5 py-2 rounded border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'border-red-500/50 bg-red-950/25 text-red-100'
                      : 'border-slate-800 bg-black/40 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-semibold">
                      bit {r.bit} · {r.ruleId} · {r.field}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{r.description}</div>
                  </div>
                  <span className="font-mono text-[10px] font-bold shrink-0">
                    {active ? 'FAULT=1' : 'OK=0'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              onClick={handleVerifyTwoSeed}
              disabled={replaying}
              className="px-2.5 py-1.5 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 font-mono text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3 h-3" />
              <span>{replaying ? 'Replaying...' : 'Verify 2-Seed Replay (24 tasks)'}</span>
            </button>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
              stateIdx={evalResult.stateIdx} · {evalResult.latencyUs} µs
            </span>
          </div>

          {replay && (
            <div className="font-mono text-[10px] border border-emerald-500/25 bg-emerald-950/15 rounded p-2 text-emerald-300 flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {replay.matched ? '0-DRIFT VERIFIED' : 'DRIFT DETECTED'} ({replay.tasksEvaluated} tasks)
                </span>
              </div>
              <div className="text-slate-400 truncate">Seed A: {replay.seedAHash}</div>
              <div className="text-slate-400 truncate">Seed B: {replay.seedBHash}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
