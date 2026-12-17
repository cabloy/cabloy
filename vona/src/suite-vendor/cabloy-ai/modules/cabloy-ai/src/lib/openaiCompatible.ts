import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

import type { TypeAiProviderFactory } from '../types/config.ts';

import { AiConfigurationUnavailableError } from './configuration.ts';

export const openaiCompatibleFactory: TypeAiProviderFactory = options => {
  const { baseURL } = options;
  if (typeof baseURL !== 'string' || !baseURL.trim()) {
    throw new AiConfigurationUnavailableError(
      'ChatProviderBaseUrlRequired',
      'AI_OPENAI_COMPATIBLE_BASE_URL_REQUIRED',
    );
  }
  return createOpenAICompatible({ ...options, name: 'openaiCompatible', baseURL });
};
