export interface SqlxMigrationFile {
  id: string;
  table: string;
  direction: 'up' | 'down';
  filename: string;
  sql: string;
}

export const SQLX_MIGRATIONS: SqlxMigrationFile[] = [
  {
    id: '000001-up',
    table: 'repo_risk_gate_runs',
    direction: 'up',
    filename: '20261221000001_create_repo_risk_gate_runs.up.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000001: Create repo_risk_gate_runs table

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS repo_risk_gate_runs (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id             TEXT NOT NULL UNIQUE,
    agent_id           TEXT NOT NULL,
    idempotency_key    TEXT UNIQUE,
    repo_url           TEXT NOT NULL,
    repo_owner         TEXT NOT NULL,
    repo_name          TEXT NOT NULL,
    default_branch     TEXT NOT NULL DEFAULT 'main',
    status             TEXT NOT NULL DEFAULT 'idle',
    risk_level         TEXT NOT NULL DEFAULT 'SAFE',
    tree_truncated     BOOLEAN NOT NULL DEFAULT FALSE,
    files_seen         INTEGER NOT NULL DEFAULT 0,
    monotonic_version  BIGINT NOT NULL DEFAULT 0,
    decision           TEXT,
    decision_note      TEXT,
    decision_at        TIMESTAMPTZ,
    prev_run_hash      CHAR(64),
    canonical_hash     CHAR(64),
    rfc8785_digest     TEXT,
    cartridge_digest   TEXT,
    vcs_score          NUMERIC(6, 4),
    ledger_sealed_at   TIMESTAMPTZ,
    metadata           JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_runs_status CHECK (
        status IN (
            'idle', 'fetching', 'scanning', 'awaiting_decision',
            'completed', 'failed', 'estop_halted'
        )
    ),
    CONSTRAINT chk_runs_risk_level CHECK (
        risk_level IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'SAFE')
    ),
    CONSTRAINT chk_runs_decision CHECK (
        decision IS NULL OR decision IN ('APPROVED', 'ESCALATED', 'BLOCKED')
    ),
    CONSTRAINT chk_runs_files_seen_nonneg CHECK (files_seen >= 0),
    CONSTRAINT chk_runs_monotonic_version_nonneg CHECK (monotonic_version >= 0),
    CONSTRAINT chk_runs_vcs_score_bounds CHECK (
        vcs_score IS NULL OR (vcs_score >= 0.0 AND vcs_score <= 1.0)
    ),
    CONSTRAINT chk_runs_prev_hash_hex CHECK (
        prev_run_hash IS NULL OR prev_run_hash ~ '^[0-9a-fA-F]{64}$'
    ),
    CONSTRAINT chk_runs_canonical_hash_hex CHECK (
        canonical_hash IS NULL OR canonical_hash ~ '^[0-9a-fA-F]{64}$'
    )
);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_repo_created
    ON repo_risk_gate_runs (repo_owner, repo_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_status_created
    ON repo_risk_gate_runs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_risk_created
    ON repo_risk_gate_runs (risk_level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_awaiting_decision
    ON repo_risk_gate_runs (created_at ASC)
    WHERE status = 'awaiting_decision';

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_canonical_hash
    ON repo_risk_gate_runs (canonical_hash)
    WHERE canonical_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_runs_metadata_gin
    ON repo_risk_gate_runs USING GIN (metadata);

CREATE OR REPLACE FUNCTION set_repo_risk_gate_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_repo_risk_gate_runs_updated_at ON repo_risk_gate_runs;
CREATE TRIGGER trg_repo_risk_gate_runs_updated_at
    BEFORE UPDATE ON repo_risk_gate_runs
    FOR EACH ROW
    EXECUTE FUNCTION set_repo_risk_gate_updated_at();`,
  },
  {
    id: '000001-down',
    table: 'repo_risk_gate_runs',
    direction: 'down',
    filename: '20261221000001_create_repo_risk_gate_runs.down.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000001 (down): Drop repo_risk_gate_runs table and trigger

DROP TRIGGER IF EXISTS trg_repo_risk_gate_runs_updated_at ON repo_risk_gate_runs;
DROP FUNCTION IF EXISTS set_repo_risk_gate_updated_at();
DROP TABLE IF EXISTS repo_risk_gate_runs;`,
  },
  {
    id: '000002-up',
    table: 'repo_risk_gate_events',
    direction: 'up',
    filename: '20261221000002_create_repo_risk_gate_events.up.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000002: Create repo_risk_gate_events table

CREATE TABLE IF NOT EXISTS repo_risk_gate_events (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id             UUID NOT NULL REFERENCES repo_risk_gate_runs(id) ON DELETE CASCADE,
    external_event_id  TEXT NOT NULL UNIQUE,
    sequence_no        BIGINT NOT NULL,
    agent_id           TEXT NOT NULL,
    event_type         TEXT NOT NULL,
    log_level          TEXT NOT NULL DEFAULT 'INFO',
    target             TEXT NOT NULL DEFAULT '',
    policy_result      TEXT NOT NULL DEFAULT 'none',
    message            TEXT NOT NULL,
    event_hash         CHAR(64),
    prev_event_hash    CHAR(64),
    lut_verdict        SMALLINT,
    lut_latency_us     NUMERIC(10, 3),
    payload            JSONB NOT NULL DEFAULT '{}'::jsonb,
    emitted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_repo_risk_gate_events_run_seq UNIQUE (run_id, sequence_no),
    CONSTRAINT chk_events_sequence_positive CHECK (sequence_no >= 1),
    CONSTRAINT chk_events_log_level CHECK (
        log_level IN ('INFO', 'WARN', 'ERROR', 'CRITICAL')
    ),
    CONSTRAINT chk_events_policy_result CHECK (
        policy_result IN (
            'none', 'read_blocked', 'human_approval_required',
            'escalate_to_security', 'blocked_env_boundary', 'review_required'
        )
    ),
    CONSTRAINT chk_events_lut_verdict CHECK (
        lut_verdict IS NULL OR lut_verdict IN (0, 1, 2)
    ),
    CONSTRAINT chk_events_lut_latency_nonneg CHECK (
        lut_latency_us IS NULL OR lut_latency_us >= 0
    ),
    CONSTRAINT chk_events_hash_hex CHECK (
        event_hash IS NULL OR event_hash ~ '^[0-9a-fA-F]{64}$'
    ),
    CONSTRAINT chk_events_prev_hash_hex CHECK (
        prev_event_hash IS NULL OR prev_event_hash ~ '^[0-9a-fA-F]{64}$'
    )
);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_events_run_emitted
    ON repo_risk_gate_events (run_id, emitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_events_level_created
    ON repo_risk_gate_events (log_level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_events_type_policy
    ON repo_risk_gate_events (event_type, policy_result);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_events_high_severity
    ON repo_risk_gate_events (run_id, sequence_no)
    WHERE log_level IN ('ERROR', 'CRITICAL');

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_events_target_nonempty
    ON repo_risk_gate_events (run_id, target)
    WHERE target <> '';`,
  },
  {
    id: '000002-down',
    table: 'repo_risk_gate_events',
    direction: 'down',
    filename: '20261221000002_create_repo_risk_gate_events.down.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000002 (down): Drop repo_risk_gate_events table

DROP TABLE IF EXISTS repo_risk_gate_events;`,
  },
  {
    id: '000003-up',
    table: 'repo_risk_gate_findings',
    direction: 'up',
    filename: '20261221000003_create_repo_risk_gate_findings.up.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000003: Create repo_risk_gate_findings table

CREATE TABLE IF NOT EXISTS repo_risk_gate_findings (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id               UUID NOT NULL REFERENCES repo_risk_gate_runs(id) ON DELETE CASCADE,
    source_event_id      UUID REFERENCES repo_risk_gate_events(id) ON DELETE SET NULL,
    external_finding_id  TEXT NOT NULL UNIQUE,
    path                 TEXT NOT NULL,
    matched_rule         TEXT NOT NULL,
    rule_bit_index       SMALLINT,
    policy_result        TEXT NOT NULL,
    risk_level           TEXT NOT NULL,
    reason               TEXT NOT NULL,
    resolution           TEXT NOT NULL DEFAULT 'open',
    resolved_by          TEXT,
    resolution_note      TEXT,
    resolved_at          TIMESTAMPTZ,
    cartridge_id         TEXT,
    metadata             JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_repo_risk_gate_findings_run_path_rule
        UNIQUE (run_id, path, matched_rule),
    CONSTRAINT chk_findings_policy_result CHECK (
        policy_result IN (
            'read_blocked', 'human_approval_required',
            'escalate_to_security', 'blocked_env_boundary', 'review_required'
        )
    ),
    CONSTRAINT chk_findings_risk_level CHECK (
        risk_level IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'SAFE')
    ),
    CONSTRAINT chk_findings_resolution CHECK (
        resolution IN ('open', 'approved', 'escalated', 'blocked', 'resolved')
    ),
    CONSTRAINT chk_findings_rule_bit_range CHECK (
        rule_bit_index IS NULL OR rule_bit_index BETWEEN 0 AND 31
    )
);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_findings_run_risk
    ON repo_risk_gate_findings (run_id, risk_level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_findings_open_gate
    ON repo_risk_gate_findings (run_id, policy_result)
    WHERE resolution = 'open';

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_findings_path
    ON repo_risk_gate_findings (path);

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_findings_cartridge
    ON repo_risk_gate_findings (cartridge_id)
    WHERE cartridge_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_repo_risk_gate_findings_source_event
    ON repo_risk_gate_findings (source_event_id)
    WHERE source_event_id IS NOT NULL;`,
  },
  {
    id: '000003-down',
    table: 'repo_risk_gate_findings',
    direction: 'down',
    filename: '20261221000003_create_repo_risk_gate_findings.down.sql',
    sql: `-- Veklom Sovereign AI Hub 1.0.0
-- Migration 000003 (down): Drop repo_risk_gate_findings table

DROP TABLE IF EXISTS repo_risk_gate_findings;`,
  },
];
