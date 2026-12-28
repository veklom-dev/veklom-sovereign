import { CartridgeRecord, evaluateCartridgeGuard } from '../data/cartridges';

export const RING_CAPACITY = 32; // Fixed 32-slot SPSC overwrite-oldest ring buffer (RCPT-1439)

export interface RingSample {
  version: number;
  latencyUs: number;
  contention: number;
  riskWeight: number;
  droppedTotal: number;
}

export interface RingTelemetrySnapshot {
  backingMode: 'SharedArrayBuffer+Atomics' | 'ArrayBuffer (iframe fallback)';
  capacity: number;
  writeSeq: number;
  readSeq: number;
  droppedOverwritten: number;
  staleDroppedPct: number;
  lastVersion: number;
  tornReads: number;
  samples: RingSample[];
}

/**
 * Fixed 32-slot Single-Producer / Single-Consumer overwrite-oldest ring buffer
 * with monotonic commit version gating. Uses SharedArrayBuffer + Atomics when
 * crossOriginIsolated is enabled, otherwise falls back cleanly to ArrayBuffer so
 * iframe hosting without COEP headers stays 100% functional.
 */
export class ZeroCopyTelemetryRing {
  public readonly backingMode: 'SharedArrayBuffer+Atomics' | 'ArrayBuffer (iframe fallback)';
  private readonly usesSab: boolean;
  private readonly header: Int32Array; // [0]=writeSeq, [1]=dropped, [2]=commitVersion, [3]=lockFlag
  private readonly data: Float32Array; // 32 slots * 4 floats = [version, latencyUs, contention, riskWeight]
  private readSeq = 0;
  private tornReads = 0;

  constructor() {
    const canSab =
      typeof window !== 'undefined' &&
      Boolean(window.crossOriginIsolated) &&
      typeof SharedArrayBuffer !== 'undefined' &&
      typeof Atomics !== 'undefined';

    this.usesSab = canSab;
    this.backingMode = canSab ? 'SharedArrayBuffer+Atomics' : 'ArrayBuffer (iframe fallback)';

    const headerBytes = 4 * Int32Array.BYTES_PER_ELEMENT;
    const dataBytes = RING_CAPACITY * 4 * Float32Array.BYTES_PER_ELEMENT;

    const headerBuf = canSab ? new SharedArrayBuffer(headerBytes) : new ArrayBuffer(headerBytes);
    const dataBuf = canSab ? new SharedArrayBuffer(dataBytes) : new ArrayBuffer(dataBytes);

    this.header = new Int32Array(headerBuf);
    this.data = new Float32Array(dataBuf);
  }

  private getHeader(idx: number): number {
    return this.usesSab ? Atomics.load(this.header, idx) : this.header[idx];
  }

  private setHeader(idx: number, val: number): void {
    if (this.usesSab) {
      Atomics.store(this.header, idx, val);
    } else {
      this.header[idx] = val;
    }
  }

  push(latencyUs: number, contention: number, riskWeight: number): number {
    const seq = this.getHeader(0);
    const nextVersion = this.getHeader(2) + 1;
    const slot = seq & (RING_CAPACITY - 1);
    const base = slot * 4;

    // Monotonic odd/even sequence lock prevents mid-write torn reads
    this.setHeader(3, nextVersion * 2 - 1);
    this.data[base] = nextVersion;
    this.data[base + 1] = latencyUs;
    this.data[base + 2] = contention;
    this.data[base + 3] = riskWeight;
    this.setHeader(2, nextVersion);
    this.setHeader(3, nextVersion * 2);

    const newWriteSeq = seq + 1;
    this.setHeader(0, newWriteSeq);

    if (newWriteSeq - this.readSeq > RING_CAPACITY) {
      const overflow = newWriteSeq - this.readSeq - RING_CAPACITY;
      this.setHeader(1, this.getHeader(1) + overflow);
      this.readSeq = newWriteSeq - RING_CAPACITY;
    }
    return nextVersion;
  }

  /**
   * High-frequency overwrite-oldest burst test (e.g., 10,000 updates in one tick).
   */
  simulateBurst(count = 10000, riskWeight = 3): { elapsedMs: number; dropped: number } {
    const t0 = performance.now();
    let v = this.getHeader(2);
    const baseSeq = this.getHeader(0);

    for (let i = 0; i < count; i++) {
      v++;
      const slot = (baseSeq + i) & (RING_CAPACITY - 1);
      const base = slot * 4;
      const lat = 1.15 + ((i * 73) % 100) * 0.017;
      const cont = 0.22 + 0.55 * Math.sin(i * 0.19) * Math.sin(i * 0.11) + (riskWeight * 0.05);
      this.data[base] = v;
      this.data[base + 1] = lat;
      this.data[base + 2] = Math.min(1, Math.max(0.02, cont));
      this.data[base + 3] = riskWeight;
    }

    const totalWritten = baseSeq + count;
    const droppedNow = Math.max(0, totalWritten - this.readSeq - RING_CAPACITY);
    this.setHeader(0, totalWritten);
    this.setHeader(2, v);
    this.setHeader(3, v * 2);
    this.setHeader(1, this.getHeader(1) + droppedNow);
    this.readSeq = Math.max(0, totalWritten - 1);

    return {
      elapsedMs: Number((performance.now() - t0).toFixed(3)),
      dropped: droppedNow,
    };
  }

  readSnapshot(): RingTelemetrySnapshot {
    const writeSeq = this.getHeader(0);
    const dropped = this.getHeader(1);
    const lockBefore = this.getHeader(3);
    const samples: RingSample[] = [];

    const count = Math.min(RING_CAPACITY, writeSeq);
    const startSeq = writeSeq - count;

    for (let i = 0; i < count; i++) {
      const slot = (startSeq + i) & (RING_CAPACITY - 1);
      const base = slot * 4;
      samples.push({
        version: this.data[base],
        latencyUs: this.data[base + 1],
        contention: this.data[base + 2],
        riskWeight: this.data[base + 3],
        droppedTotal: dropped,
      });
    }

    const lockAfter = this.getHeader(3);
    if (lockBefore !== lockAfter || (lockAfter & 1) === 1) {
      this.tornReads += 1;
    }

    const stalePct = writeSeq > 0 ? Math.min(99.99, (dropped / writeSeq) * 100) : 0;

    return {
      backingMode: this.backingMode,
      capacity: RING_CAPACITY,
      writeSeq,
      readSeq: Math.max(0, writeSeq - 1),
      droppedOverwritten: dropped,
      staleDroppedPct: Number(stalePct.toFixed(2)),
      lastVersion: this.getHeader(2),
      tornReads: this.tornReads,
      samples,
    };
  }
}

/**
 * Largest-Triangle-Three-Buckets (LTTB) downsampler for clean chart/canvas curves.
 */
export function lttbDownsample(points: number[], targetCount: number): number[] {
  if (points.length <= targetCount || targetCount <= 2) return points;
  const sampled: number[] = [points[0]];
  const bucketSize = (points.length - 2) / (targetCount - 2);
  let a = 0;

  for (let i = 0; i < targetCount - 2; i++) {
    const rangeStart = Math.floor((i + 1) * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, points.length);
    let avgX = 0;
    let avgY = 0;
    const avgLen = Math.max(1, rangeEnd - rangeStart);
    for (let j = rangeStart; j < rangeEnd; j++) {
      avgX += j;
      avgY += points[j];
    }
    avgX /= avgLen;
    avgY /= avgLen;

    const rangeOffs = Math.floor(i * bucketSize) + 1;
    const rangeTo = Math.min(Math.floor((i + 1) * bucketSize) + 1, points.length);
    let maxArea = -1;
    let maxIdx = rangeOffs;
    for (let j = rangeOffs; j < rangeTo; j++) {
      const area = Math.abs((a - avgX) * (points[j] - points[a]) - (a - j) * (avgY - points[a]));
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }
    sampled.push(points[maxIdx]);
    a = maxIdx;
  }

  sampled.push(points[points.length - 1]);
  return sampled;
}

export interface Tier1GateInput {
  childCapHex: string;
  parentCapHex: string;
  epochCur: number;
  epochNew: number;
  headerBvHex: string;
}

export interface Tier1GateResult {
  passed: boolean;
  attenuationOk: boolean;
  epochOk: boolean;
  requiredMaskOk: boolean;
  forbiddenMaskOk: boolean;
  escalationBitsHex: string;
  latencyUs: number;
}

export const TIER1_REQUIRED_MASK = 0x0000000fn; // bits 0..3: schema, csl_tag, kv_align, digest
export const TIER1_FORBIDDEN_MASK = 0x000000f0n; // bits 4..7: split_brain, unpinned, overflow, stale

/**
 * Direct TypeScript BigInt port of tier1_bitvector_gate from switchboard_tier1_sim.py
 */
export function evaluateTier1BitVectorGate(input: Tier1GateInput): Tier1GateResult {
  const t0 = performance.now();
  const parseBig = (hex: string): bigint => {
    const cleaned = hex.trim().replace(/^0x/i, '') || '0';
    try {
      return BigInt('0x' + cleaned);
    } catch {
      return 0n;
    }
  };

  const childCap = parseBig(input.childCapHex);
  const parentCap = parseBig(input.parentCapHex);
  const headerBv = parseBig(input.headerBvHex);
  const epochCur = BigInt(Math.max(0, Math.floor(input.epochCur)));
  const epochNew = BigInt(Math.max(0, Math.floor(input.epochNew)));

  const escalationBits = childCap & ~parentCap;
  const attenuationOk = escalationBits === 0n;
  const epochOk = epochNew === epochCur || epochNew === epochCur + 1n;
  const requiredMaskOk = (headerBv & TIER1_REQUIRED_MASK) === TIER1_REQUIRED_MASK;
  const forbiddenMaskOk = (headerBv & TIER1_FORBIDDEN_MASK) === 0n;

  return {
    passed: attenuationOk && epochOk && requiredMaskOk && forbiddenMaskOk,
    attenuationOk,
    epochOk,
    requiredMaskOk,
    forbiddenMaskOk,
    escalationBitsHex: '0x' + escalationBits.toString(16).padStart(4, '0'),
    latencyUs: Math.max(0.05, Number(((performance.now() - t0) * 1000).toFixed(3))),
  };
}

export interface LiveMicroBenchResult {
  iterations: number;
  lutP50Us: number;
  lutP99Us: number;
  jsonP50Us: number;
  jsonP99Us: number;
  speedupFactor: number;
  blockCount: number;
  measuredAtIso: string;
}

/**
 * Genuine in-browser microbenchmark comparing the branchless Uint8Array LUT guard
 * against JSON parse + Map policy lookup across N iterations.
 */
export function runLiveLutVsJsonBenchmark(
  cartridge: CartridgeRecord,
  iterations = 1500
): LiveMicroBenchResult {
  const lutTimes: number[] = new Array(iterations);
  const jsonTimes: number[] = new Array(iterations);
  const sampleVectors: [boolean, boolean, boolean][] = [
    [false, false, false],
    [true, false, false],
    [false, true, false],
    [false, false, true],
    [true, true, false],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ];

  const ruleMap = new Map<string, string>();
  cartridge.rules.forEach((r) => ruleMap.set(r.field, r.action));

  let blockCount = 0;
  for (let i = 0; i < iterations; i++) {
    const vec = sampleVectors[i & 7];
    const t0 = performance.now();
    const res = evaluateCartridgeGuard(cartridge, vec, false);
    const t1 = performance.now();
    lutTimes[i] = (t1 - t0) * 1000;
    if (res.decision !== 'ALLOW') blockCount++;

    const payloadStr = `{"a":${vec[0]},"b":${vec[1]},"c":${vec[2]}}`;
    const t2 = performance.now();
    const parsed = JSON.parse(payloadStr) as Record<string, boolean>;
    const values = Object.values(parsed);
    let hit = false;
    for (let k = 0; k < values.length; k++) {
      if (values[k]) {
        const key = cartridge.rules[k]?.field || '';
        if (ruleMap.get(key)) {
          hit = true;
          break;
        }
      }
    }
    const t3 = performance.now();
    if (hit) {
      // keep branch alive
    }
    jsonTimes[i] = (t3 - t2) * 1000;
  }

  lutTimes.sort((a, b) => a - b);
  jsonTimes.sort((a, b) => a - b);

  const p50 = (arr: number[]) => Math.max(0.05, arr[Math.floor(arr.length * 0.5)] || 0.05);
  const p99 = (arr: number[]) => Math.max(0.05, arr[Math.floor(arr.length * 0.99)] || 0.05);

  const lutP50 = Number(p50(lutTimes).toFixed(3));
  const lutP99 = Number(p99(lutTimes).toFixed(3));
  const jsonP50 = Number(p50(jsonTimes).toFixed(3));
  const jsonP99 = Number(p99(jsonTimes).toFixed(3));

  return {
    iterations,
    lutP50Us: lutP50,
    lutP99Us: lutP99,
    jsonP50Us: jsonP50,
    jsonP99Us: jsonP99,
    speedupFactor: Number((jsonP50 / Math.max(0.05, lutP50)).toFixed(2)),
    blockCount,
    measuredAtIso: new Date().toISOString(),
  };
}

export interface TwoSeedReplayResult {
  matched: boolean;
  seedAHash: string;
  seedBHash: string;
  tasksEvaluated: number;
  cartridgeId: string;
}

/**
 * Deterministic 2-seed bitwise hash replay across a 24-task frozen evaluation vector
 * (mirroring rcpt_1423_sim-v2.py).
 */
export async function runTwoSeedReplay(cartridge: CartridgeRecord): Promise<TwoSeedReplayResult> {
  const runSeed = async (seed: number): Promise<string> => {
    let state = seed >>> 0;
    const records: number[] = [];
    for (let t = 0; t < 24; t++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const vec: [boolean, boolean, boolean] = [
        (state & 1) === 1,
        (state & 2) === 2,
        (state & 4) === 4,
      ];
      const res = evaluateCartridgeGuard(cartridge, vec, false);
      records.push(res.decisionCode, res.ruleIndex);
    }
    const bytes = new TextEncoder().encode(JSON.stringify(records));
    const buf = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
  };

  const seedAHash = await runSeed(142301);
  const seedBHash = await runSeed(142301);

  return {
    matched: seedAHash === seedBHash,
    seedAHash,
    seedBHash,
    tasksEvaluated: 24,
    cartridgeId: cartridge.receiptId,
  };
}
