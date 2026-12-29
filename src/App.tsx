import { useState, useEffect, useRef } from 'react';
import {
  TerminalEvent,
  VerifiedFinding,
  RiskGateScan,
  PolicyResult,
  SavedAudit,
  CapsuleNode,
  CapsuleKind,
  BusWire,
  DraftingGridPreset,
  FreehandStroke,
  InkColorKey,
  RolePresetId,
  StageToolMode,
  VerticalPackId,
} from './types';
import {
  calculateCanonicalHash,
  fetchGitHubRepoTree,
  scanFilesForFindings,
  determineOverallRisk,
  VeklomAudioEngine,
  announceSpeech,
} from './utils';
import { RCPT_CARTRIDGES, evaluateCartridgeGuard } from './data/cartridges';
import { ZeroCopyTelemetryRing, RingTelemetrySnapshot } from './engine/zeroCopyBus';
import { evaluateEpochFence, EpochGateEvaluation } from './engine/cryptoGovernance';
import { TerminalTrace } from './components/TerminalTrace';
import { RiskIndicators } from './components/RiskIndicators';
import { EvidenceLedger } from './components/EvidenceLedger';
import { ManualReviewModal } from './components/ManualReviewModal';
import { RecentAudits } from './components/RecentAudits';
import { ZeroCopyMonitor } from './components/ZeroCopyMonitor';
import { CartridgeVault } from './components/CartridgeVault';
import { SqlxMigrationsCapsule } from './components/SqlxMigrationsCapsule';
import { CryptoGovernanceCapsule } from './components/CryptoGovernanceCapsule';
import { WorkforceRelayCapsule } from './components/WorkforceRelayCapsule';
import { VChipCommandCapsule } from './components/VChipCommandCapsule';
import { SekedCompilerCapsule } from './components/SekedCompilerCapsule';
import { SpatialStage } from './components/SpatialStage';
import { FloatingCommandDock, StageContextMenu } from './components/StageDockAndMenu';
import { OnboardingDrawer } from './components/OnboardingDrawer';
import {
  VeklomActivityCue,
  VeklomEcosystemHeader,
  VeklomEcosystemSections,
  useVeklomLocale,
} from './kit/VeklomEcosystemKit';
import {
  Layers,
  MessageSquare,
  OctagonAlert,
  Play,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';

const REPO_PRESETS = [
  { url: 'https://github.com/veklom-ai/core-kernel', name: 'core-kernel' },
  { url: 'https://github.com/expressjs/express', name: 'express' },
  { url: 'https://github.com/stripe/stripe-node', name: 'stripe-node' },
  { url: 'https://github.com/kubernetes/kubernetes', name: 'kubernetes' },
];

const DEFAULT_PRESEEDED_AUDITS: SavedAudit[] = [
  {
    run_id: 'RUN_18FA',
    agent_id: 'agent_012',
    repo_url: 'https://github.com/veklom-ai/core-kernel',
    repo_owner: 'veklom-ai',
    repo_name: 'core-kernel',
    default_branch: 'main',
    risk_level: 'HIGH',
    tree_truncated: false,
    files_seen: 4,
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    decision: 'APPROVED',
    decision_note: 'Self-certified: verified bypass on memory map overrides.',
    decision_at: new Date(Date.now() - 3600000 * 24 + 120000).toISOString(),
    auditHash: 'a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8',
    scannedFilesList: ['kernel/main.c', 'kernel/mem.c', 'kernel/sched.c', 'config/rules.json'],
    findings: [
      {
        id: 'f_18fa_1',
        run_id: 'RUN_18FA',
        path: 'kernel/mem.c',
        matched_rule: 'NATIVE PRIVILEGE BYPASS',
        policy_result: 'human_approval_required',
        risk_level: 'HIGH',
        reason: 'Direct pointer assignment into reserved CPU control blocks.',
        created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
    ],
    events: [
      { id: 'e1', run_id: 'RUN_18FA', agent_id: 'agent_012', event_type: 'system.init', target: '', policy_result: 'none', message: 'Mounting routing policy protocols under global registry gate...', timestamp: new Date(Date.now() - 3600000 * 24).toISOString(), hash: '', sequence_no: 1, log_level: 'INFO' },
      { id: 'e2', run_id: 'RUN_18FA', agent_id: 'agent_012', event_type: 'git.fetch', target: '', policy_result: 'none', message: 'Querying GitHub REST tree payload: github.com/veklom-ai/core-kernel', timestamp: new Date(Date.now() - 3600000 * 24 + 500).toISOString(), hash: '', sequence_no: 2, log_level: 'INFO' },
      { id: 'e3', run_id: 'RUN_18FA', agent_id: 'agent_012', event_type: 'finding.alert', target: 'kernel/mem.c', policy_result: 'human_approval_required', message: 'MATCH DETECTED: NATIVE PRIVILEGE BYPASS violations intercepted.', timestamp: new Date(Date.now() - 3600000 * 24 + 1000).toISOString(), hash: '', sequence_no: 3, log_level: 'WARN' },
      { id: 'e4', run_id: 'RUN_18FA', agent_id: 'agent_012', event_type: 'user.decision.logged', target: 'kernel/mem.c', policy_result: 'review_required', message: 'Manual operator signature recorded: [APPROVED].', timestamp: new Date(Date.now() - 3600000 * 24 + 120000).toISOString(), hash: '', sequence_no: 4, log_level: 'INFO' },
      { id: 'e5', run_id: 'RUN_18FA', agent_id: 'agent_012', event_type: 'ledger.seal', target: '', policy_result: 'none', message: 'Evaluation completed. Generating canonical SHA-256 ledger proof...', timestamp: new Date(Date.now() - 3600000 * 24 + 120500).toISOString(), hash: '', sequence_no: 5, log_level: 'INFO' },
    ],
  },
  {
    run_id: 'RUN_191B',
    agent_id: 'agent_088',
    repo_url: 'https://github.com/expressjs/express',
    repo_owner: 'expressjs',
    repo_name: 'express',
    default_branch: 'master',
    risk_level: 'SAFE',
    tree_truncated: false,
    files_seen: 3,
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    auditHash: '1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c',
    scannedFilesList: ['lib/express.js', 'lib/router/index.js', 'package.json'],
    findings: [],
    events: [
      { id: 'e6', run_id: 'RUN_191B', agent_id: 'agent_088', event_type: 'system.init', target: '', policy_result: 'none', message: 'Mounting routing policy protocols under global registry gate...', timestamp: new Date(Date.now() - 3600000 * 12).toISOString(), hash: '', sequence_no: 1, log_level: 'INFO' },
      { id: 'e7', run_id: 'RUN_191B', agent_id: 'agent_088', event_type: 'git.fetch', target: '', policy_result: 'none', message: 'Querying GitHub REST tree payload: github.com/expressjs/express', timestamp: new Date(Date.now() - 3600000 * 12 + 500).toISOString(), hash: '', sequence_no: 2, log_level: 'INFO' },
      { id: 'e8', run_id: 'RUN_191B', agent_id: 'agent_088', event_type: 'ledger.seal', target: '', policy_result: 'none', message: 'Evaluation completed. Generating canonical SHA-256 ledger proof...', timestamp: new Date(Date.now() - 3600000 * 12 + 1000).toISOString(), hash: '', sequence_no: 3, log_level: 'INFO' },
    ],
  },
];

const DEFAULT_CAPSULES: CapsuleNode[] = [
  { id: 'cap_terminal', kind: 'terminal', title: 'Terminal Trace & Matrix', zone: 'zone1-pinned', x: 24, y: 20, w: 720, minimized: false, slotMode: 'A' },
  { id: 'cap_risk', kind: 'risk', title: 'Risk Indicators & Drift', zone: 'zone1-pinned', x: 772, y: 20, w: 410, minimized: false, slotMode: 'A' },
  { id: 'cap_zerocopy', kind: 'zerocopy', title: 'Seqlock 64B Ring & Tier-1 Gate', zone: 'zone2-bounded', x: 24, y: 600, w: 560, minimized: false, slotMode: 'A' },
  { id: 'cap_ledger', kind: 'ledger', title: 'Evidence Ledger & Exports', zone: 'zone1-pinned', x: 772, y: 500, w: 410, minimized: false, slotMode: 'A' },
  { id: 'cap_crypto', kind: 'crypto', title: 'Crypto Gov (HTTP 423 · RFC 8785)', zone: 'zone1-pinned', x: 608, y: 1050, w: 574, minimized: false, slotMode: 'A' },
  { id: 'cap_cartridges', kind: 'cartridges', title: 'RCPT Cartridge Vault', zone: 'zone2-bounded', x: 608, y: 600, w: 574, minimized: true, slotMode: 'A' },
  { id: 'cap_workforce', kind: 'workforce', title: 'Workforce Relay & ROI', zone: 'zone2-bounded', x: 24, y: 1050, w: 560, minimized: true, slotMode: 'A' },
  { id: 'cap_vchip', kind: 'vchip', title: 'V-Chip Gate & Earth↔Mars Proof', zone: 'zone2-bounded', x: 24, y: 1470, w: 720, minimized: false, slotMode: 'A' },
  { id: 'cap_audits', kind: 'audits', title: 'Recent Audits', zone: 'zone2-bounded', x: 772, y: 1470, w: 410, minimized: false, slotMode: 'A' },
  { id: 'cap_seked', kind: 'seked', title: 'SEKED Closed-Loop Compiler [E][R][C][D][S]', zone: 'zone2-bounded', x: 24, y: 2040, w: 720, minimized: false, slotMode: 'A' },
  { id: 'cap_sqlx', kind: 'sqlx', title: 'SQLx Migrations (Postgres)', zone: 'zone3-studio', x: 24, y: 2630, w: 720, minimized: false, slotMode: 'A' },
];

const DEFAULT_WIRES: BusWire[] = [
  { id: 'w_term_risk', fromId: 'cap_terminal', toId: 'cap_risk', manual: true },
  { id: 'w_risk_ledger', fromId: 'cap_risk', toId: 'cap_ledger', manual: true },
  { id: 'w_term_ring', fromId: 'cap_terminal', toId: 'cap_zerocopy', manual: false },
  { id: 'w_ledger_crypto', fromId: 'cap_ledger', toId: 'cap_crypto', manual: true },
  { id: 'w_crypto_vchip', fromId: 'cap_crypto', toId: 'cap_vchip', manual: true },
  { id: 'w_vchip_seked', fromId: 'cap_vchip', toId: 'cap_seked', manual: true },
];

const LAYOUT_KEY = 'veklom_stage_layout_v4';

export default function App() {
  const [locale] = useVeklomLocale();
  const [edgeSealMsg, setEdgeSealMsg] = useState<string>('Ready');
  const [edgeCueCondition, setEdgeCueCondition] = useState<'present' | 'active' | 'verified' | 'failed'>('present');
  const [repoUrl, setRepoUrl] = useState('https://github.com/veklom-ai/core-kernel');
  const [errorText, setErrorText] = useState('');
  const [eStopActive, setEStopActive] = useState(false);
  const [systemEpoch, setSystemEpoch] = useState(1439);
  const [epochHistory, setEpochHistory] = useState<EpochGateEvaluation[]>([]);
  const seenIdempotencyRef = useRef<Set<string>>(new Set());
  const [scansCompletedCount, setScansCompletedCount] = useState(0);
  const [decisionsLoggedCount, setDecisionsLoggedCount] = useState(0);
  const [eStopTested, setEStopTested] = useState(false);
  const [verticalPack, setVerticalPack] = useState<VerticalPackId>('sre-watch');

  // Saved audits in localStorage
  const [savedAudits, setSavedAudits] = useState<SavedAudit[]>(() => {
    try {
      const saved = localStorage.getItem('veklom_saved_audits');
      if (saved) return JSON.parse(saved);
    } catch {
      // fall through to preseeded
    }
    return DEFAULT_PRESEEDED_AUDITS;
  });

  // Spatial stage preferences (persisted locally)
  const [gridPreset, setGridPreset] = useState<DraftingGridPreset>(() => {
    try {
      const saved = localStorage.getItem(LAYOUT_KEY);
      if (saved) return JSON.parse(saved).gridPreset || 'drafting-green';
    } catch {}
    return 'drafting-green';
  });

  const [rolePreset, setRolePreset] = useState<RolePresetId>('systems-engineer');
  const [toolMode, setToolMode] = useState<StageToolMode>('select');
  const [inkKey, setInkKey] = useState<InkColorKey>('ocean-blue');
  const [capsules, setCapsules] = useState<CapsuleNode[]>(() => {
    try {
      const saved = localStorage.getItem(LAYOUT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.capsules) && parsed.capsules.length > 0) return parsed.capsules;
      }
    } catch {}
    return DEFAULT_CAPSULES;
  });
  const [wires, setWires] = useState<BusWire[]>(DEFAULT_WIRES);
  const [strokes, setStrokes] = useState<FreehandStroke[]>([]);
  const [dockOpen, setDockOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    pos: { x: number; y: number } | null;
    capsuleId: string | null;
  }>({ pos: null, capsuleId: null });

  // Persist stage layout
  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify({ gridPreset, capsules }));
    } catch {}
  }, [gridPreset, capsules]);

  // Shared zero-copy ring buffer (single source of truth for all capsules/clones)
  const ringRef = useRef<ZeroCopyTelemetryRing | null>(null);
  if (!ringRef.current) {
    ringRef.current = new ZeroCopyTelemetryRing();
    ringRef.current.push(1.25, 0.21, 1);
    ringRef.current.push(1.31, 0.28, 2);
    ringRef.current.push(1.19, 0.24, 1);
  }
  const [ringSnapshot, setRingSnapshot] = useState<RingTelemetrySnapshot>(() =>
    ringRef.current!.readSnapshot()
  );
  const [frameTimeMs, setFrameTimeMs] = useState(2.48);

  // Periodic real-measurement telemetry heartbeat (1Hz) driven by actual performance.now()
  // and performance.memory (when exposed by the browser) — zero synthetic Math.random() noise.
  useEffect(() => {
    let lastTs = performance.now();
    const id = window.setInterval(() => {
      const t0 = performance.now();
      const elapsedMs = t0 - lastTs;
      lastTs = t0;
      const timerDriftMs = Math.max(0, elapsedMs - 1100);
      const riskWeight = scanState.risk_level === 'CRITICAL' ? 5 : scanState.risk_level === 'HIGH' ? 4 : 2;
      const mem = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      const heapRatio = mem && mem.jsHeapSizeLimit > 0 ? Math.min(1, mem.usedJSHeapSize / mem.jsHeapSizeLimit) : 0;
      const snap = ringRef.current!.readSnapshot();
      const readUs = Math.max(0.05, (performance.now() - t0) * 1000);
      const cont = eStopActive ? 1 : heapRatio > 0 ? heapRatio : Math.min(1, timerDriftMs / 100);
      ringRef.current!.push(readUs, cont, riskWeight);
      setRingSnapshot(snap.writeSeq === ringRef.current!.readSnapshot().writeSeq ? snap : ringRef.current!.readSnapshot());
      setFrameTimeMs(Number(Math.max(0.1, timerDriftMs).toFixed(2)));
    }, 1100);
    return () => window.clearInterval(id);
  });

  // Scanning State
  const [scanState, setScanState] = useState<RiskGateScan>({
    run_id: 'run_8fa29d',
    agent_id: 'agent_041',
    status: 'idle',
    repo_url: 'https://github.com/veklom-ai/core-kernel',
    repo_owner: 'veklom-ai',
    repo_name: 'core-kernel',
    default_branch: 'main',
    risk_level: 'CRITICAL',
    tree_truncated: false,
    files_seen: 0,
    created_at: new Date().toISOString(),
  });

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [audioEngine] = useState(() => new VeklomAudioEngine());

  const [events, setEvents] = useState<TerminalEvent[]>([]);
  const [findings, setFindings] = useState<VerifiedFinding[]>([]);
  const [scannedFilesList, setScannedFilesList] = useState<string[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [dbPoolCount, setDbPoolCount] = useState(12);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeInterceptedFinding, setActiveInterceptedFinding] = useState<VerifiedFinding | null>(null);
  const [auditHash, setAuditHash] = useState(
    '6f8e9a2b5c1d7e4f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f'
  );

  // Tab title alerts
  useEffect(() => {
    let intervalId: number | undefined;
    if (eStopActive) {
      document.title = 'E-STOP HTTP 423 · Veklom Command Factory';
    } else if (scanState.status === 'awaiting_decision') {
      let toggle = false;
      intervalId = window.setInterval(() => {
        document.title = toggle ? 'INTERCEPT REQUIRED · Veklom' : 'Veklom Repo Risk Gate';
        toggle = !toggle;
      }, 1000);
    } else if (scanState.status === 'scanning' || scanState.status === 'fetching') {
      document.title = 'Sweeping Repo Tree · Veklom';
    } else {
      document.title = 'Veklom Modular Command Factory — Repo Risk Gate';
    }
    return () => {
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [scanState.status, eStopActive]);

  // Hotkeys during operator intercept modal
  useEffect(() => {
    const handleGateHotkeys = (e: KeyboardEvent) => {
      if (!isModalOpen || !activeInterceptedFinding) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') return;
      const key = e.key.toLowerCase();
      if (key === 'a') handleOperatorDecision('APPROVED', 'Hot-key approved sign-off.');
      else if (key === 'e') handleOperatorDecision('ESCALATED', 'Hot-key escalated to security review.');
      else if (key === 'b') handleOperatorDecision('BLOCKED', 'Hot-key manual isolation block.');
    };
    window.addEventListener('keydown', handleGateHotkeys);
    return () => window.removeEventListener('keydown', handleGateHotkeys);
  }, [isModalOpen, activeInterceptedFinding]);

  // Update canonical SHA-256 hash when events change
  useEffect(() => {
    let cancelled = false;
    calculateCanonicalHash(events).then((h) => {
      if (!cancelled) setAuditHash(h);
    });
    return () => {
      cancelled = true;
    };
  }, [events]);

  // Auto-save completed scans to localStorage
  useEffect(() => {
    if (scanState.status !== 'completed') return;
    const newAudit: SavedAudit = {
      run_id: scanState.run_id,
      agent_id: scanState.agent_id,
      repo_url: scanState.repo_url,
      repo_owner: scanState.repo_owner,
      repo_name: scanState.repo_name,
      default_branch: scanState.default_branch,
      risk_level: scanState.risk_level,
      tree_truncated: scanState.tree_truncated,
      files_seen: scanState.files_seen,
      created_at: scanState.created_at || new Date().toISOString(),
      decision: scanState.decision,
      decision_note: scanState.decision_note,
      decision_at: scanState.decision_at,
      events,
      findings,
      auditHash,
      scannedFilesList,
    };

    setSavedAudits((prev) => {
      const updated = prev.some((a) => a.run_id === newAudit.run_id)
        ? prev.map((a) => (a.run_id === newAudit.run_id ? newAudit : a))
        : [newAudit, ...prev].slice(0, 10);
      try {
        localStorage.setItem('veklom_saved_audits', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, [scanState.status, events, findings, auditHash, scannedFilesList]);

  const emitEvent = (
    type: string,
    message: string,
    target = '',
    policy: PolicyResult | 'none' = 'none',
    logLevel?: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL',
    lutVerdict?: 0 | 1 | 2,
    lutLatencyUs?: number
  ) => {
    let determinedLevel: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL' = 'INFO';
    if (type === 'file.access.blocked' || policy === 'blocked_env_boundary' || type === 'system.estop') {
      determinedLevel = 'CRITICAL';
    } else if (
      type === 'policy.gate.triggered' ||
      policy === 'escalate_to_security' ||
      policy === 'human_approval_required'
    ) {
      determinedLevel = 'ERROR';
    } else if (type === 'git.tree.warning' || type === 'finding.alert') {
      determinedLevel = 'WARN';
    }

    const newEvent: TerminalEvent = {
      id: `evt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
      run_id: scanState.run_id,
      agent_id: scanState.agent_id,
      event_type: type,
      target,
      policy_result: policy,
      message,
      timestamp: new Date().toISOString(),
      hash: '',
      sequence_no: events.length + 1,
      log_level: logLevel || determinedLevel,
      lut_verdict: lutVerdict,
      lut_latency_us: lutLatencyUs,
    };

    setEvents((prev) => {
      const updated = [...prev, { ...newEvent, sequence_no: prev.length + 1 }];
      setDbPoolCount(Math.min(15, Math.max(1, 12 + (updated.length % 3) - (updated.length % 2))));
      return updated;
    });
  };

  const submitEpochCommand = (commandEpoch: number, idempotencyKey: string): EpochGateEvaluation => {
    const res = evaluateEpochFence(commandEpoch, systemEpoch, idempotencyKey, seenIdempotencyRef.current);
    setEpochHistory((prev) => [res, ...prev].slice(0, 12));
    if (res.accepted) {
      seenIdempotencyRef.current.add(res.idempotencyKey);
      setSystemEpoch(res.nextSystemEpoch);
      emitEvent('system.epoch', res.reason, '', 'none', 'INFO');
    } else {
      emitEvent('system.epoch_rejected', res.reason, '', 'blocked_env_boundary', 'CRITICAL', 1, 0.05);
    }
    return res;
  };

  const toggleEStop = () => {
    const next = !eStopActive;
    const cmdEpoch = systemEpoch + 1;
    submitEpochCommand(cmdEpoch, `header_estop_${cmdEpoch}`);
    setEStopActive(next);
    setEStopTested(true);
    if (next) {
      if (scanState.status === 'fetching' || scanState.status === 'scanning' || scanState.status === 'awaiting_decision') {
        setScanState((prev) => ({ ...prev, status: 'failed' }));
        setCurrentStepIndex(-1);
        setIsModalOpen(false);
      }
      emitEvent(
        'system.estop',
        `ZONE 1 E-STOP ENGAGED (HTTP 423, E_sys=${cmdEpoch}): Fail-closed guard 0x40000000 active across all cartridges.`,
        '',
        'blocked_env_boundary',
        'CRITICAL',
        1,
        0.05
      );
      if (audioEnabled) audioEngine.playChime('alert');
    } else {
      emitEvent(
        'system.init',
        `ZONE 1 E-STOP RELEASED (E_sys=${cmdEpoch}): Ready for governed scan initiation.`,
        '',
        'none',
        'INFO'
      );
    }
  };

  const validateUrl = (url: string): { owner: string; repo: string } | null => {
    const normalized = url.replace(/^(https?:\/\/)?(www\.)?/, '').trim();
    if (!normalized.startsWith('github.com/')) return null;
    const pathParts = normalized.replace('github.com/', '').split('/');
    if (pathParts.length < 2 || !pathParts[0].trim() || !pathParts[1].trim()) return null;
    return {
      owner: pathParts[0].trim(),
      repo: pathParts[1].replace('.git', '').trim(),
    };
  };

  const startGovernedReview = async () => {
    if (eStopActive) {
      setErrorText('E-STOP (HTTP 423) is locked. Release E-STOP before launching a scan.');
      return;
    }
    const parsed = validateUrl(repoUrl);
    if (!parsed) {
      setErrorText('Enter a valid GitHub URL, e.g. github.com/owner/repo');
      return;
    }
    setErrorText('');

    let paths: string[];
    let defaultBranch = 'main';
    let isTruncated = false;
    try {
      const tree = await fetchGitHubRepoTree(parsed.owner, parsed.repo);
      paths = tree.paths;
      defaultBranch = tree.defaultBranch;
      isTruncated = tree.isTruncated;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch repository tree from GitHub API.';
      setErrorText(message);
      emitEvent('git.tree.warning', message, repoUrl, 'blocked_env_boundary', 'ERROR');
      return;
    }

    const sampleRunId = 'run_' + crypto.randomUUID().slice(0, 6).toUpperCase();
    const sampleAgentId = 'agent_' + String(events.length + 1).padStart(3, '0');
    const scannedFindings = scanFilesForFindings(paths, sampleRunId);
    const topRisk = determineOverallRisk(scannedFindings);

    if (audioEnabled) audioEngine.playChime('start');
    if (speechEnabled) announceSpeech('Launching governed repository scan.');

    setScanState({
      run_id: sampleRunId,
      agent_id: sampleAgentId,
      status: 'fetching',
      repo_url: repoUrl,
      repo_owner: parsed.owner,
      repo_name: parsed.repo,
      default_branch: defaultBranch,
      risk_level: topRisk,
      tree_truncated: isTruncated,
      files_seen: paths.length,
      created_at: new Date().toISOString(),
    });
    setEvents([]);
    setFindings([]);
    setScannedFilesList(paths);
    setCurrentStepIndex(0);
  };

  // Scan execution controller with live LUT guard evaluation & zero-copy ring writes
  useEffect(() => {
    if (eStopActive || scanState.status === 'idle' || scanState.status === 'failed' || scanState.status === 'completed' || scanState.status === 'awaiting_decision') {
      return;
    }

    const timeout = window.setTimeout(() => {
      const runId = scanState.run_id;
      const agentId = scanState.agent_id;

      if (scanState.status === 'fetching' && currentStepIndex === 0) {
        setEvents([
          {
            id: `evt_init_${Date.now()}`,
            run_id: runId,
            agent_id: agentId,
            event_type: 'system.init',
            target: '',
            policy_result: 'none',
            message: 'Mounting routing policy protocols and 48B LUT guard table...',
            timestamp: new Date().toISOString(),
            hash: '',
            sequence_no: 1,
            log_level: 'INFO',
          },
        ]);
        setCurrentStepIndex(1);
        return;
      }

      if (currentStepIndex === 1) {
        emitEvent('git.fetch', `Querying repository tree: github.com/${scanState.repo_owner}/${scanState.repo_name}`);
        setCurrentStepIndex(2);
        return;
      }

      if (currentStepIndex === 2) {
        emitEvent('system.init', `Default branch: '${scanState.default_branch}'`);
        emitEvent(
          scanState.tree_truncated ? 'git.tree.warning' : 'system.init',
          scanState.tree_truncated
            ? 'Tree truncated: true (partial recursive coverage)'
            : `Mapped ${scannedFilesList.length} component paths into sweep matrix`
        );
        setScanState((prev) => ({ ...prev, status: 'scanning' }));
        setCurrentStepIndex(3);
        return;
      }

      if (scanState.status === 'scanning' && currentStepIndex >= 3) {
        const fileIndex = currentStepIndex - 3;
        if (fileIndex >= scannedFilesList.length) {
          emitEvent('ledger.seal', 'Evaluation completed. Canonical SHA-256 ledger proof sealed.');
          setScanState((prev) => ({ ...prev, status: 'completed' }));
          setScansCompletedCount((n) => n + 1);
          setCurrentStepIndex(-1);
          if (audioEnabled) audioEngine.playChime('complete');
          if (speechEnabled) announceSpeech('Repository scan sealed.');
          return;
        }

        const path = scannedFilesList[fileIndex];
        const matchFinding = scanFilesForFindings([path], runId)[0];
        const lutRes = evaluateCartridgeGuard(
          RCPT_CARTRIDGES[0],
          [
            Boolean(matchFinding),
            matchFinding?.risk_level === 'HIGH' || matchFinding?.risk_level === 'CRITICAL',
            matchFinding?.policy_result === 'blocked_env_boundary',
          ],
          eStopActive
        );
        ringRef.current!.push(
          lutRes.latencyUs,
          matchFinding ? 0.72 : 0.22,
          matchFinding ? 4 : 1
        );
        setRingSnapshot(ringRef.current!.readSnapshot());

        emitEvent(
          'git.fetch',
          `Verified ${path} via LUT ${lutRes.decision} (${lutRes.bitmaskHex})`,
          path,
          'none',
          'INFO',
          lutRes.decisionCode,
          lutRes.latencyUs
        );

        if (matchFinding) {
          emitEvent(
            'finding.alert',
            `Match: ${matchFinding.matched_rule} intercepted.`,
            path,
            'none',
            'WARN',
            lutRes.decisionCode,
            lutRes.latencyUs
          );
          emitEvent(
            'policy.gate.triggered',
            `Policy mandate: [${matchFinding.policy_result.toUpperCase()}]`,
            path,
            matchFinding.policy_result,
            undefined,
            lutRes.decisionCode,
            lutRes.latencyUs
          );
          setFindings((prev) => [...prev, matchFinding]);

          if (
            matchFinding.policy_result === 'human_approval_required' ||
            matchFinding.policy_result === 'escalate_to_security'
          ) {
            setScanState((prev) => ({ ...prev, status: 'awaiting_decision' }));
            setActiveInterceptedFinding(matchFinding);
            setIsModalOpen(true);
            if (audioEnabled) audioEngine.playChime('alert');
            if (speechEnabled) announceSpeech(`Operator decision required on ${matchFinding.path}`);
            return;
          }

          if (matchFinding.policy_result === 'blocked_env_boundary') {
            emitEvent(
              'file.access.blocked',
              'Containment active: environment mutation denied.',
              path,
              'blocked_env_boundary',
              'CRITICAL',
              1,
              lutRes.latencyUs
            );
            if (audioEnabled) audioEngine.playChime('alert');
          }
        }

        setCurrentStepIndex((prev) => prev + 1);
      }
    }, 680);

    return () => window.clearTimeout(timeout);
  }, [scanState.status, currentStepIndex, scannedFilesList, scanState.run_id, eStopActive]);

  const handleOperatorDecision = (decision: 'APPROVED' | 'ESCALATED' | 'BLOCKED', note: string) => {
    setIsModalOpen(false);
    setDecisionsLoggedCount((n) => n + 1);
    emitEvent(
      'user.decision.logged',
      `Operator signature [${decision}]: "${note}"`,
      activeInterceptedFinding?.path || '',
      decision === 'APPROVED' ? 'review_required' : 'blocked_env_boundary'
    );
    setScanState((prev) => ({
      ...prev,
      status: 'scanning',
      decision,
      decision_note: note,
      decision_at: new Date().toISOString(),
    }));
    setCurrentStepIndex((prev) => prev + 1);
    setActiveInterceptedFinding(null);
  };

  const handleSelectAudit = (audit: SavedAudit) => {
    setRepoUrl(audit.repo_url);
    setScanState({
      run_id: audit.run_id,
      agent_id: audit.agent_id,
      status: 'completed',
      repo_url: audit.repo_url,
      repo_owner: audit.repo_owner,
      repo_name: audit.repo_name,
      default_branch: audit.default_branch,
      risk_level: audit.risk_level,
      tree_truncated: audit.tree_truncated,
      files_seen: audit.files_seen,
      decision: audit.decision,
      decision_note: audit.decision_note,
      decision_at: audit.decision_at,
      created_at: audit.created_at,
    });
    setEvents(audit.events);
    setFindings(audit.findings);
    setScannedFilesList(audit.scannedFilesList);
    setCurrentStepIndex(-1);
    setAuditHash(audit.auditHash);
    if (audioEnabled) audioEngine.playChime('complete');
  };

  const handleDeleteAudit = (runId: string) => {
    setSavedAudits((prev) => {
      const updated = prev.filter((a) => a.run_id !== runId);
      try {
        localStorage.setItem('veklom_saved_audits', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleResetHistory = () => {
    setSavedAudits(DEFAULT_PRESEEDED_AUDITS);
    try {
      localStorage.setItem('veklom_saved_audits', JSON.stringify(DEFAULT_PRESEEDED_AUDITS));
    } catch {}
  };

  const handleAddCapsule = (kind: CapsuleKind) => {
    const existing = capsules.find((c) => c.kind === kind);
    const titleMap: Record<CapsuleKind, string> = {
      terminal: 'Terminal Trace & Matrix',
      risk: 'Risk Indicators & Drift',
      ledger: 'Evidence Ledger & Exports',
      zerocopy: 'Seqlock 64B Ring & Tier-1 Gate',
      crypto: 'Crypto Gov (HTTP 423 · RFC 8785)',
      cartridges: 'RCPT Cartridge Vault',
      workforce: 'Workforce Relay & ROI',
      vchip: 'V-Chip Gate & Earth↔Mars Proof',
      seked: 'SEKED Closed-Loop Compiler [E][R][C][D][S]',
      sqlx: 'SQLx Migrations (Postgres)',
      audits: 'Recent Audits',
    };
    const next: CapsuleNode = {
      id: `${kind}_${Date.now().toString(36)}`,
      kind,
      title: existing ? `${titleMap[kind]} (Clone)` : titleMap[kind],
      zone: kind === 'terminal' || kind === 'risk' || kind === 'ledger' || kind === 'crypto' ? 'zone1-pinned' : 'zone3-studio',
      x: 40 + (capsules.length % 4) * 60,
      y: 80 + (capsules.length % 4) * 50,
      w: kind === 'terminal' || kind === 'sqlx' || kind === 'vchip' || kind === 'seked' ? 680 : 480,
      minimized: false,
      slotMode: existing ? (existing.slotMode === 'A' ? 'B' : 'A') : 'A',
    };
    setCapsules((prev) => [...prev, next]);
  };

  const handleResetLayout = () => {
    setCapsules(DEFAULT_CAPSULES);
    setWires(DEFAULT_WIRES);
    setStrokes([]);
  };

  const handleExportBlueprint = () => {
    const payload = {
      schema: 'veklom.command-factory.blueprint.v2',
      exportedAt: new Date().toISOString(),
      rolePreset,
      gridPreset,
      verticalPack,
      systemEpoch,
      inkKey,
      capsules,
      wires,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veklom_blueprint_${gridPreset}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleApplyOnboarding = (role: RolePresetId, grid: DraftingGridPreset, pack: VerticalPackId) => {
    setRolePreset(role);
    setGridPreset(grid);
    setVerticalPack(pack);
    if (pack === 'payment-rails') {
      setRepoUrl('https://github.com/stripe/stripe-node');
    } else if (pack === 'ai-fleet') {
      setRepoUrl('https://github.com/veklom-ai/core-kernel');
    } else {
      setRepoUrl('https://github.com/kubernetes/kubernetes');
    }
    if (role === 'operator-watch') {
      setCapsules((prev) =>
        prev.map((c) => ({
          ...c,
          slotMode: c.kind === 'zerocopy' || c.kind === 'cartridges' || c.kind === 'crypto' || c.kind === 'workforce' || c.kind === 'vchip' || c.kind === 'seked' ? 'B' : 'A',
          minimized: c.kind === 'sqlx' || c.kind === 'cartridges',
        }))
      );
      setToolMode('select');
    } else if (role === 'systems-engineer') {
      setCapsules((prev) => prev.map((c) => ({ ...c, slotMode: 'A', minimized: false })));
      setToolMode('select');
    } else {
      setCapsules((prev) => prev.map((c) => ({ ...c, minimized: false })));
      setToolMode('draw');
    }
  };

  const renderCapsuleBody = (node: CapsuleNode) => {
    switch (node.kind) {
      case 'terminal':
        return (
          <TerminalTrace
            events={events}
            isScanning={scanState.status === 'fetching' || scanState.status === 'scanning'}
            dbPoolCount={dbPoolCount}
            scannedFilesList={scannedFilesList}
            currentStepIndex={currentStepIndex}
            findings={findings}
            runId={scanState.run_id}
          />
        );
      case 'risk':
        return (
          <RiskIndicators
            findings={findings}
            riskLevel={scanState.risk_level}
            isScanning={scanState.status === 'fetching' || scanState.status === 'scanning'}
            filesScanned={scanState.files_seen}
            runId={scanState.run_id}
          />
        );
      case 'ledger':
        return (
          <EvidenceLedger
            runId={scanState.run_id}
            agentId={scanState.agent_id}
            repoUrl={scanState.repo_url}
            filesScannedCount={scanState.files_seen}
            overallRisk={scanState.risk_level}
            userDecision={scanState.decision || null}
            events={events}
            findings={findings}
            auditHash={auditHash}
            treeTruncated={scanState.tree_truncated}
          />
        );
      case 'audits':
        return (
          <RecentAudits
            savedAudits={savedAudits}
            currentRunId={scanState.run_id}
            onSelectAudit={handleSelectAudit}
            onDeleteAudit={handleDeleteAudit}
            onResetHistory={handleResetHistory}
          />
        );
      case 'zerocopy':
        return (
          <ZeroCopyMonitor
            ring={ringRef.current!}
            snapshot={ringSnapshot}
            slotMode={node.slotMode}
            eStopActive={eStopActive}
            frameTimeMs={frameTimeMs}
            systemEpoch={systemEpoch}
            onBurstTriggered={() => setRingSnapshot(ringRef.current!.readSnapshot())}
          />
        );
      case 'crypto':
        return (
          <CryptoGovernanceCapsule
            slotMode={node.slotMode}
            systemEpoch={systemEpoch}
            runId={scanState.run_id}
            repoUrl={scanState.repo_url}
            riskLevel={scanState.risk_level}
            auditHash={auditHash}
            events={events}
            eStopActive={eStopActive}
            epochHistory={epochHistory}
            onSubmitEpochCommand={submitEpochCommand}
          />
        );
      case 'workforce':
        return (
          <WorkforceRelayCapsule
            slotMode={node.slotMode}
            runId={scanState.run_id}
            riskLevel={scanState.risk_level}
            findingsCount={findings.length}
            auditHash={auditHash}
            systemEpoch={systemEpoch}
            scansCompletedCount={scansCompletedCount}
            decisionsLoggedCount={decisionsLoggedCount}
            eStopTested={eStopTested}
          />
        );
      case 'vchip':
        return (
          <VChipCommandCapsule
            slotMode={node.slotMode}
            runId={scanState.run_id}
            systemEpoch={systemEpoch}
            auditHash={auditHash}
            eStopActive={eStopActive}
          />
        );
      case 'seked':
        return (
          <SekedCompilerCapsule
            slotMode={node.slotMode}
            runId={scanState.run_id}
            systemEpoch={systemEpoch}
            eStopActive={eStopActive}
          />
        );
      case 'cartridges':
        return <CartridgeVault eStopActive={eStopActive} slotMode={node.slotMode} />;
      case 'sqlx':
        return <SqlxMigrationsCapsule />;
      default:
        return null;
    }
  };

  // Progress metrics
  const totalSteps = scannedFilesList.length + 3;
  const progressPercent =
    scanState.status === 'idle'
      ? 0
      : scanState.status === 'completed'
        ? 100
        : Math.min(100, Math.round(((currentStepIndex === -1 ? totalSteps : currentStepIndex) / totalSteps) * 100));

  const isBusy = scanState.status === 'fetching' || scanState.status === 'scanning' || scanState.status === 'awaiting_decision';

  const verifySovereignEdgeSeal = async () => {
    setEdgeCueCondition('active');
    setEdgeSealMsg(locale === 'fr-CA' ? 'Vérification Edge...' : 'Verifying on Edge...');
    try {
      const res = await fetch('https://vgpu.veklom.com/api/v1/fabric/offload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              id: `sovereign-${scanState.run_id}`,
              payloadText: `VEKLOM_SOVEREIGN::REPO=${repoUrl}::RISK=${scanState.risk_level}::EPOCH=${systemEpoch}`,
              windowSize: 64,
            },
          ],
        }),
      });
      const data = await res.json();
      setEdgeCueCondition(res.ok ? 'verified' : 'failed');
      setEdgeSealMsg(`HTTP ${res.status} · ${String(data?.items?.[0]?.digest ?? data?.digest ?? 'verified').slice(0, 22)}...`);
    } catch (err) {
      setEdgeCueCondition('failed');
      setEdgeSealMsg(`Edge error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0e13] text-slate-100 font-sans overflow-x-hidden">
      <VeklomEcosystemHeader
        activeProduct="sovereign"
        productLabel="Sovereign"
        primaryCtaHref="#sovereign-stage"
        primaryCtaLabel={locale === 'fr-CA' ? 'Portail de risque ↓' : 'Repo Risk Gate ↓'}
      />

      <section className="border-b border-orange-500/20 bg-[#0B1219] px-6 py-4">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-orange-400">
              {locale === 'fr-CA'
                ? 'VEKLOM INC. · LCSA #1846466-9 · PORTAIL DE RISQUE ET COFFRE SOUVERAIN'
                : 'VEKLOM INC. · CBCA #1846466-9 · SOVEREIGN WORKSPACE & REPO RISK GATE'}
            </div>
            <h1 className="mt-1 text-lg font-bold text-white">
              {locale === 'fr-CA'
                ? 'Veklom Sovereign — Inspection statique, coffre à cartouches RCPT et arrêt E-STOP 423'
                : 'Veklom Sovereign — Repo Risk Gate, RCPT Cartridge Vault & HTTP 423 E-Stop'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <VeklomActivityCue kind="authority" condition={edgeCueCondition} liveness="healthy" showToken domain="SOVEREIGN" />
            <button
              type="button"
              onClick={() => void verifySovereignEdgeSeal()}
              className="rounded-lg border border-orange-400/40 bg-orange-500/15 px-3.5 py-2 font-mono text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
            >
              {locale === 'fr-CA' ? 'Sceller sur Cloudflare Edge' : 'Seal Audit on Edge'}
            </button>
            <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-300">
              {edgeSealMsg}
            </span>
          </div>
        </div>
      </section>

      {/* Compact Top Bar (minimal Veklom logo + repo gate + Zone 1 E-STOP) */}
      <div id="sovereign-stage">
      <header className="relative z-30 bg-[#090d14]/95 border-b border-slate-800 px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 shrink-0">
          <svg viewBox="0 0 100 100" className="w-5 h-5 shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M 22 25 L 50 80 L 78 25" stroke="#FF6B00" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="45" r="9.5" fill="#FF6B00" />
          </svg>
          <span className="text-sm font-bold tracking-tight text-white lowercase">veklom</span>
          <span className="text-slate-700">·</span>
          <span className="text-xs font-mono font-semibold text-[#FF6B00] uppercase tracking-wider whitespace-nowrap">
            Repo Risk Gate
          </span>
        </div>

        {/* Repository input + presets + Run */}
        <div className="flex-1 min-w-[260px] max-w-2xl flex items-center gap-2">
          <div className="flex-1 flex items-center bg-[#06090e] border border-slate-700/80 focus-within:border-[#FF6B00] rounded px-2.5 h-8">
            <Search className="w-3.5 h-3.5 text-slate-500 mr-2 shrink-0" />
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') startGovernedReview();
              }}
              placeholder="github.com/owner/repo"
              className="bg-transparent border-0 outline-none text-xs w-full font-mono text-slate-100 placeholder-slate-600"
            />
          </div>

          <div className="hidden xl:flex items-center gap-1 shrink-0">
            {REPO_PRESETS.map((p) => (
              <button
                key={p.url}
                onClick={() => {
                  setRepoUrl(p.url);
                  setErrorText('');
                }}
                disabled={isBusy}
                className={`px-2 py-1 rounded text-[10px] font-mono border whitespace-nowrap cursor-pointer transition-colors ${
                  repoUrl === p.url
                    ? 'border-[#FF6B00]/60 text-[#ffb074] bg-[#FF6B00]/10'
                    : 'border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <button
            onClick={startGovernedReview}
            disabled={isBusy || eStopActive}
            className="h-8 px-3 rounded bg-[#FF6B00] hover:opacity-90 disabled:opacity-40 text-black font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {scanState.status === 'fetching' || scanState.status === 'scanning' ? (
              <>
                <VeklomActivityCue kind="execution" condition="active" size={14} showCaption={false} />
                <span>Scanning</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-black" />
                <span>Run Scan</span>
              </>
            )}
          </button>
        </div>

        {/* Right utility controls */}
        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
          <button
            onClick={() => setAudioEnabled((v) => !v)}
            title="Toggle Audio Chimes"
            className={`p-1.5 rounded border cursor-pointer ${
              audioEnabled ? 'border-emerald-500/40 text-emerald-400 bg-emerald-950/20' : 'border-slate-800 text-slate-500'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setSpeechEnabled((v) => !v)}
            title="Toggle Voice Announcements"
            className={`p-1.5 rounded border cursor-pointer ${
              speechEnabled ? 'border-[#FF6B00]/40 text-[#FF6B00] bg-[#FF6B00]/10' : 'border-slate-800 text-slate-500'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setOnboardingOpen(true)}
            className="px-2.5 h-8 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Presets</span>
          </button>
          <button
            onClick={toggleEStop}
            title="Zone 1 Admin-Pinned Emergency Stop (HTTP 423)"
            className={`px-2.5 h-8 rounded border font-bold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              eStopActive
                ? 'border-red-400 bg-red-600 text-white'
                : 'border-red-500/45 bg-red-950/30 text-red-300 hover:bg-red-900/40'
            }`}
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            <span>{eStopActive ? '423 LOCKED' : 'E-STOP'}</span>
          </button>
        </div>
      </header>

      {/* High-visibility Slim Scan Progress Bar */}
      <div className="w-full bg-[#06090e] border-b border-slate-800/80 select-none">
        <div className="relative h-1 w-full bg-slate-900 overflow-hidden">
          <div
            className={`absolute top-0 left-0 h-full transition-all duration-300 ${
              eStopActive
                ? 'bg-red-500'
                : 'bg-gradient-to-r from-orange-600 via-[#FF6B00] to-amber-400'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between px-3 sm:px-5 py-1 text-[10px] font-mono text-slate-400 gap-2">
          <div className="flex items-center gap-2 truncate">
            <span className="text-slate-300 uppercase">Scan Progress</span>
            <span className="text-[#FF6B00] font-bold tabular-nums">{progressPercent}%</span>
            <span className="text-slate-700">·</span>
            <span className="truncate">
              {eStopActive
                ? 'Zone 1 E-STOP Engaged (HTTP 423) — all guards fail-closed'
                : errorText
                  ? errorText
                  : scanState.status === 'idle'
                    ? 'Ready · Right-click stage or press + dock to spawn/wire capsules'
                    : scanState.status === 'fetching'
                      ? 'Initializing policy rules & LUT guard'
                      : scanState.status === 'scanning'
                        ? `Checking path ${Math.max(1, currentStepIndex - 2)} of ${scannedFilesList.length}`
                        : scanState.status === 'awaiting_decision'
                          ? 'Operator signature required (A: Approve, E: Escalate, B: Block)'
                          : scanState.status === 'failed'
                            ? 'Scan halted by E-STOP'
                            : 'Audit ledger sealed & saved locally'}
            </span>
          </div>
          <span className="tabular-nums shrink-0 text-slate-500">
            {scanState.status === 'completed'
              ? 'SEALED'
              : scanState.status === 'idle'
                ? `0/${totalSteps} STEPS`
                : `STEP ${currentStepIndex === -1 ? totalSteps : currentStepIndex}/${totalSteps}`}
          </span>
        </div>
      </div>

      {/* Zero-Tab Full-Viewport Spatial Drafting Stage */}
      <SpatialStage
        gridPreset={gridPreset}
        toolMode={toolMode}
        inkKey={inkKey}
        capsules={capsules}
        onCapsulesChange={setCapsules}
        wires={wires}
        onWiresChange={setWires}
        strokes={strokes}
        onStrokesChange={setStrokes}
        renderCapsuleBody={renderCapsuleBody}
        onOpenContextMenu={(pos, capsuleId) => setContextMenu({ pos, capsuleId })}
      />

      {/* Floating + Command Dock */}
      <FloatingCommandDock
        toolMode={toolMode}
        onToolModeChange={setToolMode}
        inkKey={inkKey}
        onInkChange={setInkKey}
        gridPreset={gridPreset}
        onGridChange={setGridPreset}
        strokeCount={strokes.length}
        onClearStrokes={() => setStrokes([])}
        onAddCapsule={handleAddCapsule}
        onResetLayout={handleResetLayout}
        onExportBlueprint={handleExportBlueprint}
        isOpen={dockOpen}
        onToggleOpen={() => setDockOpen((v) => !v)}
      />

      {/* Right-Click Stage Context Menu */}
      <StageContextMenu
        position={contextMenu.pos}
        targetCapsuleId={contextMenu.capsuleId}
        onClose={() => setContextMenu({ pos: null, capsuleId: null })}
        onAddCapsule={handleAddCapsule}
        onGridChange={setGridPreset}
        onFlipTarget={(id) =>
          setCapsules((prev) =>
            prev.map((c) => (c.id === id ? { ...c, slotMode: c.slotMode === 'A' ? 'B' : 'A' } : c))
          )
        }
        onCloneTarget={(id) => {
          const orig = capsules.find((c) => c.id === id);
          if (orig) handleAddCapsule(orig.kind);
        }}
        onClearStrokes={() => setStrokes([])}
        onResetLayout={handleResetLayout}
      />

      {/* On-Demand 3-Step Onboarding Preset Launcher */}
      <OnboardingDrawer
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        currentRole={rolePreset}
        currentGrid={gridPreset}
        currentPack={verticalPack}
        onApply={handleApplyOnboarding}
      />

      {/* Manual Operator Intercept Modal */}
      <ManualReviewModal
        isOpen={isModalOpen}
        finding={activeInterceptedFinding}
        onDecision={handleOperatorDecision}
      />
      </div>

      <VeklomEcosystemSections
        activeProduct="sovereign"
        productLabel="Sovereign"
        repo="veklom-sovereign"
        packageName="veklom-sovereign · sovereign.veklom.com"
        cliCommand="git clone https://github.com/veklom-dev/veklom-sovereign.git"
        quickstartCmd="npm install && npm run build"
      />
    </div>
  );
}
