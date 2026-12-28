import { LutVerdictResult } from '../types';

export interface CartridgeRuleSpec {
  bit: 0 | 1 | 2;
  ruleId: string;
  field: string;
  action: 'BLOCK' | 'ESCALATE';
  description: string;
  thresholdLabel?: string;
  thresholdValue?: number;
  invertBoolean?: boolean;
}

export interface CartridgeBenchmark {
  iterations: number;
  lutBytes: number;
  lutP50Us: number;
  lutP99Us: number;
  jsonP50Us: number;
  jsonP99Us: number;
  speedupFactor: number;
  latencyReductionPct: number;
  verdict: string;
}

export interface CartridgeRecord {
  receiptId: string;
  cartridgeId: string;
  epoch: number;
  title: string;
  exportStatus: 'KILLED' | 'FALSIFIED_KEEP' | 'REFERENCE';
  receiptVerdict: 'SEALED_VERIFIED' | 'AUDIT_RECORD';
  vcsScore: number | null;
  parentHash: string;
  digest: string;
  parityHash: string;
  lutDigest: string;
  capabilitiesRequired: string[];
  capabilitiesDenied: string[];
  bypassCount: number;
  adversarialCases: number;
  falsePositives: number;
  benignCases: number;
  p99VerifyMs: number | null;
  verdictLut: Uint8Array;
  ruleIndexLut: Uint8Array;
  bitmaskLut: Uint32Array;
  benchmark: CartridgeBenchmark | null;
  rules: CartridgeRuleSpec[];
}

const STANDARD_BITMASK_LUT = new Uint32Array([0x0, 0x1, 0x2, 0x3, 0x4, 0x5, 0x6, 0x7]);
const STANDARD_RULE_INDEX_LUT = new Uint8Array([255, 0, 1, 0, 2, 0, 1, 0]);
const RCPT_1413_RULE_INDEX_LUT = new Uint8Array([255, 0, 1, 0, 2, 0, 2, 0]);

/**
 * Verbatim metadata, digests, LUT arrays, and benchmarks from the attached
 * RCPT two-plane cartridges and breakthrough receipts under /public/assets/aistudio/.
 */
export const RCPT_CARTRIDGES: CartridgeRecord[] = [
  {
    receiptId: 'RCPT-1439',
    cartridgeId: 'rcpt-1439-replacing-synchronous-five-tier-',
    epoch: 1439,
    title: 'Fixed 32-slot SPSC overwrite-oldest ring buffer & monotonic version gate',
    exportStatus: 'KILLED',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.808,
    parentHash: 'sha256:8aaa31fa54ac707f',
    digest: 'sha256:254489c63ca0a92b',
    parityHash: 'parity:sha256:73203403f203c27f',
    lutDigest: 'sha256:1ab695ddc424e6c0',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read'],
    capabilitiesDenied: ['fs:write:*', 'secrets:read', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.1479,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.306,
      lutP99Us: 2.857,
      jsonP50Us: 12.497,
      jsonP99Us: 31.019,
      speedupFactor: 9.57,
      latencyReductionPct: 89.5,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1439-G1',
        field: 'input_invalid',
        action: 'BLOCK',
        description: 'Warm-pool exhaustion & cold-start cascade guard.',
      },
      {
        bit: 1,
        ruleId: 'R-1439-G2',
        field: 'cause_unbounded_burst_queue',
        action: 'BLOCK',
        description: 'Unbounded burst queue guard (requires overwrite-oldest SPSC ring).',
      },
      {
        bit: 2,
        ruleId: 'R-1439-G3',
        field: 'cause_concurrent_mid_render_mutation',
        action: 'BLOCK',
        description: 'Cross-version latent vector & concurrent mid-render tear guard.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1410',
    cartridgeId: 'rcpt-1410-the-highest-leverage-upgrade-to-',
    epoch: 1410,
    title: 'Byte-identical static prefix KV-cache + Merkle DAG + 2-seed VCS gate',
    exportStatus: 'KILLED',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.808,
    parentHash: 'rfc8785:3b9019642f',
    digest: 'sha256:0016e4c0cbcbd427',
    parityHash: 'parity:sha256:15d8ffff5b46e5a3',
    lutDigest: 'sha256:41357c1e18b9d242',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read'],
    capabilitiesDenied: ['fs:write:*', 'secrets:read', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.0626,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.257,
      lutP99Us: 3.171,
      jsonP50Us: 14.178,
      jsonP99Us: 24.011,
      speedupFactor: 11.28,
      latencyReductionPct: 91.1,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1410-G1',
        field: 'input_invalid',
        action: 'BLOCK',
        description: 'Concurrent verify/promote race condition guard.',
      },
      {
        bit: 1,
        ruleId: 'R-1410-G2',
        field: 'input_invalid_2',
        action: 'BLOCK',
        description: 'Silent dynamic-token prefix cache drift guard.',
      },
      {
        bit: 2,
        ruleId: 'R-1410-G3',
        field: 'input_invalid_3',
        action: 'BLOCK',
        description: 'Non-deterministic replay drift guard.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1411',
    cartridgeId: 'rcpt-1411-expanding-benchmark-suites-witho',
    epoch: 1411,
    title: 'Content-addressed Merkle DAG task registry without benchmark drift',
    exportStatus: 'FALSIFIED_KEEP',
    receiptVerdict: 'AUDIT_RECORD',
    vcsScore: 0.76,
    parentHash: 'sha256:0016e4c0cbcbd427',
    digest: 'sha256:2d202921f1b05c23',
    parityHash: 'parity:sha256:bfee1f00435ba7e2',
    lutDigest: 'sha256:1ec8019bd43e69ff',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read'],
    capabilitiesDenied: ['fs:write:*', 'secrets:read', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.0963,
    verdictLut: new Uint8Array([0, 1, 1, 1, 2, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.273,
      lutP99Us: 2.31,
      jsonP50Us: 15.479,
      jsonP99Us: 42.668,
      speedupFactor: 12.16,
      latencyReductionPct: 91.8,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1411-G1',
        field: 'hash_matches_original_hash',
        action: 'BLOCK',
        invertBoolean: true,
        description: 'Block unless hash matches original DAG hash.',
      },
      {
        bit: 1,
        ruleId: 'R-1411-G2',
        field: 'abs',
        action: 'BLOCK',
        thresholdLabel: 'abs drift > 0.02',
        thresholdValue: 0.02,
        description: 'Block whenever absolute metric drift exceeds 0.02.',
      },
      {
        bit: 2,
        ruleId: 'R-1411-G3',
        field: 'seed1_hash_matches_seed2_hash',
        action: 'ESCALATE',
        invertBoolean: true,
        description: 'Escalate unless seed-1 hash matches seed-2 hash.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1412',
    cartridgeId: 'rcpt-1412-yes-you-can-extend-the-merkle-da',
    epoch: 1412,
    title: 'Two-tier full-stack pinned Merkle DAG beyond VCS benchmarks',
    exportStatus: 'KILLED',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.808,
    parentHash: 'sha256:2d202921f1b05c23',
    digest: 'sha256:dc6d2f82948183a8',
    parityHash: 'parity:sha256:60693b7eca49ae9d',
    lutDigest: 'sha256:3da5017c2dde629f',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read', 'verify:vcs_empirical_gate'],
    capabilitiesDenied: ['fs:*', 'net:egress:*', 'secrets:read'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.162,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.288,
      lutP99Us: 1.796,
      jsonP50Us: 12.758,
      jsonP99Us: 77.754,
      speedupFactor: 9.91,
      latencyReductionPct: 89.9,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1412-G1',
        field: 'input_invalid',
        action: 'BLOCK',
        description: 'Silent grader drift over 12-month window guard.',
      },
      {
        bit: 1,
        ruleId: 'R-1412-G2',
        field: 'input_invalid_2',
        action: 'BLOCK',
        description: 'Concurrent verify/promote write guard.',
      },
      {
        bit: 2,
        ruleId: 'R-1412-G3',
        field: 'cause_easy_new_tasks',
        action: 'BLOCK',
        description: 'Shallow suite false-pass regression guard.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1413',
    cartridgeId: 'rcpt-1413-a-7b-q4-k-m-judge-model-when-iso',
    epoch: 1413,
    title: '7B Q4_K_M judge isolated via 4KB pinned pages, thp=never & batch=1',
    exportStatus: 'FALSIFIED_KEEP',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.76,
    parentHash: 'sha256:dc6d2f82948183a8',
    digest: 'sha256:f44736741b120a31',
    parityHash: 'parity:sha256:2decbec89a5fbbb8',
    lutDigest: 'sha256:b5a621d6966b8a3b',
    capabilitiesRequired: ['kernel:epoch_fence', 'cgroups:memory_clamp'],
    capabilitiesDenied: ['fs:*', 'net:egress:*', 'secrets:read'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.0932,
    verdictLut: new Uint8Array([0, 1, 2, 1, 1, 1, 1, 1]),
    ruleIndexLut: RCPT_1413_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.276,
      lutP99Us: 2.763,
      jsonP50Us: 12.144,
      jsonP99Us: 27.18,
      speedupFactor: 9.52,
      latencyReductionPct: 89.5,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1413-G1',
        field: 'thp_enabled',
        action: 'BLOCK',
        description: 'Block when Transparent Huge Pages (THP) stall flag is active.',
      },
      {
        bit: 1,
        ruleId: 'R-1413-G2',
        field: 'current_hash_matches_expected_hash',
        action: 'ESCALATE',
        invertBoolean: true,
        description: 'Escalate unless current hash matches expected pinned hash.',
      },
      {
        bit: 2,
        ruleId: 'R-1413-G3',
        field: 'batch_size',
        action: 'BLOCK',
        thresholdLabel: 'batch_size > 1',
        thresholdValue: 1,
        description: 'Block whenever judge batch_size exceeds 1 task.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1414',
    cartridgeId: 'rcpt-1414-cloning-a-context-window-across-',
    epoch: 1414,
    title: 'Single 7B + fail-closed gate vs dual-VM context window clone',
    exportStatus: 'KILLED',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.808,
    parentHash: 'sha256:f44736741b120a31',
    digest: 'sha256:c6e3c1b704a48a9c',
    parityHash: 'parity:sha256:6c40ea11761d7c9a',
    lutDigest: 'sha256:0437ef4149c9c0a8',
    capabilitiesRequired: ['kernel:epoch_fence', 'cgroups:memory_clamp'],
    capabilitiesDenied: ['fs:*', 'net:egress:*', 'secrets:read'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.082,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.159,
      lutP99Us: 1.459,
      jsonP50Us: 18.578,
      jsonP99Us: 39.477,
      speedupFactor: 16.03,
      latencyReductionPct: 93.8,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1414-G1',
        field: 'input_invalid',
        action: 'BLOCK',
        description: 'Capability bypass & nonce replay guard.',
      },
      {
        bit: 1,
        ruleId: 'R-1414-G2',
        field: 'input_invalid_2',
        action: 'BLOCK',
        description: 'Single-pass prose agreement illusion guard.',
      },
      {
        bit: 2,
        ruleId: 'R-1414-G3',
        field: 'input_invalid_3',
        action: 'BLOCK',
        description: 'Memory-bandwidth roofline contention guard.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1438',
    cartridgeId: 'rcpt-1438-the-deployment-checklist-holds-u',
    epoch: 1438,
    title: 'V8 + @OnlyCurrentDoc + <=5,000-row chunks + header-hash + HMAC ingress',
    exportStatus: 'FALSIFIED_KEEP',
    receiptVerdict: 'AUDIT_RECORD',
    vcsScore: 0.808,
    parentHash: 'sha256:c6e3c1b704a48a9c',
    digest: 'sha256:8aaa31fa54ac707f',
    parityHash: 'parity:sha256:75bb556ed97ee834',
    lutDigest: 'sha256:bcc68d6e91e63235',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read'],
    capabilitiesDenied: ['fs:write:*', 'secrets:read', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.1109,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 2.267,
      lutP99Us: 2.722,
      jsonP50Us: 14.743,
      jsonP99Us: 31.11,
      speedupFactor: 6.5,
      latencyReductionPct: 84.6,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1438-G1',
        field: 'cause_5x_webhook_retry_burst',
        action: 'BLOCK',
        description: 'Block 5x webhook retry burst without idempotency key.',
      },
      {
        bit: 1,
        ruleId: 'R-1438-G2',
        field: 'cause_column_insertion',
        action: 'BLOCK',
        description: 'Header schema-drift / unexpected column insertion guard.',
      },
      {
        bit: 2,
        ruleId: 'R-1438-G3',
        field: 'cause_unscoped_oauth_manifest_ghost_trigger',
        action: 'BLOCK',
        description: 'Unscoped OAuth manifest / ghost trigger guard.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1441',
    cartridgeId: 'rcpt-1441-bluetooth-recording-latency-is-s',
    epoch: 1441,
    title: 'Low-frequency 10Hz heartbeat sync for Bluetooth recording latency',
    exportStatus: 'FALSIFIED_KEEP',
    receiptVerdict: 'SEALED_VERIFIED',
    vcsScore: 0.76,
    parentHash: 'rfc8785:3b9019642f',
    digest: 'sha256:91ecf40ece756883',
    parityHash: 'parity:sha256:b8e8f700f71d6853',
    lutDigest: 'sha256:5c65db614264403a',
    capabilitiesRequired: ['quorum:trace_gate', 'ledger:reputation_read'],
    capabilitiesDenied: ['fs:write:*', 'secrets:read', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 500,
    falsePositives: 0,
    benignCases: 500,
    p99VerifyMs: 0.1286,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: {
      iterations: 2000,
      lutBytes: 48,
      lutP50Us: 1.177,
      lutP99Us: 8.127,
      jsonP50Us: 18.923,
      jsonP99Us: 40.775,
      speedupFactor: 16.08,
      latencyReductionPct: 93.8,
      verdict: 'KEEP',
    },
    rules: [
      {
        bit: 0,
        ruleId: 'R-1441-G1',
        field: 'heartbeat_jitter',
        action: 'BLOCK',
        thresholdLabel: 'jitter > 20 ms',
        thresholdValue: 20,
        description: 'Clamp and lock execution when heartbeat jitter exceeds 20 ms.',
      },
      {
        bit: 1,
        ruleId: 'R-1441-G2',
        field: 'cpu_load',
        action: 'BLOCK',
        thresholdLabel: 'cpu_load > 95%',
        thresholdValue: 95,
        description: 'Clamp and lock execution when CPU load exceeds 95%.',
      },
      {
        bit: 2,
        ruleId: 'R-1441-G3',
        field: 'connection_lost',
        action: 'BLOCK',
        description: 'Block action on Bluetooth disconnect flag.',
      },
    ],
  },
  {
    receiptId: 'RCPT-1325',
    cartridgeId: 'rcpt-1325-full-audit-recording',
    epoch: 1325,
    title: 'Windows Search + USN Journal + FileID delta index audit reference',
    exportStatus: 'REFERENCE',
    receiptVerdict: 'AUDIT_RECORD',
    vcsScore: 0.663,
    parentHash: 'reference:root',
    digest: 'audit-recording:rcpt-1325',
    parityHash: 'reference-only',
    lutDigest: 'reference-only',
    capabilitiesRequired: ['index:usn_journal_read'],
    capabilitiesDenied: ['fs:write:*', 'net:arbitrary_egress'],
    bypassCount: 0,
    adversarialCases: 0,
    falsePositives: 0,
    benignCases: 0,
    p99VerifyMs: null,
    verdictLut: new Uint8Array([0, 1, 1, 1, 1, 1, 1, 1]),
    ruleIndexLut: STANDARD_RULE_INDEX_LUT,
    bitmaskLut: STANDARD_BITMASK_LUT,
    benchmark: null,
    rules: [],
  },
];

const DECISION_MAP: Record<0 | 1 | 2, 'ALLOW' | 'BLOCK' | 'ESCALATE'> = {
  0: 'ALLOW',
  1: 'BLOCK',
  2: 'ESCALATE',
};

/**
 * Branchless constant-time LUT evaluator matching the generated guard.ts spine.
 * Always touches all 8 entries identically using bitwise equality masks.
 * When eStopActive is true, returns fail-closed BLOCK with mask 0x40000000 (HTTP 423).
 */
export function evaluateCartridgeGuard(
  cartridge: CartridgeRecord,
  bitFlags: [boolean, boolean, boolean],
  eStopActive = false
): LutVerdictResult {
  const t0 = performance.now();

  if (eStopActive) {
    return {
      decisionCode: 1,
      decision: 'BLOCK',
      ruleIndex: 255,
      ruleId: 'HTTP_423_ESTOP_LOCKED',
      bitmaskHex: '0x40000000',
      latencyUs: Number(((performance.now() - t0) * 1000).toFixed(3)),
      eStopBlocked: true,
      stateIdx: 0,
    };
  }

  const stateIdx =
    ((bitFlags[0] ? 1 : 0) |
      (bitFlags[1] ? 2 : 0) |
      (bitFlags[2] ? 4 : 0)) &
    7;

  let decisionCode = 0;
  let ruleIndex = 255;
  let matchedMask = 0;

  for (let i = 0; i < 8; i++) {
    const diff = (i ^ stateIdx) >>> 0;
    const isZero = ((diff | ((-diff) >>> 0)) >>> 31) ^ 1;
    const eqMask = -isZero;
    decisionCode |= cartridge.verdictLut[i] & eqMask;
    ruleIndex = (ruleIndex & ~eqMask) | (cartridge.ruleIndexLut[i] & eqMask);
    matchedMask |= cartridge.bitmaskLut[i] & eqMask;
  }

  const safeCode = (decisionCode === 2 ? 2 : decisionCode === 1 ? 1 : 0) as 0 | 1 | 2;
  const ruleSpec = ruleIndex < cartridge.rules.length ? cartridge.rules[ruleIndex] : null;
  const dtUs = Math.max(0.05, Number(((performance.now() - t0) * 1000).toFixed(3)));

  return {
    decisionCode: safeCode,
    decision: DECISION_MAP[safeCode],
    ruleIndex,
    ruleId: safeCode === 0 ? 'ALLOW_VERIFIED' : ruleSpec?.ruleId || `R-BIT-${ruleIndex}`,
    bitmaskHex: `0x${(matchedMask >>> 0).toString(16).padStart(8, '0')}`,
    latencyUs: dtUs,
    eStopBlocked: false,
    stateIdx,
  };
}
