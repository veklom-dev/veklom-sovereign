import React from 'react';
import { SavedAudit, RiskLevel } from '../types';
import { Clock, Trash2, FolderOpen, AlertTriangle, ShieldCheck, HelpCircle } from 'lucide-react';

interface RecentAuditsProps {
  savedAudits: SavedAudit[];
  currentRunId: string;
  onSelectAudit: (audit: SavedAudit) => void;
  onDeleteAudit: (runId: string) => void;
  onResetHistory: () => void;
}

export const RecentAudits: React.FC<RecentAuditsProps> = ({
  savedAudits,
  currentRunId,
  onSelectAudit,
  onDeleteAudit,
  onResetHistory
}) => {
  const getRiskBadgeStyles = (risk: RiskLevel) => {
    switch (risk) {
      case 'CRITICAL':
        return 'text-red-500 border-red-500/20 bg-red-950/20';
      case 'HIGH':
        return 'text-[#FF6B00] border-[#FF6B00]/20 bg-[#FF6B00]/10';
      case 'MEDIUM':
        return 'text-yellow-500 border-yellow-500/10 bg-yellow-950/10';
      case 'LOW':
        return 'text-[#00FF41] border-[#00FF41]/10 bg-[#00FF41]/10';
      default:
        return 'text-emerald-400 border-emerald-500/10 bg-emerald-950/10';
    }
  };

  const getDecisionBadge = (audit: SavedAudit) => {
    if (audit.decision === 'APPROVED') {
      return <span className="text-[#00FF41] font-black tracking-wider text-[8px] sm:text-[9px] uppercase">[APPROVED]</span>;
    }
    if (audit.decision === 'BLOCKED') {
      return <span className="text-red-500 font-black tracking-wider text-[8px] sm:text-[9px] uppercase">[BLOCKED]</span>;
    }
    if (audit.decision === 'ESCALATED') {
      return <span className="text-amber-500 font-black tracking-wider text-[8px] sm:text-[9px] uppercase">[ESCALATED]</span>;
    }
    return <span className="text-teal-400 font-medium tracking-wider text-[8px] sm:text-[9px] uppercase">[COMPLETED]</span>;
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + 
             date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    } catch {
      return 'N/A';
    }
  };

  return (
    <div className="p-4 flex flex-col justify-between bg-[#090d14]">
      <div>
        <div className="flex justify-between items-center mb-3">
          <span className="font-mono text-[10px] tracking-wider text-slate-400 uppercase">
            Local Audit History ({savedAudits.length})
          </span>
          {savedAudits.length > 0 && (
            <button
              onClick={onResetHistory}
              className="text-[10px] font-mono text-[#FF6B00] hover:text-[#ff9247] uppercase tracking-wider bg-transparent border-0 cursor-pointer hover:underline"
              title="Reset recent audits list to initial baseline"
            >
              Reset
            </button>
          )}
        </div>

        {savedAudits.length === 0 ? (
          <div className="bg-slate-950/70 p-3 border border-slate-800 rounded font-mono text-[11px] text-slate-400 text-center">
            No saved audits in local storage yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {savedAudits.map((audit) => {
              const isSelected = audit.run_id === currentRunId;
              return (
                <div
                  key={audit.run_id}
                  className={`group relative flex items-center justify-between p-2.5 rounded border transition-colors text-left ${
                    isSelected
                      ? 'border-[#FF6B00] bg-[#FF6B00]/10'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                  }`}
                >
                  <div
                    onClick={() => onSelectAudit(audit)}
                    className="flex-1 cursor-pointer min-w-0"
                  >
                    <div className="flex items-center space-x-1.5 font-mono text-[11px]">
                      <span className="font-bold text-[#FF6B00] uppercase shrink-0" title={audit.run_id}>
                        #{audit.run_id.replace(/^run_/i, '').toUpperCase()}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-200 font-medium truncate" title={`${audit.repo_owner}/${audit.repo_name}`}>
                        {audit.repo_owner}/{audit.repo_name}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5 text-[9px] text-slate-400 font-mono mt-1 tabular-nums">
                      <Clock className="w-2.5 h-2.5" />
                      <span>{formatTime(audit.created_at)}</span>
                      <span>·</span>
                      <span>{audit.files_seen} files</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0 pl-2">
                    <div className="flex flex-col items-end space-y-0.5 text-right">
                      {getDecisionBadge(audit)}
                      <span className={`text-[8px] font-mono px-1.5 py-0.5 border rounded uppercase font-bold ${getRiskBadgeStyles(audit.risk_level)}`}>
                        {audit.risk_level}
                      </span>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAudit(audit.run_id);
                      }}
                      className="text-slate-500 hover:text-red-400 p-1 bg-transparent border-0 cursor-pointer transition-colors"
                      title="Delete this audit from local storage"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 text-[10px] font-mono text-slate-500 leading-relaxed">
        Saved locally in browser storage. Click an entry to restore logs and proof hash.
      </div>
    </div>
  );
};
