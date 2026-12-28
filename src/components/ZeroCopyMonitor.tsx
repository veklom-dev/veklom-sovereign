import React, { useEffect, useRef, useState } from 'react';
import { Activity, Cpu, Play, ShieldCheck, ShieldAlert, Zap } from 'lucide-react';
import { RCPT_CARTRIDGES } from '../data/cartridges';
import {
  ZeroCopyTelemetryRing,
  RingTelemetrySnapshot,
  lttbDownsample,
  evaluateTier1BitVectorGate,
  runLiveLutVsJsonBenchmark,
  LiveMicroBenchResult,
} from '../engine/zeroCopyBus';
import {
  MutationAuditReport,
  SeqlockBenchComparison,
  runSeqlockVsJsonBenchmark,
  runThreeOfThreeMutationAudit,
} from '../engine/seqlockRuntime';

interface ZeroCopyMonitorProps {
  ring: ZeroCopyTelemetryRing;
  snapshot: RingTelemetrySnapshot;
  slotMode: 'A' | 'B';
  eStopActive: boolean;
  onBurstTriggered: (dropped: number, elapsedMs: number) => void;
  frameTimeMs: number;
  systemEpoch: number;
}

export const ZeroCopyMonitor: React.FC<ZeroCopyMonitorProps> = ({
  ring,
  snapshot,
  slotMode,
  eStopActive,
  onBurstTriggered,
  frameTimeMs,
  systemEpoch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cacheLineBytes, setCacheLineBytes] = useState<64 | 128>(64);
  const [benchResult, setBenchResult] = useState<LiveMicroBenchResult | null>(null);
  const [seqlockBench, setSeqlockBench] = useState<SeqlockBenchComparison | null>(null);
  const [mutationReport, setMutationReport] = useState<MutationAuditReport | null>(null);
  const [burstInfo, setBurstInfo] = useState<string>('');

  // Tier-1 Bit-Vector Gate interactive inputs (switchboard_tier1_sim.py)
  const [childCapHex, setChildCapHex] = useState('0x0F');
  const [parentCapHex, setParentCapHex] = useState('0xFF');
  const [epochCur, setEpochCur] = useState(systemEpoch);
  const [epochNew, setEpochNew] = useState(systemEpoch + 1);
  const [headerBvHex, setHeaderBvHex] = useState('0x0F');

  useEffect(() => {
    setEpochCur(systemEpoch);
    setEpochNew(systemEpoch + 1);
  }, [systemEpoch]);

  const tier1 = evaluateTier1BitVectorGate({
    childCapHex,
    parentCapHex,
    epochCur,
    epochNew,
    headerBvHex,
  });

  // Render live Canvas 2D waveform from the 32-slot SPSC ring buffer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 104;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#080b0f';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let y = 20; y < height; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const rawContention = snapshot.samples.map((s) => s.contention);
    const series = rawContention.length > 2 ? lttbDownsample(rawContention, 32) : [0.18, 0.22, 0.19, 0.24];
    const latSeries = snapshot.samples.map((s) => s.latencyUs);

    ctx.beginPath();
    series.forEach((v, idx) => {
      const x = (idx / Math.max(1, series.length - 1)) * width;
      const y = height - 10 - Math.min(1, Math.max(0, v)) * (height - 24);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = eStopActive ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 1.75;
    ctx.stroke();

    if (latSeries.length > 1) {
      ctx.beginPath();
      latSeries.forEach((us, idx) => {
        const x = (idx / Math.max(1, latSeries.length - 1)) * width;
        const norm = Math.min(1, us / 5);
        const y = height - 10 - norm * (height - 24);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#FF6B00';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(`SEQLOCK ${cacheLineBytes}B · SLOTS ${snapshot.samples.length}/${snapshot.capacity}`, 8, 13);
    ctx.fillText(`E${systemEpoch} · v${snapshot.lastVersion}`, width - 92, 13);
  }, [snapshot, eStopActive, cacheLineBytes, systemEpoch]);

  const handleBurst = () => {
    const res = ring.simulateBurst(10000, 4);
    setBurstInfo(`10,000 updates coalesced in ${res.elapsedMs}ms (${res.dropped.toLocaleString()} overwritten)`);
    onBurstTriggered(res.dropped, res.elapsedMs);
  };

  const handleRunSeqlockBench = () => {
    const res = runSeqlockVsJsonBenchmark(cacheLineBytes, 10000);
    setSeqlockBench(res);
  };

  const handleRunLutBench = () => {
    setBenchResult(runLiveLutVsJsonBenchmark(RCPT_CARTRIDGES[0], 1500));
  };

  const handleRunMutationAudit = () => {
    setMutationReport(runThreeOfThreeMutationAudit(systemEpoch));
  };

  // Slot B: Calm simplified spatial cue view
  if (slotMode === 'B') {
    const withinBudget = frameTimeMs <= 16.6;
    const statusText = eStopActive
      ? 'HALTED · HTTP 423'
      : withinBudget && tier1.passed
        ? 'NOMINAL · SEQLOCK OK'
        : 'CHECK INVARIANTS';
    const toneClass = eStopActive
      ? 'text-red-400 border-red-500/40 bg-red-950/20'
      : withinBudget && tier1.passed
        ? 'text-emerald-400 border-emerald-500/35 bg-emerald-950/15'
        : 'text-amber-400 border-amber-500/35 bg-amber-950/15';

    return (
      <div className="p-4 space-y-3.5">
        <div className={`border rounded-md p-3.5 flex items-center justify-between ${toneClass}`}>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider opacity-75">
              Slot B · Seqlock Spatial Cue
            </div>
            <div className="text-base font-bold tracking-tight mt-0.5 font-mono">{statusText}</div>
          </div>
          <ShieldCheck className="w-6 h-6 shrink-0 opacity-90" />
        </div>

        <canvas
          ref={canvasRef}
          className="w-full h-[86px] rounded border border-slate-800/80 block"
        />

        <div className="grid grid-cols-3 gap-2 text-center font-mono">
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-[10px] text-slate-400">FRAME</div>
            <div className="text-sm font-semibold text-white tabular-nums">
              {frameTimeMs.toFixed(2)} ms
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-[10px] text-slate-400">ALIGN</div>
            <div className="text-sm font-semibold text-sky-300 tabular-nums">
              {cacheLineBytes}B
            </div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-[10px] text-slate-400">TORN</div>
            <div className="text-sm font-semibold text-emerald-400 tabular-nums">
              {snapshot.tornReads}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <span className="text-slate-300">{snapshot.backingMode}</span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCacheLineBytes(64)}
            className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
              cacheLineBytes === 64 ? 'border-sky-400 text-sky-200 bg-sky-500/15' : 'border-slate-700 text-slate-400'
            }`}
          >
            64B
          </button>
          <button
            onClick={() => setCacheLineBytes(128)}
            title="128-byte spatial prefetcher isolation"
            className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
              cacheLineBytes === 128 ? 'border-sky-400 text-sky-200 bg-sky-500/15' : 'border-slate-700 text-slate-400'
            }`}
          >
            128B
          </button>
          <span className="tabular-nums text-slate-400 ml-1">
            {frameTimeMs.toFixed(2)} ms / 16.6 ms
          </span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="w-full h-[102px] rounded border border-slate-800 block"
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
        <div className="border border-slate-800/90 bg-slate-950/70 p-2 rounded">
          <div className="text-[10px] text-slate-400 uppercase">Ring Seq</div>
          <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
            {snapshot.writeSeq.toLocaleString()}
          </div>
        </div>
        <div className="border border-slate-800/90 bg-slate-950/70 p-2 rounded">
          <div className="text-[10px] text-slate-400 uppercase">Overwritten</div>
          <div className="text-sm font-semibold text-[#FF6B00] tabular-nums mt-0.5">
            {snapshot.droppedOverwritten.toLocaleString()}
          </div>
        </div>
        <div className="border border-slate-800/90 bg-slate-950/70 p-2 rounded">
          <div className="text-[10px] text-slate-400 uppercase">Stale Drop</div>
          <div className="text-sm font-semibold text-sky-300 tabular-nums mt-0.5">
            {snapshot.staleDroppedPct.toFixed(2)}%
          </div>
        </div>
        <div className="border border-slate-800/90 bg-slate-950/70 p-2 rounded">
          <div className="text-[10px] text-slate-400 uppercase">Torn Reads</div>
          <div className="text-sm font-semibold text-emerald-400 tabular-nums mt-0.5">
            {snapshot.tornReads}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={handleBurst}
          className="px-2.5 py-1.5 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Zap className="w-3 h-3" />
          <span>10k Burst</span>
        </button>
        <button
          onClick={handleRunSeqlockBench}
          className="px-2.5 py-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>Seqlock vs JSON</span>
        </button>
        <button
          onClick={handleRunLutBench}
          className="px-2.5 py-1.5 rounded border border-[#FF6B00]/45 bg-[#FF6B00]/10 hover:bg-[#FF6B00]/20 text-[#ffb074] font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Activity className="w-3 h-3" />
          <span>48B LUT Bench</span>
        </button>
        <button
          onClick={handleRunMutationAudit}
          className="px-2.5 py-1.5 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <ShieldAlert className="w-3 h-3" />
          <span>3/3 Mutation Audit</span>
        </button>
      </div>

      {burstInfo && (
        <div className="text-[10px] font-mono text-slate-400">{burstInfo}</div>
      )}

      {/* Seqlock vs Legacy JSON IPC Measured Result */}
      {seqlockBench && (
        <div className="border border-emerald-500/25 bg-slate-950/85 rounded p-2.5 font-mono text-[10px] space-y-1.5">
          <div className="flex items-center justify-between text-slate-200 font-semibold">
            <span>Seqlock ({seqlockBench.cacheLineBytes}B) vs JSON IPC ({seqlockBench.updates.toLocaleString()} upd)</span>
            <span className="text-emerald-400 tabular-nums">{seqlockBench.speedupRatio}x faster</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-slate-400 tabular-nums">
            <div>
              Binary Seqlock: <span className="text-white">{seqlockBench.seqlockMs} ms</span> · p99{' '}
              <span className="text-white">{seqlockBench.seqlockP99Us} µs</span>
            </div>
            <div>
              JSON IPC: <span className="text-slate-200">{seqlockBench.jsonMs} ms</span> · p99{' '}
              <span className="text-slate-200">{seqlockBench.jsonP99Us} µs</span>
            </div>
          </div>
          <div className="text-slate-500">
            Client-side measurement ({seqlockBench.backingMode}). Reference RCPT-1410 worker target: 1.12 ms P99, 0.00 MB/s GC.
          </div>
        </div>
      )}

      {/* 3/3 Adversarial Mutation Audit */}
      {mutationReport && (
        <div className="border border-slate-800 bg-slate-950/85 rounded p-2.5 font-mono text-[10px] space-y-1.5">
          <div className="flex items-center justify-between font-semibold">
            <span className="text-slate-200">Adversarial Mutation Audit</span>
            <span className={mutationReport.passedAll ? 'text-emerald-400' : 'text-amber-300'}>
              {mutationReport.score} TRAPPED
            </span>
          </div>
          {mutationReport.items.map((m) => (
            <div key={m.id} className="flex items-start justify-between gap-2 border-t border-slate-800/70 pt-1">
              <div className="min-w-0">
                <span className={m.trapped ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                  {m.trapped ? '●' : '✖'} {m.id}
                </span>{' '}
                <span className="text-slate-200">{m.name}</span>
                <div className="text-slate-400">{m.detail}</div>
              </div>
              <span className="text-slate-500 shrink-0 tabular-nums">{m.latencyUs}µs</span>
            </div>
          ))}
        </div>
      )}

      {/* 48B LUT Microbenchmark Result */}
      {benchResult && (
        <div className="border border-slate-800 bg-slate-950/80 rounded p-2.5 font-mono text-[10px] space-y-1">
          <div className="flex items-center justify-between text-slate-300 font-semibold">
            <span>48B LUT vs JSON+Map ({benchResult.iterations} runs)</span>
            <span className="text-emerald-400 tabular-nums">{benchResult.speedupFactor}x faster</span>
          </div>
          <div className="text-slate-400 tabular-nums">
            LUT: <span className="text-white">{benchResult.lutP50Us}µs</span> p50 /{' '}
            <span className="text-white">{benchResult.lutP99Us}µs</span> p99 vs JSON:{' '}
            <span className="text-slate-200">{benchResult.jsonP50Us}µs</span> p50 /{' '}
            <span className="text-slate-200">{benchResult.jsonP99Us}µs</span> p99
          </div>
        </div>
      )}

      {/* Interactive Tier-1 Bit-Vector Gate */}
      <div className="border border-slate-800/90 bg-slate-950/60 rounded p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold text-slate-200 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-sky-400" />
            Tier-1 Bit-Vector Gate
          </span>
          <span
            className={`font-mono text-[10px] font-bold uppercase ${
              tier1.passed ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {tier1.passed ? '● PASS' : '✖ BLOCKED'} · {tier1.latencyUs} µs
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 font-mono text-[10px]">
          <label className="space-y-0.5">
            <span className="text-[9px] text-slate-400 block">child_cap</span>
            <input
              value={childCapHex}
              onChange={(e) => setChildCapHex(e.target.value)}
              className="w-full bg-black/70 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-[9px] text-slate-400 block">parent_cap</span>
            <input
              value={parentCapHex}
              onChange={(e) => setParentCapHex(e.target.value)}
              className="w-full bg-black/70 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none focus:border-[#FF6B00]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-[9px] text-slate-400 block">epoch_cur</span>
            <input
              type="number"
              value={epochCur}
              onChange={(e) => setEpochCur(Number(e.target.value))}
              className="w-full bg-black/70 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none focus:border-[#FF6B00] tabular-nums"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-[9px] text-slate-400 block">epoch_new</span>
            <input
              type="number"
              value={epochNew}
              onChange={(e) => setEpochNew(Number(e.target.value))}
              className="w-full bg-black/70 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none focus:border-[#FF6B00] tabular-nums"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-[9px] text-slate-400 block">header_bv</span>
            <input
              value={headerBvHex}
              onChange={(e) => setHeaderBvHex(e.target.value)}
              className="w-full bg-black/70 border border-slate-700 rounded px-1.5 py-1 text-slate-100 outline-none focus:border-[#FF6B00]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono">
          <span className={tier1.attenuationOk ? 'text-emerald-400' : 'text-red-400'}>
            attenuation {tier1.attenuationOk ? 'OK' : `FAIL (${tier1.escalationBitsHex})`}
          </span>
          <span className="text-slate-600">·</span>
          <span className={tier1.epochOk ? 'text-emerald-400' : 'text-red-400'}>
            epoch {tier1.epochOk ? 'OK' : 'MONOTONIC FAIL'}
          </span>
          <span className="text-slate-600">·</span>
          <span className={tier1.requiredMaskOk ? 'text-emerald-400' : 'text-red-400'}>
            req(0x0F) {tier1.requiredMaskOk ? 'OK' : 'MISSING'}
          </span>
          <span className="text-slate-600">·</span>
          <span className={tier1.forbiddenMaskOk ? 'text-emerald-400' : 'text-red-400'}>
            forb(0xF0) {tier1.forbiddenMaskOk ? 'CLEAR' : 'TAINTED'}
          </span>
        </div>
      </div>

      {/* Hardware Memory-Ordering Reference (Compact) */}
      <div className="border-t border-slate-800 pt-2.5 text-[10px] font-mono text-slate-400 space-y-1">
        <div className="text-slate-300 uppercase tracking-wider font-semibold">
          Hardware Atomics Lowering Reference
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-slate-200">x86-64 (TSO)</div>
            <div>MOV / LOCK / MFENCE</div>
          </div>
          <div>
            <div className="text-slate-200">ARM64 (Weak)</div>
            <div>LDAR / STLR / DMB ISH</div>
          </div>
          <div>
            <div className="text-slate-200">ARMv8.1+ LSE</div>
            <div>LDADD / SWP / CAS</div>
          </div>
        </div>
      </div>
    </div>
  );
};
