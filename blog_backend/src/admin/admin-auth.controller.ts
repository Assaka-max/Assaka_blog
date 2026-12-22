import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AdminAuthGuard } from './admin-auth.guard.js';
import {
  ADMIN_SESSION_COOKIE,
  AdminAuthService,
  getClientIp,
  type AdminRequest,
} from './admin-auth.service.js';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly config: ConfigService,
  ) {}

  private cookieOptions(maxAge?: number) {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      path: '/',
      ...(maxAge === undefined ? {} : { maxAge }),
    };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const input =
      body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const result = await this.auth.login(input.username, input.password, getClientIp(req));
    res.cookie(ADMIN_SESSION_COOKIE, result.token, this.cookieOptions(result.maxAge));
    return { username: result.username, expiresAt: new Date(result.expiresAt).toISOString() };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.auth.logout(req);
    res.clearCookie(ADMIN_SESSION_COOKIE, this.cookieOptions());
    return { success: true };
  }

  @Get('me')
  @UseGuards(AdminAuthGuard)
  me(@Req() req: AdminRequest) {
    const session = req.adminSession!;
    return { username: session.username, expiresAt: new Date(session.expiresAt).toISOString() };
  }
}
