import { Injectable } from '@nestjs/common';
import { AdminService } from '../admin/admin.service';
import type { SessionRequest } from '../auth/auth.service';

@Injectable()
export class TemplatesService {
  constructor(private readonly admin: AdminService) {}
  requireAdmin(request: SessionRequest) { return this.admin.requireAdmin(request); }
}
