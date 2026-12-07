import { Module } from '@nestjs/common';
import { CelebrationTeamController } from '../../celebration-team';
import { GuestMessagesController } from '../../guest-messages';
import { OwnerCelebrationsController } from '../../owner-celebrations';
import { AuthModule } from '../auth/auth.module';
import { CelebrationsService } from './celebrations.service';

@Module({
  imports: [AuthModule],
  controllers: [OwnerCelebrationsController, CelebrationTeamController, GuestMessagesController],
  providers: [CelebrationsService],
})
export class CelebrationsModule {}
