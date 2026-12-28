import React, { useMemo, useRef, useState } from 'react';
import { Copy, GripHorizontal, Lock, Minus, Plus, X, Link2 } from 'lucide-react';
import {
  BusWire,
  CapsuleNode,
  DraftingGridPreset,
  FreehandStroke,
  InkColorKey,
  StageToolMode,
} from '../types';
import { INK_OPTIONS } from './StageDockAndMenu';

interface SpatialStageProps {
  gridPreset: DraftingGridPreset;
  toolMode: StageToolMode;
  inkKey: InkColorKey;
  capsules: CapsuleNode[];
  onCapsulesChange: React.Dispatch<React.SetStateAction<CapsuleNode[]>>;
  wires: BusWire[];
  onWiresChange: React.Dispatch<React.SetStateAction<BusWire[]>>;
  strokes: FreehandStroke[];
  onStrokesChange: React.Dispatch<React.SetStateAction<FreehandStroke[]>>;
  renderCapsuleBody: (node: CapsuleNode) => React.ReactNode;
  onOpenContextMenu: (pos: { x: number; y: number }, capsuleId: string | null) => void;
}

function buildPencilCursorCss(hex: string): string {
  const encoded = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" fill="none">
      <path d="M5 29L24 10L29 15L10 34L3 32L5 29Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M22 12L27 17" stroke="#475569" stroke-width="1.5"/>
      <path d="M3 32L5.5 27.5L8.5 30.5L3 32Z" fill="${hex}" stroke="#0f172a" stroke-width="1"/>
      <circle cx="3.5" cy="31.5" r="1.4" fill="${hex}"/>
    </svg>`
  );
  return `url("data:image/svg+xml,${encoded}") 3 32, crosshair`;
}

function getGridClass(preset: DraftingGridPreset): string {
  switch (preset) {
    case 'drafting-green':
      return 'veklom-grid-drafting-green';
    case 'midnight-slate':
      return 'veklom-grid-midnight-slate';
    case 'blueprint-steel':
      return 'veklom-grid-blueprint-steel';
    default:
      return 'veklom-grid-clean-obsidian';
  }
}

function computeOrthogonalPath(a: CapsuleNode, b: CapsuleNode): string {
  const ax = a.x + a.w;
  const ay = a.y + 44;
  const bx = b.x;
  const by = b.y + 44;

  // If B is strictly left of A, connect from A's left edge or bottom cleanly
  if (b.x + b.w < a.x) {
    const startX = a.x;
    const endX = b.x + b.w;
    const midX = (startX + endX) / 2;
    return `M ${startX} ${ay} L ${midX} ${ay} L ${midX} ${by} L ${endX} ${by}`;
  }

  const midX = (ax + bx) / 2;
  return `M ${ax} ${ay} L ${midX} ${ay} L ${midX} ${by} L ${bx} ${by}`;
}

export const SpatialStage: React.FC<SpatialStageProps> = ({
  gridPreset,
  toolMode,
  inkKey,
  capsules,
  onCapsulesChange,
  wires,
  onWiresChange,
  strokes,
  onStrokesChange,
  renderCapsuleBody,
  onOpenContextMenu,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const [draggingCapsule, setDraggingCapsule] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [wiringFrom, setWiringFrom] = useState<{
    fromId: string;
    x: number;
    y: number;
    curX: number;
    curY: number;
  } | null>(null);

  const [activeStroke, setActiveStroke] = useState<FreehandStroke | null>(null);

  const inkHex = INK_OPTIONS.find((i) => i.key === inkKey)?.hex || '#38bdf8';
  const pencilCursor = useMemo(() => buildPencilCursorCss(inkHex), [inkHex]);

  // Compute automatic magnetic proximity orthogonal wires (<= 195px between capsule edges)
  const magneticWires = useMemo(() => {
    const auto: BusWire[] = [];
    for (let i = 0; i < capsules.length; i++) {
      for (let j = i + 1; j < capsules.length; j++) {
        const a = capsules[i];
        const b = capsules[j];
        const hGap = Math.max(0, Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)));
        const vGap = Math.max(0, Math.abs(a.y - b.y) - 180);
        if (hGap <= 195 && vGap <= 80) {
          const existsManual = wires.some(
            (w) => (w.fromId === a.id && w.toId === b.id) || (w.fromId === b.id && w.toId === a.id)
          );
          if (!existsManual) {
            auto.push({ id: `mag_${a.id}_${b.id}`, fromId: a.id, toId: b.id, manual: false });
          }
        }
      }
    }
    return [...wires, ...auto];
  }, [capsules, wires]);

  const stageHeight = useMemo(() => {
    const maxBottom = capsules.reduce((acc, c) => Math.max(acc, c.y + (c.minimized ? 60 : 460)), 780);
    return Math.max(780, maxBottom + 140);
  }, [capsules]);

  const getStageCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return {
      x: clientX - rect.left + (stageRef.current?.scrollLeft || 0),
      y: clientY - rect.top + (stageRef.current?.scrollTop || 0),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, [data-capsule-card="true"]')) {
      return;
    }
    if (toolMode === 'draw') {
      const pt = getStageCoords(e.clientX, e.clientY);
      setActiveStroke({
        id: `stk_${Date.now()}`,
        color: inkHex,
        points: [pt],
      });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeStroke) {
      const pt = getStageCoords(e.clientX, e.clientY);
      setActiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, pt] } : null
      );
      return;
    }

    if (wiringFrom) {
      const pt = getStageCoords(e.clientX, e.clientY);
      setWiringFrom((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }

    if (draggingCapsule) {
      const pt = getStageCoords(e.clientX, e.clientY);
      const nextX = Math.max(12, Math.round(pt.x - draggingCapsule.offsetX));
      const nextY = Math.max(12, Math.round(pt.y - draggingCapsule.offsetY));
      onCapsulesChange((prev) =>
        prev.map((c) => (c.id === draggingCapsule.id ? { ...c, x: nextX, y: nextY } : c))
      );
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (activeStroke) {
      if (activeStroke.points.length > 2) {
        onStrokesChange((prev) => [...prev, activeStroke]);
      }
      setActiveStroke(null);
    }

    if (wiringFrom) {
      const pt = getStageCoords(e.clientX, e.clientY);
      // Snap within 24px margin around any target capsule
      const target = capsules.find(
        (c) =>
          c.id !== wiringFrom.fromId &&
          pt.x >= c.x - 24 &&
          pt.x <= c.x + c.w + 24 &&
          pt.y >= c.y - 24 &&
          pt.y <= c.y + 180
      );
      if (target) {
        const exists = wires.some(
          (w) =>
            (w.fromId === wiringFrom.fromId && w.toId === target.id) ||
            (w.fromId === target.id && w.toId === wiringFrom.fromId)
        );
        if (!exists) {
          onWiresChange((prev) => [
            ...prev,
            { id: `wire_${Date.now()}`, fromId: wiringFrom.fromId, toId: target.id, manual: true },
          ]);
        }
      }
      setWiringFrom(null);
    }

    setDraggingCapsule(null);
  };

  const startHeaderDrag = (e: React.PointerEvent, node: CapsuleNode, immediate: boolean) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const pt = getStageCoords(e.clientX, e.clientY);
    const begin = () => {
      setDraggingCapsule({
        id: node.id,
        offsetX: pt.x - node.x,
        offsetY: pt.y - node.y,
      });
    };
    if (immediate) {
      begin();
    } else {
      longPressTimerRef.current = window.setTimeout(begin, 280);
    }
  };

  const toggleMinimize = (id: string) => {
    onCapsulesChange((prev) =>
      prev.map((c) => (c.id === id ? { ...c, minimized: !c.minimized } : c))
    );
  };

  const flipSlot = (id: string) => {
    onCapsulesChange((prev) =>
      prev.map((c) => (c.id === id ? { ...c, slotMode: c.slotMode === 'A' ? 'B' : 'A' } : c))
    );
  };

  const cloneCapsule = (node: CapsuleNode) => {
    const clone: CapsuleNode = {
      ...node,
      id: `${node.kind}_clone_${Date.now().toString(36)}`,
      title: `${node.title} (Clone)`,
      x: node.x + 36,
      y: node.y + 42,
      slotMode: node.slotMode === 'A' ? 'B' : 'A',
      zone: 'zone3-studio',
      cloneOf: node.id,
    };
    onCapsulesChange((prev) => [...prev, clone]);
  };

  const removeCapsule = (node: CapsuleNode) => {
    if (node.zone === 'zone1-pinned') return;
    onCapsulesChange((prev) => prev.filter((c) => c.id !== node.id));
    onWiresChange((prev) => prev.filter((w) => w.fromId !== node.id && w.toId !== node.id));
  };

  const strokeToPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <div
      ref={stageRef}
      className={`relative w-full flex-1 min-h-[calc(100vh-4rem)] overflow-auto ${getGridClass(gridPreset)}`}
      style={toolMode === 'draw' ? { cursor: pencilCursor } : undefined}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerLeave={handleStagePointerUp}
      onContextMenu={(e) => {
        e.preventDefault();
        const cardEl = (e.target as HTMLElement).closest('[data-capsule-id]') as HTMLElement | null;
        onOpenContextMenu({ x: e.clientX, y: e.clientY }, cardEl?.dataset.capsuleId || null);
      }}
    >
      {/* Desktop spatial canvas */}
      <div className="hidden lg:block relative w-full min-w-[1220px]" style={{ height: stageHeight }}>
        {/* Magnetic Orthogonal Bus Wires SVG Layer */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
          {magneticWires.map((w) => {
            const from = capsules.find((c) => c.id === w.fromId);
            const to = capsules.find((c) => c.id === w.toId);
            if (!from || !to) return null;
            const d = computeOrthogonalPath(from, to);
            return (
              <path
                key={w.id}
                d={d}
                fill="none"
                stroke={w.manual ? '#FF6B00' : 'rgba(56, 189, 248, 0.35)'}
                strokeWidth={w.manual ? 2 : 1.3}
                className="veklom-bus-animated"
              />
            );
          })}
          {wiringFrom && (
            <path
              d={`M ${wiringFrom.x} ${wiringFrom.y} L ${(wiringFrom.x + wiringFrom.curX) / 2} ${wiringFrom.y} L ${(wiringFrom.x + wiringFrom.curX) / 2} ${wiringFrom.curY} L ${wiringFrom.curX} ${wiringFrom.curY}`}
              fill="none"
              stroke="#FF6B00"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
        </svg>

        {/* Capsules */}
        {capsules.map((node) => (
          <div
            key={node.id}
            data-capsule-card="true"
            data-capsule-id={node.id}
            className="absolute z-10 rounded-lg border border-slate-700/85 bg-[#0c1016]/94 backdrop-blur-sm shadow-xl flex flex-col overflow-hidden"
            style={{
              left: node.x,
              top: node.y,
              width: node.w,
            }}
          >
            {/* Capsule Header (drag handle + A/B flip + Clone + Minimize) */}
            <div
              onPointerDown={(e) => startHeaderDrag(e, node, toolMode === 'select')}
              className="px-3 py-2 bg-[#111722]/95 border-b border-slate-800 flex items-center justify-between gap-2 select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2 min-w-0">
                <GripHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="text-[11px] font-semibold text-slate-100 truncate">
                  {node.title}
                </span>
                <span className="font-mono text-[9px] text-slate-500 shrink-0 uppercase">
                  {node.zone === 'zone1-pinned' ? (
                    <span className="inline-flex items-center gap-0.5 text-amber-400">
                      <Lock className="w-2.5 h-2.5" /> Z1
                    </span>
                  ) : node.zone === 'zone2-bounded' ? (
                    'Z2'
                  ) : (
                    'Z3'
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
                <button
                  onClick={() => flipSlot(node.id)}
                  title="Flip Slot A (full telemetry) / Slot B (spatial cue)"
                  className={`px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                    node.slotMode === 'A'
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-200 font-bold'
                      : 'border-[#FF6B00]/50 bg-[#FF6B00]/15 text-[#ffb074] font-bold'
                  }`}
                >
                  A/B:{node.slotMode}
                </button>
                <button
                  onClick={() => cloneCapsule(node)}
                  title="Clone capsule into Studio slot"
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = getStageCoords(e.clientX, e.clientY);
                    setWiringFrom({
                      fromId: node.id,
                      x: node.x + node.w,
                      y: node.y + 44,
                      curX: pt.x,
                      curY: pt.y,
                    });
                  }}
                  title="Drag to wire orthogonal bus to another capsule"
                  className="p-1 text-slate-400 hover:text-[#FF6B00] cursor-crosshair"
                >
                  <Link2 className="w-3 h-3" />
                </button>
                <button
                  onClick={() => toggleMinimize(node.id)}
                  title={node.minimized ? 'Expand capsule' : 'Minimize capsule'}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  {node.minimized ? <Plus className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                </button>
                {node.zone !== 'zone1-pinned' && (
                  <button
                    onClick={() => removeCapsule(node)}
                    title="Remove capsule"
                    className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {!node.minimized && (
              <div className="max-h-[540px] overflow-y-auto">{renderCapsuleBody(node)}</div>
            )}
          </div>
        ))}

        {/* Freehand Dashed SVG Annotation Layer */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-30">
          {strokes.map((s) => (
            <path
              key={s.id}
              d={strokeToPath(s.points)}
              fill="none"
              stroke={s.color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6 5"
            />
          ))}
          {activeStroke && (
            <path
              d={strokeToPath(activeStroke.points)}
              fill="none"
              stroke={activeStroke.color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6 5"
            />
          )}
        </svg>
      </div>

      {/* Tablet & Mobile clean stacked view */}
      <div className="lg:hidden p-3 sm:p-4 pb-24 space-y-4">
        {capsules.map((node) => (
          <div
            key={node.id}
            className="rounded-lg border border-slate-700/85 bg-[#0c1016]/94 shadow-lg overflow-hidden"
          >
            <div className="px-3.5 py-2.5 bg-[#111722] border-b border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-100 truncate">{node.title}</span>
              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                <button
                  onClick={() => flipSlot(node.id)}
                  className="px-2 py-1 rounded border border-sky-500/40 bg-sky-500/10 text-sky-200 cursor-pointer"
                >
                  {node.slotMode === 'A' ? 'Slot A' : 'Slot B'}
                </button>
                <button
                  onClick={() => toggleMinimize(node.id)}
                  className="p-1.5 text-slate-300 cursor-pointer"
                  aria-label="Toggle minimize"
                >
                  {node.minimized ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            {!node.minimized && <div>{renderCapsuleBody(node)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
