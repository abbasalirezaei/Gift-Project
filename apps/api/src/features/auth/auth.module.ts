import { Module } from '@nestjs/common';
import { AuthController } from '../../auth';
import { AuthService } from './auth.service';
import { SessionGuard } from './session.guard';

@Module({ controllers: [AuthController], providers: [AuthService, SessionGuard], exports: [AuthService, SessionGuard] })
export class AuthModule {}
