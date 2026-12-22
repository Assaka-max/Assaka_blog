import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { verifyPassword } from './password.js';

export const ADMIN_SESSION_COOKIE = 'assaka_admin_session';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;
const MAX_SESSIONS = 100;
const DEFAULT_SESSION_HOURS = 168;

export interface AdminSession {
  username: string;
  expiresAt: number;
}

export interface AdminRequest extends Request {
  adminSession?: AdminSession;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

export function getClientIp(req: Request): string {
  // Nginx 会把真实客户端地址写进 X-Real-IP。
  const forwarded = req.headers['x-real-ip'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.trim();
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}

@Injectable()
export class AdminAuthService {
  private readonly sessions = new Map<string, AdminSession>();
  private readonly loginFailures = new Map<string, number[]>();

  constructor(private readonly config: ConfigService) {}

  private get configuredUsername(): string {
    return (this.config.get<string>('ADMIN_USERNAME') ?? '').trim();
  }

  private get configuredPasswordHash(): string {
    return (this.config.get<string>('ADMIN_PASSWORD_HASH') ?? '').trim();
  }

  private get sessionTtlMs(): number {
    const raw = Number(this.config.get<string>('ADMIN_SESSION_HOURS') ?? DEFAULT_SESSION_HOURS);
    const hours = Number.isFinite(raw) && raw > 0 ? Math.min(Math.max(raw, 1), 24 * 30) : DEFAULT_SESSION_HOURS;
    return hours * 60 * 60 * 1000;
  }

  isConfigured(): boolean {
    return Boolean(this.configuredUsername && this.configuredPasswordHash.startsWith('scrypt:'));
  }

  async login(
    usernameInput: unknown,
    passwordInput: unknown,
    ip: string,
  ): Promise<{ token: string; username: string; expiresAt: number; maxAge: number }> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        '管理后台尚未配置管理员账号，请先设置 ADMIN_USERNAME 和 ADMIN_PASSWORD_HASH',
      );
    }

    this.assertNotRateLimited(ip);

    if (typeof usernameInput !== 'string' || typeof passwordInput !== 'string') {
      throw new BadRequestException('请输入用户名和密码');
    }

    const username = usernameInput.trim();
    // 无论哪里出错都执行一次 scrypt 校验，避免通过响应时间判断用户名是否正确。
    const passwordOk = await verifyPassword(passwordInput, this.configuredPasswordHash);
    const suppliedNameDigest = createHash('sha256').update(username).digest();
    const expectedNameDigest = createHash('sha256').update(this.configuredUsername).digest();
    const usernameOk = timingSafeEqual(suppliedNameDigest, expectedNameDigest);

    if (!usernameOk || !passwordOk) {
      this.recordFailure(ip);
      throw new UnauthorizedException('用户名或密码错误');
    }

    this.loginFailures.delete(ip);

    const now = Date.now();
    const maxAge = this.sessionTtlMs;
    const expiresAt = now + maxAge;
    const token = randomBytes(32).toString('base64url');

    this.pruneSessions(now);
    this.sessions.set(sha256(token), { username: this.configuredUsername, expiresAt });
    return { token, username: this.configuredUsername, expiresAt, maxAge };
  }

  getSession(req: Request): AdminSession | null {
    const token = readCookie(req.headers.cookie, ADMIN_SESSION_COOKIE);
    if (!token) return null;

    const key = sha256(token);
    const session = this.sessions.get(key);
    if (!session) return null;

    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(key);
      return null;
    }
    return session;
  }

  logout(req: Request): void {
    const token = readCookie(req.headers.cookie, ADMIN_SESSION_COOKIE);
    if (token) this.sessions.delete(sha256(token));
  }

  private pruneSessions(now: number): void {
    for (const [key, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(key);
    }
    // 正常只有站长一个人登录；超过上限时踢掉最早创建的会话。
    while (this.sessions.size >= MAX_SESSIONS) {
      const oldest = this.sessions.keys().next().value as string | undefined;
      if (!oldest) break;
      this.sessions.delete(oldest);
    }
  }

  private recentFailures(ip: string, now: number): number[] {
    const failures = (this.loginFailures.get(ip) ?? []).filter((time) => now - time < LOGIN_WINDOW_MS);
    if (failures.length === 0) this.loginFailures.delete(ip);
    else this.loginFailures.set(ip, failures);
    return failures;
  }

  private assertNotRateLimited(ip: string): void {
    const now = Date.now();
    const failures = this.recentFailures(ip, now);
    if (failures.length < MAX_LOGIN_FAILURES) return;

    const first = failures[0] ?? now;
    const waitMinutes = Math.max(1, Math.ceil((first + LOGIN_WINDOW_MS - now) / 60000));
    throw new HttpException(`登录失败次数过多，请在 ${waitMinutes} 分钟后再试`, HttpStatus.TOO_MANY_REQUESTS);
  }

  private recordFailure(ip: string): void {
    const now = Date.now();
    const failures = this.recentFailures(ip, now);
    failures.push(now);
    this.loginFailures.set(ip, failures);

    // 防止有人用大量伪造 IP 把内存撑大。
    if (this.loginFailures.size > 2000) {
      for (const key of this.loginFailures.keys()) {
        if (this.loginFailures.size <= 1000) break;
        this.loginFailures.delete(key);
      }
    }
  }
}
