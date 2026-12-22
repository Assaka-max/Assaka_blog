import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('hashes a password and verifies it', async () => {
    const hash = await hashPassword('correct horse battery staple');

    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(hash).not.toContain('correct horse');
    await expect(verifyPassword('correct horse battery staple', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong password', hash)).resolves.toBe(false);
  });

  it('uses a random salt so the same password produces different hashes', async () => {
    const first = await hashPassword('same-password');
    const second = await hashPassword('same-password');
    expect(first).not.toBe(second);
    await expect(verifyPassword('same-password', first)).resolves.toBe(true);
    await expect(verifyPassword('same-password', second)).resolves.toBe(true);
  });

  it('rejects malformed hashes without throwing', async () => {
    await expect(verifyPassword('anything', '')).resolves.toBe(false);
    await expect(verifyPassword('anything', 'bcrypt:123:456')).resolves.toBe(false);
    await expect(verifyPassword('anything', 'scrypt:not-a-number:8:1:aaaa:bbbb')).resolves.toBe(false);
  });
});
