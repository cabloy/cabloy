import { AsyncLocalStorage } from 'node:async_hooks';

import type { IImageUploadPolicyResolved } from '../types/image.ts';

const storage = new AsyncLocalStorage<(policy: IImageUploadPolicyResolved) => void>();

/** Allow an internal caller to check the exact native policy before a reviewed write. */
export function withReviewedImageUploadPolicy<T>(
  check: NonNullable<ReturnType<typeof storage.getStore>>,
  upload: () => Promise<T>,
) {
  return storage.run(check, upload);
}

export function checkReviewedImageUploadPolicy(policy: IImageUploadPolicyResolved) {
  storage.getStore()?.(policy);
}
