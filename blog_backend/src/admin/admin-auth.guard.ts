import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AdminAuthService, type AdminRequest } from './admin-auth.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly auth: AdminAuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AdminRequest>();
    const session = this.auth.getSession(req);
    if (!session) throw new UnauthorizedException('登录已过期，请重新登录');

    // SameSite=Lax 之外再加一层来源校验，降低 CSRF 风险。
    if (!SAFE_METHODS.has(req.method.toUpperCase())) this.assertSameOrigin(req);

    req.adminSession = session;
    return true;
  }

  private assertSameOrigin(req: AdminRequest): void {
    const originHeader = req.headers.origin ?? req.headers.referer;
    if (!originHeader) return;

    let originHost: string;
    try {
      originHost = new URL(originHeader).host;
    } catch {
      throw new ForbiddenException('请求来源不合法');
    }

    if (!req.headers.host || originHost !== req.headers.host) {
      throw new ForbiddenException('请求来源不合法');
    }
  }
}
