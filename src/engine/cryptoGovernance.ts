/**
 * Authoritative Cryptographic Governance utilities:
 *   1. RFC 8785 JSON Canonicalization Scheme (JCS) — deterministic UTF-16 key sort, zero whitespace
 *   2. Epoch-fenced E-Stop evaluation (E_cmd > E_sys ? ACCEPT : HTTP 423 Locked)
 *   3. Real Web Crypto API AES-256-GCM sealing + AAD binding + 128-bit auth tag extraction
 *   4. Tamper-verification / decryption test
 */

export interface EpochGateEvaluation {
  accepted: boolean;
  httpStatus: 200 | 423;
  commandEpoch: number;
  previousSystemEpoch: number;
  nextSystemEpoch: number;
  idempotencyKey: string;
  reason: string;
  evaluatedAtIso: string;
}

export function evaluateEpochFence(
  commandEpoch: number,
  currentSystemEpoch: number,
  idempotencyKey: string,
  seenKeys: Set<string>
): EpochGateEvaluation {
  const nowIso = new Date().toISOString();
  const normalizedKey = idempotencyKey.trim() || `idem_${Date.now()}`;

  if (seenKeys.has(normalizedKey)) {
    return {
      accepted: false,
      httpStatus: 423,
      commandEpoch,
      previousSystemEpoch: currentSystemEpoch,
      nextSystemEpoch: currentSystemEpoch,
      idempotencyKey: normalizedKey,
      reason: `Duplicate idempotency key '${normalizedKey}' rejected fail-closed (HTTP 423).`,
      evaluatedAtIso: nowIso,
    };
  }

  if (commandEpoch <= currentSystemEpoch) {
    return {
      accepted: false,
      httpStatus: 423,
      commandEpoch,
      previousSystemEpoch: currentSystemEpoch,
      nextSystemEpoch: currentSystemEpoch,
      idempotencyKey: normalizedKey,
      reason: `Stale or replayed epoch (E_cmd=${commandEpoch} <= E_sys=${currentSystemEpoch}) rejected with HTTP 423.`,
      evaluatedAtIso: nowIso,
    };
  }

  return {
    accepted: true,
    httpStatus: 200,
    commandEpoch,
    previousSystemEpoch: currentSystemEpoch,
    nextSystemEpoch: commandEpoch,
    idempotencyKey: normalizedKey,
    reason: `Epoch advanced E_sys: ${currentSystemEpoch} -> ${commandEpoch}. Authoritative gate updated.`,
    evaluatedAtIso: nowIso,
  };
}

/**
 * RFC 8785 (JCS) canonical JSON serializer:
 *   - Lexicographical sort by UTF-16 code units
 *   - Zero whitespace between tokens
 *   - Deterministic ECMAScript number formatting (handles -0 -> 0)
 *   - Rejects non-finite numbers by mapping to null (fail-safe string output)
 */
export function canonicalizeRfc8785(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    if (Object.is(value, -0)) return '0';
    return JSON.stringify(value);
  }
  if (typeof value === 'bigint') {
    return JSON.stringify(value.toString());
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalizeRfc8785(item)).join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort((a, b) => {
        const minLen = Math.min(a.length, b.length);
        for (let i = 0; i < minLen; i++) {
          const ca = a.charCodeAt(i);
          const cb = b.charCodeAt(i);
          if (ca !== cb) return ca - cb;
        }
        return a.length - b.length;
      });
    const parts = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeRfc8785(obj[k])}`);
    return '{' + parts.join(',') + '}';
  }
  return 'null';
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export interface GcmSealBundle {
  canonicalJcs: string;
  sha256Digest: string;
  aadText: string;
  ivHex: string;
  ciphertextHex: string;
  authTagHex: string;
  key: CryptoKey;
  sealedAtIso: string;
}

/**
 * Seals an RFC 8785 canonical snapshot with real Web Crypto AES-256-GCM
 * and binds the monotonic epoch + timestamp via Associated Authenticated Data (AAD).
 */
export async function sealWithAes256Gcm(
  payload: unknown,
  epoch: number,
  timestampNs: bigint
): Promise<GcmSealBundle> {
  const canonicalJcs = canonicalizeRfc8785(payload);
  const sha256Digest = await sha256Hex(canonicalJcs);
  const sealedAtIso = new Date().toISOString();
  const aadText = `veklom.vdr.v2|epoch=${epoch}|ts_ns=${timestampNs.toString()}`;

  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();

  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: enc.encode(aadText),
        tagLength: 128,
      },
      key,
      enc.encode(canonicalJcs)
    )
  );

  // Web Crypto appends the 16-byte (128-bit) GCM auth tag at the tail of ciphertext
  const ciphertext = encrypted.slice(0, encrypted.length - 16);
  const authTag = encrypted.slice(encrypted.length - 16);

  return {
    canonicalJcs,
    sha256Digest,
    aadText,
    ivHex: bytesToHex(iv),
    ciphertextHex: bytesToHex(ciphertext),
    authTagHex: bytesToHex(authTag),
    key,
    sealedAtIso,
  };
}

export async function verifyAes256GcmSeal(
  bundle: GcmSealBundle,
  tamperBit = false
): Promise<{ verified: boolean; message: string }> {
  try {
    const ct = hexToBytes(bundle.ciphertextHex);
    const tag = hexToBytes(bundle.authTagHex);
    if (tamperBit && ct.length > 0) {
      ct[0] = ct[0] ^ 0x01;
    }
    const combined = new Uint8Array(ct.length + tag.length);
    combined.set(ct, 0);
    combined.set(tag, ct.length);

    const dec = new TextDecoder();
    const enc = new TextEncoder();
    const plaintextBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: hexToBytes(bundle.ivHex) as BufferSource,
        additionalData: enc.encode(bundle.aadText),
        tagLength: 128,
      },
      bundle.key,
      combined as BufferSource
    );

    const recovered = dec.decode(plaintextBuf);
    const matches = recovered === bundle.canonicalJcs;
    return {
      verified: matches,
      message: matches
        ? '128-bit GHASH tag verified · AAD epoch intact · byte-identical JCS recovered.'
        : 'Decrypted payload diverged from canonical snapshot.',
    };
  } catch {
    return {
      verified: false,
      message: 'Authentication tag verification failed (tampered ciphertext or mismatched AAD).',
    };
  }
}
