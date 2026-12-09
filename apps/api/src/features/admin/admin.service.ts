import { Inject, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthService, type SessionRequest } from '../auth/auth.service';

@Injectable()
export class AdminService {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}
  async requireAdmin(request: SessionRequest) {
    const user = await this.auth.requireUser(request);
    const ids = (process.env.ADMIN_USER_IDS ?? '').split(',').map((id) => id.trim().toLowerCase());
    if (!ids.includes(user.id.toLowerCase())) throw new ForbiddenException();
    return user;
  }
}
