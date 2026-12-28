export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SAFE';

export type PolicyResult =
  | 'read_blocked'
  | 'human_approval_required'
  | 'escalate_to_security'
  | 'blocked_env_boundary'
  | 'review_required';

export interface PolicyRule {
  id: string;
  pattern: string;
  name: string;
  policyResult: PolicyResult;
  riskLevel: RiskLevel;
  reason: string;
}

export interface TerminalEvent {
  id: string;
  run_id: string;
  agent_id: string;
  event_type: string;
  target: string;
  policy_result: PolicyResult | 'none';
  message: string;
  timestamp: string;
  hash: string;
  sequence_no: number;
  log_level?: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
  lut_verdict?: 0 | 1 | 2;
  lut_latency_us?: number;
}

export interface VerifiedFinding {
  id: string;
  run_id: string;
  path: string;
  matched_rule: string;
  policy_result: PolicyResult;
  risk_level: RiskLevel;
  reason: string;
  created_at: string;
}

export interface RiskGateScan {
  run_id: string;
  agent_id: string;
  status: 'idle' | 'fetching' | 'scanning' | 'awaiting_decision' | 'completed' | 'failed';
  repo_url: string;
  repo_owner: string;
  repo_name: string;
  default_branch: string;
  risk_level: RiskLevel;
  tree_truncated: boolean;
  files_seen: number;
  created_at: string;
  decision?: 'APPROVED' | 'ESCALATED' | 'BLOCKED';
  decision_note?: string;
  decision_at?: string;
}

export interface SavedAudit {
  run_id: string;
  agent_id: string;
  repo_url: string;
  repo_owner: string;
  repo_name: string;
  default_branch: string;
  risk_level: RiskLevel;
  tree_truncated: boolean;
  files_seen: number;
  created_at: string;
  decision?: 'APPROVED' | 'ESCALATED' | 'BLOCKED';
  decision_note?: string;
  decision_at?: string;
  events: TerminalEvent[];
  findings: VerifiedFinding[];
  auditHash: string;
  scannedFilesList: string[];
}

export type DraftingGridPreset =
  | 'drafting-green'
  | 'midnight-slate'
  | 'clean-obsidian'
  | 'blueprint-steel';

export type InkColorKey =
  | 'ocean-blue'
  | 'warm-gold'
  | 'mint-green'
  | 'bright-pink'
  | 'chalk-white';

export type StageToolMode = 'select' | 'draw';

export type AuthorityZone = 'zone1-pinned' | 'zone2-bounded' | 'zone3-studio';

export type CapsuleKind =
  | 'terminal'
  | 'risk'
  | 'ledger'
  | 'audits'
  | 'zerocopy'
  | 'cartridges'
  | 'sqlx'
  | 'crypto'
  | 'workforce'
  | 'vchip'
  | 'seked';

export type VerticalPackId = 'sre-watch' | 'payment-rails' | 'ai-fleet';

export interface CapsuleNode {
  id: string;
  kind: CapsuleKind;
  title: string;
  zone: AuthorityZone;
  x: number;
  y: number;
  w: number;
  minimized: boolean;
  slotMode: 'A' | 'B';
  cloneOf?: string;
}

export interface BusWire {
  id: string;
  fromId: string;
  toId: string;
  manual: boolean;
}

export interface FreehandStroke {
  id: string;
  color: string;
  points: { x: number; y: number }[];
}

export type RolePresetId = 'operator-watch' | 'systems-engineer' | 'studio-remix';

export interface LutVerdictResult {
  decisionCode: 0 | 1 | 2;
  decision: 'ALLOW' | 'BLOCK' | 'ESCALATE';
  ruleIndex: number;
  ruleId: string;
  bitmaskHex: string;
  latencyUs: number;
  eStopBlocked: boolean;
  stateIdx: number;
}
