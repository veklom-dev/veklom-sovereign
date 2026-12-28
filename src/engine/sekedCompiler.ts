export interface SekedSensorInputs {
  // E — Energy (Available fuel for action)
  edpHeadroom: number;          // 0..1 (higher = lower Energy-Delay Product load)
  carbonWaterHeadroom: number;  // 0..1 (CO2 Router marginal carbon & water stress margin)
  memoryBwGbs: number;          // 0..80+ GB/s (DDR5-5600 roofline 76, saturation 80)
  sarcBudgetRemaining: number;  // 0..1 (Green SARC token/cost budget remaining)

  // R — Resistance (Friction opposing movement)
  jepaSurprise: number;         // 0..1 (JEPA temporal prediction error)
  z3LatencyMs: number;          // 0..20 ms (15 ms timeout ceiling)
  lambdaResetRate: number;      // 0..3 (kinetic proofreading unbinding/reset drag, >1 dominates)
  burstPacketDrops: number;     // integer >= 0 (3+ consecutive drops triggers anomaly)
  opticalVisibility: number;    // 0.85..1.0 (fringe visibility V <= 0.98 flags anomaly)
  discardPortAnomalies: number; // integer >= 0 (D_vio^0 > 1 flags anomaly)

  // C — Clarity (Signal-to-noise in thought)
  rawClaritySignal: number;     // 0..1 (pre-Hill signal amplitude)
  hillExponentN: number;        // 1..8 (Hill steepness N)
  hillThresholdTheta: number;   // 0.05..0.85 (Hill noise gate threshold theta)
  noisyCoconutAgree: number;    // 0..5 (agreement across 5 noise-perturbed paths)
  linearProbeR2: number;        // 0..1 (held-out probe R^2 vs signal collapse)
  effectiveRankNorm: number;    // 0..1 (IsoScore / effective rank)
  spectralSigma1: number;       // 0..0.15 (sigma_1 > 0.03 flags drift)
  mmdDrift: number;             // 0..1 (MMD distribution drift)
  sampleDimD: number;           // finite-sample dimension d (for sigma^2 * sqrt(d/T))
  sampleCountT: number;         // finite-sample window T
  noiseSigma: number;           // raw noise std sigma

  // D — Drive (Directional pull toward outcome)
  momentumPt: number;           // -1..1 (Savitzky-Golay canonical momentum p_t)
  bijepaConsistency: number;    // 0..1 (forward-backward X <-> Y consistency)
  kvPrmScore: number;           // 0..1 (KV-PRM step trajectory value; 4.6ms @ 8B ref)
  uHeadConfidence: number;      // 0..1 (Uncertainty Head score)
  verifierPass: boolean;        // programmatic verifier V_P(x, d)

  // S — Stability (Structural integrity under load)
  jacobianLogDetAbs: number;    // 0..1 (|log|det J||; 0 = symplectic volume preserved)
  thermalLoadMargin: number;    // 0..1 (headroom under thermal/load limit)
  structuralCoherence: number;  // 0..1 (substrate integrity)
}

export type SekedDirectiveCode =
  | 'EMERGENCY_HALT'
  | 'RESET_TO_BASELINE'
  | 'THROTTLE_SCALE_BACK'
  | 'ESCALATE_Z3_GATE'
  | 'SAMPLE_COUNTERFACTUALS'
  | 'HOLD_AND_VERIFY'
  | 'PROCEED_GUARDED'
  | 'EXECUTE_SINGLE_USE'
  | 'EXPAND_THROUGHPUT';

export type SekedActionBand = 'HALT_SCALE_BACK' | 'CLARIFY_WAIT' | 'EXECUTE_EXPAND';

export interface SekedSentinelFlag {
  id: string;
  label: string;
  severity: 'warn' | 'critical';
  detail: string;
}

export interface SekedCompilationResult {
  digits: [number, number, number, number, number]; // [E, R, C, D, S]
  stateCode: string; // e.g. "72878"
  rawMetrics: { E: number; R: number; C: number; D: number; S: number };
  hillFilteredC: number;
  noiseCovarianceBound: number; // sigma^2 * sqrt(d / T)
  memoryRooflineHeadroom: number; // 0..1 relative to 76 GB/s roofline (80 GB/s sat)
  sigma: number; // calibrated action ratio
  clarityIndex: number; // CI in [0, 1]
  stabilityIndex: number; // SI in [0, 1]
  band: SekedActionBand;
  directive: SekedDirectiveCode;
  directiveLabel: string;
  runtimeAction: string;
  permitAllowed: boolean;
  sentinels: SekedSentinelFlag[];
  noisyCoconutErrorEstimate: string;
}

export function hillFilter(x: number, n: number, theta: number): number {
  const clamped = Math.max(0, Math.min(1, x));
  const safeTheta = Math.max(0.01, theta);
  const xN = Math.pow(clamped, n);
  const tN = Math.pow(safeTheta, n);
  return xN / (xN + tN);
}

function quantize09(val: number): number {
  return Math.max(0, Math.min(9, Math.round(Math.max(0, Math.min(1, val)) * 9)));
}

export function compileSekedState(
  inputs: SekedSensorInputs,
  eStopActive = false
): SekedCompilationResult {
  const sentinels: SekedSentinelFlag[] = [];

  // Finite-sample spurious noise covariance bound: sigma^2 * sqrt(d / T)
  const noiseCovarianceBound =
    inputs.noiseSigma * inputs.noiseSigma * Math.sqrt(Math.max(1, inputs.sampleDimD) / Math.max(1, inputs.sampleCountT));
  if (noiseCovarianceBound > 0.08) {
    sentinels.push({
      id: 'noise_cov',
      label: 'Noise Covariance Bound',
      severity: noiseCovarianceBound > 0.16 ? 'critical' : 'warn',
      detail: `σ²√(d/T) = ${noiseCovarianceBound.toFixed(3)} exceeds safe input floor`,
    });
  }

  // E — Energy
  const memoryRooflineHeadroom =
    inputs.memoryBwGbs >= 80
      ? 0
      : inputs.memoryBwGbs <= 0
        ? 1
        : Math.max(0, Math.min(1, (80 - inputs.memoryBwGbs) / 80));
  if (inputs.memoryBwGbs >= 76) {
    sentinels.push({
      id: 'ddr5_roofline',
      label: 'DDR5-5600 Roofline',
      severity: inputs.memoryBwGbs >= 80 ? 'critical' : 'warn',
      detail: `${inputs.memoryBwGbs.toFixed(1)} GB/s (roofline 76 / sat 80 GB/s)`,
    });
  }
  const eContinuous =
    0.3 * inputs.edpHeadroom +
    0.25 * inputs.carbonWaterHeadroom +
    0.2 * memoryRooflineHeadroom +
    0.25 * inputs.sarcBudgetRemaining;

  // R — Resistance
  const z3Norm = Math.min(1, inputs.z3LatencyMs / 15);
  const lambdaNorm = Math.min(1, inputs.lambdaResetRate / 2);
  const dropPenalty = inputs.burstPacketDrops >= 3 ? Math.min(1, 0.45 + (inputs.burstPacketDrops - 3) * 0.12) : inputs.burstPacketDrops * 0.08;
  const opticalPenalty = inputs.opticalVisibility <= 0.98 ? Math.min(1, (0.98 - inputs.opticalVisibility) * 8 + 0.35) : 0;
  const discardPenalty = inputs.discardPortAnomalies > 1 ? Math.min(1, 0.35 + (inputs.discardPortAnomalies - 1) * 0.2) : 0;

  if (inputs.z3LatencyMs >= 14) {
    sentinels.push({
      id: 'z3_timeout',
      label: 'Z3 Solver Timeout',
      severity: inputs.z3LatencyMs >= 15 ? 'critical' : 'warn',
      detail: `${inputs.z3LatencyMs.toFixed(1)} ms / 15.0 ms budget`,
    });
  }
  if (inputs.lambdaResetRate > 1) {
    sentinels.push({
      id: 'koff_lambda',
      label: 'Proofreading Drag (Λ > 1)',
      severity: 'warn',
      detail: `Λ = ${inputs.lambdaResetRate.toFixed(2)} (repeated unbinding dominates)`,
    });
  }
  if (inputs.burstPacketDrops >= 3) {
    sentinels.push({
      id: 'burst_drops',
      label: 'Burst Packet Drops',
      severity: 'critical',
      detail: `${inputs.burstPacketDrops} consecutive drops (threshold ≥ 3)`,
    });
  }
  if (inputs.opticalVisibility <= 0.98) {
    sentinels.push({
      id: 'optical_vis',
      label: 'Optical Fringe Drop',
      severity: 'warn',
      detail: `V = ${inputs.opticalVisibility.toFixed(3)} (threshold ≤ 0.98)`,
    });
  }
  if (inputs.discardPortAnomalies > 1) {
    sentinels.push({
      id: 'discard_port',
      label: 'Discard-Port Anomaly',
      severity: 'critical',
      detail: `D_vio⁰ = ${inputs.discardPortAnomalies} (> 1)`,
    });
  }

  const rContinuous = Math.min(
    1,
    0.28 * inputs.jepaSurprise +
      0.22 * z3Norm +
      0.16 * lambdaNorm +
      0.14 * dropPenalty +
      0.1 * opticalPenalty +
      0.1 * discardPenalty
  );

  // C — Clarity (Hill-denoised + NoisyCoconut + Probe R^2 + spectral/MMD)
  const hillFilteredC = hillFilter(
    Math.max(0, inputs.rawClaritySignal - Math.min(0.45, noiseCovarianceBound * 1.2)),
    inputs.hillExponentN,
    inputs.hillThresholdTheta
  );
  const consensusRatio = Math.max(0, Math.min(1, inputs.noisyCoconutAgree / 5));
  const spectralDriftFlag = inputs.spectralSigma1 > 0.03;
  const collapseFlag = inputs.linearProbeR2 < 0.45;
  if (spectralDriftFlag) {
    sentinels.push({
      id: 'sigma1_drift',
      label: 'Spectral Drift (σ₁)',
      severity: inputs.spectralSigma1 > 0.06 ? 'critical' : 'warn',
      detail: `σ₁ = ${inputs.spectralSigma1.toFixed(3)} (> 0.03 threshold)`,
    });
  }
  if (collapseFlag) {
    sentinels.push({
      id: 'signal_collapse',
      label: 'Encoder Signal Collapse',
      severity: 'critical',
      detail: `Held-out probe R² = ${inputs.linearProbeR2.toFixed(2)} (< 0.45)`,
    });
  }
  if (inputs.mmdDrift > 0.35) {
    sentinels.push({
      id: 'mmd_drift',
      label: 'MMD Distribution Drift',
      severity: inputs.mmdDrift > 0.6 ? 'critical' : 'warn',
      detail: `MMD = ${inputs.mmdDrift.toFixed(2)}`,
    });
  }
  const driftPenalty = (spectralDriftFlag ? 0.22 : 0) + Math.min(0.25, inputs.mmdDrift * 0.3);
  const cContinuous = Math.max(
    0,
    Math.min(
      1,
      0.34 * hillFilteredC +
        0.26 * consensusRatio +
        0.25 * inputs.linearProbeR2 +
        0.15 * inputs.effectiveRankNorm -
        driftPenalty
    )
  );

  // D — Drive (Momentum p_t, BiJEPA X<->Y, KV-PRM, UHead, V_P(x,d))
  const momentumPos = Math.max(0, Math.min(1, (inputs.momentumPt + 1) / 2));
  const verifierTerm = inputs.verifierPass ? 1 : 0.15;
  const dContinuous = Math.max(
    0,
    Math.min(
      1,
      0.24 * momentumPos +
        0.24 * inputs.bijepaConsistency +
        0.2 * inputs.kvPrmScore +
        0.17 * inputs.uHeadConfidence +
        0.15 * verifierTerm
    )
  );

  // S — Stability (Symplectic Jacobian |log|det J|| = 0, thermal, structural)
  const symplecticHealth = Math.max(0, 1 - inputs.jacobianLogDetAbs * 1.4);
  if (inputs.jacobianLogDetAbs > 0.18) {
    sentinels.push({
      id: 'symplectic_drift',
      label: 'Symplectic Volume Drift',
      severity: inputs.jacobianLogDetAbs > 0.35 ? 'critical' : 'warn',
      detail: `|log|det J|| = ${inputs.jacobianLogDetAbs.toFixed(2)} (ideal 0.00)`,
    });
  }
  const sContinuous = Math.max(
    0,
    Math.min(
      1,
      0.4 * symplecticHealth +
        0.3 * inputs.thermalLoadMargin +
        0.3 * inputs.structuralCoherence -
        (opticalPenalty * 0.18 + dropPenalty * 0.15)
    )
  );

  const E = quantize09(eContinuous);
  const R = quantize09(rContinuous);
  const C = quantize09(cContinuous);
  const D = quantize09(dContinuous);
  const S = quantize09(sContinuous);

  const sigmaRaw = (E + D) / (R + 1.5);
  const sigma = Number(Math.min(9.99, Math.max(0, sigmaRaw)).toFixed(2));
  const clarityIndex = Number(cContinuous.toFixed(3));
  const stabilityIndex = Number(sContinuous.toFixed(3));

  const noisyCoconutErrorEstimate =
    inputs.noisyCoconutAgree === 5
      ? '< 15% (unanimous)'
      : inputs.noisyCoconutAgree === 4
        ? '~20–30%'
        : '40–70% (contested)';

  let band: SekedActionBand;
  let directive: SekedDirectiveCode;
  let directiveLabel: string;
  let runtimeAction: string;
  let permitAllowed = false;

  const hasCriticalSentinel = sentinels.some((s) => s.severity === 'critical');
  const z3TimedOut = inputs.z3LatencyMs >= 15;
  const criticalOpticalOrDrop = inputs.burstPacketDrops >= 3 || inputs.discardPortAnomalies > 1 || inputs.memoryBwGbs >= 80;
  const criticalNoiseOrDrift = noiseCovarianceBound > 0.16 || inputs.spectralSigma1 > 0.06 || inputs.mmdDrift > 0.6;

  if (eStopActive || stabilityIndex < 0.25 || collapseFlag) {
    band = 'HALT_SCALE_BACK';
    directive = 'EMERGENCY_HALT';
    directiveLabel = 'EMERGENCY HALT';
    runtimeAction = eStopActive
      ? 'Zone 1 E-STOP (HTTP 423) locked — CO2 Router/SARC deny + hold baseline.'
      : 'Critical collapse / low SI — deny action & trigger stochastic reset to verified baseline.';
  } else if (sigma < 1.0) {
    band = 'HALT_SCALE_BACK';
    directive = 'RESET_TO_BASELINE';
    directiveLabel = 'RESET TO BASELINE';
    runtimeAction = 'σ < 1.0 — CO2 Router/SARC deny & stochastic reset to verified checkpoint.';
  } else if (sigma >= 6.0 || stabilityIndex < 0.45 || criticalOpticalOrDrop || inputs.jacobianLogDetAbs > 0.35) {
    band = 'HALT_SCALE_BACK';
    directive = 'THROTTLE_SCALE_BACK';
    directiveLabel = 'THROTTLE / SCALE BACK';
    runtimeAction = sigma >= 6.0
      ? 'σ ≥ 6.0 runaway — throttle throughput & shed load via SARC budget gate.'
      : criticalOpticalOrDrop
        ? 'Critical link/roofline sentinel triggered — throttle via SARC gate & verify substrate.'
        : 'Low SI — throttle execution & restore symplectic volume / link integrity.';
  } else if (z3TimedOut || criticalNoiseOrDrift || clarityIndex < 0.5) {
    band = 'CLARIFY_WAIT';
    if (z3TimedOut) {
      directive = 'ESCALATE_Z3_GATE';
      directiveLabel = 'ESCALATE Z3 GATE';
      runtimeAction = 'Z3 latency hit 15 ms ceiling — hold commit and escalate symbolic verification.';
    } else if (inputs.noisyCoconutAgree < 4 && clarityIndex < 0.5) {
      directive = 'SAMPLE_COUNTERFACTUALS';
      directiveLabel = 'SAMPLE COUNTERFACTUALS';
      runtimeAction = 'CI < 0.5 — trigger 5-path NoisyCoconut consensus sampling before commit.';
    } else if (inputs.z3LatencyMs >= 12 || !inputs.verifierPass) {
      directive = 'ESCALATE_Z3_GATE';
      directiveLabel = 'ESCALATE Z3 GATE';
      runtimeAction = 'CI < 0.5 — escalate to 15 ms Z3 symbolic verifier gate before action commits.';
    } else {
      directive = 'HOLD_AND_VERIFY';
      directiveLabel = 'HOLD & VERIFY';
      runtimeAction = criticalNoiseOrDrift
        ? 'Critical noise/drift sentinel active — hold commit until held-out probe R² & drift checks clear.'
        : 'CI < 0.5 — pause commit until held-out probe R² & drift checks clear.';
    }
  } else {
    band = 'EXECUTE_EXPAND';
    permitAllowed = true;
    if (sigma < 2.0) {
      directive = 'PROCEED_GUARDED';
      directiveLabel = 'PROCEED GUARDED';
      runtimeAction = 'σ ∈ [1.0, 2.0) — run_now under scoped single-use VEKLOM CAPPO permit.';
    } else if (
      !hasCriticalSentinel &&
      sentinels.length === 0 &&
      sigma >= 2.5 &&
      sigma <= 5.2 &&
      clarityIndex >= 0.72 &&
      stabilityIndex >= 0.72 &&
      inputs.verifierPass
    ) {
      directive = 'EXPAND_THROUGHPUT';
      directiveLabel = 'EXPAND THROUGHPUT';
      runtimeAction = 'Optimal window — authorize run_now + expand chunk aperture under CAPPO permit.';
    } else {
      directive = 'EXECUTE_SINGLE_USE';
      directiveLabel = 'EXECUTE (run_now)';
      runtimeAction = sentinels.length > 0
        ? 'Warning sentinel active — cap at single-use run_now CAPPO permit (no expansion).'
        : 'σ ∈ [2.0, 6.0), CI ≥ 0.5 — authorize run_now under single-use VEKLOM CAPPO permit.';
    }
  }

  return {
    digits: [E, R, C, D, S],
    stateCode: `${E}${R}${C}${D}${S}`,
    rawMetrics: {
      E: Number(eContinuous.toFixed(3)),
      R: Number(rContinuous.toFixed(3)),
      C: Number(cContinuous.toFixed(3)),
      D: Number(dContinuous.toFixed(3)),
      S: Number(sContinuous.toFixed(3)),
    },
    hillFilteredC: Number(hillFilteredC.toFixed(3)),
    noiseCovarianceBound: Number(noiseCovarianceBound.toFixed(4)),
    memoryRooflineHeadroom: Number(memoryRooflineHeadroom.toFixed(3)),
    sigma,
    clarityIndex,
    stabilityIndex,
    band,
    directive,
    directiveLabel,
    runtimeAction,
    permitAllowed,
    sentinels,
    noisyCoconutErrorEstimate,
  };
}

export interface SekedPreset {
  id: string;
  label: string;
  description: string;
  inputs: SekedSensorInputs;
}

export const SEKED_PRESETS: SekedPreset[] = [
  {
    id: 'nominal',
    label: 'Nominal Healthy',
    description: 'High probe R², 5/5 NoisyCoconut, symplectic Jacobian near 0',
    inputs: {
      edpHeadroom: 0.8,
      carbonWaterHeadroom: 0.78,
      memoryBwGbs: 42,
      sarcBudgetRemaining: 0.82,
      jepaSurprise: 0.18,
      z3LatencyMs: 6.2,
      lambdaResetRate: 0.45,
      burstPacketDrops: 0,
      opticalVisibility: 0.994,
      discardPortAnomalies: 0,
      rawClaritySignal: 0.78,
      hillExponentN: 4,
      hillThresholdTheta: 0.35,
      noisyCoconutAgree: 5,
      linearProbeR2: 0.88,
      effectiveRankNorm: 0.82,
      spectralSigma1: 0.012,
      mmdDrift: 0.09,
      sampleDimD: 64,
      sampleCountT: 4096,
      noiseSigma: 0.18,
      momentumPt: 0.62,
      bijepaConsistency: 0.89,
      kvPrmScore: 0.84,
      uHeadConfidence: 0.86,
      verifierPass: true,
      jacobianLogDetAbs: 0.02,
      thermalLoadMargin: 0.84,
      structuralCoherence: 0.9,
    },
  },
  {
    id: 'collapse',
    label: 'Signal Collapse',
    description: 'High raw latent variance but low probe R² + σ₁ > 0.03 drift',
    inputs: {
      edpHeadroom: 0.72,
      carbonWaterHeadroom: 0.7,
      memoryBwGbs: 48,
      sarcBudgetRemaining: 0.75,
      jepaSurprise: 0.32,
      z3LatencyMs: 8.4,
      lambdaResetRate: 0.7,
      burstPacketDrops: 0,
      opticalVisibility: 0.991,
      discardPortAnomalies: 0,
      rawClaritySignal: 0.68,
      hillExponentN: 4,
      hillThresholdTheta: 0.42,
      noisyCoconutAgree: 3,
      linearProbeR2: 0.24,
      effectiveRankNorm: 0.31,
      spectralSigma1: 0.068,
      mmdDrift: 0.58,
      sampleDimD: 512,
      sampleCountT: 256,
      noiseSigma: 0.42,
      momentumPt: 0.1,
      bijepaConsistency: 0.41,
      kvPrmScore: 0.46,
      uHeadConfidence: 0.38,
      verifierPass: false,
      jacobianLogDetAbs: 0.12,
      thermalLoadMargin: 0.76,
      structuralCoherence: 0.68,
    },
  },
  {
    id: 'coconut',
    label: 'NoisyCoconut Split',
    description: 'Only 2/5 latent paths agree → CLARIFY / counterfactual sampling',
    inputs: {
      edpHeadroom: 0.68,
      carbonWaterHeadroom: 0.65,
      memoryBwGbs: 54,
      sarcBudgetRemaining: 0.7,
      jepaSurprise: 0.46,
      z3LatencyMs: 11.4,
      lambdaResetRate: 0.88,
      burstPacketDrops: 1,
      opticalVisibility: 0.986,
      discardPortAnomalies: 0,
      rawClaritySignal: 0.48,
      hillExponentN: 4,
      hillThresholdTheta: 0.42,
      noisyCoconutAgree: 2,
      linearProbeR2: 0.62,
      effectiveRankNorm: 0.6,
      spectralSigma1: 0.025,
      mmdDrift: 0.26,
      sampleDimD: 128,
      sampleCountT: 1024,
      noiseSigma: 0.28,
      momentumPt: 0.28,
      bijepaConsistency: 0.61,
      kvPrmScore: 0.58,
      uHeadConfidence: 0.51,
      verifierPass: false,
      jacobianLogDetAbs: 0.06,
      thermalLoadMargin: 0.72,
      structuralCoherence: 0.78,
    },
  },
  {
    id: 'optical',
    label: 'Optical / Z3 Drag',
    description: 'V=0.955, 4 burst drops, Z3 14.8ms, D_vio⁰=2 → HALT / SCALE BACK',
    inputs: {
      edpHeadroom: 0.34,
      carbonWaterHeadroom: 0.4,
      memoryBwGbs: 72,
      sarcBudgetRemaining: 0.28,
      jepaSurprise: 0.82,
      z3LatencyMs: 14.8,
      lambdaResetRate: 1.65,
      burstPacketDrops: 4,
      opticalVisibility: 0.955,
      discardPortAnomalies: 2,
      rawClaritySignal: 0.52,
      hillExponentN: 4,
      hillThresholdTheta: 0.4,
      noisyCoconutAgree: 3,
      linearProbeR2: 0.54,
      effectiveRankNorm: 0.5,
      spectralSigma1: 0.044,
      mmdDrift: 0.41,
      sampleDimD: 128,
      sampleCountT: 1024,
      noiseSigma: 0.3,
      momentumPt: -0.45,
      bijepaConsistency: 0.42,
      kvPrmScore: 0.39,
      uHeadConfidence: 0.35,
      verifierPass: false,
      jacobianLogDetAbs: 0.38,
      thermalLoadMargin: 0.32,
      structuralCoherence: 0.4,
    },
  },
  {
    id: 'runaway',
    label: 'Runaway σ ≥ 6',
    description: 'Over-driven action with DDR5-5600 saturation at 79.4 GB/s',
    inputs: {
      edpHeadroom: 0.92,
      carbonWaterHeadroom: 0.9,
      memoryBwGbs: 79.4,
      sarcBudgetRemaining: 0.94,
      jepaSurprise: 0.08,
      z3LatencyMs: 3.1,
      lambdaResetRate: 0.12,
      burstPacketDrops: 0,
      opticalVisibility: 0.996,
      discardPortAnomalies: 0,
      rawClaritySignal: 0.82,
      hillExponentN: 4,
      hillThresholdTheta: 0.3,
      noisyCoconutAgree: 5,
      linearProbeR2: 0.9,
      effectiveRankNorm: 0.86,
      spectralSigma1: 0.01,
      mmdDrift: 0.05,
      sampleDimD: 64,
      sampleCountT: 4096,
      noiseSigma: 0.12,
      momentumPt: 0.95,
      bijepaConsistency: 0.94,
      kvPrmScore: 0.93,
      uHeadConfidence: 0.95,
      verifierPass: true,
      jacobianLogDetAbs: 0.03,
      thermalLoadMargin: 0.62,
      structuralCoherence: 0.82,
    },
  },
];
