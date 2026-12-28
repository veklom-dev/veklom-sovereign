export interface ManifestHashEntry {
  filename: string;
  sha256: string;
  category: 'engine' | 'evidence' | 'zombie';
}

export interface FalsifierPhaseMetric {
  phase: string;
  label: string;
  requests: number;
  http200: number;
  remoteProtocolErrors: number;
  readTimeouts: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  rps: number | null;
}

export const MASTER_PROOF_META = {
  date: '2026-09-19',
  earthIp: '192.168.2.11',
  marsIp: '192.168.2.28',
  jupiterGate: '0.0.0.0:18020',
  jupiterSink: '0.0.0.0:18040',
  falsifierRunId: 'EARTH_MARS_FALSIFIER_1789939933379637100',
  falsifierTargetPort: 8550,
  lineageId: 'STABLE_DATA_PLANE_V1',
  epoch: 4,
  earthSubstrate: {
    totalRamMb: 16064,
    availablePhysicalRamMb: 1670,
    virtualInUseMb: 28898,
    availableVirtualMb: 209,
    inboundWaveOps: 200000,
    outboundStrikeOps: 100000,
    chunkAperture: 10000,
  },
  importantNotes: [
    'HTTP 200 proves only that an HTTP response was returned; Mars-side ledger/state readback is required for consequence truth.',
    'signature_hex in the raw falsifier harness uses a SHA-256 digest (not an Ed25519 signature).',
    'STALE_EPOCH (epoch 3 vs 4) returned 491 HTTP 200 responses on that raw port-8550 ingress harness — highlighting why epoch-fenced gate validation + sink readback are mandatory.',
  ],
};

export const MASTER_HASH_MANIFEST: ManifestHashEntry[] = [
  { category: 'engine', filename: 'vchip_core.py', sha256: '4B72851708C68463F405E6B4220CEBF8200E6E66077924E8082AF74B3EE95AD0' },
  { category: 'engine', filename: 'vchip_authority_server.py', sha256: '37E66D2CE17EB6D34BB80CB27DB391A9BCDA948CBE6BB816E1C896104E5AF53A' },
  { category: 'engine', filename: 'vchip_reality_sink.py', sha256: '37614EA414477FBBB50BFA0E6F74EC7F6E89FD8BEC0F9815630B6696BF6B864D' },
  { category: 'engine', filename: 'cappo_unified_engine.py', sha256: '1075097FD713D917FFCF1448610503C2CF4C7C8FDF9F195A58226B6AD152A18E' },
  { category: 'engine', filename: 'vfrac_continuum_proof_engine.py', sha256: '42FFA66F0C76799EA5E8717EA66D18739298D13D52DA772FAAF8D9990413B5F1' },
  { category: 'engine', filename: 'vfrac_substrate_healing_engine.py', sha256: 'EB879A8F500BE5A2018D99C38EA106AE9537BA417B9C376C7003DAF90637451D' },
  { category: 'engine', filename: 'mars_master_cross_host_runner.py', sha256: '999FC8EF6D19144AFD849D003420991B047BCAA37042B285645058C2D172F560' },
  { category: 'engine', filename: 'vfrac_traversal_strike.py', sha256: 'E7D95DDBE645A5880572ABFD071FCE71788D4F339567E752EE5118D960608DF0' },
  { category: 'evidence', filename: 'earth_strike_mars_v3.log', sha256: '461920A215CA9544F22F75CA444B862D8016119A895C8ABCF316A639E87805F1' },
  { category: 'evidence', filename: 'mars_strike_final.log', sha256: '0A9936FDC3712E6090351C219FBEC0E39964507C96B5337360B35975E3BE49F4' },
  { category: 'evidence', filename: 'authority_store.json', sha256: 'D7EE6C39832C2D47B44BCC54458A8D9B7777C00E9726CC2AB7E9D63D3FFF93D5' },
  { category: 'evidence', filename: 'reality_state.json', sha256: 'E2220C9AEB424C445C64AEC56A96992E9FD8F2246E2303914FD6A79C86E950E9' },
  { category: 'evidence', filename: 'cappo_reality_state.json', sha256: 'EC0807725E0F26C9F4BCBD0B53D7C3B539A65E37CA59706165A88826F325932C' },
  { category: 'zombie', filename: 'earth_zombie_strike.py', sha256: '5BFC99F2B2272693161D36955DD1478F11ACAF4AEF707987186684ACB64E00A8' },
  { category: 'zombie', filename: 'reverse_zombie_strike.py', sha256: '991761907649E6E50018725DFA40A0B4E40EDAB70B0A81A55CF96F3382E1AD53' },
  { category: 'zombie', filename: 'earth_zombie_strike.log', sha256: '632C09995E5127AB302153810C0F7A63AC678E2A6A47451D15FD2BA4903D4034' },
  { category: 'zombie', filename: 'mars_zombie_strike.log', sha256: '68E32D3352D29671D0970CB016BF813F4A66C046D8033DE8A95E22A7F555DE8D' },
];

/**
 * Verbatim numbers extracted from /public/assets/aistudio/summary_5054c4c0.json
 */
export const FALSIFIER_SUMMARY_PHASES: FalsifierPhaseMetric[] = [
  { phase: 'RAMP_C50', label: 'C50', requests: 2500, http200: 2488, remoteProtocolErrors: 12, readTimeouts: 0, p50Ms: 118.11, p95Ms: 1211.84, p99Ms: 2403.14, maxMs: 7196.9, rps: 112.4 },
  { phase: 'RAMP_C100', label: 'C100', requests: 2500, http200: 2435, remoteProtocolErrors: 65, readTimeouts: 0, p50Ms: 135.53, p95Ms: 2196.82, p99Ms: 3188.64, maxMs: 7312.98, rps: 118.8 },
  { phase: 'RAMP_C200', label: 'C200', requests: 2500, http200: 2426, remoteProtocolErrors: 50, readTimeouts: 24, p50Ms: 177.08, p95Ms: 3231.72, p99Ms: 9321.68, maxMs: 10550.86, rps: 118.0 },
  { phase: 'RAMP_C400', label: 'C400', requests: 2500, http200: 2401, remoteProtocolErrors: 74, readTimeouts: 25, p50Ms: 195.98, p95Ms: 4276.1, p99Ms: 9292.14, maxMs: 10986.69, rps: 102.5 },
  { phase: 'EXACT_REPLAY', label: 'Replay', requests: 400, http200: 341, remoteProtocolErrors: 59, readTimeouts: 0, p50Ms: 1080.09, p95Ms: 3550.47, p99Ms: 4568.01, maxMs: 4587.46, rps: null },
  { phase: 'REVERSE_ORDER_STRICT', label: 'Rev-1', requests: 500, http200: 500, remoteProtocolErrors: 0, readTimeouts: 0, p50Ms: 26.28, p95Ms: 56.77, p99Ms: 81.98, maxMs: 98.48, rps: null },
  { phase: 'REVERSE_ORDER_RACE', label: 'Rev-200', requests: 500, http200: 404, remoteProtocolErrors: 96, readTimeouts: 0, p50Ms: 1058.22, p95Ms: 2718.26, p99Ms: 3542.96, maxMs: 3600.67, rps: null },
  { phase: 'STALE_EPOCH', label: 'Stale-E3', requests: 500, http200: 491, remoteProtocolErrors: 9, readTimeouts: 0, p50Ms: 108.44, p95Ms: 2792.79, p99Ms: 3982.13, maxMs: 4027.81, rps: null },
];
