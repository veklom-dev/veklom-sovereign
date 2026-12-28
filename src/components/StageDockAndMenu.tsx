import React from 'react';
import {
  Eraser,
  MousePointer2,
  Pencil,
  Plus,
  RotateCcw,
  Download,
  Lock,
  Grid2x2,
} from 'lucide-react';
import {
  CapsuleKind,
  DraftingGridPreset,
  InkColorKey,
  StageToolMode,
} from '../types';

export const INK_OPTIONS: { key: InkColorKey; label: string; hex: string }[] = [
  { key: 'ocean-blue', label: 'Ocean Blue', hex: '#38bdf8' },
  { key: 'warm-gold', label: 'Warm Gold', hex: '#fbbf24' },
  { key: 'mint-green', label: 'Mint Green', hex: '#34d399' },
  { key: 'bright-pink', label: 'Bright Pink', hex: '#f472b6' },
  { key: 'chalk-white', label: 'Chalk White', hex: '#f8fafc' },
];

export const GRID_OPTIONS: { key: DraftingGridPreset; label: string }[] = [
  { key: 'drafting-green', label: 'Drafting Green' },
  { key: 'midnight-slate', label: 'Midnight Slate' },
  { key: 'clean-obsidian', label: 'Clean Obsidian' },
  { key: 'blueprint-steel', label: 'Blueprint Steel' },
];

export const ADDABLE_CAPSULES: { kind: CapsuleKind; label: string }[] = [
  { kind: 'terminal', label: 'Terminal Trace' },
  { kind: 'risk', label: 'Risk Indicators' },
  { kind: 'ledger', label: 'Evidence Ledger' },
  { kind: 'zerocopy', label: 'Seqlock & Tier-1 Gate' },
  { kind: 'crypto', label: 'Crypto Gov (HTTP 423)' },
  { kind: 'vchip', label: 'V-Chip Gate & Proof' },
  { kind: 'seked', label: 'SEKED Sensor Compiler' },
  { kind: 'cartridges', label: 'RCPT Cartridge Vault' },
  { kind: 'workforce', label: 'Workforce Relay & ROI' },
  { kind: 'sqlx', label: 'SQLx Migrations' },
  { kind: 'audits', label: 'Recent Audits' },
];

interface FloatingDockProps {
  toolMode: StageToolMode;
  onToolModeChange: (mode: StageToolMode) => void;
  inkKey: InkColorKey;
  onInkChange: (key: InkColorKey) => void;
  gridPreset: DraftingGridPreset;
  onGridChange: (preset: DraftingGridPreset) => void;
  strokeCount: number;
  onClearStrokes: () => void;
  onAddCapsule: (kind: CapsuleKind) => void;
  onResetLayout: () => void;
  onExportBlueprint: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export const FloatingCommandDock: React.FC<FloatingDockProps> = ({
  toolMode,
  onToolModeChange,
  inkKey,
  onInkChange,
  gridPreset,
  onGridChange,
  strokeCount,
  onClearStrokes,
  onAddCapsule,
  onResetLayout,
  onExportBlueprint,
  isOpen,
  onToggleOpen,
}) => {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 max-w-[95vw]">
      {isOpen && (
        <div className="w-[min(92vw,440px)] rounded-lg border border-slate-700 bg-[#0d1117]/95 backdrop-blur-md p-3.5 shadow-2xl space-y-3 veklom-fade-in">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1.5">
              <Grid2x2 className="w-3.5 h-3.5 text-[#FF6B00]" />
              Spawn Capsule or Clone
            </span>
            <span className="flex items-center gap-1 text-slate-500">
              <Lock className="w-3 h-3" /> Zone 1 locked
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ADDABLE_CAPSULES.map((c) => (
              <button
                key={c.kind}
                onClick={() => {
                  onAddCapsule(c.kind);
                  onToggleOpen();
                }}
                className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900/90 hover:border-[#FF6B00] hover:text-white text-slate-200 font-mono text-[10px] cursor-pointer transition-colors"
              >
                + {c.label}
              </button>
            ))}
          </div>

          <div className="border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {GRID_OPTIONS.map((g) => (
                <button
                  key={g.key}
                  onClick={() => onGridChange(g.key)}
                  className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                    gridPreset === g.key
                      ? 'border-[#FF6B00] text-[#FF6B00] bg-[#FF6B00]/10 font-bold'
                      : 'border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-800 pt-2.5 flex items-center justify-between gap-2 font-mono text-[10px]">
            <button
              onClick={onResetLayout}
              className="px-2.5 py-1 rounded border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Stage
            </button>
            <button
              onClick={onExportBlueprint}
              className="px-2.5 py-1 rounded border border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              Export Blueprint JSON
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 rounded-full border border-slate-700/90 bg-[#0c1016]/95 backdrop-blur-md px-2.5 py-1.5 shadow-2xl">
        <button
          onClick={onToggleOpen}
          title="Open Capsule & Stage Menu"
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            isOpen ? 'bg-[#FF6B00] text-black' : 'bg-slate-800 text-white hover:bg-[#FF6B00] hover:text-black'
          }`}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
        </button>

        <div className="w-px h-5 bg-slate-700 mx-0.5" />

        <button
          onClick={() => onToolModeChange('select')}
          title="Select & Move capsules"
          className={`px-2.5 py-1.5 rounded-full font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
            toolMode === 'select'
              ? 'bg-slate-100 text-black'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Move</span>
        </button>

        <button
          onClick={() => onToolModeChange('draw')}
          title="Freehand dashed annotation pencil"
          className={`px-2.5 py-1.5 rounded-full font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
            toolMode === 'draw'
              ? 'bg-[#FF6B00] text-black'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ink</span>
        </button>

        <div className="hidden sm:flex items-center gap-1 pl-1">
          {INK_OPTIONS.map((ink) => (
            <button
              key={ink.key}
              onClick={() => onInkChange(ink.key)}
              title={`Pencil Ink: ${ink.label}`}
              className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                inkKey === ink.key ? 'scale-125 border-white' : 'border-slate-600 hover:scale-110'
              }`}
              style={{ backgroundColor: ink.hex }}
            />
          ))}
        </div>

        {strokeCount > 0 && (
          <button
            onClick={onClearStrokes}
            title="Clear freehand annotations"
            className="ml-1 px-2 py-1 rounded-full text-slate-300 hover:text-red-300 hover:bg-red-950/40 font-mono text-[10px] flex items-center gap-1 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="tabular-nums">{strokeCount}</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface ContextMenuProps {
  position: { x: number; y: number } | null;
  targetCapsuleId: string | null;
  onClose: () => void;
  onAddCapsule: (kind: CapsuleKind) => void;
  onGridChange: (preset: DraftingGridPreset) => void;
  onFlipTarget?: (id: string) => void;
  onCloneTarget?: (id: string) => void;
  onClearStrokes: () => void;
  onResetLayout: () => void;
}

export const StageContextMenu: React.FC<ContextMenuProps> = ({
  position,
  targetCapsuleId,
  onClose,
  onAddCapsule,
  onGridChange,
  onFlipTarget,
  onCloneTarget,
  onClearStrokes,
  onResetLayout,
}) => {
  if (!position) return null;

  const clampedX = Math.min(position.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 220);
  const clampedY = Math.min(position.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 280);

  return (
    <div
      className="fixed inset-0 z-50"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="fixed w-52 rounded-lg border border-slate-700 bg-[#0d1117]/98 shadow-2xl p-1.5 font-mono text-[11px] text-slate-200 veklom-fade-in"
        style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
        onClick={(e) => e.stopPropagation()}
      >
        {targetCapsuleId && (
          <div className="border-b border-slate-800 pb-1 mb-1 space-y-0.5">
            <button
              onClick={() => {
                onFlipTarget?.(targetCapsuleId);
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 cursor-pointer"
            >
              Flip A / B View
            </button>
            <button
              onClick={() => {
                onCloneTarget?.(targetCapsuleId);
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 cursor-pointer"
            >
              Clone Capsule
            </button>
          </div>
        )}

        <div className="px-2.5 py-1 text-[9px] uppercase tracking-wider text-slate-500">
          Add Capsule
        </div>
        <div className="space-y-0.5 border-b border-slate-800 pb-1 mb-1">
          {ADDABLE_CAPSULES.slice(0, 5).map((c) => (
            <button
              key={c.kind}
              onClick={() => {
                onAddCapsule(c.kind);
                onClose();
              }}
              className="w-full text-left px-2.5 py-1 rounded hover:bg-slate-800 cursor-pointer"
            >
              + {c.label}
            </button>
          ))}
        </div>

        <div className="px-2.5 py-1 text-[9px] uppercase tracking-wider text-slate-500">
          Drafting Grid
        </div>
        <div className="grid grid-cols-2 gap-0.5 border-b border-slate-800 pb-1 mb-1">
          {GRID_OPTIONS.map((g) => (
            <button
              key={g.key}
              onClick={() => {
                onGridChange(g.key);
                onClose();
              }}
              className="text-left px-2 py-1 rounded text-[10px] hover:bg-slate-800 cursor-pointer truncate"
            >
              {g.label.split(' ')[0]}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            onClearStrokes();
            onClose();
          }}
          className="w-full text-left px-2.5 py-1 rounded hover:bg-slate-800 cursor-pointer text-slate-300"
        >
          Clear Ink Annotations
        </button>
        <button
          onClick={() => {
            onResetLayout();
            onClose();
          }}
          className="w-full text-left px-2.5 py-1 rounded hover:bg-slate-800 cursor-pointer text-amber-300"
        >
          Reset Stage Layout
        </button>
      </div>
    </div>
  );
};
