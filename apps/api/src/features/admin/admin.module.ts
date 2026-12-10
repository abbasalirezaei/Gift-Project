import { Module } from '@nestjs/common';
import { AdminController } from '../../admin';
import { AdminCatalogController } from '../../admin-catalog';
import { SystemSettingsController } from '../../system-settings';
import { AdminRefundsController } from '../../refunds';
import { AdminStatsController } from '../../admin-stats';
import { AdminMediaController } from '../../admin-media';
import { AdminGiftsController } from '../../admin-gifts';
import { AdminWalletController } from '../../admin-wallet';
import { AdminNotificationsController } from '../../admin-notifications';
import { AdminInvitationsController } from '../../admin-invitations';
import { AuthModule } from '../auth/auth.module';
import { AdminService } from './admin.service';

@Module({ imports: [AuthModule], controllers: [AdminController, AdminRefundsController, AdminCatalogController, SystemSettingsController, AdminStatsController, AdminMediaController, AdminGiftsController, AdminWalletController, AdminNotificationsController, AdminInvitationsController], providers: [AdminService], exports: [AdminService] })
export class AdminModule {}
