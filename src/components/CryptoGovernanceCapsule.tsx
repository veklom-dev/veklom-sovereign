import React, { useState } from 'react';
import { Lock, ShieldCheck, ShieldAlert, KeyRound, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  canonicalizeRfc8785,
  sealWithAes256Gcm,
  verifyAes256GcmSeal,
  GcmSealBundle,
  EpochGateEvaluation,
} from '../engine/cryptoGovernance';
import { RiskLevel, TerminalEvent } from '../types';

interface CryptoGovernanceCapsuleProps {
  slotMode: 'A' | 'B';
  systemEpoch: number;
  runId: string;
  repoUrl: string;
  riskLevel: RiskLevel;
  auditHash: string;
  events: TerminalEvent[];
  eStopActive: boolean;
  epochHistory: EpochGateEvaluation[];
  onSubmitEpochCommand: (commandEpoch: number, idempotencyKey: string) => EpochGateEvaluation;
}

export const CryptoGovernanceCapsule: React.FC<CryptoGovernanceCapsuleProps> = ({
  slotMode,
  systemEpoch,
  runId,
  repoUrl,
  riskLevel,
  auditHash,
  events,
  eStopActive,
  epochHistory,
  onSubmitEpochCommand,
}) => {
  const [cmdEpoch, setCmdEpoch] = useState(systemEpoch + 1);
  const [idemKey, setIdemKey] = useState(`estop_${systemEpoch + 1}`);
  const [lastEval, setLastEval] = useState<EpochGateEvaluation | null>(null);
  const [sealBundle, setSealBundle] = useState<GcmSealBundle | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sealing, setSealing] = useState(false);

  const snapshotPayload = {
    run_id: runId,
    repo_url: repoUrl,
    risk_level: riskLevel,
    events_count: events.length,
    audit_hash_sha256: auditHash,
    estop_active: eStopActive,
    epoch: systemEpoch,
    schema: 'veklom.vdr.aiss.v2',
  };

  const canonicalPreview = canonicalizeRfc8785(snapshotPayload);

  const handleTestEpoch = (overrideEpoch?: number, overrideKey?: string) => {
    const targetEpoch = overrideEpoch ?? cmdEpoch;
    const key = overrideKey ?? idemKey;
    const res = onSubmitEpochCommand(targetEpoch, key);
    setLastEval(res);
    if (res.accepted) {
      setCmdEpoch(res.nextSystemEpoch + 1);
      setIdemKey(`estop_${res.nextSystemEpoch + 1}`);
    }
  };

  const handleSeal = async () => {
    setSealing(true);
    setVerifyMsg(null);
    const tsNs = BigInt(Math.round(performance.timeOrigin * 1e6 + performance.now() * 1e6));
    const bundle = await sealWithAes256Gcm(snapshotPayload, systemEpoch, tsNs);
    setSealBundle(bundle);
    setSealing(false);
  };

  const handleVerify = async (tamperBit: boolean) => {
    if (!sealBundle) return;
    const res = await verifyAes256GcmSeal(sealBundle, tamperBit);
    setVerifyMsg({ ok: res.verified, text: res.message });
  };

  if (slotMode === 'B') {
    return (
      <div className="p-4 space-y-3 font-mono">
        <div
          className={`border rounded-md p-3.5 flex items-center justify-between ${
            eStopActive
              ? 'border-red-500/45 bg-red-950/20 text-red-300'
              : 'border-emerald-500/35 bg-emerald-950/15 text-emerald-300'
          }`}
        >
          <div>
            <div className="text-[10px] uppercase opacity-75">Slot B · Cryptographic Seal</div>
            <div className="text-base font-bold mt-0.5">
              E_sys = {systemEpoch} · {eStopActive ? 'HTTP 423 LOCKED' : 'OPEN / MONITORED'}
            </div>
          </div>
          <Lock className="w-6 h-6 shrink-0 opacity-90" />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">ART. 14(4)(a)</div>
            <div className="text-emerald-400 font-semibold mt-0.5">Competency</div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">ART. 14(4)(b)</div>
            <div className="text-sky-300 font-semibold mt-0.5">Anti-Bias</div>
          </div>
          <div className="border border-slate-800 bg-slate-950/60 p-2 rounded">
            <div className="text-slate-400">ART. 14(4)(d)</div>
            <div className="text-[#FF6B00] font-semibold mt-0.5">Epoch Stop</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 text-xs">
      {/* Epoch-Fenced E-Stop Gate */}
      <div className="border border-slate-800 bg-slate-950/70 rounded p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
          <span className="text-[11px] font-semibold text-slate-100 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#FF6B00]" />
            Epoch-Fenced Gate (HTTP 423)
          </span>
          <span className="text-[10px] text-sky-300 tabular-nums">
            E_sys = {systemEpoch}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10px]">
          <label className="space-y-0.5">
            <span className="text-slate-400 block">E_cmd</span>
            <input
              type="number"
              value={cmdEpoch}
              onChange={(e) => setCmdEpoch(Number(e.target.value))}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white outline-none focus:border-[#FF6B00] tabular-nums"
            />
          </label>
          <label className="space-y-0.5 sm:col-span-2">
            <span className="text-slate-400 block">Idempotency Key</span>
            <input
              value={idemKey}
              onChange={(e) => setIdemKey(e.target.value)}
              className="w-full bg-black/70 border border-slate-700 rounded px-2 py-1 text-white outline-none focus:border-[#FF6B00]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            onClick={() => handleTestEpoch()}
            className="px-2.5 py-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 font-semibold cursor-pointer"
          >
            Submit E_cmd
          </button>
          <button
            onClick={() => handleTestEpoch(systemEpoch, `replay_${Date.now()}`)}
            className="px-2.5 py-1.5 rounded border border-red-500/40 bg-red-950/30 hover:bg-red-900/40 text-red-300 font-semibold cursor-pointer"
          >
            Test Stale Replay (423)
          </button>
        </div>

        {lastEval && (
          <div
            className={`font-mono text-[10px] rounded border p-2 ${
              lastEval.accepted
                ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-300'
                : 'border-red-500/40 bg-red-950/25 text-red-300'
            }`}
          >
            <span className="font-bold">HTTP {lastEval.httpStatus}</span> · {lastEval.reason}
          </div>
        )}

        {epochHistory.length > 0 && (
          <div className="max-h-[76px] overflow-y-auto space-y-1 font-mono text-[9px] text-slate-400 border-t border-slate-800 pt-1.5">
            {epochHistory.slice(0, 4).map((h, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <span className={h.accepted ? 'text-emerald-400' : 'text-red-400'}>
                  [{h.httpStatus}] E_cmd={h.commandEpoch}
                </span>
                <span className="truncate">{h.idempotencyKey}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RFC 8785 JCS + Real Web Crypto AES-256-GCM */}
      <div className="border border-slate-800 bg-slate-950/70 rounded p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
          <span className="text-[11px] font-semibold text-slate-100 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-sky-400" />
            RFC 8785 JCS & AES-256-GCM Seal
          </span>
          <button
            onClick={handleSeal}
            disabled={sealing}
            className="px-2.5 py-1 rounded border border-[#FF6B00]/50 bg-[#FF6B00]/15 hover:bg-[#FF6B00]/25 text-[#ffb074] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {sealing ? 'Sealing...' : 'Seal Snapshot'}
          </button>
        </div>

        <pre className="bg-[#06090e] border border-slate-800 rounded p-2 font-mono text-[10px] text-slate-300 overflow-x-auto select-text">
          <code>{canonicalPreview}</code>
        </pre>

        {sealBundle && (
          <div className="space-y-2 font-mono text-[10px] border-t border-slate-800 pt-2">
            <div className="text-slate-400 truncate" title={sealBundle.sha256Digest}>
              SHA-256: <span className="text-emerald-300">{sealBundle.sha256Digest}</span>
            </div>
            <div className="text-slate-400 truncate" title={sealBundle.aadText}>
              AAD: <span className="text-sky-300">{sealBundle.aadText}</span>
            </div>
            <div className="text-slate-400 truncate" title={sealBundle.authTagHex}>
              128-bit GHASH Tag: <span className="text-amber-300">{sealBundle.authTagHex}</span>
            </div>
            <div className="text-slate-500 truncate" title={sealBundle.ciphertextHex}>
              Ciphertext: {sealBundle.ciphertextHex.slice(0, 64)}...
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                onClick={() => handleVerify(false)}
                className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3 h-3" />
                Verify Clean
              </button>
              <button
                onClick={() => handleVerify(true)}
                className="px-2.5 py-1 rounded border border-red-500/40 bg-red-950/30 text-red-300 hover:bg-red-900/40 flex items-center gap-1 cursor-pointer"
              >
                <ShieldAlert className="w-3 h-3" />
                Flip 1 Bit (Tamper Test)
              </button>
            </div>
            {verifyMsg && (
              <div
                className={`p-2 rounded border flex items-center gap-1.5 ${
                  verifyMsg.ok
                    ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-300'
                    : 'border-red-500/40 bg-red-950/25 text-red-300'
                }`}
              >
                {verifyMsg.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{verifyMsg.text}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* EU AI Act Article 14 & AISS v2.0 Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10px]">
        <div className="border border-slate-800 bg-slate-950/50 rounded p-2">
          <div className="text-emerald-400 font-semibold">Art. 14(4)(a)</div>
          <div className="text-slate-300 mt-0.5">Studio Mode shares Watch Mode templates for auditable competency.</div>
        </div>
        <div className="border border-slate-800 bg-slate-950/50 rounded p-2">
          <div className="text-sky-300 font-semibold">Art. 14(4)(b)</div>
          <div className="text-slate-300 mt-0.5">Provenance digests, findings, and risk drift counter automation bias.</div>
        </div>
        <div className="border border-slate-800 bg-slate-950/50 rounded p-2">
          <div className="text-[#FF6B00] font-semibold">Art. 14(4)(d)</div>
          <div className="text-slate-300 mt-0.5">Epoch-fenced E-STOP sealed with RFC 8785 & AISS v2.0 VDR chain.</div>
        </div>
      </div>
    </div>
  );
};
