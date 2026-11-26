import { Processor, Queue, Worker } from 'bullmq';

const connection = {
  host: process.env.REDIS_HOST ?? '127.0.0.1',
  port: Number(process.env.REDIS_PORT ?? 6379),
};

export const notificationsQueue = new Queue('gift-notifications', {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: { age: 86400, count: 1000 },
    removeOnFail: { age: 604800 },
  },
});

export function enqueueNotification(name: string, payload: Record<string, unknown>) {
  return notificationsQueue.add(name, payload);
}

export function startNotificationWorker(processor: Processor<Record<string, unknown>, unknown, string>) {
  return new Worker<Record<string, unknown>, unknown, string>('gift-notifications', processor, {
    connection,
    concurrency: 5,
  });
}
