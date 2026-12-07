import { Injectable } from '@nestjs/common';
import { AuthService, type SessionRequest } from '../auth/auth.service';

@Injectable()
export class ProfileService {
  constructor(private readonly auth: AuthService) {}
  requireUser(request: SessionRequest) { return this.auth.requireUser(request); }
}
