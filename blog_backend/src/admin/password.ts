import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import type { ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scryptCallback) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

const HASH_PREFIX = 'scrypt';
const DEFAULT_N = 16384;
const DEFAULT_R = 8;
const DEFAULT_P = 1;
const KEY_LENGTH = 64;

function scryptOptions(N: number, r: number, p: number): ScryptOptions {
  // Node 默认 maxmem 只有 32MB，N=16384/r=8 时略高于默认值，显式放宽。
  return { N, r, p, maxmem: Math.max(64 * 1024 * 1024, 256 * N * r) };
}

/**
 * 生成 scrypt 密码哈希。
 * 格式：scrypt:N:r:p:salt(base64url):hash(base64url)
 * 不包含 `$`，可以直接写进 Compose 的 .env 文件而无需额外转义。
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH, scryptOptions(DEFAULT_N, DEFAULT_R, DEFAULT_P));
  return [
    HASH_PREFIX,
    DEFAULT_N,
    DEFAULT_R,
    DEFAULT_P,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join(':');
}

/**
 * 校验密码。格式非法、参数异常时一律返回 false，而不是抛错。
 */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  try {
    const parts = encodedHash.trim().split(':');
    if (parts.length !== 6 || parts[0] !== HASH_PREFIX) return false;

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (
      !Number.isInteger(N) ||
      !Number.isInteger(r) ||
      !Number.isInteger(p) ||
      N < 4096 ||
      N > 1 << 20 ||
      r < 1 ||
      r > 32 ||
      p < 1 ||
      p > 16
    ) {
      return false;
    }

    const salt = Buffer.from(parts[4] ?? '', 'base64url');
    const expected = Buffer.from(parts[5] ?? '', 'base64url');
    if (salt.length < 8 || expected.length < 16 || expected.length > 128) return false;

    const actual = await scryptAsync(password, salt, expected.length, scryptOptions(N, r, p));
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
