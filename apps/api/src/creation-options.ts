export {
  currencies,
  creationOptionsSchema,
  defaultOptions,
  optionFlags,
  optionSettings,
  type CreationOptions,
} from '@gift/shared';

import { creationOptionsSchema, type CreationOptions } from '@gift/shared';

export function validOptions(input: unknown): input is CreationOptions {
  return creationOptionsSchema.is(input);
}
