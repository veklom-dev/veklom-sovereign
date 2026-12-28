import React, { useEffect, useState } from 'react';
import { VerifiedFinding, RiskLevel } from '../types';
import { AlertCircle, CheckCircle, ShieldAlert, BadgeInfo, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface RiskIndicatorsProps {
  findings: VerifiedFinding[];
  riskLevel: RiskLevel;
  isScanning: boolean;
  filesScanned: number;
  runId?: string;
}

export const RiskIndicators: React.FC<RiskIndicatorsProps> = ({ 
  findings, 
  riskLevel, 
  isScanning,
  filesScanned,
  runId
}) => {
  const [riskHistory, setRiskHistory] = useState<{ runId: string; riskLevel: RiskLevel }[]>(() => {
    try {
      const saved = localStorage.getItem('veklom_run_risk_history');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error reading risk history', e);
    }
    // Pre-seed matching the EvidenceLedger's pre-seeded runs
    return [
      { runId: 'RUN_18FA', riskLevel: 'HIGH' },
      { runId: 'RUN_191B', riskLevel: 'LOW' },
      { runId: 'RUN_204A', riskLevel: 'MEDIUM' },
      { runId: 'RUN_211C', riskLevel: 'MEDIUM' },
      { runId: 'RUN_225M', riskLevel: 'CRITICAL' },
      { runId: 'run_8fa29d', riskLevel: 'CRITICAL' }, // Initial default run
    ];
  });

  // Track run completion to dynamically log finished run statistics
  useEffect(() => {
    if (isScanning || !runId) return;

    const currentRunNormalized = runId.toUpperCase();

    setRiskHistory(prev => {
      // Avoid duplicates
      if (prev.some(h => h.runId.toUpperCase() === currentRunNormalized)) {
        return prev;
      }

      const updated = [...prev, { runId, riskLevel }];
      // Bound the history series
      if (updated.length > 10) {
        updated.shift();
      }

      try {
        localStorage.setItem('veklom_run_risk_history', JSON.stringify(updated));
      } catch (err) {
        console.error('Error writing risk history', err);
      }
      return updated;
    });
  }, [isScanning, runId, riskLevel]);

  // Retrieve the previous scan run
  const getPreviousRun = () => {
    if (!runId) return null;
    const currentRunNormalized = runId.toUpperCase();

    // Look back sequentially for the nearest run with a different ID
    for (let i = riskHistory.length - 1; i >= 0; i--) {
      if (riskHistory[i].runId.toUpperCase() !== currentRunNormalized) {
        return riskHistory[i];
      }
    }

    // Fallback to second-to-last if available
    if (riskHistory.length > 1) {
      return riskHistory[riskHistory.length - 2];
    }
    return null;
  };

  const previousRun = getPreviousRun();
  const previousLevel = previousRun ? previousRun.riskLevel : null;

  const riskScores: Record<RiskLevel, number> = {
    'SAFE': 1,
    'LOW': 2,
    'MEDIUM': 3,
    'HIGH': 4,
    'CRITICAL': 5
  };

  const currentScore = riskScores[riskLevel] || 0;
  const previousScore = previousLevel ? (riskScores[previousLevel] || 0) : 0;
  const delta = previousLevel ? (currentScore - previousScore) : 0;

  const getDriftDetails = () => {
    if (!previousLevel) return '';
    return `${previousLevel} ➔ ${riskLevel}`;
  };
  
  const getRiskIcon = () => {
    switch (riskLevel) {
      case 'CRITICAL':
      case 'HIGH':
        return (
          <div className="w-10 h-10 border border-red-500/50 bg-red-950/30 rounded-md flex items-center justify-center font-mono font-bold text-red-400 text-lg">
            !
          </div>
        );
      case 'MEDIUM':
        return (
          <div className="w-10 h-10 border border-amber-500/50 bg-amber-950/25 rounded-md flex items-center justify-center font-mono font-bold text-amber-300 text-lg">
            ?
          </div>
        );
      case 'LOW':
      case 'SAFE':
        return (
          <div className="w-10 h-10 border border-emerald-500/50 bg-emerald-950/25 rounded-md flex items-center justify-center font-mono font-bold text-emerald-400 text-lg">
            ✓
          </div>
        );
      default:
        return (
          <div className="w-10 h-10 border border-slate-700 rounded-md flex items-center justify-center text-slate-500 font-mono">
            -
          </div>
        );
    }
  };

  const getRiskColorClass = (risk: RiskLevel) => {
    switch (risk) {
      case 'CRITICAL':
        return 'text-red-400 border-red-500/30 bg-red-950/25';
      case 'HIGH':
        return 'text-[#FF6B00] border-[#FF6B00]/30 bg-[#FF6B00]/10';
      case 'MEDIUM':
        return 'text-amber-300 border-amber-500/25 bg-amber-950/20';
      case 'LOW':
        return 'text-emerald-400 border-emerald-500/25 bg-emerald-950/20';
      default:
        return 'text-slate-300 border-slate-700 bg-slate-900/50';
    }
  };

  return (
    <div className="p-4 flex-1 flex flex-col justify-between bg-[#090d14]">
      <div className="space-y-4">
        <div className="flex justify-between items-start">
          <div>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
              Risk Assessment
            </div>
            <div className="text-3xl font-extrabold leading-tight tracking-tight text-white uppercase mt-0.5">
              {riskLevel}
            </div>
          </div>
          {getRiskIcon()}
        </div>

        {/* Risk Drift Delta Summary Card */}
        {previousLevel && (
          <div className="bg-slate-950/70 p-3 border border-slate-800 rounded-md flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] veklom-fade-in">
            <div className="flex flex-col">
              <span className="text-slate-400 uppercase text-[9px] tracking-wider font-semibold">
                Risk Drift Delta
              </span>
              <span className="text-slate-300 mt-0.5">
                vs #{previousRun.runId.replace(/^run_/i, '').toUpperCase()} ({previousLevel})
              </span>
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              {delta > 0 ? (
                <div className="flex items-center text-red-400 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5 mr-1" />
                  <span className="tabular-nums">+{delta} ({getDriftDetails()})</span>
                </div>
              ) : delta < 0 ? (
                <div className="flex items-center text-emerald-400 font-semibold">
                  <TrendingDown className="w-3.5 h-3.5 mr-1" />
                  <span className="tabular-nums">{delta} ({getDriftDetails()})</span>
                </div>
              ) : (
                <div className="flex items-center text-slate-300 font-semibold">
                  <Minus className="w-3.5 h-3.5 mr-1 text-slate-500" />
                  <span>STABLE ({riskLevel})</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* File coverage */}
        <div className="flex justify-between items-center bg-slate-950/70 py-2 px-3 border border-slate-800 rounded-md font-mono text-[11px]">
          <span className="text-slate-400 uppercase">File Coverage</span>
          <span className="text-emerald-400 font-semibold tabular-nums">
            {isScanning ? 'SCANNING...' : `${filesScanned} PATHS`}
          </span>
        </div>

        {/* Verified Findings */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase text-slate-200 tracking-wider">
            Verified Findings ({findings.length})
          </h3>

          {findings.length === 0 ? (
            <p className="text-[11px] text-slate-400 font-mono bg-slate-950/60 p-3 border border-slate-800 rounded-md">
              {isScanning ? 'Evaluating repository paths...' : 'No structural governance deviations found.'}
            </p>
          ) : (
            <div className="max-h-[210px] overflow-y-auto space-y-2 pr-1">
              {findings.map((finding) => (
                <div
                  key={finding.id}
                  className="border border-slate-800 bg-slate-950/80 rounded-md p-2.5 text-[11px] flex flex-col space-y-1"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-mono font-semibold text-slate-100 break-all">
                      {finding.path}
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 border rounded uppercase font-bold shrink-0 ${getRiskColorClass(finding.risk_level)}`}>
                      {finding.risk_level}
                    </span>
                  </div>
                  <div className="text-slate-400 leading-relaxed">
                    {finding.matched_rule} — {finding.reason}
                  </div>
                  <div className="text-[10px] font-mono text-[#FF6B00] uppercase">
                    Action: {finding.policy_result.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
