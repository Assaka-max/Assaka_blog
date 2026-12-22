import { HttpException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { beforeAll, describe, expect, it } from 'vitest';
import { ADMIN_SESSION_COOKIE, AdminAuthService } from './admin-auth.service.js';
import { hashPassword } from './password.js';

function configWith(values: Record<string, string | undefined>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

function requestWithCookie(token: string): Request {
  return { headers: { cookie: `theme=dark; ${ADMIN_SESSION_COOKIE}=${token}` } } as unknown as Request;
}

describe('AdminAuthService', () => {
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await hashPassword('a-very-long-admin-password');
  });

  it('logs in, validates the session cookie and revokes it on logout', async () => {
    const auth = new AdminAuthService(
      configWith({ ADMIN_USERNAME: 'assaka', ADMIN_PASSWORD_HASH: passwordHash }),
    );

    const result = await auth.login('assaka', 'a-very-long-admin-password', '127.0.0.1');
    expect(result.username).toBe('assaka');
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(result.expiresAt).toBeGreaterThan(Date.now());

    const req = requestWithCookie(result.token);
    expect(auth.getSession(req)?.username).toBe('assaka');

    auth.logout(req);
    expect(auth.getSession(req)).toBeNull();
  });

  it('rejects a wrong username or password', async () => {
    const auth = new AdminAuthService(
      configWith({ ADMIN_USERNAME: 'assaka', ADMIN_PASSWORD_HASH: passwordHash }),
    );
    await expect(auth.login('assaka', 'wrong', '10.0.0.1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(auth.login('someone-else', 'a-very-long-admin-password', '10.0.0.2')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('locks an IP for 15 minutes after five failed attempts', async () => {
    const auth = new AdminAuthService(
      configWith({ ADMIN_USERNAME: 'assaka', ADMIN_PASSWORD_HASH: passwordHash }),
    );

    for (let i = 0; i < 5; i += 1) {
      await expect(auth.login('assaka', 'wrong', '10.0.0.3')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }

    let caught: unknown;
    try {
      await auth.login('assaka', 'a-very-long-admin-password', '10.0.0.3');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(429);

    // 其他 IP 不受影响
    await expect(
      auth.login('assaka', 'a-very-long-admin-password', '10.0.0.4'),
    ).resolves.toMatchObject({ username: 'assaka' });
  });

  it('fails safely when admin credentials are not configured', async () => {
    const auth = new AdminAuthService(configWith({}));
    expect(auth.isConfigured()).toBe(false);
    await expect(auth.login('assaka', 'anything', '127.0.0.1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(auth.getSession({ headers: {} } as Request)).toBeNull();
  });

  it('ignores unknown session tokens and expired sessions', async () => {
    const auth = new AdminAuthService(
      configWith({
        ADMIN_USERNAME: 'assaka',
        ADMIN_PASSWORD_HASH: passwordHash,
        ADMIN_SESSION_HOURS: '1',
      }),
    );
    expect(auth.getSession(requestWithCookie('not-a-real-token'))).toBeNull();

    const result = await auth.login('assaka', 'a-very-long-admin-password', '10.0.0.5');
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 2 * 60 * 60 * 1000;
      expect(auth.getSession(requestWithCookie(result.token))).toBeNull();
    } finally {
      Date.now = realNow;
    }
  });
});
