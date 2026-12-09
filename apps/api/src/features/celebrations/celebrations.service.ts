import { Inject, Injectable } from '@nestjs/common';
import { AuthService, type SessionRequest } from '../auth/auth.service';

@Injectable()
export class CelebrationsService {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}
  requireUser(request: SessionRequest) { return this.auth.requireUser(request); }
}
