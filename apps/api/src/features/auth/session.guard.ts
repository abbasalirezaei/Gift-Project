import { applyDecorators, Inject, CanActivate, ExecutionContext, Injectable, UseGuards } from '@nestjs/common';
import { ApiCookieAuth } from '@nestjs/swagger';
import { AuthService, type SessionRequest } from './auth.service';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const response = http.getResponse<{ setHeader(name: string, value: string): void }>();
    response.setHeader('Cache-Control', 'private, no-store');
    await this.auth.requireUser(http.getRequest<SessionRequest>());
    return true;
  }
}

export const RequiresSession = () => applyDecorators(
  UseGuards(SessionGuard),
  ApiCookieAuth('session-cookie'),
);
