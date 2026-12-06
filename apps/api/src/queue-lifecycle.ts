import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { notificationsQueue } from './background-queue';

@Injectable()
export class QueueLifecycle implements OnModuleDestroy {
  async onModuleDestroy() {
    await notificationsQueue.close();
  }
}
