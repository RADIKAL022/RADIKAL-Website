// Workers limit one PBKDF2 call to 100,000 iterations, so the work is chained over several calls.
const ROUND_ITERATIONS = 100_000;
const PASSWORD_ROUNDS = 6;
const PASSWORD_ITERATIONS = ROUND_ITERATIONS * PASSWORD_ROUNDS;
const PASSWORD_ALGORITHM = 'pbkdf2-sha256-chain';
const PASSWORD_BYTES = 32;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function randomToken(size = 32): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(size)));
}

export function oneTimeCode(): string {
  const values = crypto.getRandomValues(new Uint32Array(1));
  return String((values[0] ?? 0) % 1_000_000).padStart(6, '0');
}

export async function keyedHash(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

export function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function passwordDigest(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  let material: Uint8Array<ArrayBuffer> = new TextEncoder().encode(password);
  for (let round = 0; round < PASSWORD_ROUNDS; round += 1) {
    const key = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits']);
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUND_ITERATIONS },
      key,
      PASSWORD_BYTES * 8,
    );
    material = new Uint8Array(derived);
  }
  return material;
}

export async function hashPassword(password: string): Promise<string> {
  const salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(16));
  const digest = await passwordDigest(password, salt);
  return `${PASSWORD_ALGORITHM}$${PASSWORD_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(digest)}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, iterations, saltValue, digestValue] = encoded.split('$');
  if (
    algorithm !== PASSWORD_ALGORITHM ||
    iterations !== String(PASSWORD_ITERATIONS) ||
    !saltValue ||
    !digestValue
  ) {
    return false;
  }
  const encodedSalt = base64UrlToBytes(saltValue);
  const salt = new Uint8Array(new ArrayBuffer(encodedSalt.length));
  salt.set(encodedSalt);
  const expected = base64UrlToBytes(digestValue);
  if (salt.length !== 16 || expected.length !== PASSWORD_BYTES) return false;
  const actual = await passwordDigest(password, salt);
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= (expected[index] ?? 0) ^ (actual[index] ?? 0);
  }
  return difference === 0;
}

export function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validPassword(value: string): boolean {
  return value.length >= 12 && value.length <= 128;
}

/** Parses a JSON object body, counting the bytes actually sent rather than trusting headers. */
export async function readJsonBody(
  request: Request,
  maxBytes = 16_384,
): Promise<Record<string, unknown> | 'too_large' | 'invalid'> {
  const reader = request.body?.getReader();
  if (!reader) return 'invalid';
  const decoder = new TextDecoder();
  let size = 0;
  let source = '';
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return 'too_large';
    }
    source += decoder.decode(chunk.value, { stream: true });
  }
  try {
    const value: unknown = JSON.parse(source + decoder.decode());
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'invalid';
    return value as Record<string, unknown>;
  } catch {
    return 'invalid';
  }
}
