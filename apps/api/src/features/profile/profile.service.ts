import { Inject, BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService, type SessionRequest } from '../auth/auth.service';
import { prisma } from '../../db';
import { invalidDisplayName } from './profile.dto';

@Injectable()
export class ProfileService {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}
  requireUser(request: SessionRequest) { return this.auth.requireUser(request); }

  async updateDisplayName(request: SessionRequest, displayName: unknown) {
    const user = await this.requireUser(request);
    const name = typeof displayName === 'string' ? displayName.trim() : '';
    if (!name || name.length > 100) throw new BadRequestException(invalidDisplayName);
    const updated = await prisma.user.updateMany({
      where: { id: user.id, deletedAt: null },
      data: { displayName: name },
    });
    if (!updated.count) throw new UnauthorizedException();
    return { displayName: name };
  }
}
