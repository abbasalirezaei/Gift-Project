import { Module } from '@nestjs/common';
import { CelebrationTeamController } from '../../celebration-team';
import { GuestMessagesController } from '../../guest-messages';
import { InvitationsController, OwnerInvitationsController } from '../../invitations';
import { ReportsController } from '../../reports';
import { CelebrationMediaController, MediaController } from '../../media';
import { CelebrationManagementController } from '../../celebration-management';
import { OwnerShareLinksController, ShareLinksController } from '../../share-links';
import { CelebrationViewsController } from '../../celebration-views';
import { CardEngineController } from '../../card-engine';
import { BoardEngineController } from '../../board-engine';
import { DesignAssetsController } from '../../design-assets';
import { DesignPublicationController, PublishedCardMediaController } from '../../design-publication';
import { GiftSuggestionsController } from '../../gift-suggestions';
import { GiftPollManagementController, GiftVotesController } from '../../gift-votes';
import { ContributionPaymentsController, PaymentWebhookController } from '../../payments';
import { FinancialLedgerController } from '../../financial-ledger';
import { OrganizerRefundsController } from '../../refunds';
import { ScheduledDeliveryController } from '../../scheduled-delivery';
import { CelebrationThanksController, RecipientAccessController, RecipientLinkController } from '../../recipient-access';
import { RemindersController } from '../../reminders';
import { NotificationsController } from '../../notifications';
import { OccasionCalendarController } from '../../occasion-calendar';
import { OwnerCelebrationsController } from '../../owner-celebrations';
import { AuthModule } from '../auth/auth.module';
import { CelebrationsService } from './celebrations.service';

@Module({
  imports: [AuthModule],
  controllers: [OwnerCelebrationsController, CelebrationTeamController, GuestMessagesController, InvitationsController, OwnerInvitationsController, ReportsController, MediaController, CelebrationMediaController, CelebrationManagementController, OwnerShareLinksController, ShareLinksController, CelebrationViewsController, CardEngineController, BoardEngineController, DesignAssetsController, DesignPublicationController, PublishedCardMediaController, GiftSuggestionsController, GiftVotesController, GiftPollManagementController, ContributionPaymentsController, PaymentWebhookController, FinancialLedgerController, OrganizerRefundsController, ScheduledDeliveryController, RecipientAccessController, RecipientLinkController, CelebrationThanksController, RemindersController, NotificationsController, OccasionCalendarController],
  providers: [CelebrationsService],
})
export class CelebrationsModule {}
