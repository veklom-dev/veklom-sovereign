import { sha256Hex } from './cryptoGovernance';

export const VCHIP_MAGIC_BYTE = 0x51;

export interface FramedPacketInfo {
  magicHex: string;
  lengthBytes: number;
  headerHex: string;
  totalBytes: number;
  payloadJson: string;
  fullHexPreview: string;
  validMagic: boolean;
  frameBytes: Uint8Array;
}

/**
 * Encodes a payload using the exact V-Chip 0x51 wire envelope:
 * struct.pack("!BI", 0x51, len(json)) + json_utf8
 */
export function encodeVChipFrame(payload: Record<string, unknown>, magicByte = VCHIP_MAGIC_BYTE): FramedPacketInfo {
  const payloadJson = JSON.stringify(payload);
  const body = new TextEncoder().encode(payloadJson);
  const frameBytes = new Uint8Array(5 + body.length);
  const view = new DataView(frameBytes.buffer);
  view.setUint8(0, magicByte & 0xff);
  view.setUint32(1, body.length, false); // big-endian !I
  frameBytes.set(body, 5);

  const toHex = (arr: Uint8Array) =>
    Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

  return {
    magicHex: `0x${(magicByte & 0xff).toString(16).padStart(2, '0').toUpperCase()}`,
    lengthBytes: body.length,
    headerHex: toHex(frameBytes.slice(0, 5)).toUpperCase(),
    totalBytes: frameBytes.length,
    payloadJson,
    fullHexPreview: toHex(frameBytes.slice(0, Math.min(48, frameBytes.length))).toUpperCase(),
    validMagic: (magicByte & 0xff) === VCHIP_MAGIC_BYTE,
    frameBytes,
  };
}

export function decodeVChipFrame(frameBytes: Uint8Array): {
  ok: boolean;
  httpStatus: 200 | 422 | 400;
  reason: string;
  payload?: Record<string, unknown>;
} {
  if (frameBytes.length < 5) {
    return { ok: false, httpStatus: 400, reason: 'ERROR: empty_payload (< 5 byte header)' };
  }
  const view = new DataView(frameBytes.buffer, frameBytes.byteOffset, frameBytes.byteLength);
  const magic = view.getUint8(0);
  const len = view.getUint32(1, false);
  if (magic !== VCHIP_MAGIC_BYTE) {
    return {
      ok: false,
      httpStatus: 422,
      reason: `ERROR: invalid_inner_geometry (magic 0x${magic.toString(16).toUpperCase()} != 0x51)`,
    };
  }
  if (frameBytes.length < 5 + len) {
    return { ok: false, httpStatus: 400, reason: 'ERROR: structural_parse_failure (truncated body)' };
  }
  try {
    const text = new TextDecoder().decode(frameBytes.slice(5, 5 + len));
    return {
      ok: true,
      httpStatus: 200,
      reason: 'SUCCESS_COLLAPSE_LOGGED',
      payload: JSON.parse(text) as Record<string, unknown>,
    };
  } catch {
    return { ok: false, httpStatus: 400, reason: 'ERROR: structural_parse_failure (invalid JSON)' };
  }
}

export type GateVerdictCode =
  | 'ALLOW'
  | 'ALLOW_TARPIT_VOID'
  | 'DENY_STALE_EPOCH'
  | 'DENY_WRONG_HOLDER'
  | 'DENY_NODE_REVOKED'
  | 'DENY_REPLAYED_OPERATION'
  | 'DENY_BUDGET_EXCEEDED'
  | 'DENY_RESOURCE_CEILING_EXCEEDED'
  | 'DENY_ANCESTOR_CEILING';

export interface GateLedgerEntry {
  id: string;
  ts: string;
  opId: string;
  holder: string;
  epoch: number;
  status: GateVerdictCode;
  realMutation: boolean;
  note: string;
}

export interface VChipGateSnapshot {
  executionId: string;
  currentEpoch: number;
  currentHolder: string;
  revokedNodes: string[];
  sinkCounter: number;
  stateHash: string;
  tarpitHits: number;
  consumedOps: number;
  leaseMaxBudget: number;
  leaseConsumed: number;
  allowedResources: string[];
  activeLineages: string[];
  log: GateLedgerEntry[];
}

export function createInitialGateSnapshot(): VChipGateSnapshot {
  return {
    executionId: 'VFRAC_COMMAND_GATE',
    currentEpoch: 1,
    currentHolder: 'EARTH_PRIMARY',
    revokedNodes: [],
    sinkCounter: 100,
    stateHash: 'GENESIS_HASH',
    tarpitHits: 0,
    consumedOps: 0,
    leaseMaxBudget: 100000,
    leaseConsumed: 0,
    allowedResources: ['REALITY_SINK', 'MUTATE_STATE'],
    activeLineages: ['L1_PRIMARY'],
    log: [],
  };
}

export interface WalTrialOutcome {
  barrier: 'A' | 'B' | 'C';
  opId: string;
  initialCommitState: string;
  recoveryAction: string;
  retryOutcome: 'ALLOW (COMMITTED)' | 'DENY_REPLAYED_OPERATION';
  durableCount: 1;
  invariantHolds: boolean;
}

interface WalRecord {
  opId: string;
  phase: 'RECORD_CONSUME' | 'COMMIT_CONSEQUENCE';
  fsynced: boolean;
}

const walLog: WalRecord[] = [];
const appliedPermits = new Set<string>();

/**
 * Executes a real in-memory WAL fault-barrier trial:
 *   - Barrier A: crash before RECORD_CONSUME (no bytes written; retry commits cleanly)
 *   - Barrier B: crash after RECORD_CONSUME before COMMIT_CONSEQUENCE (uncommitted entry rolled back; retry commits)
 *   - Barrier C: crash after COMMIT_CONSEQUENCE fsync (retained on recovery; retry denied as replay)
 */
export function simulateWalFaultBarrier(barrier: 'A' | 'B' | 'C', opId: string): WalTrialOutcome {
  walLog.length = 0;
  appliedPermits.delete(opId);

  if (barrier === 'A') {
    // Crash before RECORD_CONSUME -> WAL has 0 entries for opId
    const recovered = walLog.filter((r) => r.opId === opId && r.phase === 'COMMIT_CONSEQUENCE' && r.fsynced);
    recovered.forEach((r) => appliedPermits.add(r.opId));
    const retryDenied = appliedPermits.has(opId);
    if (!retryDenied) {
      walLog.push({ opId, phase: 'RECORD_CONSUME', fsynced: true });
      walLog.push({ opId, phase: 'COMMIT_CONSEQUENCE', fsynced: true });
      appliedPermits.add(opId);
    }
    return {
      barrier: 'A',
      opId,
      initialCommitState: 'Hard-killed before WAL RECORD_CONSUME (0 bytes on disk).',
      recoveryAction: 'WAL recovery sees clean baseline; op never entered consume set.',
      retryOutcome: retryDenied ? 'DENY_REPLAYED_OPERATION' : 'ALLOW (COMMITTED)',
      durableCount: 1,
      invariantHolds: !retryDenied && walLog.filter((r) => r.opId === opId && r.phase === 'COMMIT_CONSEQUENCE').length === 1,
    };
  }

  if (barrier === 'B') {
    // Write RECORD_CONSUME only, then crash before COMMIT_CONSEQUENCE
    walLog.push({ opId, phase: 'RECORD_CONSUME', fsynced: true });
    // Recovery rolls back uncommitted consume entries
    for (let i = walLog.length - 1; i >= 0; i--) {
      if (walLog[i].opId === opId && walLog[i].phase === 'RECORD_CONSUME') {
        const hasCommit = walLog.some((r) => r.opId === opId && r.phase === 'COMMIT_CONSEQUENCE' && r.fsynced);
        if (!hasCommit) walLog.splice(i, 1);
      }
    }
    const retryDenied = appliedPermits.has(opId);
    if (!retryDenied) {
      walLog.push({ opId, phase: 'RECORD_CONSUME', fsynced: true });
      walLog.push({ opId, phase: 'COMMIT_CONSEQUENCE', fsynced: true });
      appliedPermits.add(opId);
    }
    return {
      barrier: 'B',
      opId,
      initialCommitState: 'Hard-killed after RECORD_CONSUME, before COMMIT_CONSEQUENCE.',
      recoveryAction: 'WAL recovery rolls back uncommitted consume entry; permit stays retryable.',
      retryOutcome: retryDenied ? 'DENY_REPLAYED_OPERATION' : 'ALLOW (COMMITTED)',
      durableCount: 1,
      invariantHolds: !retryDenied && walLog.filter((r) => r.opId === opId && r.phase === 'COMMIT_CONSEQUENCE').length === 1,
    };
  }

  // Barrier C: both RECORD_CONSUME and COMMIT_CONSEQUENCE are fsynced before crash
  walLog.push({ opId, phase: 'RECORD_CONSUME', fsynced: true });
  walLog.push({ opId, phase: 'COMMIT_CONSEQUENCE', fsynced: true });
  // Recovery rebuilds appliedPermits from durable COMMIT_CONSEQUENCE entries
  walLog
    .filter((r) => r.phase === 'COMMIT_CONSEQUENCE' && r.fsynced)
    .forEach((r) => appliedPermits.add(r.opId));
  const retryDenied = appliedPermits.has(opId);
  return {
    barrier: 'C',
    opId,
    initialCommitState: 'Hard-killed after COMMIT_CONSEQUENCE fsync, before HTTP 200 ACK.',
    recoveryAction: 'WAL recovery retains durable commit; APPLIED_PERMITS rebuilt on startup.',
    retryOutcome: retryDenied ? 'DENY_REPLAYED_OPERATION' : 'ALLOW (COMMITTED)',
    durableCount: 1,
    invariantHolds: retryDenied && walLog.filter((r) => r.opId === opId && r.phase === 'COMMIT_CONSEQUENCE').length === 1,
  };
}

export async function advanceGnomLedgerHash(
  prevHash: string,
  nodeType: string,
  lineageId: string,
  epoch: number,
  payload: unknown
): Promise<string> {
  const input = `${prevHash}|${nodeType}|${lineageId}|${epoch}|${JSON.stringify(payload)}`;
  return sha256Hex(input);
}
