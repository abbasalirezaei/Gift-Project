import { Module } from '@nestjs/common';
import { CelebrationTeamController } from '../../celebration-team';
import { GuestMessagesController } from '../../guest-messages';
import { InvitationsController, OwnerInvitationsController } from '../../invitations';
import { ReportsController } from '../../reports';
import { MediaController } from '../../media';
import { OwnerCelebrationsController } from '../../owner-celebrations';
import { AuthModule } from '../auth/auth.module';
import { CelebrationsService } from './celebrations.service';

@Module({
  imports: [AuthModule],
  controllers: [OwnerCelebrationsController, CelebrationTeamController, GuestMessagesController, InvitationsController, OwnerInvitationsController, ReportsController, MediaController],
  providers: [CelebrationsService],
})
export class CelebrationsModule {}
