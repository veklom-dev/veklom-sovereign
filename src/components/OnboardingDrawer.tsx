import React, { useState } from 'react';
import { Check, Layers, X } from 'lucide-react';
import { DraftingGridPreset, RolePresetId, VerticalPackId } from '../types';

interface OnboardingDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentRole: RolePresetId;
  currentGrid: DraftingGridPreset;
  currentPack: VerticalPackId;
  onApply: (role: RolePresetId, grid: DraftingGridPreset, pack: VerticalPackId) => void;
}

const ROLES: { id: RolePresetId; label: string; zoneSummary: string; desc: string }[] = [
  {
    id: 'operator-watch',
    label: 'Watch Operator (Zone 2)',
    zoneSummary: 'Bounded · Simplified Slot B cues',
    desc: 'Calm monitoring baseline with locked E-STOP, live terminal trace, and compact risk drift.',
  },
  {
    id: 'systems-engineer',
    label: 'Systems Engineer (Zone 2+)',
    zoneSummary: 'Telemetry · Full Slot A math',
    desc: 'Exposes Seqlock stats, 3/3 mutation audit, Crypto HTTP 423 gate, and SQLx migrations.',
  },
  {
    id: 'studio-remix',
    label: 'Open Studio Mode (Zone 3)',
    zoneSummary: 'Unbounded · Clone, wire & annotate',
    desc: 'Full spatial editing: move capsules, draw dashed annotations, wire orthogonal buses, export JSON.',
  },
];

const GRIDS: { id: DraftingGridPreset; label: string; swatch: string }[] = [
  { id: 'drafting-green', label: 'Drafting Green', swatch: 'bg-[#0d1614] border-emerald-500/45' },
  { id: 'midnight-slate', label: 'Midnight Slate', swatch: 'bg-[#0f1722] border-sky-400/40' },
  { id: 'clean-obsidian', label: 'Clean Obsidian', swatch: 'bg-[#0b0c0f] border-neutral-500/50' },
  { id: 'blueprint-steel', label: 'Blueprint Steel', swatch: 'bg-[#0a1929] border-cyan-400/50' },
];

const PACKS: { id: VerticalPackId; label: string; stream: string }[] = [
  { id: 'sre-watch', label: 'SRE Over-Night Watch', stream: 'OpenTelemetry & dependency topology' },
  { id: 'payment-rails', label: 'Payment Rails Control', stream: 'ISO 20022 & FIX settlement feeds' },
  { id: 'ai-fleet', label: 'AI Worker Fleet Command', stream: 'Token velocity & WebTransport trees' },
];

export const OnboardingDrawer: React.FC<OnboardingDrawerProps> = ({
  isOpen,
  onClose,
  currentRole,
  currentGrid,
  currentPack,
  onApply,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<RolePresetId>(currentRole);
  const [grid, setGrid] = useState<DraftingGridPreset>(currentGrid);
  const [pack, setPack] = useState<VerticalPackId>(currentPack);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#0d1117] text-slate-100 shadow-2xl overflow-hidden veklom-fade-in">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#FF6B00]" />
            <h2 className="text-sm font-semibold">3-Step Workspace Launch</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
            aria-label="Close launcher"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-4 flex items-center gap-2 font-mono text-[10px] text-slate-400">
          <span className={step === 1 ? 'text-[#FF6B00] font-bold' : 'text-emerald-400'}>
            1. Role Preset
          </span>
          <span className="text-slate-600">→</span>
          <span className={step === 2 ? 'text-[#FF6B00] font-bold' : step > 2 ? 'text-emerald-400' : ''}>
            2. Visual Look & Pack
          </span>
          <span className="text-slate-600">→</span>
          <span className={step === 3 ? 'text-[#FF6B00] font-bold' : ''}>3. Flip to Live</span>
        </div>

        <div className="p-5 space-y-3">
          {step === 1 &&
            ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRole(r.id)}
                className={`w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  role === r.id
                    ? 'border-[#FF6B00] bg-[#FF6B00]/10'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{r.label}</span>
                  <span className="font-mono text-[10px] text-slate-400">{r.zoneSummary}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{r.desc}</p>
              </button>
            ))}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {GRIDS.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setGrid(g.id)}
                    className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                      grid === g.id
                        ? 'border-[#FF6B00] bg-[#FF6B00]/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <div className={`w-full h-10 rounded border mb-2 ${g.swatch}`} />
                    <div className="text-xs font-semibold text-white flex items-center justify-between">
                      <span>{g.label}</span>
                      {grid === g.id && <Check className="w-3.5 h-3.5 text-[#FF6B00]" />}
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Enterprise Vertical Pack
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {PACKS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setPack(p.id)}
                      className={`p-2.5 rounded border text-left flex items-center justify-between cursor-pointer ${
                        pack === p.id
                          ? 'border-sky-400 bg-sky-500/10 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-xs font-semibold">{p.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">{p.stream}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="border border-slate-800 bg-slate-950/70 rounded-md p-4 space-y-2 text-xs">
              <div className="text-slate-400">Ready to apply Watch Mode blueprint:</div>
              <div className="font-mono text-white">
                Role: <span className="text-[#FF6B00]">{ROLES.find((r) => r.id === role)?.label}</span>
              </div>
              <div className="font-mono text-white">
                Grid: <span className="text-sky-300">{GRIDS.find((g) => g.id === grid)?.label}</span>
              </div>
              <div className="font-mono text-white">
                Pack: <span className="text-emerald-300">{PACKS.find((p) => p.id === pack)?.label}</span>
              </div>
              <p className="text-slate-400 pt-1">
                Admin-Pinned Zone 1 safety controls (epoch-fenced E-STOP HTTP 423, RFC 8785 ledger proof, and audit history) remain locked in every preset.
              </p>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={() => (step === 1 ? onClose() : setStep((s) => (s - 1) as 1 | 2 | 3))}
            className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          {step < 3 ? (
            <button
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              className="px-4 py-1.5 rounded bg-[#FF6B00] text-black text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              Next
            </button>
          ) : (
            <button
              onClick={() => {
                onApply(role, grid, pack);
                onClose();
              }}
              className="px-4 py-1.5 rounded bg-emerald-500 text-black text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              Flip to Live
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
