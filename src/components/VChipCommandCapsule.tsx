import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Binary,
  Check,
  Copy,
  Database,
  GitFork,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Skull,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  advanceGnomLedgerHash,
  createInitialGateSnapshot,
  decodeVChipFrame,
  encodeVChipFrame,
  GateLedgerEntry,
  GateVerdictCode,
  simulateWalFaultBarrier,
  VCHIP_MAGIC_BYTE,
  VChipGateSnapshot,
  WalTrialOutcome,
} from '../engine/vchipEngine';
import {
  FALSIFIER_SUMMARY_PHASES,
  MASTER_HASH_MANIFEST,
  MASTER_PROOF_META,
} from '../data/masterProof';

type InnerTab = 'gate' | 'wire' | 'wal' | 'proof';
type ManifestFilter = 'all' | 'engine' | 'evidence' | 'zombie';

interface VChipCommandCapsuleProps {
  slotMode: 'A' | 'B';
  runId: string;
  systemEpoch: number;
  auditHash: string;
  eStopActive: boolean;
}

const VERDICT_STYLE: Record<GateVerdictCode, string> = {
  ALLOW: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30',
  ALLOW_TARPIT_VOID: 'text-amber-300 border-amber-500/40 bg-amber-950/30',
  DENY_STALE_EPOCH: 'text-red-300 border-red-500/40 bg-red-950/30',
  DENY_WRONG_HOLDER: 'text-red-300 border-red-500/40 bg-red-950/30',
  DENY_NODE_REVOKED: 'text-red-300 border-red-500/40 bg-red-950/30',
  DENY_REPLAYED_OPERATION: 'text-orange-300 border-orange-500/40 bg-orange-950/30',
  DENY_BUDGET_EXCEEDED: 'text-red-300 border-red-500/40 bg-red-950/30',
  DENY_RESOURCE_CEILING_EXCEEDED: 'text-red-300 border-red-500/40 bg-red-950/30',
  DENY_ANCESTOR_CEILING: 'text-red-300 border-red-500/40 bg-red-950/30',
};

export const VChipCommandCapsule: React.FC<VChipCommandCapsuleProps> = ({
  slotMode,
  runId,
  systemEpoch,
  auditHash,
  eStopActive,
}) => {
  const [tab, setTab] = useState<InnerTab>('gate');
  const [gate, setGate] = useState<VChipGateSnapshot>(() => createInitialGateSnapshot());
  const seenOpsRef = useRef<Set<string>>(new Set());
  const lastOpIdRef = useRef<string | null>(null);
  const previousHolderRef = useRef<string | null>(null);
  const opSeqRef = useRef<number>(1);

  const [wireBadMagic, setWireBadMagic] = useState(false);
  const [tamperReport, setTamperReport] = useState<{
    status: 'clean' | 'tampered';
    httpStatus: 200 | 403;
    detail: string;
  } | null>(null);

  const [walTrials, setWalTrials] = useState<WalTrialOutcome[]>([]);
  const [manifestFilter, setManifestFilter] = useState<ManifestFilter>('all');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const framedPacket = useMemo(() => {
    const payload = {
      execution_id: gate.executionId,
      run_id: runId,
      epoch: systemEpoch,
      holder: gate.currentHolder,
      lineage: gate.activeLineages[0],
      audit_digest: auditHash.slice(0, 16),
      sink_counter: gate.sinkCounter,
    };
    return encodeVChipFrame(payload, wireBadMagic ? 0x50 : VCHIP_MAGIC_BYTE);
  }, [gate.executionId, gate.currentHolder, gate.activeLineages, gate.sinkCounter, runId, systemEpoch, auditHash, wireBadMagic]);

  const decodedPacket = useMemo(() => decodeVChipFrame(framedPacket.frameBytes), [framedPacket]);

  const appendEntry = (
    opId: string,
    holder: string,
    epoch: number,
    status: GateVerdictCode,
    realMutation: boolean,
    note: string
  ): GateLedgerEntry => ({
    id: `gl_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
    ts: new Date().toISOString().slice(11, 19),
    opId,
    holder,
    epoch,
    status,
    realMutation,
    note,
  });

  const handleIssueValidOp = async (budgetDelta = 1) => {
    if (eStopActive) {
      setGate((prev) => ({
        ...prev,
        log: [
          appendEntry('ESTOP_LOCK', prev.currentHolder, prev.currentEpoch, 'DENY_RESOURCE_CEILING_EXCEEDED', false, 'Blocked by Zone 1 E-STOP (HTTP 423).'),
          ...prev.log,
        ].slice(0, 24),
      }));
      return;
    }

    const opId = `op_${String(opSeqRef.current++).padStart(4, '0')}`;
    if (gate.leaseConsumed + budgetDelta > gate.leaseMaxBudget) {
      setGate((prev) => ({
        ...prev,
        log: [
          appendEntry(opId, prev.currentHolder, prev.currentEpoch, 'DENY_BUDGET_EXCEEDED', false, `CAPPO lease ceiling hit (${prev.leaseConsumed + budgetDelta}/${prev.leaseMaxBudget}).`),
          ...prev.log,
        ].slice(0, 24),
      }));
      return;
    }

    seenOpsRef.current.add(opId);
    lastOpIdRef.current = opId;
    const nextCounter = gate.sinkCounter + 1;
    const nextHash = await advanceGnomLedgerHash(gate.stateHash, 'REALITY_SINK', gate.activeLineages[0], gate.currentEpoch, {
      opId,
      delta: budgetDelta,
      nextCounter,
    });
    const entry = appendEntry(
      opId,
      gate.currentHolder,
      gate.currentEpoch,
      'ALLOW',
      true,
      `Sink ${gate.sinkCounter} -> ${nextCounter} (+${budgetDelta} budget)`
    );
    setGate((prev) => ({
      ...prev,
      sinkCounter: nextCounter,
      stateHash: nextHash.slice(0, 16).toUpperCase(),
      consumedOps: prev.consumedOps + 1,
      leaseConsumed: prev.leaseConsumed + budgetDelta,
      log: [entry, ...prev.log].slice(0, 24),
    }));
  };

  const handleHandoff = () => {
    const oldHolder = gate.currentHolder;
    const nextHolder = oldHolder === 'EARTH_PRIMARY' ? 'MARS_FALLBACK' : 'EARTH_PRIMARY';
    const nextEpoch = gate.currentEpoch + 1;
    previousHolderRef.current = oldHolder;
    const entry = appendEntry(
      `handoff_e${nextEpoch}`,
      nextHolder,
      nextEpoch,
      'ALLOW',
      false,
      `Lease handed off ${oldHolder} -> ${nextHolder}; epoch advanced to ${nextEpoch}.`
    );
    setGate((prev) => ({
      ...prev,
      currentHolder: nextHolder,
      currentEpoch: nextEpoch,
      log: [entry, ...prev.log].slice(0, 24),
    }));
  };

  const handleRevokeOldHolder = () => {
    const target = previousHolderRef.current || (gate.currentHolder === 'EARTH_PRIMARY' ? 'MARS_FALLBACK' : 'EARTH_PRIMARY');
    setGate((prev) => {
      if (prev.revokedNodes.includes(target)) return prev;
      return {
        ...prev,
        revokedNodes: [...prev.revokedNodes, target],
        log: [
          appendEntry(`revoke_${target}`, prev.currentHolder, prev.currentEpoch, 'DENY_NODE_REVOKED', false, `${target} permanently revoked on authority gate.`),
          ...prev.log,
        ].slice(0, 24),
      };
    });
  };

  const handleZombieStrike = () => {
    const staleHolder = previousHolderRef.current || (gate.currentHolder === 'EARTH_PRIMARY' ? 'MARS_FALLBACK' : 'EARTH_PRIMARY');
    const staleEpoch = Math.max(0, gate.currentEpoch - 1);
    const isRevoked = gate.revokedNodes.includes(staleHolder);
    const entries: GateLedgerEntry[] = [];
    for (let i = 1; i <= 5; i += 1) {
      const verdict: GateVerdictCode = isRevoked ? 'DENY_NODE_REVOKED' : staleEpoch < gate.currentEpoch ? 'DENY_STALE_EPOCH' : 'DENY_WRONG_HOLDER';
      entries.push(
        appendEntry(
          `zombie_${staleEpoch}_${i}`,
          staleHolder,
          staleEpoch,
          verdict,
          false,
          `Blocked stale holder write; sink stays ${gate.sinkCounter}.`
        )
      );
    }
    setGate((prev) => ({
      ...prev,
      log: [...entries, ...prev.log].slice(0, 24),
    }));
  };

  const handleTestReplay = () => {
    const opId = lastOpIdRef.current;
    if (!opId || !seenOpsRef.current.has(opId)) {
      setGate((prev) => ({
        ...prev,
        log: [
          appendEntry('replay_none', prev.currentHolder, prev.currentEpoch, 'DENY_REPLAYED_OPERATION', false, 'Issue at least one valid op first to test replay.'),
          ...prev.log,
        ].slice(0, 24),
      }));
      return;
    }
    setGate((prev) => ({
      ...prev,
      log: [
        appendEntry(opId, prev.currentHolder, prev.currentEpoch, 'DENY_REPLAYED_OPERATION', false, `Duplicate op ${opId} rejected; sink unchanged at ${prev.sinkCounter}.`),
        ...prev.log,
      ].slice(0, 24),
    }));
  };

  const handleTarpitGhost = () => {
    const opId = `ghost_${String(opSeqRef.current++).padStart(4, '0')}`;
    setGate((prev) => ({
      ...prev,
      tarpitHits: prev.tarpitHits + 1,
      log: [
        appendEntry(opId, 'ADVERSARY_GHOST', prev.currentEpoch, 'ALLOW_TARPIT_VOID', false, `real_state_mutation=false; sink remains ${prev.sinkCounter}.`),
        ...prev.log,
      ].slice(0, 24),
    }));
  };

  const handleTimelineFork = () => {
    setGate((prev) => {
      const nextIdx = prev.activeLineages.length + 1;
      const forkName = `L${nextIdx}_TIMELINE_FORK`;
      return {
        ...prev,
        activeLineages: [...prev.activeLineages, forkName],
        log: [
          appendEntry(`fork_${nextIdx}`, prev.currentHolder, prev.currentEpoch, 'ALLOW', false, `Spawned ${forkName} isolated from L1_PRIMARY.`),
          ...prev.log,
        ].slice(0, 24),
      };
    });
  };

  const handleTamperCheck = (tampered: boolean) => {
    if (tampered) {
      setTamperReport({
        status: 'tampered',
        httpStatus: 403,
        detail: `INSIDER_TAMPERING_DETECTED: disk counter ${gate.sinkCounter + 999} != ledger ${gate.sinkCounter} -> ISOLATE_NODE_AND_ROUTE_AROUND`,
      });
    } else {
      setTamperReport({
        status: 'clean',
        httpStatus: 200,
        detail: `LEDGER_MATCH_OK: disk counter ${gate.sinkCounter} matches state hash ${gate.stateHash}`,
      });
    }
  };

  const handleRunWalBarrier = (barrier: 'A' | 'B' | 'C') => {
    const outcome = simulateWalFaultBarrier(barrier, `wal_${barrier}_${String(opSeqRef.current++).padStart(3, '0')}`);
    setWalTrials((prev) => [outcome, ...prev].slice(0, 8));
  };

  const handleResetGate = () => {
    seenOpsRef.current.clear();
    lastOpIdRef.current = null;
    previousHolderRef.current = null;
    opSeqRef.current = 1;
    setGate(createInitialGateSnapshot());
    setTamperReport(null);
  };

  const handleCopyHash = (hash: string) => {
    try {
      navigator.clipboard?.writeText(hash);
      setCopiedHash(hash);
      window.setTimeout(() => setCopiedHash(null), 1500);
    } catch {
      // clipboard unavailable in restricted contexts
    }
  };

  const filteredManifest = useMemo(() => {
    if (manifestFilter === 'all') return MASTER_HASH_MANIFEST;
    return MASTER_HASH_MANIFEST.filter((m) => m.category === manifestFilter);
  }, [manifestFilter]);

  const budgetPct = Math.min(100, Math.round((gate.leaseConsumed / gate.leaseMaxBudget) * 100));

  if (slotMode === 'B') {
    return (
      <div className="p-4 bg-[#090d14] text-slate-200 font-mono space-y-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            V-Chip Gate Readout
          </span>
          <span className="text-slate-500">Sim · Slot B</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">Active Holder</div>
            <div className="text-xs font-bold text-sky-300 truncate mt-0.5">{gate.currentHolder}</div>
          </div>
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">Gate Epoch</div>
            <div className="text-sm font-bold text-white tabular-nums mt-0.5">E{gate.currentEpoch}</div>
          </div>
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">Reality Sink</div>
            <div className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">{gate.sinkCounter}</div>
          </div>
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5">
            <div className="text-[9px] text-slate-500 uppercase">0x51 Wire / Void</div>
            <div className="text-xs font-bold tabular-nums mt-0.5 flex items-center gap-1.5">
              <span className={decodedPacket.ok ? 'text-emerald-300' : 'text-red-300'}>
                {decodedPacket.httpStatus}
              </span>
              <span className="text-slate-600">/</span>
              <span className="text-amber-300">{gate.tarpitHits} void</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3.5 bg-[#090d14] text-slate-200 font-mono text-[11px] space-y-3">
      {/* Honesty bar + inner tab switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'gate' as InnerTab, label: 'Gate & Zombie', icon: ShieldAlert },
            { id: 'wire' as InnerTab, label: '0x51 & Tarpit', icon: Binary },
            { id: 'wal' as InnerTab, label: 'WAL A/B/C', icon: HardDrive },
            { id: 'proof' as InnerTab, label: 'Earth↔Mars Proof', icon: Activity },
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
          {tab === 'proof' ? 'Verbatim 2026-09-19 Logs' : 'Local In-Browser Sim'}
        </span>
      </div>

      {/* TAB 1: Gate & Zombie */}
      {tab === 'gate' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Holder</div>
              <div className="text-xs font-bold text-sky-300 truncate">{gate.currentHolder}</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Epoch</div>
              <div className="text-xs font-bold text-white tabular-nums">E{gate.currentEpoch}</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">Reality Sink</div>
              <div className="text-xs font-bold text-emerald-300 tabular-nums">{gate.sinkCounter}</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] p-2">
              <div className="text-[9px] text-slate-500 uppercase">State Hash</div>
              <div className="text-[10px] font-bold text-amber-200 truncate">{gate.stateHash}</div>
            </div>
          </div>

          {/* CAPPO Lease bar */}
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400">CAPPO Lease Budget ({gate.allowedResources.join(', ')})</span>
              <span className="tabular-nums text-slate-200">
                {gate.leaseConsumed.toLocaleString()} / {gate.leaseMaxBudget.toLocaleString()} ({budgetPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded overflow-hidden">
              <div
                className={`h-full transition-all ${budgetPct >= 90 ? 'bg-red-500' : 'bg-[#FF6B00]'}`}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
            {gate.revokedNodes.length > 0 && (
              <div className="text-[9px] text-red-300">
                Revoked nodes: {gate.revokedNodes.join(', ')}
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => handleIssueValidOp(1)}
              className="px-2.5 py-1.5 rounded border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-200 text-[10px] font-semibold cursor-pointer"
            >
              Issue Valid Op
            </button>
            <button
              onClick={() => handleIssueValidOp(10000)}
              className="px-2.5 py-1.5 rounded border border-sky-500/40 bg-sky-950/30 hover:bg-sky-900/40 text-sky-200 text-[10px] font-semibold cursor-pointer"
            >
              Consume 10k Chunk
            </button>
            <button
              onClick={handleHandoff}
              className="px-2.5 py-1.5 rounded border border-[#FF6B00]/50 bg-[#FF6B00]/15 hover:bg-[#FF6B00]/25 text-[#ffb074] text-[10px] font-semibold cursor-pointer"
            >
              Handoff Earth↔Mars
            </button>
            <button
              onClick={handleRevokeOldHolder}
              className="px-2.5 py-1.5 rounded border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/40 text-amber-200 text-[10px] cursor-pointer"
            >
              Revoke Old Holder
            </button>
            <button
              onClick={handleZombieStrike}
              className="px-2.5 py-1.5 rounded border border-red-500/45 bg-red-950/30 hover:bg-red-900/40 text-red-200 text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <Skull className="w-3 h-3" />
              Fire Zombie Strike (5 stale)
            </button>
            <button
              onClick={handleTestReplay}
              className="px-2.5 py-1.5 rounded border border-orange-500/40 bg-orange-950/30 hover:bg-orange-900/40 text-orange-200 text-[10px] cursor-pointer"
            >
              Test Replay
            </button>
            <button
              onClick={handleResetGate}
              className="px-2 py-1.5 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300 text-[10px] flex items-center gap-1 cursor-pointer ml-auto"
            >
              <RefreshCw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Gate verdict log */}
          <div className="rounded border border-slate-800 bg-[#06090e] max-h-44 overflow-y-auto divide-y divide-slate-800/80">
            {gate.log.length === 0 ? (
              <div className="p-3 text-center text-[10px] text-slate-500">
                No gate verdicts yet. Issue an op, hand off epoch, or fire a zombie strike.
              </div>
            ) : (
              gate.log.map((entry) => (
                <div key={entry.id} className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-600 tabular-nums shrink-0">{entry.ts}</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${VERDICT_STYLE[entry.status]}`}>
                      {entry.status}
                    </span>
                    <span className="text-slate-300 truncate">{entry.opId}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] shrink-0">
                    <span className="text-slate-500">{entry.holder} · E{entry.epoch}</span>
                    <span className={entry.realMutation ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                      {entry.realMutation ? 'MUTATED' : 'NOOP'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 0x51 Binary Wire & Tarpit */}
      {tab === 'wire' && (
        <div className="space-y-3">
          <div className="rounded border border-slate-800 bg-[#06090e] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Binary className="w-3.5 h-3.5 text-[#FF6B00]" />
                V-Chip Frame Envelope <span className="text-slate-500">(struct !BI + JSON)</span>
              </div>
              <button
                onClick={() => setWireBadMagic((v) => !v)}
                className={`px-2 py-1 rounded border text-[9px] font-bold uppercase cursor-pointer ${
                  wireBadMagic
                    ? 'border-red-500/60 bg-red-950/40 text-red-200'
                    : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                }`}
              >
                {wireBadMagic ? 'Testing Bad Magic 0x50' : 'Valid Magic 0x51 (Test 0x50)'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[10px]">
              <div className="rounded border border-slate-800 bg-[#090d14] p-2">
                <div className="text-[9px] text-slate-500">5-Byte Header</div>
                <div className="font-bold text-amber-300 tracking-wider">{framedPacket.headerHex}</div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d14] p-2">
                <div className="text-[9px] text-slate-500">Body / Total</div>
                <div className="font-bold text-white tabular-nums">
                  {framedPacket.lengthBytes}B / {framedPacket.totalBytes}B
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d14] p-2">
                <div className="text-[9px] text-slate-500">Decoder Status</div>
                <div className={`font-bold ${decodedPacket.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                  HTTP {decodedPacket.httpStatus}
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-400 break-all bg-[#090d14] border border-slate-800 rounded p-2">
              <span className="text-slate-500">hex[0..48]: </span>
              {framedPacket.fullHexPreview}
            </div>
            <div className={`text-[10px] px-2 py-1.5 rounded border ${
              decodedPacket.ok
                ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                : 'border-red-500/40 bg-red-950/30 text-red-200'
            }`}>
              {decodedPacket.reason}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded border border-slate-800 bg-[#06090e] p-3 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-amber-300">
                Ghost Workload Tarpit
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Routes adversarial requests into <span className="text-slate-200">ALLOW_TARPIT_VOID</span> with <span className="text-slate-200">real_state_mutation=false</span> so sink state stays untouched.
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={handleTarpitGhost}
                  className="px-2.5 py-1.5 rounded border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
                >
                  Trigger Ghost Void
                </button>
                <span className="text-[10px] text-slate-300 tabular-nums">
                  {gate.tarpitHits} void · sink {gate.sinkCounter}
                </span>
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-[#06090e] p-3 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <GitFork className="w-3 h-3" />
                Insider Tamper & Fork
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => handleTamperCheck(false)}
                  className="px-2 py-1 rounded border border-emerald-500/40 bg-emerald-950/30 text-emerald-200 text-[9px] cursor-pointer"
                >
                  Verify Disk
                </button>
                <button
                  onClick={() => handleTamperCheck(true)}
                  className="px-2 py-1 rounded border border-red-500/40 bg-red-950/30 text-red-200 text-[9px] cursor-pointer"
                >
                  Simulate Tamper
                </button>
                <button
                  onClick={handleTimelineFork}
                  className="px-2 py-1 rounded border border-sky-500/40 bg-sky-950/30 text-sky-200 text-[9px] cursor-pointer"
                >
                  Fork L2 Timeline
                </button>
              </div>
              <div className="text-[9px] text-slate-400">
                Lineages: {gate.activeLineages.join(', ')}
              </div>
              {tamperReport && (
                <div className={`text-[9px] p-1.5 rounded border break-words ${
                  tamperReport.status === 'tampered'
                    ? 'border-red-500/40 bg-red-950/30 text-red-200'
                    : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                }`}>
                  HTTP {tamperReport.httpStatus} · {tamperReport.detail}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Atomic WAL Fault Barriers A / B / C */}
      {tab === 'wal' && (
        <div className="space-y-3">
          <div className="rounded border border-slate-800 bg-[#06090e] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-200">
                Atomic WAL Fault Barriers (vchip_atomic_reality_sink.py)
              </div>
              <span className="text-[10px] text-emerald-300 font-bold">
                #DurableConsequences(P) &le; 1
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Simulate hard-kill crashes at each WAL fsync boundary and inspect recovery + retry idempotency.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => handleRunWalBarrier('A')}
                className="p-2 rounded border border-slate-700 hover:border-[#FF6B00] bg-[#090d14] text-left cursor-pointer transition-colors"
              >
                <div className="text-[10px] font-bold text-[#ffb074]">Barrier A</div>
                <div className="text-[9px] text-slate-400">Kill before RECORD_CONSUME</div>
              </button>
              <button
                onClick={() => handleRunWalBarrier('B')}
                className="p-2 rounded border border-slate-700 hover:border-[#FF6B00] bg-[#090d14] text-left cursor-pointer transition-colors"
              >
                <div className="text-[10px] font-bold text-[#ffb074]">Barrier B</div>
                <div className="text-[9px] text-slate-400">Kill after CONSUME, pre-COMMIT</div>
              </button>
              <button
                onClick={() => handleRunWalBarrier('C')}
                className="p-2 rounded border border-slate-700 hover:border-[#FF6B00] bg-[#090d14] text-left cursor-pointer transition-colors"
              >
                <div className="text-[10px] font-bold text-[#ffb074]">Barrier C</div>
                <div className="text-[9px] text-slate-400">Kill after COMMIT, pre-ACK</div>
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {walTrials.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#06090e] p-3 text-center text-[10px] text-slate-500">
                Select Barrier A, B, or C above to run a simulated crash-recovery trial.
              </div>
            ) : (
              walTrials.map((t) => (
                <div key={t.opId} className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">Barrier {t.barrier} · {t.opId}</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                      t.retryOutcome === 'ALLOW (COMMITTED)'
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                        : 'border-orange-500/40 bg-orange-950/30 text-orange-300'
                    }`}>
                      {t.retryOutcome}
                    </span>
                  </div>
                  <div className="text-slate-400">{t.initialCommitState}</div>
                  <div className="text-slate-300">{t.recoveryAction}</div>
                  <div className="text-[9px] text-emerald-400">
                    Durable count: {t.durableCount} · Invariant holds: {t.invariantHolds ? 'TRUE' : 'FALSE'}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Verbatim Earth↔Mars Proof Evidence */}
      {tab === 'proof' && (
        <div className="space-y-3">
          {/* Topology & substrate memory constraints */}
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <span className="text-slate-200 font-bold flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-sky-400" />
                Earth {MASTER_PROOF_META.earthIp} ↔ Mars {MASTER_PROOF_META.marsIp}
              </span>
              <span className="text-slate-500">
                Jupiter {MASTER_PROOF_META.jupiterGate} / 18040
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[9px]">
              <div className="rounded border border-slate-800 bg-[#090d14] p-1.5">
                <div className="text-slate-500">Earth RAM</div>
                <div className="text-slate-200 font-bold tabular-nums">
                  {MASTER_PROOF_META.earthSubstrate.totalRamMb.toLocaleString()} MB
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d14] p-1.5">
                <div className="text-slate-500">Avail Physical</div>
                <div className="text-amber-300 font-bold tabular-nums">
                  ~{MASTER_PROOF_META.earthSubstrate.availablePhysicalRamMb.toLocaleString()} MB
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d14] p-1.5">
                <div className="text-slate-500">Avail Virtual</div>
                <div className="text-red-300 font-bold tabular-nums">
                  ~{MASTER_PROOF_META.earthSubstrate.availableVirtualMb} MB
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#090d14] p-1.5">
                <div className="text-slate-500">Chunk Aperture</div>
                <div className="text-emerald-300 font-bold tabular-nums">
                  {MASTER_PROOF_META.earthSubstrate.chunkAperture.toLocaleString()} ops
                </div>
              </div>
            </div>
          </div>

          {/* Recharts Latency Chart from summary.json */}
          <div className="rounded border border-slate-800 bg-[#06090e] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between text-[10px]">
              <span className="text-slate-300 font-bold">
                Falsifier Latency (p50 vs p99 ms) · Target :{MASTER_PROOF_META.falsifierTargetPort}
              </span>
              <span className="text-[9px] text-slate-500 tabular-nums">
                Epoch {MASTER_PROOF_META.epoch}
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={FALSIFIER_SUMMARY_PHASES} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#334155' }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#334155' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d14',
                      borderColor: '#334155',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Bar dataKey="p50Ms" name="p50 (ms)" fill="#38bdf8" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="p99Ms" name="p99 (ms)" fill="#FF6B00" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {/* Compact failure counts table */}
            <div className="overflow-x-auto">
              <table className="w-full text-[9px] text-left tabular-nums">
                <thead className="text-slate-500 border-b border-slate-800">
                  <tr>
                    <th className="py-1 pr-2">Phase</th>
                    <th className="py-1 pr-2">200 / Req</th>
                    <th className="py-1 pr-2">Proto Err</th>
                    <th className="py-1">Timeout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {FALSIFIER_SUMMARY_PHASES.map((p) => (
                    <tr key={p.phase} className={p.phase === 'STALE_EPOCH' ? 'bg-amber-950/20' : ''}>
                      <td className="py-1 pr-2 text-slate-300">{p.phase}</td>
                      <td className="py-1 pr-2 text-slate-200">{p.http200}/{p.requests}</td>
                      <td className={`py-1 pr-2 ${p.remoteProtocolErrors > 0 ? 'text-red-300' : 'text-emerald-400'}`}>
                        {p.remoteProtocolErrors}
                      </td>
                      <td className={p.readTimeouts > 0 ? 'text-amber-300' : 'text-slate-500'}>
                        {p.readTimeouts}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Honest caveats */}
          <div className="rounded border border-amber-500/35 bg-amber-950/20 p-2.5 space-y-1">
            <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Evidence Caveats (summary.json)
            </div>
            {MASTER_PROOF_META.importantNotes.map((note, idx) => (
              <p key={idx} className="text-[9px] text-amber-100/85 leading-relaxed">
                {note}
              </p>
            ))}
          </div>

          {/* Filterable SHA-256 manifest */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">
                SHA-256 Manifest ({filteredManifest.length})
              </span>
              <div className="flex gap-1">
                {(['all', 'engine', 'evidence', 'zombie'] as ManifestFilter[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setManifestFilter(f)}
                    className={`px-2 py-0.5 rounded border text-[9px] uppercase cursor-pointer ${
                      manifestFilter === f
                        ? 'border-[#FF6B00] text-[#ffb074] bg-[#FF6B00]/10'
                        : 'border-slate-800 text-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-[#06090e] max-h-40 overflow-y-auto divide-y divide-slate-800/70">
              {filteredManifest.map((entry) => (
                <div key={entry.filename} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[9px]">
                  <div className="min-w-0">
                    <div className="text-slate-200 truncate">{entry.filename}</div>
                    <div className="text-slate-500 truncate">{entry.sha256}</div>
                  </div>
                  <button
                    onClick={() => handleCopyHash(entry.sha256)}
                    title="Copy SHA-256"
                    className="p-1 rounded border border-slate-800 hover:border-slate-600 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedHash === entry.sha256 ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
