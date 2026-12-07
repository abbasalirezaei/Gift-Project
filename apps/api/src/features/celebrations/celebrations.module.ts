import { Module } from '@nestjs/common';
import { CelebrationTeamController } from '../../celebration-team';
import { GuestMessagesController } from '../../guest-messages';
import { InvitationsController, OwnerInvitationsController } from '../../invitations';
import { ReportsController } from '../../reports';
import { CelebrationMediaController, MediaController } from '../../media';
import { CelebrationManagementController } from '../../celebration-management';
import { OwnerCelebrationsController } from '../../owner-celebrations';
import { AuthModule } from '../auth/auth.module';
import { CelebrationsService } from './celebrations.service';

@Module({
  imports: [AuthModule],
  controllers: [OwnerCelebrationsController, CelebrationTeamController, GuestMessagesController, InvitationsController, OwnerInvitationsController, ReportsController, MediaController, CelebrationMediaController, CelebrationManagementController],
  providers: [CelebrationsService],
})
export class CelebrationsModule {}
