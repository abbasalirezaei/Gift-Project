import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { notificationsQueue } from './background-queue';
import { enqueueDueDeliveries, startDeliveryWorker } from './scheduled-delivery-worker';
import { logger } from './logger';
import { enqueueDueReminders } from './reminder-worker';
import { enqueueDueEmail } from './notification-email';
import { expirePendingGifts } from './wallet-gifts';

@Injectable()
export class QueueLifecycle implements OnModuleDestroy {
  private worker?: ReturnType<typeof startDeliveryWorker>;
  private timer?: ReturnType<typeof setInterval>;
  private sweep?: Promise<void>;

  start() {
    this.worker = startDeliveryWorker();
    const run = () => {
      if (!this.sweep) this.sweep = Promise.all([enqueueDueDeliveries(), enqueueDueReminders(), enqueueDueEmail(), expirePendingGifts()]).then(() => undefined)
        .catch(() => { logger.error('celebration delivery sweep failed'); })
        .finally(() => { this.sweep = undefined; });
    };
    this.timer = setInterval(run, 2000);
    this.timer.unref();
    run();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.worker?.close();
    await notificationsQueue.close();
  }
}
