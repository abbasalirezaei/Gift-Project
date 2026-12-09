import { Module } from '@nestjs/common';
import { AdminController } from '../../admin';
import { AdminCatalogController } from '../../admin-catalog';
import { AdminRefundsController } from '../../refunds';
import { AuthModule } from '../auth/auth.module';
import { AdminService } from './admin.service';

@Module({ imports: [AuthModule], controllers: [AdminController, AdminRefundsController, AdminCatalogController], providers: [AdminService], exports: [AdminService] })
export class AdminModule {}
