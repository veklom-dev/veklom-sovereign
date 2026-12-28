import React, { useState } from 'react';
import { Check, Copy, Database, Download } from 'lucide-react';
import { SQLX_MIGRATIONS } from '../migrations/sqlxMigrations';

export const SqlxMigrationsCapsule: React.FC = () => {
  const [selectedTable, setSelectedTable] = useState<string>('repo_risk_gate_runs');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [copied, setCopied] = useState(false);

  const tables = ['repo_risk_gate_runs', 'repo_risk_gate_events', 'repo_risk_gate_findings'];
  const activeFile =
    SQLX_MIGRATIONS.find((m) => m.table === selectedTable && m.direction === direction) ||
    SQLX_MIGRATIONS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    const combined = SQLX_MIGRATIONS.filter((m) => m.direction === 'up')
      .map((m) => `-- ==== ${m.filename} ====\n${m.sql}`)
      .join('\n\n');
    triggerDownload('veklom_repo_risk_gate_sqlx_up_bundle.sql', combined);
  };

  return (
    <div className="p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {tables.map((t) => (
            <button
              key={t}
              onClick={() => setSelectedTable(t)}
              className={`px-2 py-1 rounded border font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedTable === t
                  ? 'border-[#FF6B00] bg-[#FF6B00]/12 text-white font-semibold'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.replace('repo_risk_gate_', '')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 font-mono text-[10px]">
          <button
            onClick={() => setDirection('up')}
            className={`px-2 py-1 rounded border cursor-pointer ${
              direction === 'up'
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-bold'
                : 'border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            UP
          </button>
          <button
            onClick={() => setDirection('down')}
            className={`px-2 py-1 rounded border cursor-pointer ${
              direction === 'down'
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 font-bold'
                : 'border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            DOWN
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
        <span className="flex items-center gap-1.5 truncate">
          <Database className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate text-slate-300">{activeFile.filename}</span>
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleCopy}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            onClick={() => triggerDownload(activeFile.filename, activeFile.sql)}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:border-[#FF6B00] text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3 text-[#FF6B00]" />
            <span>.sql</span>
          </button>
          <button
            onClick={handleDownloadAll}
            className="px-2 py-1 rounded border border-[#FF6B00]/45 bg-[#FF6B00]/10 hover:bg-[#FF6B00]/20 text-[#ffb074] font-semibold cursor-pointer"
          >
            Bundle
          </button>
        </div>
      </div>

      <pre className="bg-[#070a0f] border border-slate-800 rounded p-3 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto max-h-[340px] overflow-y-auto select-text">
        <code>{activeFile.sql}</code>
      </pre>
    </div>
  );
};
