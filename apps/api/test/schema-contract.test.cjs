const assert = require('node:assert/strict');
const test = require('node:test');
const { Prisma } = require('@prisma/client');

const models = new Map(Prisma.dmmf.datamodel.models.map((model) => [model.name, model]));
const enums = new Map(Prisma.dmmf.datamodel.enums.map((value) => [value.name, value.values.map((item) => item.name)]));

test('design, invitations, reminders and delivery models have the required relations', () => {
  assert.ok(models.has('OccasionCategory'));
  assert.ok(models.has('CelebrationDesign'));
  assert.ok(models.has('Invitation'));
  assert.ok(models.has('OccasionReminder'));
  assert.ok(models.has('Notification'));
  assert.ok(models.has('NotificationDelivery'));
  assert.ok(models.has('ScheduledDelivery'));
  assert.ok(models.has('Plan'));
  assert.ok(models.has('PlanPurchase'));
  assert.ok(models.get('CelebrationDesign').fields.some((field) => field.name === 'celebration' && field.kind === 'object'));
  assert.ok(models.get('NotificationDelivery').fields.some((field) => field.name === 'notification' && field.kind === 'object'));
  assert.ok(models.get('PlanPurchase').fields.some((field) => field.name === 'user' && field.kind === 'object'));
});

test('Card/Board and delivery lifecycle enums are present', () => {
  assert.deepEqual(enums.get('CelebrationDisplayMode'), ['CARD', 'BOARD']);
  assert.ok(enums.get('ScheduledDeliveryStatus').includes('CANCELLED'));
  assert.ok(enums.get('DeliveryStatus').includes('FAILED'));
});
